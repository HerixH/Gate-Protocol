import { NextResponse } from 'next/server';
import {
    canViewThread,
    chatSetupError,
    getThread,
    hostOwnsEvent,
    listAttendeeHostRecord,
} from '@/lib/event-chat';
import { getAttendeeSessionEmail } from '@/lib/attendee-session';
import { findEventByIdCaseInsensitive, getVerifiedOrganizerSession } from '@/lib/organizer-access';
import { verifyAdminCookieFromStore } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const url = new URL(request.url);
        const threadId = url.searchParams.get('threadId') || '';
        if (!threadId) return NextResponse.json({ error: 'threadId is required.' }, { status: 400 });

        const thread = await getThread(threadId);
        if (!thread) return NextResponse.json({ error: 'Chat not found.' }, { status: 404 });
        if (thread.kind !== 'host' || !thread.eventId) {
            return NextResponse.json({ error: 'This record is only for event chats.' }, { status: 400 });
        }

        const event = await findEventByIdCaseInsensitive(thread.eventId);
        if (!event) return NextResponse.json({ error: 'Event not found.' }, { status: 404 });

        let allowed = false;
        if (await verifyAdminCookieFromStore()) {
            allowed = canViewThread(thread, 'platform');
        }
        if (!allowed) {
            const session = await getVerifiedOrganizerSession();
            allowed = !!(session && hostOwnsEvent(event, session));
        }
        if (!allowed) {
            const email = await getAttendeeSessionEmail();
            allowed = !!(email && thread.attendeeEmail.toLowerCase() === email);
        }
        if (!allowed) {
            return NextResponse.json({ error: 'You cannot open this record.' }, { status: 403 });
        }

        const events = await listAttendeeHostRecord(thread.attendeeEmail, event.organizer);
        return NextResponse.json({
            attendeeName: thread.attendeeName || thread.attendeeEmail,
            attendeeEmail: thread.attendeeEmail,
            hostName: event.organizerDisplayName || 'Event owner',
            events,
        });
    } catch (error) {
        const setup = chatSetupError(error);
        return NextResponse.json({ error: setup || 'Could not load this record.' }, { status: setup ? 503 : 500 });
    }
}
