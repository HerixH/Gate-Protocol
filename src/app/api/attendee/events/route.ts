import { NextResponse } from 'next/server';
import { getAttendeeSessionEmail } from '@/lib/attendee-session';
import { listAttendeeEvents } from '@/lib/event-chat';

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const email = await getAttendeeSessionEmail();
        if (!email) {
            return NextResponse.json({ error: 'Verify your email to open your events.' }, { status: 401 });
        }
        const events = await listAttendeeEvents(email);
        return NextResponse.json(
            { events, email },
            { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
        );
    } catch (error) {
        console.error('GET /api/attendee/events', error);
        return NextResponse.json({ error: 'Could not load your events.' }, { status: 500 });
    }
}
