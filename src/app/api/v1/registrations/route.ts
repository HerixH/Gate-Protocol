import { POST as registerGuest } from '@/app/api/register/route';

export const dynamic = 'force-dynamic';

/** Public registration. Paid events must already have a verified tx hash in the body. */
export async function POST(request: Request) {
    return registerGuest(request);
}
