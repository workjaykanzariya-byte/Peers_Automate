import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

export interface CannedReplyDto {
  shortcut: string;
  title: string;
  body: string;
}

const normalizeShortcut = (s: string) => (s || '').trim().replace(/^\/+/, '').toLowerCase().replace(/[^a-z0-9_-]/g, '');

@Injectable()
export class CannedRepliesService {
  constructor(private readonly prisma: PrismaService) {}

  list(organizationId: string, search?: string) {
    return this.prisma.cannedReply.findMany({
      where: {
        organizationId,
        ...(search
          ? {
              OR: [
                { shortcut: { contains: search.replace(/^\//, ''), mode: 'insensitive' } },
                { title: { contains: search, mode: 'insensitive' } },
                { body: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { shortcut: 'asc' },
    });
  }

  async create(organizationId: string, userId: string, dto: CannedReplyDto) {
    const shortcut = normalizeShortcut(dto.shortcut);
    if (!shortcut) throw new BadRequestException('Shortcut may only contain letters, numbers, - and _');
    if (!dto.title?.trim() || !dto.body?.trim()) throw new BadRequestException('Title and message are required');
    const exists = await this.prisma.cannedReply.findUnique({
      where: { organizationId_shortcut: { organizationId, shortcut } },
    });
    if (exists) throw new ConflictException(`Shortcut "/${shortcut}" already exists`);
    return this.prisma.cannedReply.create({
      data: { organizationId, createdByUserId: userId, shortcut, title: dto.title.trim(), body: dto.body.trim() },
    });
  }

  async update(organizationId: string, id: string, dto: Partial<CannedReplyDto>) {
    const row = await this.prisma.cannedReply.findFirst({ where: { id, organizationId } });
    if (!row) throw new NotFoundException('Canned reply not found');
    let shortcut: string | undefined;
    if (dto.shortcut !== undefined) {
      shortcut = normalizeShortcut(dto.shortcut);
      if (!shortcut) throw new BadRequestException('Invalid shortcut');
      const clash = await this.prisma.cannedReply.findFirst({
        where: { organizationId, shortcut, NOT: { id } },
      });
      if (clash) throw new ConflictException(`Shortcut "/${shortcut}" already exists`);
    }
    return this.prisma.cannedReply.update({
      where: { id },
      data: { shortcut, title: dto.title?.trim() || undefined, body: dto.body?.trim() || undefined },
    });
  }

  async remove(organizationId: string, id: string) {
    const row = await this.prisma.cannedReply.findFirst({ where: { id, organizationId } });
    if (!row) throw new NotFoundException('Canned reply not found');
    await this.prisma.cannedReply.delete({ where: { id } });
    return { message: 'Canned reply deleted' };
  }
}
