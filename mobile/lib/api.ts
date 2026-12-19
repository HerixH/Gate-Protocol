import Constants from 'expo-constants';
import { Platform } from 'react-native';

const extra = Constants.expoConfig?.extra as { apiUrl?: string } | undefined;

/** Phone talks to production. The laptop browser talks to the local Next server. */
export const API_URL = (
    process.env.EXPO_PUBLIC_API_URL ||
    (Platform.OS === 'web' ? 'http://localhost:3000' : extra?.apiUrl) ||
    'https://gatefy.vercel.app'
).replace(/\/$/, '');

export type PublicEvent = {
    id: string;
    name: string;
    description: string;
    date: string;
    endDate?: string;
    location: string;
    organizerDisplayName?: string;
    verificationCode: string;
    attendeeCount: number;
    registrationCount: number;
    maxAttendees?: number;
    ticketPriceUsdc?: number;
    ticketAcceptStellar?: boolean;
    ticketAcceptStepay?: boolean;
    isBlockchain?: boolean;
    bannerUrl?: string;
    isVip?: boolean;
    vipTokenAddress?: string;
    cancelledAt?: string;
};

export type AppConfig = {
    stepayEnabled: boolean;
    stellarNetwork: string;
    stellarTreasury: string;
    walletConnectProjectId?: string;
};

