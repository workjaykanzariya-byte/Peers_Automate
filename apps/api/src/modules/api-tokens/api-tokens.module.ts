import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ContactsModule } from '../contacts/contacts.module';
import { ApiTokensService } from './api-tokens.service';
import { ApiTokenGuard } from './api-token.guard';
import { ApiTokensController } from './api-tokens.controller';
import { PublicApiController } from './public-api.controller';

@Module({
  imports: [AuthModule, ContactsModule],
  controllers: [ApiTokensController, PublicApiController],
  providers: [ApiTokensService, ApiTokenGuard],
  exports: [ApiTokensService],
})
export class ApiTokensModule {}
