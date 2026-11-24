import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { BotMessengerService } from './bot-messenger.service';

export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export interface DaySchedule {
  enabled: boolean;
  start: string; // HH:MM 24h
  end: string; // HH:MM 24h
}
export type WeekSchedule = Record<DayKey, DaySchedule>;

export const DAY_KEYS: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export function defaultSchedule(): WeekSchedule {
  const weekday: DaySchedule = { enabled: true, start: '09:00', end: '18:00' };
  const off: DaySchedule = { enabled: false, start: '09:00', end: '18:00' };
  return { mon: { ...weekday }, tue: { ...weekday }, wed: { ...weekday }, thu: { ...weekday }, fri: { ...weekday }, sat: { ...off }, sun: { ...off } };
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Local day / time / date in an IANA timezone. */
export function localParts(date: Date, timeZone: string): { day: DayKey; minutes: number; ymd: string } {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hourCycle: 'h23',
  });
  const parts: Record<string, string> = {};
  for (const p of fmt.formatToParts(date)) parts[p.type] = p.value;
  const day = parts.weekday.toLowerCase().slice(0, 3) as DayKey;
  return {
    day,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
    ymd: `${parts.year}-${parts.month}-${parts.day}`,
  };
}

const toMin = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));

/** Pure check, exported for unit tests. */
export function isWithinWorkingHours(
  cfg: { timezone: string; schedule: Partial<WeekSchedule>; holidays?: string[] },
  at: Date = new Date(),
): boolean {
  const { day, minutes, ymd } = localParts(at, cfg.timezone);
  if ((cfg.holidays || []).includes(ymd)) return false;
  const d = cfg.schedule?.[day];
  if (!d || !d.enabled) return false;
  return minutes >= toMin(d.start) && minutes < toMin(d.end);
}

@Injectable()
export class WorkingHoursService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly messenger: BotMessengerService,
  ) {}

  async get(organizationId: string) {
    const cfg = await this.prisma.workingHoursConfig.findUnique({ where: { organizationId } });
    if (cfg) return cfg;
    const org = await this.prisma.organization.findUnique({ where: { id: organizationId }, select: { timezone: true } });
    return {
      id: null,
      organizationId,
      isEnabled: false,
      timezone: org?.timezone && org.timezone !== 'UTC' ? org.timezone : 'Asia/Kolkata',
      schedule: defaultSchedule(),
      holidays: [] as string[],
      outOfHoursMessage:
        'Thanks for reaching out! We are currently outside our working hours and will reply as soon as we are back.',
      updatedAt: null,
    };
  }

  async save(
    organizationId: string,
    dto: { isEnabled?: boolean; timezone?: string; schedule?: Partial<WeekSchedule>; holidays?: string[]; outOfHoursMessage?: string },
  ) {
    const current: any = await this.get(organizationId);
    const timezone = dto.timezone || current.timezone;
    try {
      new Intl.DateTimeFormat('en-GB', { timeZone: timezone });
    } catch {
      throw new BadRequestException(`Unknown timezone "${timezone}"`);
    }

    const schedule: WeekSchedule = { ...defaultSchedule(), ...(current.schedule as any) };
    for (const k of DAY_KEYS) {
      const d = dto.schedule?.[k];
      if (!d) continue;
      if (!HHMM.test(d.start) || !HHMM.test(d.end)) throw new BadRequestException(`Invalid time for ${k}; use HH:MM`);
      if (d.enabled && toMin(d.start) >= toMin(d.end)) throw new BadRequestException(`${k}: start must be before end`);
      schedule[k] = { enabled: !!d.enabled, start: d.start, end: d.end };
    }

    const holidays = (dto.holidays ?? current.holidays ?? []).filter((h: string) => /^\d{4}-\d{2}-\d{2}$/.test(h));
    const data = {
      isEnabled: dto.isEnabled ?? current.isEnabled,
      timezone,
      schedule: schedule as any,
      holidays,
      outOfHoursMessage: (dto.outOfHoursMessage ?? current.outOfHoursMessage).trim(),
    };
    return this.prisma.workingHoursConfig.upsert({
      where: { organizationId },
      update: data,
      create: { organizationId, ...data },
    });
  }

  /** Sends the out-of-hours reply if configured, outside hours, and not already sent in the last 12h. */
  async handleInbound(p: {
    organizationId: string;
    conversationId: string;
    contactPhone: string;
    contactName: string;
    messageBody: string;
    phoneNumberRecordId: string;
  }): Promise<boolean> {
    const cfg = await this.prisma.workingHoursConfig.findUnique({ where: { organizationId: p.organizationId } });
    if (!cfg || !cfg.isEnabled) return false;
    if (isWithinWorkingHours({ timezone: cfg.timezone, schedule: cfg.schedule as any, holidays: cfg.holidays as any })) return false;

    const org = await this.prisma.organization.findUnique({ where: { id: p.organizationId }, select: { name: true } });
    const since = new Date(Date.now() - 12 * 60 * 60 * 1000);
    const already = await this.prisma.message.findFirst({
      where: {
        conversationId: p.conversationId,
        direction: 'OUTBOUND',
        createdAt: { gte: since },
        body: this.messenger.render(cfg.outOfHoursMessage, {
          name: p.contactName,
          phone: p.contactPhone,
          company: org?.name || '',
          last_message: p.messageBody,
        }),
      },
      select: { id: true },
    });
    if (already) return true; // stay silent but still treat as "outside hours"

    return this.messenger.sendText({
      organizationId: p.organizationId,
      conversationId: p.conversationId,
      phoneNumberRecordId: p.phoneNumberRecordId,
      to: p.contactPhone,
      text: cfg.outOfHoursMessage,
      contactName: p.contactName,
      lastMessage: p.messageBody,
    });
  }
}
