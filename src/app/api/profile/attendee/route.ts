import { NextResponse } from 'next/server';
import { attendeeSessionMatches } from '@/lib/attendee-session';
import { getAttendeeProfile, normalizeProfileEmail, saveAttendeeProfile } from '@/lib/attendee-profile';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    const url = new URL(request.url);
    const wallet = url.searchParams.get('wallet');
    const email = url.searchParams.get('email');

    if (email) {
        const normalized = normalizeProfileEmail(email);
        if (!normalized || !(await attendeeSessionMatches(normalized))) {
            return NextResponse.json({ found: false, name: null, email: null, wallet: null }, { status: 401 });
        }
    }

    const profile = await getAttendeeProfile({ wallet, email });
    if (!profile) {
        return NextResponse.json({ found: false, name: null, email: null, wallet: wallet || null });
    }
    return NextResponse.json({ found: true, ...profile });
}

export async function POST(request: Request) {
    let body: { name?: string; email?: string; wallet?: string };
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
    }
    const email = normalizeProfileEmail(typeof body.email === 'string' ? body.email : '');
    if (!email) {
        return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    }
    if (!(await attendeeSessionMatches(email))) {
        return NextResponse.json({ error: 'Verify your email before saving this wallet.' }, { status: 401 });
    }
    const saved = await saveAttendeeProfile({
        name: typeof body.name === 'string' ? body.name : '',
        email,
        wallet: body.wallet === undefined ? undefined : body.wallet,
    });
    if ('error' in saved) {
        return NextResponse.json({ error: saved.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true, ...saved });
}
