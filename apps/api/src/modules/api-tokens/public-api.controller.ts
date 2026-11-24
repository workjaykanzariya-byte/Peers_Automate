import { Controller, Get, Post, Body, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiSecurity } from '@nestjs/swagger';
import { ApiTokenGuard, RequireScope } from './api-token.guard';
import { ContactsService } from '../contacts/contacts.service';
import { CreateContactDto, ContactQueryDto } from '../contacts/dto/contact.dto';
import { PrismaService } from '../../database/prisma.service';

/** Token-authenticated REST API for external systems (CRMs, forms, Zapier…). */
@ApiTags('Public REST API')
@ApiSecurity('api-token')
@UseGuards(ApiTokenGuard)
@Controller('public')
export class PublicApiController {
  constructor(
    private readonly contacts: ContactsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('me')
  me(@Req() req: any) {
    return { organizationId: req.apiToken.organizationId, organization: req.apiToken.organizationName, scopes: req.apiToken.scopes };
  }

  @Get('contacts')
  @RequireScope('contacts:read')
  @ApiOperation({ summary: 'List contacts (paginated)' })
  list(@Req() req: any, @Query() query: ContactQueryDto) {
    return this.contacts.listContacts(req.apiToken.organizationId, query);
  }

  @Post('contacts')
  @RequireScope('contacts:write')
  @ApiOperation({ summary: 'Create a contact (E.164 normalised, duplicate-safe)' })
  create(@Req() req: any, @Body() dto: CreateContactDto) {
    return this.contacts.createContact(req.apiToken.organizationId, dto);
  }

  @Get('templates')
  @RequireScope('templates:read')
  @ApiOperation({ summary: 'List approved WhatsApp templates' })
  templates(@Req() req: any) {
    return this.prisma.whatsAppTemplate.findMany({
      where: { organizationId: req.apiToken.organizationId, status: 'APPROVED' },
      select: { id: true, name: true, language: true, category: true },
      orderBy: { name: 'asc' },
    });
  }
}
