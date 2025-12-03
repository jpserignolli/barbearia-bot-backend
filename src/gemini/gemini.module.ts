import { Module } from '@nestjs/common'
import { GeminiService } from './gemini.service'
import { SchedulingModule } from '../scheduling/scheduling.module'
import { RedisModule } from '../common/redis.module'
import { GeminiController } from './gemini.controller'

@Module({
  imports: [SchedulingModule, RedisModule],
  providers: [GeminiService],
  exports: [GeminiService],
  controllers: [GeminiController],
})
export class GeminiModule {}