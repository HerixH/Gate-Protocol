import { NextResponse } from 'next/server';
import { gate } from '@/protocol';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    const query = new URL(request.url).searchParams.get('q') ?? undefined;
    const result = await gate.ai.attendee.discover(query);
    return NextResponse.json(result);
}
