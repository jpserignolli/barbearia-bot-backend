import { PrismaService } from '../prisma/prisma.service';
export declare class AvailabilityService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    private parseBusinessHours;
    private isOpen;
    check(dateISO: string, service?: string): Promise<{
        ok: boolean;
        date: any;
        service: string | null;
        slots: string[];
    }>;
}