export type Registration = {
    registered: boolean;
    email: string | null;
    name: string | null;
    wallet: string | null;
    paymentStatus: string | null;
    paymentTxHash?: string | null;
    paymentReference?: string | null;
    paymentExplorerUrl?: string | null;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${API_URL}${path}`, {
        ...init,
        credentials: 'include',
        headers: {
            Accept: 'application/json',
            ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
            ...(init?.headers || {}),
        },
    });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) {
        if (res.status === 404) {
            throw new Error(data.error || 'This server does not have that feature yet.');
        }
        throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
}

export function listEvents() {
    return request<{ events: PublicEvent[] }>('/api/v1/events');
}

export function getEvent(id: string) {
    return request<{ event: PublicEvent }>(`/api/v1/events/${encodeURIComponent(id)}`);
}

export function getConfig() {
    return request<AppConfig>('/api/app-config');
}

export function getRegistration(eventId: string, email: string) {
    const q = new URLSearchParams({ eventId, email });
    return request<Registration>(`/api/register?${q.toString()}`);
}

export function registerTicket(body: {
    eventId: string;
    email: string;
    name: string;
    wallet?: string;
    paymentTxHash?: string;
    paymentRail?: 'stellar';
}) {
    return request<{
        success: boolean;
        registered: boolean;
        paymentTxHash?: string | null;
        receiptSent?: boolean;
        confirmationSent?: boolean;
    }>('/api/register', {
        method: 'POST',
        body: JSON.stringify(body),
    });
}

export function startMobileMoneyCheckout(body: {
    eventId: string;
    email: string;
    name: string;
    wallet?: string;
}) {
    return request<{ checkoutUrl: string }>('/api/payments/stepay/checkout', {
        method: 'POST',
        body: JSON.stringify(body),
    });
}

export function requestTicketCode(eventId: string, email: string) {
    return request<{ message: string; devCode?: string }>('/api/register/claim/request', {
        method: 'POST',
        body: JSON.stringify({ eventId, email }),
    });
}

export function verifyTicketCode(eventId: string, email: string, code: string) {
    return request<{ name: string | null; email: string }>('/api/register/claim/verify', {
        method: 'POST',
        body: JSON.stringify({ eventId, email, code }),
    });
}

export function checkIn(body: { code: string; email: string; eventId?: string; stellarAddress?: string }) {
    return request<{ security?: { message?: string } }>('/api/v1/attendance', {
        method: 'POST',
        body: JSON.stringify(body),
    });
}

export type CheckInResult = {
    success?: boolean;
    message?: string;
    paymentTxHash?: string | null;
    mint?: {
        ok?: boolean;
        txHash?: string;
        explorerUrl?: string;
        baseTxHash?: string;
        baseExplorerUrl?: string;
        error?: string;
    };
};

export function verifyAttendance(body: {
    code: string;
    email: string;
    stellarAddress?: string;
}) {
    return request<CheckInResult>('/api/verify', {
        method: 'POST',
        body: JSON.stringify(body),
    });
}

export type VerifiedMint = {
    verified: boolean;
    minted: boolean;
    mint?: {
        status?: string | null;
        chain?: string | null;
        txHash?: string | null;
        tokenId?: string | null;
        error?: string | null;
        explorerUrl?: string | null;
        baseTxHash?: string | null;
        baseExplorerUrl?: string | null;
        minted?: boolean;
    } | null;
};

export function getVerifiedAttendance(eventId: string, email: string) {
    const q = new URLSearchParams({ eventId, email });
    return request<VerifiedMint>(`/api/events/verified?${q.toString()}`);
}

export function mintAttendance(body: {
    eventId: string;
    email: string;
    stellarAddress?: string;
}) {
    return request<{
        ok?: boolean;
        alreadyMinted?: boolean;
        chain?: string;
        txHash?: string;
        tokenId?: string;
        explorerUrl?: string;
        baseTxHash?: string;
        baseExplorerUrl?: string;
        error?: string;
        status?: string;
    }>('/api/attendance/mint', {
        method: 'POST',
        body: JSON.stringify(body),
    });
}

export type DiscoverItem = {
    eventId: string;
    name: string;
    date: string;
    location: string;
    priceUsdc: number;
    plan: string;
};

export function discover(query: string) {
    const q = new URLSearchParams();
    if (query.trim()) q.set('q', query.trim());
    return request<{ recommendations: DiscoverItem[] }>(`/api/v1/discover?${q.toString()}`);
}

export type HostSession = {
    authenticated: boolean;
    email: string | null;
    wallet: string | null;
};

export function hostSession() {
    return request<HostSession>('/api/organizer/auth/session');
}

export function requestHostCode(email: string) {
    return request<{ message?: string }>('/api/organizer/auth/email/request', {
        method: 'POST',
        body: JSON.stringify({ email }),
    });
}

export function verifyHostCode(email: string, code: string) {
    return request<{ ok?: boolean }>('/api/organizer/auth/email/verify', {
        method: 'POST',
        body: JSON.stringify({ email, code }),
    });
}

export function signOutHost() {
    return request<{ ok: boolean }>('/api/organizer/auth/session', { method: 'DELETE' });
}

export type ManagedEvent = PublicEvent & {
    paidRegistrationCount?: number;
    unpaidRegistrationCount?: number;
};

export function managedEvents() {
    return request<ManagedEvent[]>('/api/events/managed');
}

export function createEvent(body: Record<string, unknown>) {
    return request<{ id: string; name: string }>('/api/events', {
        method: 'POST',
        body: JSON.stringify(body),
    });
}

export function updateEvent(body: Record<string, unknown>) {
    return request<{ success?: boolean; event?: PublicEvent }>('/api/events', {
        method: 'PATCH',
        body: JSON.stringify(body),
    });
}

export async function uploadBanner(
    asset: { uri: string; fileName: string; mimeType: string; file?: File },
    extra?: { eventId?: string; organizerEmail?: string }
) {
    const form = new FormData();
    if (asset.file) {
        form.append('file', asset.file);
    } else {
        form.append('file', {
            uri: asset.uri,
            name: asset.fileName,
            type: asset.mimeType,
        } as unknown as Blob);
    }
    if (extra?.eventId) form.append('eventId', extra.eventId);
    if (extra?.organizerEmail) form.append('organizerEmail', extra.organizerEmail);

    const res = await fetch(`${API_URL}/api/events/upload-banner`, {
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json' },
        body: form,
    });
    const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!res.ok || !data.url) {
        throw new Error(data.error || `Banner upload failed (${res.status})`);
    }
    return data.url;
}

export type RosterRow = {
    id?: number;
    email: string | null;
    name: string | null;
    wallet: string | null;
    paymentStatus?: string | null;
};

export function eventRegistrations(eventId: string, organizerEmail: string) {
    const q = new URLSearchParams({ eventId, organizerEmail });
    return request<RosterRow[]>(`/api/events/registrations?${q.toString()}`);
}

export function eventAttendees(eventId: string, organizerEmail: string) {
    const q = new URLSearchParams({ eventId, organizerEmail });
    return request<RosterRow[]>(`/api/events/attendees?${q.toString()}`);
}

export type PromotionChoices = {
    countries: { code: string; name: string; people: number }[];
    communities: { id: string; label: string; people: number }[];
};

export function promotionChoices() {
    return request<PromotionChoices>('/api/events/promote');
}

export function sendPromotion(body: {
    eventId: string;
    country?: string;
    communityId?: string;
    message?: string;
}) {
    return request<{ sent: number; failed: number; audience: number; message?: string }>('/api/events/promote', {
        method: 'POST',
        body: JSON.stringify(body),
    });
}

export type LeaderRow = { rank: number; displayLabel: string; eventCount: number };

export function leaderboard() {
    return request<{ attendees: LeaderRow[]; organizers: LeaderRow[] }>('/api/leaderboard');
}

export type AttendeeProfile = {
    found?: boolean;
    name: string | null;
    email: string | null;
    wallet: string | null;
};

export function getAttendeeProfile(lookup: { wallet?: string; email?: string }) {
    const q = new URLSearchParams();
    if (lookup.wallet) q.set('wallet', lookup.wallet);
    if (lookup.email) q.set('email', lookup.email);
    return request<AttendeeProfile>(`/api/profile/attendee?${q.toString()}`);
}

export function saveAttendeeProfile(body: { name: string; email: string; wallet?: string }) {
    return request<AttendeeProfile & { ok: boolean }>('/api/profile/attendee', {
        method: 'POST',
        body: JSON.stringify(body),
    });
}

export function requestProfileCode(email: string) {
    return request<{ message: string; devCode?: string }>('/api/profile/attendee/request', {
        method: 'POST',
        body: JSON.stringify({ email }),
    });
}

export function verifyProfileCode(body: { name: string; email: string; wallet?: string; code: string }) {
    return request<AttendeeProfile & { ok: boolean }>('/api/profile/attendee/verify', {
        method: 'POST',
        body: JSON.stringify(body),
    });
}

export type AttendeeEvent = {
    id: string;
    name: string;
    description: string;
    date: string;
    endDate?: string;
    location: string;
    organizerDisplayName?: string;
    bannerUrl?: string;
    cancelledAt?: string;
    cancelReason?: string;
    status: 'upcoming' | 'ongoing' | 'past';
    registeredAt: string;
    paymentStatus: string | null;
    verified: boolean;
    verifiedAt: string | null;
};

export type ChatThread = {
    id: string;
    kind: 'host' | 'platform';
    eventId: string | null;
    eventName: string | null;
    attendeeEmail: string;
    attendeeName: string;
    status: 'open' | 'escalated' | 'resolved';
    lastMessage: string | null;
};

export type ChatMessage = {
    id: string;
    threadId: string;
    senderRole: 'attendee' | 'host' | 'platform';
    body: string;
    createdAt: string;
};

export async function getAttendeeSession() {
    const res = await fetch(`${API_URL}/api/attendee/session`, {
        credentials: 'include',
        headers: { Accept: 'application/json' },
    });
    const data = (await res.json().catch(() => ({}))) as { authenticated?: boolean; email?: string | null };
    if (!res.ok || !data.authenticated || !data.email) return null;
    return data.email;
}

export type EventNotification = {
    id: string;
    eventId: string;
    title: string;
    body: string;
    readAt: string | null;
    createdAt: string;
};

export function listNotifications() {
    return request<{ authenticated?: boolean; notifications: EventNotification[]; unread: number }>('/api/notifications');
}

export function markNotificationsRead() {
    return request<{ ok: boolean }>('/api/notifications', { method: 'PATCH' });
}

export function listAttendeeEvents(_email?: string) {
    return request<{ events: AttendeeEvent[]; email?: string }>('/api/attendee/events');
}

export function listChatThreads(_email?: string) {
    return request<{ threads: ChatThread[] }>('/api/chat/threads');
}

export function listHostChatThreads() {
    return request<{ threads: ChatThread[] }>('/api/chat/threads?role=host');
}

export function openChatThread(body: { kind: 'host' | 'platform'; email: string; name?: string; eventId?: string }) {
    return request<{ thread: ChatThread }>('/api/chat/threads', {
        method: 'POST',
        body: JSON.stringify(body),
    });
}

export function loadChat(threadId: string, email?: string) {
    const q = new URLSearchParams({ threadId });
    if (email) q.set('email', email);
    return request<{
        thread: ChatThread;
        messages: ChatMessage[];
        viewer: string;
        attendeeName?: string;
        hostName?: string;
    }>(`/api/chat/messages?${q.toString()}`);
}

export type AttendeeHostRecordRow = {
    id: string;
    name: string;
    date: string;
    location: string;
    paid: boolean;
    paymentLabel: string;
    paymentTxHash: string | null;
    paymentExplorerUrl: string | null;
    checkedIn: boolean;
    checkedInAt: string | null;
    checkInTxHash: string | null;
    checkInExplorerUrl: string | null;
    baseTxHash: string | null;
    baseExplorerUrl: string | null;
};

export function loadAttendeeRecord(threadId: string, email?: string) {
    const q = new URLSearchParams({ threadId });
    if (email) q.set('email', email);
    return request<{
        attendeeName: string;
        attendeeEmail: string;
        hostName: string;
        events: AttendeeHostRecordRow[];
    }>(`/api/chat/attendee-record?${q.toString()}`);
}

export function sendChatMessage(body: { threadId: string; body: string; email?: string }) {
    return request<{ message: ChatMessage }>('/api/chat/messages', {
        method: 'POST',
        body: JSON.stringify(body),
    });
}

export function escalateChat(threadId: string, email?: string) {
    return request<{ thread: ChatThread }>('/api/chat/escalate', {
        method: 'POST',
        body: JSON.stringify({ threadId, email }),
    });
}
