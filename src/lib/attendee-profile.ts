import fs from 'fs';
import path from 'path';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';
import { dbConsumeEmailOtp, dbStoreEmailOtp, dbVerifyEmailOtp } from '@/lib/organizer-session-db';

const STELLAR = /^G[A-Z0-9]{55}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type AttendeeProfile = {
    name: string;
    email: string;
    wallet: string | null;
};

export function normalizeProfileEmail(raw: string): string | null {
    const email = raw.trim().toLowerCase();
    return EMAIL_RE.test(email) ? email : null;
}

export function normalizeProfileWallet(raw: string | null | undefined): string | null {
    const wallet = (raw || '').trim().toUpperCase();
    return STELLAR.test(wallet) ? wallet : null;
}

export function profileOtpKey(email: string): string {
    return `profile:${email.trim().toLowerCase()}`;
}

function missingTable(message: string) {
    return /could not find the table/i.test(message) || /schema cache/i.test(message) || /relation .*attendee_profiles.* does not exist/i.test(message);
}

const FILE_STORE = path.join(process.cwd(), 'data', 'attendee-profiles.json');

function readFileProfiles(): AttendeeProfile[] {
    try {
        const parsed = JSON.parse(fs.readFileSync(FILE_STORE, 'utf8')) as { profiles?: AttendeeProfile[] };
        return Array.isArray(parsed.profiles) ? parsed.profiles : [];
    } catch {
        return [];
    }
}

function writeFileProfiles(profiles: AttendeeProfile[]) {
    try {
        fs.mkdirSync(path.dirname(FILE_STORE), { recursive: true });
        fs.writeFileSync(FILE_STORE, JSON.stringify({ profiles }, null, 2));
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.warn('[attendee-profile] local file store unavailable:', message);
    }
}

function fromFile(lookup: { wallet?: string | null; email?: string | null }): AttendeeProfile | null {
    const rows = readFileProfiles();
    const hit = lookup.wallet
        ? rows.find((row) => sameWallet(row.wallet, lookup.wallet))
        : rows.find((row) => row.email === lookup.email);
    if (!hit?.email) return null;
    return {
        name: hit.name || '',
        email: hit.email.trim().toLowerCase(),
        wallet: hit.wallet ? hit.wallet.trim().toUpperCase() : null,
    };
}

function saveFileProfile(profile: AttendeeProfile) {
    const rows = readFileProfiles().filter((row) => row.email !== profile.email);
    rows.push(profile);
    writeFileProfiles(rows);
}

async function fromRegistrations(lookup: { wallet?: string; email?: string }): Promise<AttendeeProfile | null> {
    if (!isSupabaseConfigured) return null;
    const db = getSupabase();
    let query = db.from('registrations').select('name, email, wallet, registered_at').order('registered_at', { ascending: false }).limit(1);
    if (lookup.wallet) query = query.ilike('wallet', lookup.wallet);
    else if (lookup.email) query = query.ilike('email', lookup.email);
    else return null;
    const { data } = await query.maybeSingle();
    const email = typeof data?.email === 'string' ? data.email.trim().toLowerCase() : '';
    if (!email) return null;
    return {
        name: typeof data?.name === 'string' ? data.name.trim() : '',
        email,
        wallet: typeof data?.wallet === 'string' ? data.wallet.trim() : lookup.wallet || null,
    };
}

export async function getAttendeeProfile(lookup: {
    wallet?: string | null;
    email?: string | null;
}): Promise<AttendeeProfile | null> {
    const wallet = normalizeProfileWallet(lookup.wallet);
    const email = lookup.email ? normalizeProfileEmail(lookup.email) : null;
    if (!wallet && !email) return null;

    if (isSupabaseConfigured) {
        const db = getSupabase();
        let query = db.from('attendee_profiles').select('name, email, wallet').limit(1);
        if (wallet) query = query.ilike('wallet', wallet);
        else if (email) query = query.ilike('email', email);
        const { data, error } = await query.maybeSingle();
        if (!error && data?.email) {
            return {
                name: typeof data.name === 'string' ? data.name.trim() : '',
                email: String(data.email).trim().toLowerCase(),
                wallet: typeof data.wallet === 'string' ? data.wallet.trim() : null,
            };
        }
        if (error && !missingTable(error.message)) {
            console.warn('[attendee-profile]', error.message);
        }
        if (!error || missingTable(error.message)) {
            const filed = fromFile({ wallet, email });
            if (filed) return filed;
        }
    } else {
        const filed = fromFile({ wallet, email });
        if (filed) return filed;
    }

    return fromRegistrations({ wallet: wallet || undefined, email: email || undefined });
}

