import { NextResponse } from 'next/server';
import { getAttendeeSessionEmail } from '@/lib/attendee-session';

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const email = await getAttendeeSessionEmail();
        if (!email) {
            return NextResponse.json({ authenticated: false, email: null });
        }
        return NextResponse.json({ authenticated: true, email });
    } catch (error) {
        console.error('GET /api/attendee/session', error);
        return NextResponse.json({ authenticated: false, email: null, error: 'Could not read your session.' }, { status: 500 });
    }
}
