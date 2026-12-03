import { NextResponse } from 'next/server';
import { gate } from '@/protocol';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    const url = new URL(request.url);
    const eventId = url.searchParams.get('eventId') ?? '';
    const medium = url.searchParams.get('medium') === 'nfc' ? 'nfc' : 'qr';
    if (!eventId) return NextResponse.json({ error: 'eventId is required' }, { status: 400 });
    const credential = await gate.access.credential(eventId, medium);
    if (!credential) return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    return NextResponse.json(credential);
}
