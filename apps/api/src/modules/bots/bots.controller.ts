import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { TenantContextGuard } from '../../common/guards/tenant-context.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermission } from '../../common/decorators/permissions.decorator';
import { CurrentTenant } from '../../common/decorators/current-tenant.decorator';
import { ITenantContext, PermissionAction, PermissionResource } from '@doot/shared';
import { KeywordBotsService, KeywordBotDto, BotType } from './keyword-bots.service';
import { WorkingHoursService } from './working-hours.service';

@ApiTags('Keyword Bots')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, TenantContextGuard, PermissionsGuard)
@Controller('bots')
export class BotsController {
  constructor(
    private readonly bots: KeywordBotsService,
    private readonly hours: WorkingHoursService,
  ) {}

  // ---- Keyword message bots & template bots ----
  @Get('keyword')
  @RequirePermission(PermissionResource.BOTS, PermissionAction.READ)
  @ApiOperation({ summary: 'List keyword bots (optionally ?type=MESSAGE|TEMPLATE)' })
  list(@CurrentTenant() t: ITenantContext, @Query('type') type?: BotType) {
    return this.bots.list(t.organizationId, type === 'MESSAGE' || type === 'TEMPLATE' ? type : undefined);
  }

  @Post('keyword')
  @RequirePermission(PermissionResource.BOTS, PermissionAction.CREATE)
  create(@CurrentTenant() t: ITenantContext, @Body() dto: KeywordBotDto) {
    return this.bots.create(t.organizationId, dto);
  }

  @Put('keyword/:id')
  @RequirePermission(PermissionResource.BOTS, PermissionAction.UPDATE)
  update(@CurrentTenant() t: ITenantContext, @Param('id') id: string, @Body() dto: Partial<KeywordBotDto>) {
    return this.bots.update(t.organizationId, id, dto);
  }

  @Delete('keyword/:id')
  @RequirePermission(PermissionResource.BOTS, PermissionAction.DELETE)
  remove(@CurrentTenant() t: ITenantContext, @Param('id') id: string) {
    return this.bots.remove(t.organizationId, id);
  }

  @Post('keyword/test')
  @RequirePermission(PermissionResource.BOTS, PermissionAction.READ)
  @ApiOperation({ summary: 'Dry-run: which bot would answer this message? (nothing is sent)' })
  test(@CurrentTenant() t: ITenantContext, @Body('text') text: string) {
    return this.bots.dryRun(t.organizationId, text || '');
  }

  // ---- Working hours ----
  @Get('working-hours')
  @RequirePermission(PermissionResource.BOTS, PermissionAction.READ)
  getHours(@CurrentTenant() t: ITenantContext) {
    return this.hours.get(t.organizationId);
  }

  @Put('working-hours')
  @RequirePermission(PermissionResource.BOTS, PermissionAction.UPDATE)
  saveHours(@CurrentTenant() t: ITenantContext, @Body() dto: any) {
    return this.hours.save(t.organizationId, dto);
  }
}
