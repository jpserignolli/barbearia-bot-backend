import { RedisService } from '../common/redis.service';
import { AvailabilityService } from '../scheduling/availability.service';
import { AppointmentsService } from '../scheduling/appointments.service';
export declare class GeminiService {
    private readonly redis;
    private readonly availability;
    private readonly appointments;
    constructor(redis: RedisService, availability: AvailabilityService, appointments: AppointmentsService);
    private tools;
    private systemInstruction;
    private historyKey;
    private getHistory;
    private setHistory;
    resetHistory(userId: string): Promise<void>;
    getHistoryByUser(userId: string): Promise<any>;
    processUserMessage(userId: string, text: string): Promise<string>;
}
