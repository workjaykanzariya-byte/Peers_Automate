import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { TenantContextGuard } from '../../common/guards/tenant-context.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermission } from '../../common/decorators/permissions.decorator';
import { CurrentTenant } from '../../common/decorators/current-tenant.decorator';
import { ITenantContext, PermissionAction, PermissionResource, UserRole } from '@doot/shared';
import { RolesService } from './roles.service';

@ApiTags('Roles & Permissions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, TenantContextGuard, PermissionsGuard)
@Controller('roles')
export class RolesController {
  constructor(private readonly svc: RolesService) {}

  @Get()
  @RequirePermission(PermissionResource.ROLES, PermissionAction.READ)
  overview(@CurrentTenant() t: ITenantContext) {
    return this.svc.overview(t.organizationId);
  }

  @Post()
  @RequirePermission(PermissionResource.ROLES, PermissionAction.CREATE)
  create(@CurrentTenant() t: ITenantContext, @Body() dto: { name: string; description?: string; permissions: string[] }) {
    return this.svc.create(t.organizationId, dto);
  }

  @Put('members/:membershipId')
  @RequirePermission(PermissionResource.ROLES, PermissionAction.UPDATE)
  assign(
    @CurrentTenant() t: ITenantContext,
    @Param('membershipId') membershipId: string,
    @Body() dto: { role?: UserRole; customRoleId?: string | null; isActive?: boolean },
  ) {
    if (dto.isActive !== undefined && dto.role === undefined && dto.customRoleId === undefined) {
      return this.svc.setActive(t, membershipId, !!dto.isActive);
    }
    return this.svc.assign(t, membershipId, dto);
  }

  @Put(':id')
  @RequirePermission(PermissionResource.ROLES, PermissionAction.UPDATE)
  update(
    @CurrentTenant() t: ITenantContext,
    @Param('id') id: string,
    @Body() dto: { name?: string; description?: string; permissions?: string[] },
  ) {
    return this.svc.update(t.organizationId, id, dto);
  }

  @Delete(':id')
  @RequirePermission(PermissionResource.ROLES, PermissionAction.DELETE)
  remove(@CurrentTenant() t: ITenantContext, @Param('id') id: string) {
    return this.svc.remove(t.organizationId, id);
  }
}
