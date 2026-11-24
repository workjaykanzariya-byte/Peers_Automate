import { Module, forwardRef } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { MetaModule } from '../meta/meta.module';
import { BotMessengerService } from './bot-messenger.service';
import { KeywordBotsService } from './keyword-bots.service';
import { WorkingHoursService } from './working-hours.service';
import { BotsController } from './bots.controller';

@Module({
  imports: [AuthModule, forwardRef(() => MetaModule)],
  controllers: [BotsController],
  providers: [BotMessengerService, KeywordBotsService, WorkingHoursService],
  exports: [KeywordBotsService, WorkingHoursService],
})
export class BotsModule {}
