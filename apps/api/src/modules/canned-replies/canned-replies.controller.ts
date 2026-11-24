import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { TenantContextGuard } from '../../common/guards/tenant-context.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermission } from '../../common/decorators/permissions.decorator';
import { CurrentTenant } from '../../common/decorators/current-tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { IAuthUser, ITenantContext, PermissionAction, PermissionResource } from '@doot/shared';
import { CannedRepliesService, CannedReplyDto } from './canned-replies.service';

@ApiTags('Canned Replies')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, TenantContextGuard, PermissionsGuard)
@Controller('canned-replies')
export class CannedRepliesController {
  constructor(private readonly svc: CannedRepliesService) {}

  @Get()
  @RequirePermission(PermissionResource.CANNED_REPLIES, PermissionAction.READ)
  list(@CurrentTenant() t: ITenantContext, @Query('search') search?: string) {
    return this.svc.list(t.organizationId, search);
  }

  @Post()
  @RequirePermission(PermissionResource.CANNED_REPLIES, PermissionAction.CREATE)
  create(@CurrentTenant() t: ITenantContext, @CurrentUser() u: IAuthUser, @Body() dto: CannedReplyDto) {
    return this.svc.create(t.organizationId, u.id, dto);
  }

  @Put(':id')
  @RequirePermission(PermissionResource.CANNED_REPLIES, PermissionAction.UPDATE)
  update(@CurrentTenant() t: ITenantContext, @Param('id') id: string, @Body() dto: Partial<CannedReplyDto>) {
    return this.svc.update(t.organizationId, id, dto);
  }

  @Delete(':id')
  @RequirePermission(PermissionResource.CANNED_REPLIES, PermissionAction.DELETE)
  remove(@CurrentTenant() t: ITenantContext, @Param('id') id: string) {
    return this.svc.remove(t.organizationId, id);
  }
}
