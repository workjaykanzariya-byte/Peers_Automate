import { Injectable, BadRequestException, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { ROLE_PERMISSIONS, PERMISSION_CATALOG, UserRole, ITenantContext } from '@doot/shared';

const ACTIONS = new Set(['create', 'read', 'update', 'delete', 'execute', '*']);

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  async overview(organizationId: string) {
    const custom = await this.prisma.customRole.findMany({
      where: { organizationId },
      orderBy: { name: 'asc' },
      include: { _count: { select: { memberships: true } } },
    });
    return {
      catalog: PERMISSION_CATALOG,
      systemRoles: Object.values(UserRole).map((r) => ({ key: r, permissions: ROLE_PERMISSIONS[r], isSystem: true })),
      customRoles: custom.map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description,
        permissions: c.permissions,
        memberCount: c._count.memberships,
      })),
    };
  }

  /** Accepts "resource:action", "resource:*" only; drops duplicates. Never accepts "*". */
  private cleanPermissions(input: unknown): string[] {
    if (!Array.isArray(input)) throw new BadRequestException('permissions must be an array');
    const out = new Set<string>();
    for (const p of input) {
      const [res, act] = String(p).split(':');
      if (!res || !act || !(res in PERMISSION_CATALOG) || !ACTIONS.has(act)) {
        throw new BadRequestException(`Unknown permission "${p}"`);
      }
      out.add(`${res}:${act}`);
    }
    return Array.from(out);
  }

  async create(organizationId: string, dto: { name: string; description?: string; permissions: string[] }) {
    const name = (dto.name || '').trim();
    if (!name) throw new BadRequestException('Role name is required');
    if ((Object.values(UserRole) as string[]).includes(name.toUpperCase())) {
      throw new ConflictException('That name is reserved for a built-in role');
    }
    const exists = await this.prisma.customRole.findUnique({ where: { organizationId_name: { organizationId, name } } });
    if (exists) throw new ConflictException(`Role "${name}" already exists`);
    return this.prisma.customRole.create({
      data: { organizationId, name, description: dto.description, permissions: this.cleanPermissions(dto.permissions) },
    });
  }

  async update(organizationId: string, id: string, dto: { name?: string; description?: string; permissions?: string[] }) {
    const role = await this.prisma.customRole.findFirst({ where: { id, organizationId } });
    if (!role) throw new NotFoundException('Role not found');
    return this.prisma.customRole.update({
      where: { id },
      data: {
        name: dto.name?.trim() || undefined,
        description: dto.description,
        permissions: dto.permissions ? this.cleanPermissions(dto.permissions) : undefined,
      },
    });
  }

  async remove(organizationId: string, id: string) {
    const role = await this.prisma.customRole.findFirst({ where: { id, organizationId } });
    if (!role) throw new NotFoundException('Role not found');
    // Members fall back to their built-in role (memberships.custom_role_id -> NULL).
    await this.prisma.customRole.delete({ where: { id } });
    return { message: 'Role deleted; affected members fall back to their built-in role' };
  }

  /** Change a member's built-in role and/or custom role. */
  async assign(
    tenant: ITenantContext,
    membershipId: string,
    dto: { role?: UserRole; customRoleId?: string | null },
  ) {
    const m = await this.prisma.membership.findFirst({ where: { id: membershipId, organizationId: tenant.organizationId } });
    if (!m) throw new NotFoundException('Team member not found');

    const callerIsOwner = tenant.role === UserRole.OWNER || tenant.user.isPlatformAdmin;
    if (m.role === UserRole.OWNER && !callerIsOwner) throw new ForbiddenException('Only an owner can change an owner');
    if (dto.role === UserRole.OWNER && !callerIsOwner) throw new ForbiddenException('Only an owner can grant the owner role');
    if (dto.role && !(Object.values(UserRole) as string[]).includes(dto.role)) throw new BadRequestException('Invalid role');

    if (m.role === UserRole.OWNER && dto.role && dto.role !== UserRole.OWNER) {
      const owners = await this.prisma.membership.count({
        where: { organizationId: tenant.organizationId, role: UserRole.OWNER, isActive: true },
      });
      if (owners <= 1) throw new BadRequestException('A workspace must keep at least one owner');
    }

    if (dto.customRoleId) {
      const cr = await this.prisma.customRole.findFirst({ where: { id: dto.customRoleId, organizationId: tenant.organizationId } });
      if (!cr) throw new BadRequestException('Custom role not found in this workspace');
    }

    return this.prisma.membership.update({
      where: { id: membershipId },
      data: {
        role: dto.role,
        customRoleId: dto.customRoleId === undefined ? undefined : dto.customRoleId,
      },
      select: { id: true, role: true, customRoleId: true },
    });
  }

  async setActive(tenant: ITenantContext, membershipId: string, isActive: boolean) {
    const m = await this.prisma.membership.findFirst({ where: { id: membershipId, organizationId: tenant.organizationId } });
    if (!m) throw new NotFoundException('Team member not found');
    if (m.userId === tenant.user.id) throw new BadRequestException('You cannot deactivate yourself');
    if (m.role === UserRole.OWNER && !isActive) {
      const owners = await this.prisma.membership.count({
        where: { organizationId: tenant.organizationId, role: UserRole.OWNER, isActive: true },
      });
      if (owners <= 1) throw new BadRequestException('A workspace must keep at least one active owner');
    }
    return this.prisma.membership.update({ where: { id: membershipId }, data: { isActive }, select: { id: true, isActive: true } });
  }
}
