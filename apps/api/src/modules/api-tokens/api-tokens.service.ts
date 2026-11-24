import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../../database/prisma.service';

export const API_SCOPES = ['contacts:read', 'contacts:write', 'templates:read'] as const;
export const TOKEN_PREFIX = 'doot_';

export const hashToken = (raw: string) => crypto.createHash('sha256').update(raw).digest('hex');

@Injectable()
export class ApiTokensService {
  constructor(private readonly prisma: PrismaService) {}

  async list(organizationId: string) {
    const rows = await this.prisma.apiToken.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      include: { createdBy: { select: { firstName: true, lastName: true, email: true } } },
    });
    return rows.map((t) => ({
      id: t.id,
      name: t.name,
      tokenPrefix: t.tokenPrefix,
      scopes: t.scopes,
      lastUsedAt: t.lastUsedAt,
      expiresAt: t.expiresAt,
      revokedAt: t.revokedAt,
      createdAt: t.createdAt,
      createdBy: t.createdBy,
      status: t.revokedAt ? 'REVOKED' : t.expiresAt && t.expiresAt < new Date() ? 'EXPIRED' : 'ACTIVE',
    }));
  }

  /** Returns the plaintext token exactly once; only its SHA-256 hash is stored. */
  async create(
    organizationId: string,
    userId: string,
    dto: { name: string; scopes?: string[]; expiresInDays?: number },
  ) {
    const name = (dto.name || '').trim();
    if (!name) throw new BadRequestException('Token name is required');
    const scopes = (dto.scopes && dto.scopes.length ? dto.scopes : ['contacts:read']).filter((s) =>
      (API_SCOPES as readonly string[]).includes(s),
    );
    if (scopes.length === 0) throw new BadRequestException(`Scopes must be among: ${API_SCOPES.join(', ')}`);
    const days = dto.expiresInDays ? Math.min(3650, Math.max(1, Number(dto.expiresInDays))) : null;

    const raw = TOKEN_PREFIX + crypto.randomBytes(32).toString('base64url');
    const row = await this.prisma.apiToken.create({
      data: {
        organizationId,
        createdByUserId: userId,
        name,
        tokenPrefix: raw.slice(0, 12),
        tokenHash: hashToken(raw),
        scopes,
        expiresAt: days ? new Date(Date.now() + days * 86400000) : null,
      },
    });
    return { id: row.id, name: row.name, scopes, expiresAt: row.expiresAt, token: raw };
  }

  async revoke(organizationId: string, id: string) {
    const t = await this.prisma.apiToken.findFirst({ where: { id, organizationId } });
    if (!t) throw new NotFoundException('Token not found');
    if (t.revokedAt) return { message: 'Token already revoked' };
    await this.prisma.apiToken.update({ where: { id }, data: { revokedAt: new Date() } });
    return { message: 'Token revoked' };
  }

  /** Resolves a presented token to its organization, or null. */
  async authenticate(raw: string) {
    if (!raw || !raw.startsWith(TOKEN_PREFIX)) return null;
    const t = await this.prisma.apiToken.findUnique({
      where: { tokenHash: hashToken(raw) },
      include: { organization: { select: { id: true, name: true, status: true } } },
    });
    if (!t || t.revokedAt) return null;
    if (t.expiresAt && t.expiresAt < new Date()) return null;
    if (t.organization.status !== 'ACTIVE') return null;
    if (!t.lastUsedAt || Date.now() - t.lastUsedAt.getTime() > 60_000) {
      void this.prisma.apiToken.update({ where: { id: t.id }, data: { lastUsedAt: new Date() } }).catch(() => undefined);
    }
    return { tokenId: t.id, organizationId: t.organization.id, organizationName: t.organization.name, scopes: (t.scopes as string[]) || [] };
  }
}
