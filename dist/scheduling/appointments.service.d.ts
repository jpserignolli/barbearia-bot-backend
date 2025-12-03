import { PrismaService } from '../prisma/prisma.service';
type BookArgs = {
    date: string;
    time: string;
    service: 'HAIRCUT' | 'BEARD' | 'COMBO';
    name?: string;
    phone: string;
    notes?: string;
};
export declare class AppointmentsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    book(args: BookArgs): Promise<{
        ok: boolean;
        id: string;
        datetime: any;
        service: "HAIRCUT" | "BEARD" | "COMBO";
        status: string;
        error?: undefined;
    } | {
        ok: boolean;
        error: string;
        id?: undefined;
        datetime?: undefined;
        service?: undefined;
        status?: undefined;
    }>;
}
export {};
