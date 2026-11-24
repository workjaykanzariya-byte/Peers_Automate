import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

const FIELD_TYPES = ['TEXT', 'NUMBER', 'DATE', 'BOOLEAN', 'SELECT'] as const;
type FieldType = (typeof FIELD_TYPES)[number];

export interface UpsertCustomFieldDto {
  key?: string;
  label: string;
  fieldType?: FieldType;
  options?: string[];
  isRequired?: boolean;
  sortOrder?: number;
}

/** Contact sources, contact statuses and custom field definitions (per tenant). */
@Injectable()
export class ContactMetaService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------------- Sources ----------------
  async listSources(organizationId: string) {
    const [sources, grouped] = await Promise.all([
      this.prisma.contactSource.findMany({ where: { organizationId }, orderBy: { name: 'asc' } }),
      this.prisma.contact.groupBy({
        by: ['leadSource'],
        where: { organizationId },
        _count: { _all: true },
      }),
    ]);
    const counts = new Map(grouped.map((g) => [g.leadSource, g._count._all]));
    return sources.map((s) => ({ ...s, contactCount: counts.get(s.name) ?? 0 }));
  }

  async createSource(organizationId: string, name: string, color?: string) {
    const clean = (name || '').trim();
    if (!clean) throw new BadRequestException('Source name is required');
    const exists = await this.prisma.contactSource.findUnique({
      where: { organizationId_name: { organizationId, name: clean } },
    });
    if (exists) throw new ConflictException(`Source "${clean}" already exists`);
    return this.prisma.contactSource.create({ data: { organizationId, name: clean, color: color || undefined } });
  }

  async updateSource(organizationId: string, id: string, data: { name?: string; color?: string }) {
    const src = await this.prisma.contactSource.findFirst({ where: { id, organizationId } });
    if (!src) throw new NotFoundException('Source not found');
    const name = data.name?.trim();
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.contactSource.update({
        where: { id },
        data: { name: name || undefined, color: data.color || undefined },
      });
      // Contacts store the source name, so keep them in step on rename.
      if (name && name !== src.name) {
        await tx.contact.updateMany({
          where: { organizationId, leadSource: src.name },
          data: { leadSource: name },
        });
      }
      return updated;
    });
  }

  async deleteSource(organizationId: string, id: string) {
    const src = await this.prisma.contactSource.findFirst({ where: { id, organizationId } });
    if (!src) throw new NotFoundException('Source not found');
    await this.prisma.contactSource.delete({ where: { id } });
    return { message: 'Source deleted' };
  }

  // ---------------- Statuses ----------------
  async listStatuses(organizationId: string) {
    const statuses = await this.prisma.contactStatusDef.findMany({
      where: { organizationId },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { contacts: true } } },
    });
    return statuses.map((s) => ({
      id: s.id,
      name: s.name,
      color: s.color,
      sortOrder: s.sortOrder,
      isDefault: s.isDefault,
      contactCount: s._count.contacts,
    }));
  }

  async createStatus(organizationId: string, data: { name: string; color?: string; sortOrder?: number; isDefault?: boolean }) {
    const name = (data.name || '').trim();
    if (!name) throw new BadRequestException('Status name is required');
    const exists = await this.prisma.contactStatusDef.findUnique({
      where: { organizationId_name: { organizationId, name } },
    });
    if (exists) throw new ConflictException(`Status "${name}" already exists`);
    return this.prisma.$transaction(async (tx) => {
      if (data.isDefault) {
        await tx.contactStatusDef.updateMany({ where: { organizationId }, data: { isDefault: false } });
      }
      return tx.contactStatusDef.create({
        data: {
          organizationId,
          name,
          color: data.color || undefined,
          sortOrder: data.sortOrder ?? 0,
          isDefault: !!data.isDefault,
        },
      });
    });
  }

  async updateStatus(
    organizationId: string,
    id: string,
    data: { name?: string; color?: string; sortOrder?: number; isDefault?: boolean },
  ) {
    const st = await this.prisma.contactStatusDef.findFirst({ where: { id, organizationId } });
    if (!st) throw new NotFoundException('Status not found');
    return this.prisma.$transaction(async (tx) => {
      if (data.isDefault) {
        await tx.contactStatusDef.updateMany({ where: { organizationId }, data: { isDefault: false } });
      }
      return tx.contactStatusDef.update({
        where: { id },
        data: {
          name: data.name?.trim() || undefined,
          color: data.color || undefined,
          sortOrder: data.sortOrder,
          isDefault: data.isDefault,
        },
      });
    });
  }

  async deleteStatus(organizationId: string, id: string) {
    const st = await this.prisma.contactStatusDef.findFirst({ where: { id, organizationId } });
    if (!st) throw new NotFoundException('Status not found');
    await this.prisma.contactStatusDef.delete({ where: { id } }); // contacts.status_id -> NULL
    return { message: 'Status deleted' };
  }

  // ---------------- Custom fields ----------------
  private toKey(label: string) {
    return label
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 60);
  }

  listCustomFields(organizationId: string) {
    return this.prisma.customFieldDefinition.findMany({
      where: { organizationId },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createCustomField(organizationId: string, dto: UpsertCustomFieldDto) {
    const label = (dto.label || '').trim();
    if (!label) throw new BadRequestException('Field label is required');
    const key = this.toKey(dto.key || label);
    if (!key) throw new BadRequestException('Could not derive a valid field key');
    const fieldType = dto.fieldType && FIELD_TYPES.includes(dto.fieldType) ? dto.fieldType : 'TEXT';
    if (fieldType === 'SELECT' && (!dto.options || dto.options.length === 0)) {
      throw new BadRequestException('SELECT fields need at least one option');
    }
    const exists = await this.prisma.customFieldDefinition.findUnique({
      where: { organizationId_key: { organizationId, key } },
    });
    if (exists) throw new ConflictException(`A field with key "${key}" already exists`);
    return this.prisma.customFieldDefinition.create({
      data: {
        organizationId,
        key,
        label,
        fieldType,
        options: fieldType === 'SELECT' ? dto.options : [],
        isRequired: !!dto.isRequired,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
  }

  async updateCustomField(organizationId: string, id: string, dto: Partial<UpsertCustomFieldDto>) {
    const f = await this.prisma.customFieldDefinition.findFirst({ where: { id, organizationId } });
    if (!f) throw new NotFoundException('Custom field not found');
    // `key` and `fieldType` are immutable: stored contact values are keyed by them.
    return this.prisma.customFieldDefinition.update({
      where: { id },
      data: {
        label: dto.label?.trim() || undefined,
        options: dto.options && f.fieldType === 'SELECT' ? dto.options : undefined,
        isRequired: dto.isRequired,
        sortOrder: dto.sortOrder,
      },
    });
  }

  async deleteCustomField(organizationId: string, id: string) {
    const f = await this.prisma.customFieldDefinition.findFirst({ where: { id, organizationId } });
    if (!f) throw new NotFoundException('Custom field not found');
    await this.prisma.customFieldDefinition.delete({ where: { id } });
    // Stored values on contacts are left in place (harmless, and recoverable if the field is recreated).
    return { message: 'Custom field deleted' };
  }

  /** Validates `customFields` input against the tenant's definitions. */
  async validateCustomValues(organizationId: string, values: Record<string, any> | undefined) {
    const defs = await this.listCustomFields(organizationId);
    const out: Record<string, any> = {};
    const errors: string[] = [];
    for (const d of defs) {
      const v = values?.[d.key];
      const empty = v === undefined || v === null || v === '';
      if (empty) {
        if (d.isRequired) errors.push(`"${d.label}" is required`);
        continue;
      }
      if (d.fieldType === 'NUMBER' && Number.isNaN(Number(v))) errors.push(`"${d.label}" must be a number`);
      else if (d.fieldType === 'DATE' && Number.isNaN(new Date(v).getTime())) errors.push(`"${d.label}" must be a date`);
      else if (d.fieldType === 'SELECT' && !((d.options as string[]) || []).includes(String(v)))
        errors.push(`"${d.label}" must be one of the configured options`);
      out[d.key] = d.fieldType === 'NUMBER' ? Number(v) : d.fieldType === 'BOOLEAN' ? v === true || v === 'true' : v;
    }
    if (errors.length) throw new BadRequestException(errors);
    return out;
  }
}
