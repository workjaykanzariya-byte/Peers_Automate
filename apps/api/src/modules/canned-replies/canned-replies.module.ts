import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CannedRepliesService } from './canned-replies.service';
import { CannedRepliesController } from './canned-replies.controller';

@Module({
  imports: [AuthModule],
  controllers: [CannedRepliesController],
  providers: [CannedRepliesService],
  exports: [CannedRepliesService],
})
export class CannedRepliesModule {}
