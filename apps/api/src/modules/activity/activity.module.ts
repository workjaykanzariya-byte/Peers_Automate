import { Module } from '@nestjs/common';
import { ActivityController } from './activity.controller';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [ActivityController],
})
export class ActivityModule {}
