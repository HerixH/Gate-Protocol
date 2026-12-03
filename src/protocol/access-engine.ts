import { eventEngine } from './event-engine';
import type { AccessCredential, AccessMedium } from './types';

/** Access engine — QR today, NFC uses the same credential payload. */
export const accessEngine = {
    async credential(eventId: string, medium: AccessMedium = 'qr'): Promise<AccessCredential | null> {
        const event = await eventEngine.getById(eventId);
        if (!event) return null;
        const code = event.verificationCode.trim().toUpperCase();
        return {
            eventId: event.id,
            medium,
            code,
            payload: `gate://check-in?event=${encodeURIComponent(event.id)}&code=${encodeURIComponent(code)}&medium=${medium}`,
        };
    },
};
