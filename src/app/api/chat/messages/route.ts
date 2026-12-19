import { NextResponse } from 'next/server';
import {
    canViewThread,
    chatSetupError,
    getThread,
    hostOwnsEvent,
    listMessages,
    postMessage,
    type ChatSender,
    type ChatViewer,
} from '@/lib/event-chat';
import { getAttendeeSessionEmail } from '@/lib/attendee-session';
import { findEventByIdCaseInsensitive, getVerifiedOrganizerSession } from '@/lib/organizer-access';
import { verifyAdminCookieFromStore } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

async function resolveViewer(request: Request, threadId: string): Promise<
    | { ok: true; viewer: ChatViewer; sender: ChatSender; email?: string }
    | { ok: false; status: number; error: string }
> {
    const thread = await getThread(threadId);
    if (!thread) return { ok: false, status: 404, error: 'Chat not found.' };

    if (await verifyAdminCookieFromStore()) {
        if (!canViewThread(thread, 'platform')) {
            return { ok: false, status: 403, error: 'This chat is private until it is escalated.' };
        }
        return { ok: true, viewer: 'platform', sender: 'platform' };
    }

    const session = await getVerifiedOrganizerSession();
    if (session && thread.kind === 'host' && thread.eventId) {
        const event = await findEventByIdCaseInsensitive(thread.eventId);
        if (event && hostOwnsEvent(event, session)) {
            return { ok: true, viewer: 'host', sender: 'host' };
        }
    }

    const email = await getAttendeeSessionEmail();
    if (email && thread.attendeeEmail.toLowerCase() === email) {
        return { ok: true, viewer: 'attendee', sender: 'attendee', email };
    }

    return { ok: false, status: 403, error: 'You cannot open this chat.' };
}

export async function GET(request: Request) {
    try {
        const threadId = new URL(request.url).searchParams.get('threadId') || '';
        if (!threadId) return NextResponse.json({ error: 'threadId is required.' }, { status: 400 });
        const access = await resolveViewer(request, threadId);
        if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });
        const thread = await getThread(threadId);
        const messages = await listMessages(threadId);
        const event = thread?.eventId ? await findEventByIdCaseInsensitive(thread.eventId) : null;
        return NextResponse.json({
            thread,
            messages,
            viewer: access.viewer,
            attendeeName: thread?.attendeeName || thread?.attendeeEmail || 'Attendee',
            hostName: event?.organizerDisplayName || 'Host',
        });
    } catch (error) {
        const setup = chatSetupError(error);
        return NextResponse.json({ error: setup || 'Could not load messages.' }, { status: setup ? 503 : 500 });
    }
}

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const threadId = typeof body.threadId === 'string' ? body.threadId : '';
        const text = typeof body.body === 'string' ? body.body : '';
        if (!threadId) return NextResponse.json({ error: 'threadId is required.' }, { status: 400 });

        const access = await resolveViewer(request, threadId);
        if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });

        const thread = await getThread(threadId);
        if (!thread) return NextResponse.json({ error: 'Chat not found.' }, { status: 404 });
        if (access.sender === 'platform' && thread.kind === 'host' && thread.status !== 'escalated') {
            return NextResponse.json({ error: 'This chat is private until it is escalated.' }, { status: 403 });
        }

        const message = await postMessage({ threadId, senderRole: access.sender, body: text });
        return NextResponse.json({ message });
    } catch (error) {
        const setup = chatSetupError(error);
        const message = error instanceof Error ? error.message : 'Could not send the message.';
        return NextResponse.json({ error: setup || message }, { status: setup ? 503 : 400 });
    }
}
