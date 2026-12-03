import { NextResponse } from 'next/server';
import { gate } from '@/protocol';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
    const body = (await request.json().catch(() => ({}))) as {
        code?: string;
        wallet?: string;
        email?: string;
        eventId?: string;
    };
    const preview = await gate.attendance.previewCheckIn(body);
    const status = preview.security.severity === 'block' ? 403 : 200;
    return NextResponse.json(preview, { status });
}
