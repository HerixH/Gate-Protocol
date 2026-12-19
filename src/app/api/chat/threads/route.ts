import { NextResponse } from 'next/server';
import {
    chatSetupError,
    listThreadsForAttendee,
    listThreadsForHost,
    openThread,
    type ChatKind,
} from '@/lib/event-chat';
import { getEvents } from '@/lib/events';
import { getAttendeeSessionEmail } from '@/lib/attendee-session';
import { getVerifiedOrganizerSession, serverOrganizerMatchesEvent } from '@/lib/organizer-access';
import { sessionToAuthParams } from '@/lib/organizer-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const url = new URL(request.url);
        const role = url.searchParams.get('role') || 'attendee';
        if (role === 'host') {
            const session = await getVerifiedOrganizerSession();
            if (!session) {
                return NextResponse.json({ error: 'Sign in as host first.' }, { status: 401 });
            }
            const auth = sessionToAuthParams(session);
            const events = await getEvents({ includeCancelled: true });
            const owned = events
                .filter((event) =>
                    serverOrganizerMatchesEvent(event.organizer, {
                        organizerWallet: auth.organizerWallet,
                        organizerEmail: auth.organizerEmail,
                    })
                )
                .map((event) => event.id);
            const threads = await listThreadsForHost(owned);
            return NextResponse.json({ threads });
        }

        const email = await getAttendeeSessionEmail();
        if (!email) {
            return NextResponse.json({ error: 'Verify your email to open chats.' }, { status: 401 });
        }
        const threads = await listThreadsForAttendee(email);
        return NextResponse.json({ threads });
    } catch (error) {
        const setup = chatSetupError(error);
        return NextResponse.json({ error: setup || 'Could not load chats.' }, { status: setup ? 503 : 500 });
    }
}

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const kind = body.kind === 'platform' ? 'platform' : 'host';
        const email = await getAttendeeSessionEmail();
        if (!email) {
            return NextResponse.json({ error: 'Verify your email to open chats.' }, { status: 401 });
        }
        const thread = await openThread({
            kind: kind as ChatKind,
            email,
            name: typeof body.name === 'string' ? body.name : '',
            eventId: typeof body.eventId === 'string' ? body.eventId : undefined,
        });
        return NextResponse.json({ thread });
    } catch (error) {
        const setup = chatSetupError(error);
        const message = error instanceof Error ? error.message : 'Could not open chat.';
        const status = setup ? 503 : message.includes('Register') ? 403 : 400;
        return NextResponse.json({ error: setup || message }, { status });
    }
}
