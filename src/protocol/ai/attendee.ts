import { eventEngine } from '../event-engine';
import { ticketEngine } from '../ticket-engine';

/** Attendee AI — discovery and purchase planning from open events. */
export const attendeeAi = {
    async discover(query?: string) {
        const needle = query?.trim().toLowerCase() ?? '';
        const events = await eventEngine.upcoming();
        const matched = needle
            ? events.filter((event) =>
                  [event.name, event.location, event.description].join(' ').toLowerCase().includes(needle),
              )
            : events;

        const recommendations = await Promise.all(
            matched.slice(0, 12).map(async (event) => {
                const ticket = await ticketEngine.state(event.id);
                const open = ticket?.remaining == null || ticket.remaining > 0;
                return {
                    eventId: event.id,
                    name: event.name,
                    date: event.date,
                    location: event.location,
                    priceUsdc: ticket?.priceUsdc ?? 0,
                    rails: ticket?.rails ?? ['free'],
                    plan: open
                        ? ticket && ticket.priceUsdc > 0
                            ? 'Pay with Freighter or Mobile money, then keep the QR for check-in.'
                            : 'Register free, then scan the event QR at the door.'
                        : 'Waitlist only — this event is at capacity.',
                };
            }),
        );

        return { query: needle || null, recommendations };
    },
};
