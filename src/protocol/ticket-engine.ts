import {
    eventAcceptsStepay,
    eventAcceptsStellar,
    eventAcceptsUsdc,
    isPaidRegistration,
} from '@/lib/event-payment';
import { getRegistrations } from '@/lib/registrations';
import { getRemainingSeats } from '@/lib/organizer-stats';
import { eventEngine } from './event-engine';
import type { PaymentRail, TicketLifecycle, TicketState } from './types';

function railsFor(event: {
    ticketPriceUsdc?: number;
    ticketAcceptStellar?: boolean;
    ticketAcceptStepay?: boolean;
    ticketAcceptUsdc?: boolean;
}): PaymentRail[] {
    const price = event.ticketPriceUsdc ?? 0;
    if (!(price > 0)) return ['free'];
    const rails: PaymentRail[] = [];
    if (eventAcceptsStellar(event)) rails.push('stellar');
    if (eventAcceptsStepay(event)) rails.push('stepay');
    if (eventAcceptsUsdc(event)) rails.push('usdc');
    return rails.length ? rails : ['stellar'];
}

function lifecycleFor(status: string | null | undefined, price: number): TicketLifecycle {
    if (!(price > 0)) return 'free';
    if (status === 'paid_stellar') return 'paid_stellar';
    if (status === 'paid_crypto' || isPaidRegistration(status)) return 'paid_crypto';
    if (status === 'pending_mobile') return 'pending';
    if (status === 'rejected_mobile') return 'rejected';
    return 'quoted';
}

/** Ticket engine — price, rails, and per-registration ticket state. */
export const ticketEngine = {
    async state(eventId: string): Promise<TicketState | null> {
        const event = await eventEngine.getById(eventId);
        if (!event) return null;
        const price = event.ticketPriceUsdc && event.ticketPriceUsdc > 0 ? event.ticketPriceUsdc : 0;
        return {
            eventId: event.id,
            lifecycle: price > 0 ? 'quoted' : 'free',
            priceUsdc: price,
            rails: railsFor(event),
            registered: event.registrationCount,
            remaining: getRemainingSeats(event),
        };
    },

    async registrations(eventId: string) {
        const event = await eventEngine.getById(eventId);
        if (!event) return [];
        const price = event.ticketPriceUsdc && event.ticketPriceUsdc > 0 ? event.ticketPriceUsdc : 0;
        const rows = await getRegistrations().catch(() => []);
        return rows
            .filter((row) => row.eventId?.toLowerCase() === event.id.toLowerCase())
            .map((row) => ({
                id: row.id,
                wallet: row.wallet,
                email: row.email,
                lifecycle: lifecycleFor(row.paymentStatus, price),
                paidAt: row.paidAt ?? null,
            }));
    },
};
