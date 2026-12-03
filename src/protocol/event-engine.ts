import { eventDatabase } from './event-database';
import type { PublicEvent } from './types';

/** Event engine — create/list/lookup. Writes still go through /api/events. */
export const eventEngine = {
    list: (opts?: { includeCancelled?: boolean }) => eventDatabase.list(opts),
    getById: (eventId: string) => eventDatabase.getById(eventId),
    getByCode: (code: string) => eventDatabase.getByCode(code),
    async upcoming(): Promise<PublicEvent[]> {
        const now = Date.now();
        const events = await eventDatabase.list();
        return events.filter((event) => {
            const end = event.endDate ? new Date(event.endDate).getTime() : new Date(event.date).getTime();
            return Number.isFinite(end) && end >= now;
        });
    },
};
