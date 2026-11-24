import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { EncryptionService } from '../../security/encryption.service';
import { MetaApiService } from '../meta/meta-api.service';
import { MessageDirection, MessageStatus, MessageType } from '@doot/shared';

/** Sends automated replies on behalf of a tenant and mirrors them into the inbox. */
@Injectable()
export class BotMessengerService {
  private readonly logger = new Logger(BotMessengerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
    private readonly metaApi: MetaApiService,
  ) {}

  private async resolve(phoneNumberRecordId: string) {
    const phone = await this.prisma.phoneNumber.findUnique({
      where: { id: phoneNumberRecordId },
      include: { metaIntegration: true, organization: true },
    });
    const enc = phone?.metaIntegration?.encryptedAccessToken;
    if (!phone || !enc) return null;
    let token = enc;
    if (enc.startsWith('v1:')) {
      try {
        token = this.encryption.decrypt(enc);
      } catch {
        token = enc;
      }
    }
    return { phone, token, companyName: phone.organization?.name || '' };
  }

  render(text: string, ctx: { name?: string; phone?: string; company?: string; last_message?: string }) {
    return text.replace(/\{\{\s*(name|phone|company|last_message)\s*\}\}/g, (_, k) => (ctx as any)[k] ?? '');
  }

  async sendText(p: {
    organizationId: string;
    conversationId: string;
    phoneNumberRecordId: string;
    to: string;
    text: string;
    contactName?: string;
    lastMessage?: string;
  }): Promise<boolean> {
    const r = await this.resolve(p.phoneNumberRecordId);
    if (!r) {
      this.logger.warn(`Bot reply skipped: no Meta credentials for phone ${p.phoneNumberRecordId}`);
      return false;
    }
    const body = this.render(p.text, {
      name: p.contactName,
      phone: p.to,
      company: r.companyName,
      last_message: p.lastMessage,
    });
    try {
      const res = await this.metaApi.sendTextMessage(r.phone.phoneNumberId, r.token, p.to, body);
      await this.persist(p.organizationId, p.conversationId, res?.messages?.[0]?.id, MessageType.TEXT, body);
      return true;
    } catch (err: any) {
      this.logger.error(`Bot text send failed: ${err.message}`);
      return false;
    }
  }

  async sendTemplate(p: {
    organizationId: string;
    conversationId: string;
    phoneNumberRecordId: string;
    to: string;
    templateName: string;
    language: string;
  }): Promise<boolean> {
    const r = await this.resolve(p.phoneNumberRecordId);
    if (!r) return false;
    try {
      const res = await this.metaApi.sendTemplateMessage(r.phone.phoneNumberId, r.token, p.to, p.templateName, p.language, []);
      await this.persist(
        p.organizationId,
        p.conversationId,
        res?.messages?.[0]?.id,
        MessageType.TEMPLATE,
        `[Template: ${p.templateName}]`,
      );
      return true;
    } catch (err: any) {
      this.logger.error(`Bot template send failed: ${err.message}`);
      return false;
    }
  }

  private async persist(
    organizationId: string,
    conversationId: string,
    metaMessageId: string | undefined,
    type: MessageType,
    body: string,
  ) {
    await this.prisma.message.create({
      data: {
        organizationId,
        conversationId,
        metaMessageId: metaMessageId || `wamid.bot_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        direction: MessageDirection.OUTBOUND,
        type,
        body,
        status: MessageStatus.SENT,
        sentAt: new Date(),
      },
    });
    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: new Date(), windowExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) },
    });
  }
}
