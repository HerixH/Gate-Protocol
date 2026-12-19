import { getEventByCode, getEventById, getEvents, type Event } from '@/lib/events';
import { getRegistrations } from '@/lib/registrations';
import type { PublicEvent } from './types';

function toPublic(event: Event, registrationCount: number): PublicEvent {
    return {
        id: event.id,
        name: event.name,
        description: event.description,
        date: event.date,
        endDate: event.endDate,
        location: event.location,
        organizer: event.organizer,
        organizerDisplayName: event.organizerDisplayName,
        verificationCode: event.verificationCode,
        attendeeCount: event.attendeeCount,
        registrationCount,
        maxAttendees: event.maxAttendees,
        ticketPriceUsdc: event.ticketPriceUsdc,
        ticketAcceptStellar: event.ticketAcceptStellar,
        ticketAcceptStepay: event.ticketAcceptStepay,
        ticketAcceptUsdc: event.ticketAcceptUsdc,
        isBlockchain: event.isBlockchain !== false,
        bannerUrl: event.bannerUrl,
        isVip: event.isVip,
        vipTokenAddress: event.vipTokenAddress,
        cancelledAt: event.cancelledAt,
    };
}

/** Event database — persistence behind the event engine. */
export const eventDatabase = {
    async list(opts?: { includeCancelled?: boolean }): Promise<PublicEvent[]> {
        const [events, registrations] = await Promise.all([
            getEvents(opts),
            getRegistrations().catch(() => []),
        ]);
        return events
            .map((event) => {
                const registrationCount = registrations.filter(
                    (row) => row.eventId?.toLowerCase() === event.id.toLowerCase(),
                ).length;
                return toPublic(event, registrationCount);
            })
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    },

    async getById(eventId: string): Promise<PublicEvent | null> {
        const event = await getEventById(eventId);
        if (!event || event.cancelledAt) return null;
        const registrations = await getRegistrations().catch(() => []);
        const registrationCount = registrations.filter(
            (row) => row.eventId?.toLowerCase() === event.id.toLowerCase(),
        ).length;
        return toPublic(event, registrationCount);
    },

    async getByCode(code: string): Promise<PublicEvent | null> {
        const event = await getEventByCode(code.trim().toUpperCase());
        if (!event) return null;
        if (event.cancelledAt) return toPublic(event, 0);
        return this.getById(event.id);
    },
};
