import { Injectable } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { DateTime } from 'luxon'
import { Prisma } from '@prisma/client'

type BookArgs = {
  date: string
  time: string
  service: 'HAIRCUT' | 'BEARD' | 'COMBO'
  name?: string
  phone: string
  notes?: string
}

@Injectable()
export class AppointmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async book(args: BookArgs) {
    const tz = process.env.TIMEZONE || 'America/Sao_Paulo'
    const slotMin = parseInt(process.env.DEFAULT_SLOT_MINUTES || '30', 10)
    const dt = DateTime.fromISO(`${args.date}T${args.time}`, { zone: tz })
    const customer = await this.prisma.customer.upsert({
      where: { phone: args.phone },
      update: { name: args.name || undefined },
      create: { phone: args.phone, name: args.name || 'Cliente' },
    })
    try {
      const appt = await this.prisma.appointment.create({
        data: {
          customerId: customer.id,
          service: args.service,
          datetime: dt.toJSDate(),
          durationMin: slotMin,
          status: 'CONFIRMED',
          notes: args.notes || null,
        },
      })
      return {
        ok: true,
        id: appt.id,
        datetime: dt.toFormat("dd/LL/yyyy HH:mm"),
        service: args.service,
        status: appt.status,
      }
    } catch (e) {
      if ((e as Prisma.PrismaClientKnownRequestError).code === 'P2002') {
        return { ok: false, error: 'Já existe um agendamento neste horário.' }
      }
      return { ok: false, error: 'Erro ao agendar.' }
    }
  }
}