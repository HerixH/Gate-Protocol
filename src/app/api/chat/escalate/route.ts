import { NextResponse } from 'next/server';
import {
    chatSetupError,
    escalateThread,
    getThread,
    hostOwnsEvent,
} from '@/lib/event-chat';
import { getAttendeeSessionEmail } from '@/lib/attendee-session';
import { findEventByIdCaseInsensitive, getVerifiedOrganizerSession } from '@/lib/organizer-access';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const threadId = typeof body.threadId === 'string' ? body.threadId : '';
        if (!threadId) return NextResponse.json({ error: 'threadId is required.' }, { status: 400 });
        const thread = await getThread(threadId);
        if (!thread) return NextResponse.json({ error: 'Chat not found.' }, { status: 404 });
        if (thread.kind !== 'host') {
            return NextResponse.json({ error: 'Only event chats can be escalated.' }, { status: 400 });
        }

        const email = await getAttendeeSessionEmail();
        const session = await getVerifiedOrganizerSession();
        let allowed = !!(email && thread.attendeeEmail.toLowerCase() === email);
        if (!allowed && session && thread.eventId) {
            const event = await findEventByIdCaseInsensitive(thread.eventId);
            allowed = !!(event && hostOwnsEvent(event, session));
        }
        if (!allowed) {
            return NextResponse.json({ error: 'You cannot escalate this chat.' }, { status: 403 });
        }

        const updated = await escalateThread(threadId);
        return NextResponse.json({ thread: updated });
    } catch (error) {
        const setup = chatSetupError(error);
        return NextResponse.json({ error: setup || 'Could not escalate this chat.' }, { status: setup ? 503 : 500 });
    }
}
