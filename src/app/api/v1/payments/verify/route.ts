import { NextResponse } from 'next/server';
import { gate } from '@/protocol';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
    const body = (await request.json().catch(() => ({}))) as {
        eventId?: string;
        rail?: string;
        txHash?: string;
    };
    if (!body.eventId || !body.txHash) {
        return NextResponse.json({ error: 'eventId and txHash are required' }, { status: 400 });
    }
    if (body.rail !== 'stellar' && body.rail !== 'usdc') {
        return NextResponse.json({ error: 'rail must be stellar or usdc' }, { status: 400 });
    }

    const replay = await gate.ai.security.assessPaymentReplay(body.txHash);
    if (replay.severity === 'block') {
        return NextResponse.json({ ok: false, security: replay }, { status: 409 });
    }

    const result = await gate.payments.verify({
        eventId: body.eventId,
        rail: body.rail,
        txHash: body.txHash,
    });
    return NextResponse.json({ ...result, security: replay }, { status: result.ok ? 200 : 400 });
}
