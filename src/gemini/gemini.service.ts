import { Injectable } from '@nestjs/common'
import { RedisService } from '../common/redis.service'
import { AvailabilityService } from '../scheduling/availability.service'
import { AppointmentsService } from '../scheduling/appointments.service'
import { z } from 'zod'

const CheckAvailabilitySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  service: z.enum(['HAIRCUT', 'BEARD', 'COMBO']).optional(),
})

const BookAppointmentSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  service: z.enum(['HAIRCUT', 'BEARD', 'COMBO']),
  name: z.string().optional(),
  phone: z.string(),
  notes: z.string().optional(),
})

@Injectable()
export class GeminiService {
  constructor(
    private readonly redis: RedisService,
    private readonly availability: AvailabilityService,
    private readonly appointments: AppointmentsService,
  ) {}

  private tools() {
    return [
      {
        functionDeclarations: [
          {
            name: 'check_availability',
            description: 'Checa horários disponíveis em uma data e serviço opcionais',
            parameters: {
              type: 'OBJECT',
              properties: {
                date: { type: 'STRING' },
                service: { type: 'STRING', enum: ['HAIRCUT', 'BEARD', 'COMBO'] },
              },
              required: ['date'],
            },
          },
          {
            name: 'book_appointment',
            description: 'Efetiva um agendamento',
            parameters: {
              type: 'OBJECT',
              properties: {
                date: { type: 'STRING' },
                time: { type: 'STRING' },
                service: { type: 'STRING', enum: ['HAIRCUT', 'BEARD', 'COMBO'] },
                name: { type: 'STRING' },
                phone: { type: 'STRING' },
                notes: { type: 'STRING' },
              },
              required: ['date', 'time', 'service', 'phone'],
            },
          },
        ],
      },
    ]
  }

  private systemInstruction(): string {
    return [
      'Você é o atendente virtual de uma barbearia no WhatsApp.',
      'Coleta nome, serviço desejado, data e período, confirma horários e finaliza o agendamento.',
      'Fale de forma objetiva, educada e em português brasileiro.',
      'Sempre confirme o fuso horário: ' + (process.env.TIMEZONE || 'America/Sao_Paulo') + '.',
      'Se não houver horário exato, sugira próximos disponíveis.',
      'Nunca invente horários; use as ferramentas para consultar e reservar.',
    ].join(' ')
  }

  private historyKey(userId: string) {
    return `gemini:history:${userId}`
  }

  private async getHistory(userId: string) {
    const raw = await this.redis.getClient().get(this.historyKey(userId))
    return raw ? JSON.parse(raw) : []
  }

  private async setHistory(userId: string, history: any) {
    await this.redis.getClient().set(this.historyKey(userId), JSON.stringify(history), 'EX', 60 * 60)
  }

  async resetHistory(userId: string) {
    await this.redis.getClient().del(this.historyKey(userId))
  }

  async getHistoryByUser(userId: string) {
    return await this.getHistory(userId)
  }

  async processUserMessage(userId: string, text: string): Promise<string> {
    const { GoogleGenerativeAI } = await import('@google/generative-ai')
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY as string)
    const model = genAI.getGenerativeModel({
      model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
      systemInstruction: this.systemInstruction(),
      tools: this.tools() as any,
    })

    const history = await this.getHistory(userId)
    const contents = [...history, { role: 'user', parts: [{ text }] }]
    const first = await model.generateContent({ contents })
    const fcalls = first.response.candidates?.[0]?.content?.parts?.filter((p: any) => p.functionCall) || []

    if (fcalls.length === 0) {
      const reply = first.response.text()
      const newHistory = [...contents, { role: 'model', parts: [{ text: reply }] }]
      await this.setHistory(userId, newHistory)
      return reply
    }

    let toolResponses: any[] = []
    for (const part of fcalls) {
      const call = part.functionCall
      const name: string = call?.name || ''
      const args = typeof call?.args === 'string' ? JSON.parse(call?.args || '{}') : call?.args || {}
      if (name === 'check_availability') {
        const parsed = CheckAvailabilitySchema.safeParse(args)
        if (!parsed.success) {
          toolResponses.push({ name, response: { ok: false, error: 'invalid_args' } })
          continue
        }
        const r = await this.availability.check(parsed.data.date, parsed.data.service)
        toolResponses.push({ name, response: r })
      } else if (name === 'book_appointment') {
        const parsed = BookAppointmentSchema.safeParse(args)
        if (!parsed.success) {
          toolResponses.push({ name, response: { ok: false, error: 'invalid_args' } })
          continue
        }
        const r = await this.appointments.book(parsed.data)
        toolResponses.push({ name, response: r })
      }
    }

    const toolParts = toolResponses.map(tr => ({
      functionResponse: {
        name: tr.name,
        response: tr.response,
      },
    }))

    const second = await model.generateContent({
      contents: [
        ...contents,
        { role: 'tool', parts: toolParts },
      ],
    })

    const finalText = second.response.text()
    const newHistory = [
      ...contents,
      { role: 'tool', parts: toolParts },
      { role: 'model', parts: [{ text: finalText }] },
    ]
    await this.setHistory(userId, newHistory)
    return finalText
  }
}