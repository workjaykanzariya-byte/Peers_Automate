import { Controller, Get, Post, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { TenantContextGuard } from '../../common/guards/tenant-context.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermission } from '../../common/decorators/permissions.decorator';
import { CurrentTenant } from '../../common/decorators/current-tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { IAuthUser, ITenantContext, PermissionAction, PermissionResource } from '@doot/shared';
import { ApiTokensService, API_SCOPES } from './api-tokens.service';

@ApiTags('API Tokens')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, TenantContextGuard, PermissionsGuard)
@Controller('api-tokens')
export class ApiTokensController {
  constructor(private readonly svc: ApiTokensService) {}

  @Get()
  @RequirePermission(PermissionResource.API_TOKENS, PermissionAction.READ)
  async list(@CurrentTenant() t: ITenantContext) {
    return { scopes: API_SCOPES, tokens: await this.svc.list(t.organizationId) };
  }

  @Post()
  @RequirePermission(PermissionResource.API_TOKENS, PermissionAction.CREATE)
  @ApiOperation({ summary: 'Create an API token. The secret is shown once.' })
  create(
    @CurrentTenant() t: ITenantContext,
    @CurrentUser() u: IAuthUser,
    @Body() dto: { name: string; scopes?: string[]; expiresInDays?: number },
  ) {
    return this.svc.create(t.organizationId, u.id, dto);
  }

  @Delete(':id')
  @RequirePermission(PermissionResource.API_TOKENS, PermissionAction.DELETE)
  @ApiOperation({ summary: 'Revoke a token' })
  revoke(@CurrentTenant() t: ITenantContext, @Param('id') id: string) {
    return this.svc.revoke(t.organizationId, id);
  }
}
