import { NextResponse } from 'next/server';
import { getAttendeeSessionEmail } from '@/lib/attendee-session';

export const dynamic = 'force-dynamic';

export async function GET() {
    const email = await getAttendeeSessionEmail();
    if (!email) {
        return NextResponse.json({ authenticated: false, email: null });
    }
    return NextResponse.json({ authenticated: true, email });
}
