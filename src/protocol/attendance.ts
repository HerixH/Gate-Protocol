import { accessEngine } from './access-engine';
import { securityAi } from './ai/security';
import { sorobanContracts } from './soroban';

/** Attendance — check-in gate in front of /api/verify and the Soroban mint. */
export const attendance = {
    async previewCheckIn(input: { code?: string; wallet?: string; email?: string; eventId?: string }) {
        const security = await securityAi.assessCheckIn(input);
        const credential = input.eventId ? await accessEngine.credential(input.eventId, 'qr') : null;
        return {
            security,
            credential,
            soroban: sorobanContracts.status(),
            next: security.severity === 'allow' ? 'POST /api/verify' : null,
        };
    },
};
