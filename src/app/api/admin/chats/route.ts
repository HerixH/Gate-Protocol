import { NextResponse } from 'next/server';
import { verifyAdminCookieFromStore } from '@/lib/admin-auth';
import { chatSetupError, listThreadsForAdmin } from '@/lib/event-chat';

export const dynamic = 'force-dynamic';

export async function GET() {
    if (!(await verifyAdminCookieFromStore())) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    try {
        const threads = await listThreadsForAdmin();
        return NextResponse.json({ threads });
    } catch (error) {
        const setup = chatSetupError(error);
        return NextResponse.json({ error: setup || 'Could not load chats.' }, { status: setup ? 503 : 500 });
    }
}
