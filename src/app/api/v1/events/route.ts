import { NextResponse } from 'next/server';
import { gate } from '@/protocol';

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const events = await gate.events.list();
        return NextResponse.json({ events });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Failed to list events';
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
