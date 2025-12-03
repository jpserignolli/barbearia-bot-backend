import { GeminiService } from './gemini.service';
declare class SendMessageDto {
    userId: string;
    text: string;
}
export declare class GeminiController {
    private readonly gemini;
    constructor(gemini: GeminiService);
    sendMessage(dto: SendMessageDto): Promise<{
        reply: string;
    }>;
    getHistory(userId: string): Promise<{
        history: any;
    }>;
    resetHistory(userId: string): Promise<{
        ok: boolean;
    }>;
}
export {};
