import { Injectable, BadRequestException, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { BotMessengerService } from './bot-messenger.service';

export type BotType = 'MESSAGE' | 'TEMPLATE';
export type MatchType = 'EXACT' | 'CONTAINS' | 'STARTS_WITH';

export interface KeywordBotDto {
  botType: BotType;
  name: string;
  keywords: string[];
  matchType?: MatchType;
  replyText?: string;
  templateId?: string;
  isActive?: boolean;
  priority?: number;
}

export function normalizeKeywords(input: unknown): string[] {
  const raw = Array.isArray(input) ? input : typeof input === 'string' ? input.split(/[,\n]/) : [];
  const seen = new Set<string>();
  for (const k of raw) {
    const v = String(k).trim().toLowerCase();
    if (v) seen.add(v);
  }
  return Array.from(seen).slice(0, 50);
}

/** Pure matcher, exported for unit tests. */
export function keywordMatches(text: string, keywords: string[], matchType: MatchType): boolean {
  const t = (text || '').trim().toLowerCase();
  if (!t) return false;
  return keywords.some((k) => {
    if (matchType === 'EXACT') return t === k;
    if (matchType === 'STARTS_WITH') return t.startsWith(k);
    return t.includes(k);
  });
}

@Injectable()
export class KeywordBotsService {
  private readonly logger = new Logger(KeywordBotsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly messenger: BotMessengerService,
  ) {}

  list(organizationId: string, botType?: BotType) {
    return this.prisma.keywordBot.findMany({
      where: { organizationId, ...(botType ? { botType } : {}) },
      orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
      include: { template: { select: { id: true, name: true, language: true, status: true } } },
    });
  }

  private async validate(organizationId: string, dto: Partial<KeywordBotDto>, partial = false) {
    const out: any = {};
    if (!partial || dto.botType !== undefined) {
      if (dto.botType !== 'MESSAGE' && dto.botType !== 'TEMPLATE') throw new BadRequestException('botType must be MESSAGE or TEMPLATE');
      out.botType = dto.botType;
    }
    if (dto.name !== undefined || !partial) {
      if (!dto.name?.trim()) throw new BadRequestException('Bot name is required');
      out.name = dto.name.trim();
    }
    if (dto.keywords !== undefined || !partial) {
      const kws = normalizeKeywords(dto.keywords);
      if (kws.length === 0) throw new BadRequestException('Add at least one keyword');
      out.keywords = kws;
    }
    if (dto.matchType !== undefined) {
      if (!['EXACT', 'CONTAINS', 'STARTS_WITH'].includes(dto.matchType)) throw new BadRequestException('Invalid matchType');
      out.matchType = dto.matchType;
    }
    if (dto.isActive !== undefined) out.isActive = !!dto.isActive;
    if (dto.priority !== undefined) out.priority = Math.max(1, Math.min(9999, Number(dto.priority) || 100));
    return out;
  }

  async create(organizationId: string, dto: KeywordBotDto) {
    const data = await this.validate(organizationId, dto);
    if (dto.botType === 'MESSAGE') {
      if (!dto.replyText?.trim()) throw new BadRequestException('A message bot needs reply text');
      data.replyText = dto.replyText.trim();
    } else {
      data.templateId = await this.assertTemplate(organizationId, dto.templateId);
    }
    return this.prisma.keywordBot.create({ data: { organizationId, ...data } });
  }

  async update(organizationId: string, id: string, dto: Partial<KeywordBotDto>) {
    const bot = await this.prisma.keywordBot.findFirst({ where: { id, organizationId } });
    if (!bot) throw new NotFoundException('Bot not found');
    const data = await this.validate(organizationId, dto, true);
    delete data.botType; // type is fixed after creation
    if (dto.replyText !== undefined && bot.botType === 'MESSAGE') {
      if (!dto.replyText.trim()) throw new BadRequestException('A message bot needs reply text');
      data.replyText = dto.replyText.trim();
    }
    if (dto.templateId !== undefined && bot.botType === 'TEMPLATE') {
      data.templateId = await this.assertTemplate(organizationId, dto.templateId);
    }
    return this.prisma.keywordBot.update({ where: { id }, data });
  }

  async remove(organizationId: string, id: string) {
    const bot = await this.prisma.keywordBot.findFirst({ where: { id, organizationId } });
    if (!bot) throw new NotFoundException('Bot not found');
    await this.prisma.keywordBot.delete({ where: { id } });
    return { message: 'Bot deleted' };
  }

  private async assertTemplate(organizationId: string, templateId?: string) {
    if (!templateId) throw new BadRequestException('A template bot needs an approved template');
    const t = await this.prisma.whatsAppTemplate.findFirst({ where: { id: templateId, organizationId } });
    if (!t) throw new BadRequestException('Template not found in this workspace');
    if (t.status !== 'APPROVED') throw new BadRequestException(`Template status is ${t.status}; it must be APPROVED`);
    return t.id;
  }

  /** First active bot (lowest priority number wins) whose keywords match. */
  async findMatch(organizationId: string, text: string) {
    const bots = await this.prisma.keywordBot.findMany({
      where: { organizationId, isActive: true },
      orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
      include: { template: true },
    });
    return bots.find((b) => keywordMatches(text, (b.keywords as string[]) || [], b.matchType as MatchType)) || null;
  }

  async dryRun(organizationId: string, text: string) {
    const bot = await this.findMatch(organizationId, text);
    return bot
      ? { matched: true, botId: bot.id, name: bot.name, botType: bot.botType, replyText: bot.replyText, template: bot.template?.name ?? null }
      : { matched: false };
  }

  /** Called from the inbound pipeline. Returns true when a keyword bot replied. */
  async handleInbound(p: {
    organizationId: string;
    conversationId: string;
    contactPhone: string;
    contactName: string;
    messageBody: string;
    phoneNumberRecordId: string;
  }): Promise<boolean> {
    const bot = await this.findMatch(p.organizationId, p.messageBody);
    if (!bot) return false;

    let sent = false;
    if (bot.botType === 'MESSAGE' && bot.replyText) {
      sent = await this.messenger.sendText({
        organizationId: p.organizationId,
        conversationId: p.conversationId,
        phoneNumberRecordId: p.phoneNumberRecordId,
        to: p.contactPhone,
        text: bot.replyText,
        contactName: p.contactName,
        lastMessage: p.messageBody,
      });
    } else if (bot.botType === 'TEMPLATE' && bot.template) {
      sent = await this.messenger.sendTemplate({
        organizationId: p.organizationId,
        conversationId: p.conversationId,
        phoneNumberRecordId: p.phoneNumberRecordId,
        to: p.contactPhone,
        templateName: bot.template.name,
        language: bot.template.language,
      });
    }
    if (sent) {
      await this.prisma.keywordBot.update({ where: { id: bot.id }, data: { hitCount: { increment: 1 } } });
      this.logger.log(`Keyword bot "${bot.name}" replied to ${p.contactPhone}`);
    }
    return sent;
  }
}
