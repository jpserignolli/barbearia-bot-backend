import { Injectable } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { DateTime } from 'luxon'

@Injectable()
export class AvailabilityService {
  constructor(private readonly prisma: PrismaService) {}

  private parseBusinessHours() {
    const def = process.env.BUSINESS_HOURS || 'Mon-Fri 09:00-18:00;Sat 09:00-13:00'
    return def.split(';').map(x => x.trim())
  }

  private isOpen(dt: DateTime) {
    const hours = this.parseBusinessHours()
    const dow = dt.toFormat('ccc')
    const rule = hours.find(h => h.startsWith(dow))
    if (!rule) return false
    const time = dt.toFormat('HH:mm')
    const range = rule.split(' ')[1]
    const [start, end] = range.split('-')
    return time >= start && time <= end
  }

  async check(dateISO: string, service?: string) {
    const tz = process.env.TIMEZONE || 'America/Sao_Paulo'
    const slotMin = parseInt(process.env.DEFAULT_SLOT_MINUTES || '30', 10)
    const parsed = DateTime.fromISO(dateISO, { zone: tz })
    if (!parsed.isValid) {
      throw new Error('invalid_date')
    }
    const start = parsed.startOf('day')
    const end = start.endOf('day')
    const existing = await this.prisma.appointment.findMany({
      where: { datetime: { gte: start.toJSDate(), lte: end.toJSDate() } },
      select: { datetime: true, durationMin: true },
    })
    const taken = new Set(existing.map(e => DateTime.fromJSDate(e.datetime).toISO()))
    const slots: string[] = []
    let cursor = start.set({ hour: 8, minute: 0 })
    const until = end
    while (cursor < until) {
      if (this.isOpen(cursor)) {
        const key = cursor.toISO()
        if (!taken.has(key)) {
          slots.push(cursor.toFormat("yyyy-LL-dd'T'HH:mm"))
        }
      }
      cursor = cursor.plus({ minutes: slotMin })
    }
    return { ok: true, date: start.toISODate(), service: service || null, slots }
  }
}
