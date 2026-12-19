import { getAttendeeSession } from './api';
import { readSession } from './session';

export async function readSignedInAttendee() {
    const session = await readSession();
    const verifiedEmail = await getAttendeeSession().catch(() => null);
    const email = (verifiedEmail || session?.email || '').trim().toLowerCase();
    return {
        email,
        name: session?.name || '',
        stellarAddress: session?.stellarAddress || '',
        signedIn: !!email,
        verified: !!verifiedEmail,
    };
}
