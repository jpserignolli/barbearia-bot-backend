"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppointmentsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
const luxon_1 = require("luxon");
let AppointmentsService = class AppointmentsService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async book(args) {
        const tz = process.env.TIMEZONE || 'America/Sao_Paulo';
        const slotMin = parseInt(process.env.DEFAULT_SLOT_MINUTES || '30', 10);
        const dt = luxon_1.DateTime.fromISO(`${args.date}T${args.time}`, { zone: tz });
        const customer = await this.prisma.customer.upsert({
            where: { phone: args.phone },
            update: { name: args.name || undefined },
            create: { phone: args.phone, name: args.name || 'Cliente' },
        });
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
            });
            return {
                ok: true,
                id: appt.id,
                datetime: dt.toFormat("dd/LL/yyyy HH:mm"),
                service: args.service,
                status: appt.status,
            };
        }
        catch (e) {
            if (e.code === 'P2002') {
                return { ok: false, error: 'Já existe um agendamento neste horário.' };
            }
            return { ok: false, error: 'Erro ao agendar.' };
        }
    }
};
exports.AppointmentsService = AppointmentsService;
exports.AppointmentsService = AppointmentsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], AppointmentsService);
//# sourceMappingURL=appointments.service.js.map