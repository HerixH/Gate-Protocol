import { POST as verifyAttendance } from '@/app/api/verify/route';

export const dynamic = 'force-dynamic';

/** Public check-in mint. Call after POST /api/v1/attendance allows the guest. */
export async function POST(request: Request) {
    return verifyAttendance(request);
}
