import { NextResponse } from 'next/server';
import { sendAttendeeProfileCodeEmail } from '@/lib/email';
import { attendeeTicketAuthConfigured } from '@/lib/attendee-ticket-auth';
import { normalizeProfileEmail, requestProfileOtp } from '@/lib/attendee-profile';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    return await requestAttendeeEmailCode(request);
  } catch (error) {
    console.error('POST /api/profile/attendee/request', error);
    return NextResponse.json({ error: 'Could not send the verification email. Try again.' }, { status: 500 });
  }
}

async function requestAttendeeEmailCode(request: Request) {
    if (!attendeeTicketAuthConfigured()) {
        return NextResponse.json(
            { error: 'Email verify is not configured. Set ORGANIZER_SESSION_SECRET and Supabase.' },
            { status: 503 }
        );
    }

    let body: { email?: string };
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
    }

    const email = normalizeProfileEmail(typeof body.email === 'string' ? body.email : '');
    if (!email) {
        return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    }

    const stored = await requestProfileOtp(email);
    if ('error' in stored) {
        return NextResponse.json({ error: stored.error }, { status: 503 });
    }

    const sent = await sendAttendeeProfileCodeEmail({ to: email, code: stored.code });
    if (!sent.ok && !sent.skipped) {
        return NextResponse.json({ error: sent.error || 'Could not send verification email.' }, { status: 502 });
    }

    return NextResponse.json({
        ok: true,
        email,
        emailSent: !!sent.ok && !sent.skipped,
        ...(sent.skipped ? { devCode: stored.code } : {}),
        message: sent.skipped
            ? 'Email delivery is not configured. Use the code returned for local testing.'
            : 'Check your inbox for a 6-digit code, then enter it here.',
    });
}
