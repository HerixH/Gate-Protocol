import { NextResponse } from 'next/server';
import { gate } from '@/protocol';

export const dynamic = 'force-dynamic';

/** Third-party entry. Describes the live stack. */
export async function GET() {
    return NextResponse.json({
        name: 'GATE PROTOCOL',
        version: gate.version,
        layers: gate.layers,
        soroban: gate.soroban.status(),
        endpoints: {
            events: 'GET /api/v1/events',
            event: 'GET /api/v1/events/:id',
            discover: 'GET /api/v1/discover?q=',
            insights: 'GET /api/v1/insights',
            access: 'GET /api/v1/access?eventId=&medium=qr|nfc',
            attendance: 'POST /api/v1/attendance',
            verify: 'POST /api/v1/verify',
            payments: 'POST /api/v1/payments/verify',
            registrations: 'POST /api/v1/registrations',
        },
    });
}
