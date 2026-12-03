import { NextResponse } from 'next/server';
import { gate } from '@/protocol';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
    const { id } = await context.params;
    const event = await gate.events.getById(id);
    if (!event) return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    const [ticket, registrations] = await Promise.all([
        gate.tickets.state(event.id),
        gate.tickets.registrations(event.id),
    ]);
    return NextResponse.json({ event, ticket, registrations });
}
