import { NextResponse } from 'next/server';
import { gate } from '@/protocol';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    const organizer = new URL(request.url).searchParams.get('organizer') ?? undefined;
    const result = await gate.ai.organizer.insights(organizer);
    return NextResponse.json(result);
}