function sameWallet(a?: string | null, b?: string | null) {
    const left = (a || '').trim().toUpperCase();
    const right = (b || '').trim().toUpperCase();
    if (!left || !right) return false;
    return left === right;
}

/** One email keeps one wallet. A different wallet needs the email code. */
export async function assertEmailWalletLock(
    email: string,
    wallet: string | null | undefined,
    opts?: { allowWalletChange?: boolean; required?: boolean }
): Promise<{ ok: true; wallet: string | null } | { error: string }> {
    const normalizedEmail = normalizeProfileEmail(email);
    if (!normalizedEmail) return { error: 'Enter a valid email address.' };
    const next = wallet ? normalizeProfileWallet(wallet) : null;
    if (wallet && !next) return { error: 'Enter a Stellar address that starts with G.' };
    if (!next && opts?.required) {
        return { error: 'Connect a Stellar wallet to register for this event.' };
    }

    const mine = await getAttendeeProfile({ email: normalizedEmail });
    if (next) {
        const owner = await getAttendeeProfile({ wallet: next });
        if (owner?.email && owner.email !== normalizedEmail) {
            return { error: 'This wallet is already locked to another email.' };
        }
        if (mine?.wallet && !sameWallet(mine.wallet, next) && !opts?.allowWalletChange) {
            return {
                error: 'This email is locked to another wallet. Enter the code sent to that email to change it.',
            };
        }
    }
    return { ok: true, wallet: next || mine?.wallet || null };
}

export async function saveAttendeeProfile(
    input: {
        name: string;
        email: string;
        wallet?: string | null;
    },
    opts?: { allowWalletChange?: boolean }
): Promise<AttendeeProfile | { error: string }> {
    const email = normalizeProfileEmail(input.email);
    const name = input.name.trim();
    if (!email) return { error: 'Enter a valid email address.' };
    if (!name) return { error: 'Enter your name.' };

    const locked = await assertEmailWalletLock(email, input.wallet, opts);
    if ('error' in locked) return locked;
    const existing = await getAttendeeProfile({ email });
    const wallet =
        input.wallet === undefined
            ? existing?.wallet || null
            : locked.wallet;
    if (!isSupabaseConfigured) {
        saveFileProfile({ name, email, wallet });
        return { name, email, wallet };
    }

    const db = getSupabase();
    const { error } = await db.from('attendee_profiles').upsert(
        {
            email,
            name,
            wallet,
            updated_at: new Date().toISOString(),
        },
        { onConflict: 'email' }
    );
    if (error) {
        if (missingTable(error.message)) {
            saveFileProfile({ name, email, wallet });
            if (wallet && existing?.wallet && !sameWallet(existing.wallet, wallet) && isSupabaseConfigured) {
                await db.from('registrations').update({ wallet: wallet.toLowerCase() }).ilike('email', email);
            }
            return { name, email, wallet };
        }
        if (/attendee_profiles_wallet_uidx|duplicate key/i.test(error.message)) {
            return { error: 'This wallet is already locked to another email.' };
        }
        return { error: error.message };
    }
    if (wallet && existing?.wallet && !sameWallet(existing.wallet, wallet)) {
        const { error: walletMoveError } = await db
            .from('registrations')
            .update({ wallet: wallet.toLowerCase() })
            .ilike('email', email);
        if (walletMoveError) {
            return { error: 'Could not move this email to the new wallet.' };
        }
    }
    return { name, email, wallet };
}

export async function requestProfileOtp(email: string) {
    return dbStoreEmailOtp(profileOtpKey(email));
}

export async function verifyProfileOtp(email: string, code: string, opts?: { consume?: boolean }) {
    return dbVerifyEmailOtp(profileOtpKey(email), code, opts);
}

export async function consumeProfileOtp(email: string) {
    await dbConsumeEmailOtp(profileOtpKey(email));
}
