import { estimatedUsdcRevenue, getRemainingSeats } from '@/lib/organizer-stats';
import { isPaidRegistration } from '@/lib/event-payment';
import { getRegistrations } from '@/lib/registrations';
import { eventEngine } from '../event-engine';

/** Organizer AI — creation hints, pricing, and portfolio insights from live data. */
export const organizerAi = {
    async insights(organizerId?: string) {
        const [events, registrations] = await Promise.all([
            eventEngine.list(),
            getRegistrations().catch(() => []),
        ]);
        const mine = organizerId
            ? events.filter((event) => event.organizer.toLowerCase() === organizerId.toLowerCase())
            : events;

        const rows = mine.map((event) => {
            const regs = registrations.filter((row) => row.eventId?.toLowerCase() === event.id.toLowerCase());
            const paid = regs.filter((row) => isPaidRegistration(row.paymentStatus)).length;
            const remaining = getRemainingSeats(event);
            const price = event.ticketPriceUsdc ?? 0;
            const revenue = estimatedUsdcRevenue(price, paid);
            const hints: string[] = [];
            if (price <= 0) hints.push('Free event. Add a Stellar price if you want paid tickets.');
            if (remaining === 0) hints.push('Sold out. Raise capacity or open a second session.');
            else if (remaining != null && event.maxAttendees && remaining / event.maxAttendees < 0.15) {
                hints.push('Capacity is nearly full.');
            }
            if (price > 0 && !event.ticketAcceptStellar && !event.ticketAcceptStepay) {
                hints.push('Enable Stellar or Mobile money so guests can pay.');
            }
            if (!hints.length) hints.push('Event setup looks ready to publish.');
            return {
                eventId: event.id,
                name: event.name,
                registered: regs.length,
                paid,
                remaining,
                suggestedPriceUsdc: price > 0 ? price : null,
                estimatedRevenueUsdc: revenue,
                insights: hints,
            };
        });

        return {
            events: rows.length,
            estimatedRevenueUsdc: rows.reduce((sum, row) => sum + row.estimatedRevenueUsdc, 0),
            rows,
        };
    },
};
