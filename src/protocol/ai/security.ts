import { peekCode } from '@/lib/codes';
import { isPaymentTxHashUsed, isRegistered, isRegisteredByEmail } from '@/lib/registrations';
import { eventEngine } from '../event-engine';
import type { SecurityFinding } from '../types';

/** Security AI — fraud, risk, and abuse checks before check-in or payment replay. */
export const securityAi = {
    async assessCheckIn(input: {
        code?: string;
        wallet?: string;
        email?: string;
    }): Promise<SecurityFinding> {
        const code = input.code?.trim().toUpperCase() ?? '';
        if (!code) {
            return { code: 'missing_code', severity: 'block', message: 'A verification code is required.' };
        }

        const [claim, event] = await Promise.all([peekCode(code), eventEngine.getByCode(code)]);
        if (!claim && !event) {
            return { code: 'unknown_code', severity: 'block', message: 'Unknown or already used code.' };
        }
        if (event?.cancelledAt) {
            return { code: 'cancelled', severity: 'block', message: 'This event is cancelled.' };
        }
        if (event) {
            const wallet = input.wallet?.trim();
            const email = input.email?.trim().toLowerCase();
            const emailMode = event.isBlockchain === false;
            if (emailMode) {
                if (!email) {
                    return {
                        code: 'unregistered',
                        severity: 'block',
                        message: 'Enter the email you used to register, or connect a wallet if you registered with one.',
                    };
                }
                if (!(await isRegisteredByEmail(event.id, email))) {
                    return {
                        code: 'unregistered',
                        severity: 'block',
                        message: 'Verification denied: register for this event with this email first.',
                    };
                }
            } else {
                const byWallet = wallet && wallet !== '0xDEV' ? await isRegistered(event.id, wallet) : false;
                const byEmail = email ? await isRegisteredByEmail(event.id, email) : false;
                if (!byWallet && !byEmail) {
                    return {
                        code: 'unregistered',
                        severity: 'block',
                        message: wallet && wallet !== '0xDEV'
                            ? 'Verification denied: register for this event with this wallet first.'
                            : 'Verification denied: connect the wallet you registered with, or register first.',
                    };
                }
            }
        }
        return { code: 'ok', severity: 'allow', message: 'Check-in passed security review.' };
    },

    async assessPaymentReplay(txHash: string): Promise<SecurityFinding> {
        const hash = txHash.trim();
        if (!hash) {
            return { code: 'ok', severity: 'review', message: 'No transaction hash to review.' };
        }
        if (await isPaymentTxHashUsed(hash)) {
            return {
                code: 'duplicate_payment',
                severity: 'block',
                message: 'This payment hash was already used for a ticket.',
            };
        }
        return { code: 'ok', severity: 'allow', message: 'Payment hash has not been reused.' };
    },
};
