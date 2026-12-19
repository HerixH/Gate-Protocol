import { createHmac, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';
import { TICKET_COOKIE, verifyTicketAccessToken } from '@/lib/attendee-ticket-auth';

export const ATTENDEE_SESSION_COOKIE = 'gatefy_attendee';
const SESSION_TTL_SEC = 60 * 60 * 24 * 14;

function signingKey(): string {
    return (
        process.env.ORGANIZER_SESSION_SECRET?.trim() ||
        process.env.ADMIN_SESSION_SECRET?.trim() ||
        process.env.ADMIN_DASHBOARD_PASSWORD?.trim() ||
        ''
    );
}

export function attendeeSessionConfigured(): boolean {
    return !!signingKey();
}

function b64url(buf: Buffer | string): string {
    const b = typeof buf === 'string' ? Buffer.from(buf, 'utf8') : buf;
    return b.toString('base64url');
}

function fromB64url(s: string): Buffer {
    return Buffer.from(s, 'base64url');
}

export function signAttendeeSession(email: string): string {
    const key = signingKey();
    if (!key) throw new Error('Attendee session is not configured.');
    const payload = JSON.stringify({
        email: email.trim().toLowerCase(),
        exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SEC,
    });
    const body = b64url(payload);
    const sig = createHmac('sha256', key).update(body).digest('base64url');
    return `${body}.${sig}`;
}

export function verifyAttendeeSessionToken(token: string | undefined): string | null {
    const key = signingKey();
    if (!key || !token) return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [body, sig] = parts;
    const expected = createHmac('sha256', key).update(body).digest('base64url');
    try {
        if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
            return null;
        }
    } catch {
        return null;
    }
    try {
        const data = JSON.parse(fromB64url(body).toString('utf8')) as { email?: string; exp?: number };
        if (!data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
        const email = (data.email || '').trim().toLowerCase();
        return email.includes('@') ? email : null;
    } catch {
        return null;
    }
}

export function attendeeSessionCookieOptions(maxAgeSec = SESSION_TTL_SEC) {
    const localHttp = process.env.NODE_ENV !== 'production';
    return {
        httpOnly: true,
        secure: !localHttp,
        sameSite: (localHttp ? 'lax' : 'none') as 'lax' | 'none',
        path: '/',
        maxAge: maxAgeSec,
    };
}

export function applyAttendeeSessionCookie(
    res: { cookies: { set: (name: string, value: string, options: ReturnType<typeof attendeeSessionCookieOptions>) => void } },
    email: string
) {
    if (!attendeeSessionConfigured()) return;
    res.cookies.set(ATTENDEE_SESSION_COOKIE, signAttendeeSession(email), attendeeSessionCookieOptions());
}

export async function getAttendeeSessionEmail(): Promise<string | null> {
    const store = await cookies();
    return verifyAttendeeSessionToken(store.get(ATTENDEE_SESSION_COOKIE)?.value);
}

export async function attendeeSessionMatches(email: string): Promise<boolean> {
    const session = await getAttendeeSessionEmail();
    return !!session && session === email.trim().toLowerCase();
}

export async function ticketCookieMatches(eventId: string, email: string): Promise<boolean> {
    const store = await cookies();
    return verifyTicketAccessToken(store.get(TICKET_COOKIE)?.value, eventId, email);
}

export async function canReadAttendeeEmail(email: string, eventId?: string): Promise<boolean> {
    if (await attendeeSessionMatches(email)) return true;
    if (eventId) return ticketCookieMatches(eventId, email);
    return false;
}
