import { verifyStellarUsdcPayment } from '@/lib/stellar-payment';
import { verifyUsdcTicketPayment } from '@/lib/usdc-payment';
import { ticketEngine } from './ticket-engine';
import type { PaymentRail } from './types';

export type PaymentCheck = {
    rail: PaymentRail;
    ok: boolean;
    message: string;
};

/** Payment engine — Stellar USDC and legacy Base USDC verification. */
export const paymentEngine = {
    async quote(eventId: string) {
        const state = await ticketEngine.state(eventId);
        if (!state) return null;
        return {
            eventId: state.eventId,
            amountUsdc: state.priceUsdc,
            rails: state.rails,
            asset: state.priceUsdc > 0 ? 'USDC' : 'FREE',
            network: 'stellar',
        };
    },

    async verify(input: {
        eventId: string;
        rail: Exclude<PaymentRail, 'free' | 'stepay'>;
        txHash: string;
    }): Promise<PaymentCheck> {
        const quote = await this.quote(input.eventId);
        if (!quote) return { rail: input.rail, ok: false, message: 'Event not found.' };
        if (quote.amountUsdc <= 0) return { rail: 'free', ok: true, message: 'Free ticket. No payment required.' };
        if (!quote.rails.includes(input.rail)) {
            return { rail: input.rail, ok: false, message: 'This event does not accept that rail.' };
        }

        if (input.rail === 'stellar') {
            const result = await verifyStellarUsdcPayment(input.txHash, quote.amountUsdc);
            return {
                rail: 'stellar',
                ok: result.ok === true,
                message: result.ok ? 'Stellar USDC payment verified.' : result.error ?? 'Stellar payment failed.',
            };
        }

        const treasury = (process.env.TREASURY_WALLET || process.env.NEXT_PUBLIC_TREASURY_ADDRESS || '').trim();
        const result = await verifyUsdcTicketPayment(input.txHash, quote.amountUsdc, treasury);
        return {
            rail: 'usdc',
            ok: result.ok === true,
            message: result.ok ? 'USDC payment verified.' : result.error ?? 'USDC payment failed.',
        };
    },
};
