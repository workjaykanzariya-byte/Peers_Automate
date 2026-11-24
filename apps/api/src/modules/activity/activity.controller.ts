import { Controller, Get, Query, Res, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Response } from 'express';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { TenantContextGuard } from '../../common/guards/tenant-context.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermission } from '../../common/decorators/permissions.decorator';
import { CurrentTenant } from '../../common/decorators/current-tenant.decorator';
import { AuditService, AuditQuery } from '../../common/audit/audit.service';
import { ITenantContext, PermissionAction, PermissionResource } from '@doot/shared';

@ApiTags('Activity Log')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, TenantContextGuard, PermissionsGuard)
@RequirePermission(PermissionResource.AUDIT_LOGS, PermissionAction.READ)
@Controller('activity-log')
export class ActivityController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @ApiOperation({ summary: 'Filterable, paginated activity log for the workspace' })
  list(@CurrentTenant() tenant: ITenantContext, @Query() q: AuditQuery) {
    return this.audit.list(tenant.organizationId, q);
  }

  @Get('export/csv')
  @ApiOperation({ summary: 'Export the (filtered) activity log as CSV' })
  async exportCsv(@CurrentTenant() tenant: ITenantContext, @Query() q: AuditQuery, @Res() res: Response) {
    const csv = await this.audit.exportCsv(tenant.organizationId, q);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="activity-log.csv"');
    return res.status(HttpStatus.OK).send(csv);
  }
}
