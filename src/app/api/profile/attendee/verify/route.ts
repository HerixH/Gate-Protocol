import { NextResponse } from 'next/server';
import { applyAttendeeSessionCookie } from '@/lib/attendee-session';
import { attendeeTicketAuthConfigured } from '@/lib/attendee-ticket-auth';
import {
    assertEmailWalletLock,
    consumeProfileOtp,
    getAttendeeProfile,
    normalizeProfileEmail,
    normalizeProfileWallet,
    saveAttendeeProfile,
    verifyProfileOtp,
} from '@/lib/attendee-profile';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    return await verifyAttendeeEmail(request);
  } catch (error) {
    console.error('POST /api/profile/attendee/verify', error);
    return NextResponse.json({ error: 'Could not verify that email. Try again.' }, { status: 500 });
  }
}

async function verifyAttendeeEmail(request: Request) {
    if (!attendeeTicketAuthConfigured()) {
        return NextResponse.json({ error: 'Email verify is not configured.' }, { status: 503 });
    }

    let body: { name?: string; email?: string; wallet?: string; code?: string };
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
    }

    const email = normalizeProfileEmail(typeof body.email === 'string' ? body.email : '');
    const code = typeof body.code === 'string' ? body.code.replace(/\D/g, '') : '';
    const walletRaw = typeof body.wallet === 'string' ? body.wallet.trim() : '';
    if (!email) {
        return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    }
    if (!/^\d{6}$/.test(code)) {
        return NextResponse.json({ error: 'Enter the 6-digit code from your email.' }, { status: 400 });
    }
    if (walletRaw && !normalizeProfileWallet(walletRaw)) {
        return NextResponse.json({ error: 'Enter a Stellar address that starts with G.' }, { status: 400 });
    }

    const existing = await getAttendeeProfile({ email });
    const name =
        (typeof body.name === 'string' ? body.name.trim() : '') ||
        existing?.name?.trim() ||
        email.split('@')[0];

    if (walletRaw) {
        const locked = await assertEmailWalletLock(email, walletRaw, { allowWalletChange: true });
        if ('error' in locked) {
            return NextResponse.json({ error: locked.error }, { status: 400 });
        }
    }

    const verified = await verifyProfileOtp(email, code, { consume: false });
    if (!verified.ok) {
        return NextResponse.json({ error: verified.error }, { status: 401 });
    }

    const saved = await saveAttendeeProfile(
        {
            name,
            email,
            wallet: walletRaw || undefined,
        },
        { allowWalletChange: true }
    );
    if ('error' in saved) {
        return NextResponse.json({ error: saved.error }, { status: 400 });
    }
    await consumeProfileOtp(email);
    const res = NextResponse.json({ ok: true, ...saved });
    applyAttendeeSessionCookie(res, email);
    return res;
}
