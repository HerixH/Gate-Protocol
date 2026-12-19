import { NextResponse } from 'next/server';
import { getAttendeeSessionEmail } from '@/lib/attendee-session';
import { listEventNotifications, markEventNotificationsRead } from '@/lib/event-notifications';

export const dynamic = 'force-dynamic';

export async function GET() {
    const email = await getAttendeeSessionEmail();
    if (!email) {
        return NextResponse.json({ authenticated: false, notifications: [], unread: 0 });
    }
    const notifications = await listEventNotifications(email);
    return NextResponse.json({
        authenticated: true,
        notifications,
        unread: notifications.filter((row) => !row.readAt).length,
    });
}

export async function PATCH() {
    const email = await getAttendeeSessionEmail();
    if (!email) {
        return NextResponse.json({ error: 'Verify your email to update notifications.' }, { status: 401 });
    }
    await markEventNotificationsRead(email);
    return NextResponse.json({ ok: true });
}
