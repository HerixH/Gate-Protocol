import { getAttendance, type AttendanceRecord } from '@/lib/codes';
import { COUNTRIES, guessCountryFromLocation } from '@/lib/countries';
import { getEvents, type Event } from '@/lib/events';
import { verifiedSessionOwnsEvent, type OrganizerSession } from '@/lib/organizer-auth';
import { getRegistrations, type Registration } from '@/lib/registrations';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type PromotionCommunity = {
    id: string;
    label: string;
    people: number;
};

export type PromotionCountry = {
    code: string;
    name: string;
    people: number;
};

function cleanEmail(value: string | null | undefined): string {
    return value?.trim().toLowerCase() ?? '';
}

function communityId(event: Event): string | null {
    if (!event.isVip) return null;
    const token = event.vipTokenAddress?.trim().toLowerCase();
    if (token && /^0x[a-f0-9]{40}$/.test(token)) return `token:${token}`;
    return `event:${event.id.toLowerCase()}`;
}

function communityLabel(events: Event[]): string {
    const token = events[0]?.vipTokenAddress?.trim();
    const names = events.map((event) => event.name).slice(0, 2).join(', ');
    const short = token && token.startsWith('0x') ? `${token.slice(0, 6)}…${token.slice(-4)}` : 'VIP';
    return names ? `${short} · ${names}` : short;
}

function emailForCheckIn(row: AttendanceRecord, registrations: Registration[]): string {
    const direct = cleanEmail(row.email);
    if (EMAIL_RE.test(direct)) return direct;
    const eventId = row.eventId?.toLowerCase() ?? '';
    const wallet = row.wallet?.trim().toLowerCase() ?? '';
    if (!eventId || !wallet) return '';
    const match = registrations.find(
        (registration) =>
            registration.eventId?.toLowerCase() === eventId &&
            (registration.wallet ?? '').trim().toLowerCase() === wallet &&
            EMAIL_RE.test(cleanEmail(registration.email)),
    );
    return cleanEmail(match?.email);
}

function emailsForEvents(
    eventIds: Set<string>,
    attendance: AttendanceRecord[],
    registrations: Registration[],
    already: Set<string>,
): { emails: string[]; verifiedWithoutEmail: number } {
    const emails = new Set<string>();
    let verifiedWithoutEmail = 0;
    for (const row of attendance) {
        const eventId = row.eventId?.toLowerCase() ?? '';
        if (!eventIds.has(eventId)) continue;
        const email = emailForCheckIn(row, registrations);
        if (!EMAIL_RE.test(email)) {
            verifiedWithoutEmail += 1;
            continue;
        }
        if (already.has(email)) continue;
        emails.add(email);
    }
    return { emails: [...emails], verifiedWithoutEmail };
}

async function loadPromotionData() {
    const [events, attendance, registrations] = await Promise.all([
        getEvents({ includeCancelled: true }),
        getAttendance(),
        getRegistrations(),
    ]);
    return { events, attendance, registrations };
}

/** Countries and VIP communities that already have people who attended or verified. */
export async function promotionChoices(): Promise<{ countries: PromotionCountry[]; communities: PromotionCommunity[] }> {
    const { events, attendance, registrations } = await loadPromotionData();
    const byCountry = new Map<string, Set<string>>();
    const byCommunity = new Map<string, { events: Event[]; ids: Set<string> }>();

    for (const event of events) {
        const code = guessCountryFromLocation(event.location || '');
        if (code) {
            const ids = byCountry.get(code) ?? new Set<string>();
            ids.add(event.id.toLowerCase());
            byCountry.set(code, ids);
        }
        const community = communityId(event);
        if (community) {
            const group = byCommunity.get(community) ?? { events: [], ids: new Set<string>() };
            group.events.push(event);
            group.ids.add(event.id.toLowerCase());
            byCommunity.set(community, group);
        }
    }

    const countries: PromotionCountry[] = [];
    for (const [code, ids] of byCountry) {
        const country = COUNTRIES.find((row) => row.code === code);
        const { emails } = emailsForEvents(ids, attendance, registrations, new Set());
        if (!emails.length || !country) continue;
        countries.push({ code, name: country.name, people: emails.length });
    }

    const communities: PromotionCommunity[] = [];
    for (const [id, group] of byCommunity) {
        const { emails } = emailsForEvents(group.ids, attendance, registrations, new Set());
        if (!emails.length) continue;
        communities.push({ id, label: communityLabel(group.events), people: emails.length });
    }

    countries.sort((a, b) => a.name.localeCompare(b.name));
    communities.sort((a, b) => a.label.localeCompare(b.label));
    return { countries, communities };
}

export async function promotionAudience(
    session: OrganizerSession,
    targetEventId: string,
    target: { country?: string; communityId?: string },
): Promise<{ event: Event | null; emails: string[]; verifiedWithoutEmail: number }> {
    const { events, attendance, registrations } = await loadPromotionData();
    const event = events.find((row) => row.id.toLowerCase() === targetEventId.trim().toLowerCase()) ?? null;
    if (!event || !verifiedSessionOwnsEvent(session, event.organizer)) {
        return { event: null, emails: [], verifiedWithoutEmail: 0 };
    }

    const country = target.country?.trim().toUpperCase() ?? '';
    const community = target.communityId?.trim().toLowerCase() ?? '';
    const ids = new Set<string>();
    for (const row of events) {
        if (row.id.toLowerCase() === event.id.toLowerCase()) continue;
        const inCountry = country ? guessCountryFromLocation(row.location || '') === country : true;
        const inCommunity = community ? communityId(row) === community : true;
        if (country && community) {
            if (inCountry && inCommunity) ids.add(row.id.toLowerCase());
        } else if (country && inCountry) {
            ids.add(row.id.toLowerCase());
        } else if (community && inCommunity) {
            ids.add(row.id.toLowerCase());
        }
    }

    const already = new Set(
        registrations
            .filter((row) => row.eventId?.toLowerCase() === event.id.toLowerCase())
            .map((row) => cleanEmail(row.email))
            .filter((email) => EMAIL_RE.test(email)),
    );
    const found = emailsForEvents(ids, attendance, registrations, already);
    return { event, ...found };
}
