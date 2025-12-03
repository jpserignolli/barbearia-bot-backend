import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { GeminiModule } from './gemini/gemini.module'
import { SchedulingModule } from './scheduling/scheduling.module'
import { PrismaModule } from './prisma/prisma.module'
import { RedisModule } from './common/redis.module'

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    RedisModule,
    SchedulingModule,
    GeminiModule,
  ],
})
export class AppModule {}