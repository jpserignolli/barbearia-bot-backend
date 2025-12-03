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
exports.GeminiService = void 0;
const common_1 = require("@nestjs/common");
const redis_service_1 = require("../common/redis.service");
const availability_service_1 = require("../scheduling/availability.service");
const appointments_service_1 = require("../scheduling/appointments.service");
const zod_1 = require("zod");
const CheckAvailabilitySchema = zod_1.z.object({
    date: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    service: zod_1.z.enum(['HAIRCUT', 'BEARD', 'COMBO']).optional(),
});
const BookAppointmentSchema = zod_1.z.object({
    date: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    time: zod_1.z.string().regex(/^\d{2}:\d{2}$/),
    service: zod_1.z.enum(['HAIRCUT', 'BEARD', 'COMBO']),
    name: zod_1.z.string().optional(),
    phone: zod_1.z.string(),
    notes: zod_1.z.string().optional(),
});
let GeminiService = class GeminiService {
    redis;
    availability;
    appointments;
    constructor(redis, availability, appointments) {
        this.redis = redis;
        this.availability = availability;
        this.appointments = appointments;
    }
    tools() {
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
        ];
    }
    systemInstruction() {
        return [
            'Você é o atendente virtual de uma barbearia no WhatsApp.',
            'Coleta nome, serviço desejado, data e período, confirma horários e finaliza o agendamento.',
            'Fale de forma objetiva, educada e em português brasileiro.',
            'Sempre confirme o fuso horário: ' + (process.env.TIMEZONE || 'America/Sao_Paulo') + '.',
            'Se não houver horário exato, sugira próximos disponíveis.',
            'Nunca invente horários; use as ferramentas para consultar e reservar.',
        ].join(' ');
    }
    historyKey(userId) {
        return `gemini:history:${userId}`;
    }
    async getHistory(userId) {
        const raw = await this.redis.getClient().get(this.historyKey(userId));
        return raw ? JSON.parse(raw) : [];
    }
    async setHistory(userId, history) {
        await this.redis.getClient().set(this.historyKey(userId), JSON.stringify(history), 'EX', 60 * 60);
    }
    async resetHistory(userId) {
        await this.redis.getClient().del(this.historyKey(userId));
    }
    async getHistoryByUser(userId) {
        return await this.getHistory(userId);
    }
    async processUserMessage(userId, text) {
        const { GoogleGenerativeAI } = await import('@google/generative-ai');
        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({
            model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
            systemInstruction: this.systemInstruction(),
            tools: this.tools(),
        });
        const history = await this.getHistory(userId);
        const contents = [...history, { role: 'user', parts: [{ text }] }];
        const first = await model.generateContent({ contents });
        const fcalls = first.response.candidates?.[0]?.content?.parts?.filter((p) => p.functionCall) || [];
        if (fcalls.length === 0) {
            const reply = first.response.text();
            const newHistory = [...contents, { role: 'model', parts: [{ text: reply }] }];
            await this.setHistory(userId, newHistory);
            return reply;
        }
        let toolResponses = [];
        for (const part of fcalls) {
            const call = part.functionCall;
            const name = call?.name || '';
            const args = typeof call?.args === 'string' ? JSON.parse(call?.args || '{}') : call?.args || {};
            if (name === 'check_availability') {
                const parsed = CheckAvailabilitySchema.safeParse(args);
                if (!parsed.success) {
                    toolResponses.push({ name, response: { ok: false, error: 'invalid_args' } });
                    continue;
                }
                const r = await this.availability.check(parsed.data.date, parsed.data.service);
                toolResponses.push({ name, response: r });
            }
            else if (name === 'book_appointment') {
                const parsed = BookAppointmentSchema.safeParse(args);
                if (!parsed.success) {
                    toolResponses.push({ name, response: { ok: false, error: 'invalid_args' } });
                    continue;
                }
                const r = await this.appointments.book(parsed.data);
                toolResponses.push({ name, response: r });
            }
        }
        const toolParts = toolResponses.map(tr => ({
            functionResponse: {
                name: tr.name,
                response: tr.response,
            },
        }));
        const second = await model.generateContent({
            contents: [
                ...contents,
                { role: 'tool', parts: toolParts },
            ],
        });
        const finalText = second.response.text();
        const newHistory = [
            ...contents,
            { role: 'tool', parts: toolParts },
            { role: 'model', parts: [{ text: finalText }] },
        ];
        await this.setHistory(userId, newHistory);
        return finalText;
    }
};
exports.GeminiService = GeminiService;
exports.GeminiService = GeminiService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [redis_service_1.RedisService,
        availability_service_1.AvailabilityService,
        appointments_service_1.AppointmentsService])
], GeminiService);
//# sourceMappingURL=gemini.service.js.map