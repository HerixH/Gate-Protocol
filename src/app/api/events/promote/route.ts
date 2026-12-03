import { NextResponse } from 'next/server';
import { promotionAudience, promotionChoices } from '@/lib/event-promotion';
import { sendEventPromotionEmail } from '@/lib/email';
import { findCountry } from '@/lib/countries';
import { getOrganizerSessionFromCookies } from '@/lib/organizer-auth';

export const dynamic = 'force-dynamic';

const SEND_CAP = 40;

/** Countries and VIP communities the host can promote into. */
export async function GET() {
    const session = await getOrganizerSessionFromCookies();
    if (!session) {
        return NextResponse.json(
            { error: 'Sign in as host first (email code or wallet signature).' },
            { status: 401 },
        );
    }
    const choices = await promotionChoices();
    return NextResponse.json(choices);
}

/** Email people who attended or verified anywhere, in the chosen country or VIP community. */
export async function POST(request: Request) {
    const session = await getOrganizerSessionFromCookies();
    if (!session) {
        return NextResponse.json(
            { error: 'Sign in as host first (email code or wallet signature).' },
            { status: 401 },
        );
    }

    const body = (await request.json().catch(() => ({}))) as {
        eventId?: string;
        country?: string;
        communityId?: string;
        message?: string;
    };
    const eventId = typeof body.eventId === 'string' ? body.eventId.trim() : '';
    const country = typeof body.country === 'string' ? body.country.trim().toUpperCase() : '';
    const communityId = typeof body.communityId === 'string' ? body.communityId.trim().toLowerCase() : '';
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 500) : '';
    if (!eventId) {
        return NextResponse.json({ error: 'Event ID is required' }, { status: 400 });
    }
    if (!country && !communityId) {
        return NextResponse.json({ error: 'Choose a country or a VIP community.' }, { status: 400 });
    }
    if (country && !findCountry(country)) {
        return NextResponse.json({ error: 'Unknown country.' }, { status: 400 });
    }

    const { event, emails, verifiedWithoutEmail } = await promotionAudience(session, eventId, {
        country: country || undefined,
        communityId: communityId || undefined,
    });
    if (!event) {
        return NextResponse.json({ error: 'Only the host of this event can promote it.' }, { status: 403 });
    }
    if (event.cancelledAt) {
        return NextResponse.json({ error: 'Cancelled events cannot be promoted.' }, { status: 400 });
    }
    if (!emails.length) {
        return NextResponse.json({
            ok: true,
            sent: 0,
            failed: 0,
            audience: 0,
            verifiedWithoutEmail,
            results: [],
            message:
                verifiedWithoutEmail > 0
                    ? `${verifiedWithoutEmail} people attended or verified, but none have an email on file.`
                    : 'No one who attended or verified matches that country or community.',
        });
    }

    const batch = emails.slice(0, SEND_CAP);
    const results: { email: string; ok: boolean; error?: string }[] = [];
    for (const to of batch) {
        const result = await sendEventPromotionEmail({ to, event, message });
        results.push({
            email: to,
            ok: result.ok,
            error: result.ok ? undefined : result.error || (result.skipped ? 'Email is not configured.' : 'Send failed.'),
        });
    }

    const sent = results.filter((row) => row.ok).length;
    const failed = results.length - sent;
    const waiting = emails.length - batch.length;
    return NextResponse.json({
        ok: failed === 0,
        sent,
        failed,
        audience: emails.length,
        verifiedWithoutEmail,
        results,
        message:
            sent > 0
                ? `Sent to ${sent} ${sent === 1 ? 'person' : 'people'} who attended or verified${waiting > 0 ? `. ${waiting} more can be sent next.` : '.'}`
                : results[0]?.error || 'Could not send promotion emails.',
    });
}
