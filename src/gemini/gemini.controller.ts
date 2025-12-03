import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common'
import { IsNotEmpty, IsString } from 'class-validator'
import { GeminiService } from './gemini.service'

class SendMessageDto {
  @IsString()
  @IsNotEmpty()
  userId: string

  @IsString()
  @IsNotEmpty()
  text: string
}

@Controller('gemini')
export class GeminiController {
  constructor(private readonly gemini: GeminiService) {}

  @Post('message')
  async sendMessage(@Body() dto: SendMessageDto) {
    const reply = await this.gemini.processUserMessage(dto.userId, dto.text)
    return { reply }
  }

  @Get('history/:userId')
  async getHistory(@Param('userId') userId: string) {
    const history = await this.gemini.getHistoryByUser(userId)
    return { history }
  }

  @Delete('history/:userId')
  async resetHistory(@Param('userId') userId: string) {
    await this.gemini.resetHistory(userId)
    return { ok: true }
  }
}