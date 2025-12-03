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
exports.AvailabilityService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
const luxon_1 = require("luxon");
let AvailabilityService = class AvailabilityService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    parseBusinessHours() {
        const def = process.env.BUSINESS_HOURS || 'Mon-Fri 09:00-18:00;Sat 09:00-13:00';
        return def.split(';').map(x => x.trim());
    }
    isOpen(dt) {
        const hours = this.parseBusinessHours();
        const dow = dt.toFormat('ccc');
        const rule = hours.find(h => h.startsWith(dow));
        if (!rule)
            return false;
        const time = dt.toFormat('HH:mm');
        const range = rule.split(' ')[1];
        const [start, end] = range.split('-');
        return time >= start && time <= end;
    }
    async check(dateISO, service) {
        const tz = process.env.TIMEZONE || 'America/Sao_Paulo';
        const slotMin = parseInt(process.env.DEFAULT_SLOT_MINUTES || '30', 10);
        const parsed = luxon_1.DateTime.fromISO(dateISO, { zone: tz });
        if (!parsed.isValid) {
            throw new Error('invalid_date');
        }
        const start = parsed.startOf('day');
        const end = start.endOf('day');
        const existing = await this.prisma.appointment.findMany({
            where: { datetime: { gte: start.toJSDate(), lte: end.toJSDate() } },
            select: { datetime: true, durationMin: true },
        });
        const taken = new Set(existing.map(e => luxon_1.DateTime.fromJSDate(e.datetime).toISO()));
        const slots = [];
        let cursor = start.set({ hour: 8, minute: 0 });
        const until = end;
        while (cursor < until) {
            if (this.isOpen(cursor)) {
                const key = cursor.toISO();
                if (!taken.has(key)) {
                    slots.push(cursor.toFormat("yyyy-LL-dd'T'HH:mm"));
                }
            }
            cursor = cursor.plus({ minutes: slotMin });
        }
        return { ok: true, date: start.toISODate(), service: service || null, slots };
    }
};
exports.AvailabilityService = AvailabilityService;
exports.AvailabilityService = AvailabilityService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], AvailabilityService);
//# sourceMappingURL=availability.service.js.map