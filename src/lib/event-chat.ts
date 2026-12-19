import { randomUUID } from 'crypto';
import fs from 'fs';
import path from 'path';
import { explorerUrlForMint, stellarExplorerTxUrl } from '@/lib/explorer-urls';
import { getAttendance } from '@/lib/codes';
import { isPaidRegistration, registrationPaymentLabel } from '@/lib/event-payment';
import { getEvents, type Event } from '@/lib/events';
import { getEventStatus } from '@/lib/event-status';
import { serverOrganizerMatchesEvent } from '@/lib/organizer-access';
import { getRegistrationForEvent, getRegistrations } from '@/lib/registrations';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';

export type ChatKind = 'host' | 'platform';
export type ChatStatus = 'open' | 'escalated' | 'resolved';
export type ChatSender = 'attendee' | 'host' | 'platform';
export type ChatViewer = 'attendee' | 'host' | 'platform';

export type ChatThread = {
    id: string;
    kind: ChatKind;
    eventId: string | null;
    eventName: string | null;
    attendeeEmail: string;
    attendeeName: string;
    status: ChatStatus;
    escalatedAt: string | null;
    createdAt: string;
    updatedAt: string;
    lastMessage: string | null;
};

export type ChatMessage = {
    id: string;
    threadId: string;
    senderRole: ChatSender;
    body: string;
    createdAt: string;
};

export type AttendeeEventRow = {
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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeChatEmail(raw: string): string | null {
    const email = raw.trim().toLowerCase();
    return EMAIL_RE.test(email) ? email : null;
}

function missingChatTable(message: string) {
    return /chat_threads|chat_messages/i.test(message);
}

export function chatSetupError(error: unknown): string | null {
    const message =
        error instanceof Error
            ? error.message
            : error && typeof error === 'object' && 'message' in error
              ? String((error as { message: unknown }).message)
              : String(error ?? '');
    if (missingChatTable(message) || /schema cache/i.test(message)) {
        return 'Chat tables are missing. Run supabase/patches/14_event_chats.sql.';
    }
    return null;
}

type FileChatStore = {
    threads: Array<{
        id: string;
        kind: ChatKind;
        event_id: string | null;
        attendee_email: string;
        attendee_name: string;
        status: ChatStatus;
        escalated_at: string | null;
        created_at: string;
        updated_at: string;
    }>;
    messages: Array<{
        id: string;
        thread_id: string;
        sender_role: ChatSender;
        body: string;
        created_at: string;
    }>;
};

const FILE_STORE = path.join(process.cwd(), 'data', 'chats.json');

function readFileStore(): FileChatStore {
    try {
        const parsed = JSON.parse(fs.readFileSync(FILE_STORE, 'utf8')) as FileChatStore;
        return {
            threads: Array.isArray(parsed.threads) ? parsed.threads : [],
            messages: Array.isArray(parsed.messages) ? parsed.messages : [],
        };
    } catch {
        return { threads: [], messages: [] };
    }
}

function writeFileStore(store: FileChatStore) {
    fs.mkdirSync(path.dirname(FILE_STORE), { recursive: true });
    fs.writeFileSync(FILE_STORE, JSON.stringify(store, null, 2));
}

async function withChatStore<T>(supabaseFn: () => Promise<T>, fileFn: () => Promise<T> | T): Promise<T> {
    try {
        return await supabaseFn();
    } catch (error) {
        if (!chatSetupError(error)) throw error;
        return await fileFn();
    }
}

function mapThread(
    row: {
        id: string;
        kind: string;
        event_id: string | null;
        attendee_email: string;
        attendee_name: string | null;
        status: string;
        escalated_at: string | null;
        created_at: string;
        updated_at: string;
    },
    extras?: { eventName?: string | null; lastMessage?: string | null }
): ChatThread {
    return {
        id: row.id,
        kind: row.kind === 'platform' ? 'platform' : 'host',
        eventId: row.event_id,
        eventName: extras?.eventName ?? null,
        attendeeEmail: row.attendee_email,
        attendeeName: row.attendee_name || '',
        status: row.status === 'escalated' || row.status === 'resolved' ? row.status : 'open',
        escalatedAt: row.escalated_at,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        lastMessage: extras?.lastMessage ?? null,
    };
}

async function eventNameMap(): Promise<Map<string, string>> {
    const events = await getEvents({ includeCancelled: true });
    return new Map(events.map((event) => [event.id.toLowerCase(), event.name]));
}

async function lastMessages(threadIds: string[]): Promise<Map<string, string>> {
    const map = new Map<string, string>();
    if (!threadIds.length || !isSupabaseConfigured) return map;
    const { data, error } = await getSupabase()
        .from('chat_messages')
        .select('thread_id, body, created_at')
        .in('thread_id', threadIds)
        .order('created_at', { ascending: false });
    if (error) throw error;
    for (const row of data ?? []) {
        const id = String(row.thread_id);
        if (!map.has(id) && typeof row.body === 'string') map.set(id, row.body);
    }
    return map;
}

export async function listAttendeeEvents(email: string): Promise<AttendeeEventRow[]> {
    const clean = normalizeChatEmail(email);
    if (!clean) return [];
    const [registrations, events, attendance] = await Promise.all([
        getRegistrations(),
        getEvents({ includeCancelled: true }),
        getAttendance(),
    ]);
    const byId = new Map(events.map((event) => [event.id.toLowerCase(), event]));
    const verified = new Map<string, string>();
    for (const row of attendance) {
        if ((row.email ?? '').toLowerCase() !== clean || !row.eventId) continue;
        verified.set(row.eventId.toLowerCase(), row.checkedInAt);
    }

    return registrations
        .filter((row) => (row.email ?? '').toLowerCase() === clean)
        .map((row) => {
            const event = byId.get(row.eventId.toLowerCase());
            if (!event) return null;
            return {
                id: event.id,
                name: event.name,
                description: event.description,
                date: event.date,
                endDate: event.endDate,
                location: event.location,
                organizerDisplayName: event.organizerDisplayName,
                bannerUrl: event.bannerUrl,
                cancelledAt: event.cancelledAt,
                cancelReason: event.cancelReason,
                status: getEventStatus(event.date, event.endDate),
                registeredAt: row.registeredAt,
                paymentStatus: row.paymentStatus ?? null,
                verified: verified.has(event.id.toLowerCase()),
                verifiedAt: verified.get(event.id.toLowerCase()) ?? null,
            } satisfies AttendeeEventRow;
        })
        .filter((row): row is AttendeeEventRow => !!row)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

function paymentExplorerUrl(hash: string | null | undefined): string | null {
    const tx = (hash || '').trim();
    if (!tx) return null;
    if (tx.startsWith('0x')) return explorerUrlForMint('base', tx);
    return stellarExplorerTxUrl(tx);
}

export async function listAttendeeHostRecord(email: string, organizer: string): Promise<AttendeeHostRecordRow[]> {
    const clean = normalizeChatEmail(email);
    if (!clean || !organizer.trim()) return [];
    const [registrations, events, attendance] = await Promise.all([
        getRegistrations(),
        getEvents({ includeCancelled: true }),
        getAttendance(),
    ]);
    const hostEvents = events.filter((event) => event.organizer.trim().toLowerCase() === organizer.trim().toLowerCase());
    const hostIds = new Set(hostEvents.map((event) => event.id.toLowerCase()));
    const byId = new Map(hostEvents.map((event) => [event.id.toLowerCase(), event]));
    const checkIns = new Map<string, (typeof attendance)[number]>();
    for (const row of attendance) {
        if (!row.eventId || !hostIds.has(row.eventId.toLowerCase())) continue;
        if ((row.email ?? '').toLowerCase() !== clean) continue;
        checkIns.set(row.eventId.toLowerCase(), row);
    }

    return registrations
        .filter((row) => (row.email ?? '').toLowerCase() === clean && hostIds.has(row.eventId.toLowerCase()))
        .map((row) => {
            const event = byId.get(row.eventId.toLowerCase());
            if (!event) return null;
            const checkIn = checkIns.get(event.id.toLowerCase());
            const price = event.ticketPriceUsdc != null && event.ticketPriceUsdc > 0 ? Number(event.ticketPriceUsdc) : 0;
            const paid = price <= 0 || isPaidRegistration(row.paymentStatus);
            const paymentTxHash = row.paymentTxHash?.trim() || null;
            const checkInTxHash = checkIn?.mintTxHash?.trim() || null;
            const baseTxHash = checkIn?.mintBaseTxHash?.trim() || null;
            return {
                id: event.id,
                name: event.name,
                date: event.date,
                location: event.location,
                paid,
                paymentLabel: price <= 0 ? 'Free' : paid ? `Paid · ${registrationPaymentLabel(row.paymentStatus)}` : 'Not paid',
                paymentTxHash,
                paymentExplorerUrl: paymentExplorerUrl(paymentTxHash),
                checkedIn: !!checkIn,
                checkedInAt: checkIn?.checkedInAt ?? null,
                checkInTxHash,
                checkInExplorerUrl: explorerUrlForMint(checkIn?.mintChain, checkInTxHash),
                baseTxHash: baseTxHash && baseTxHash !== checkInTxHash ? baseTxHash : null,
                baseExplorerUrl:
                    baseTxHash && baseTxHash !== checkInTxHash ? explorerUrlForMint('base', baseTxHash) : null,
            } satisfies AttendeeHostRecordRow;
        })
        .filter((row): row is AttendeeHostRecordRow => !!row)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

async function requireRegistered(eventId: string, email: string) {
    const row = await getRegistrationForEvent(eventId, { email });
    if (!row) throw new Error('Register for this event before opening a chat.');
    return row;
}

export async function getThread(id: string): Promise<ChatThread | null> {
    return withChatStore(
        async () => {
            if (!isSupabaseConfigured) return null;
            const { data, error } = await getSupabase().from('chat_threads').select('*').eq('id', id).maybeSingle();
            if (error) throw error;
            if (!data) return null;
            const names = await eventNameMap();
            return mapThread(data, {
                eventName: data.event_id ? names.get(String(data.event_id).toLowerCase()) ?? null : 'Gate Protocol',
            });
        },
        async () => {
            const row = readFileStore().threads.find((thread) => thread.id === id);
            if (!row) return null;
            const names = await eventNameMap();
            return mapThread(row, {
                eventName: row.event_id ? names.get(String(row.event_id).toLowerCase()) ?? null : 'Gate Protocol',
            });
        }
    );
}

async function openFileThread(input: {
    kind: ChatKind;
    email: string;
    name: string;
    eventId?: string;
}): Promise<ChatThread> {
    const store = readFileStore();
    const now = new Date().toISOString();
    if (input.kind === 'host') {
        const eventId = (input.eventId || '').trim();
        if (!eventId) throw new Error('eventId is required.');
        const registration = await requireRegistered(eventId, input.email);
        const existing = store.threads.find(
            (thread) =>
                thread.kind === 'host' &&
                (thread.event_id || '').toLowerCase() === eventId.toLowerCase() &&
                thread.attendee_email.toLowerCase() === input.email
        );
        const names = await eventNameMap();
        if (existing) return mapThread(existing, { eventName: names.get(eventId.toLowerCase()) ?? null });
        const row = {
            id: randomUUID(),
            kind: 'host' as const,
            event_id: eventId,
            attendee_email: input.email,
            attendee_name: input.name || registration.name || '',
            status: 'open' as const,
            escalated_at: null,
            created_at: now,
            updated_at: now,
        };
        store.threads.unshift(row);
        writeFileStore(store);
        return mapThread(row, { eventName: names.get(eventId.toLowerCase()) ?? null });
    }
    const existing = store.threads.find(
        (thread) => thread.kind === 'platform' && !thread.event_id && thread.attendee_email.toLowerCase() === input.email
    );
    if (existing) return mapThread(existing, { eventName: 'Gate Protocol' });
    const row = {
        id: randomUUID(),
        kind: 'platform' as const,
        event_id: null,
        attendee_email: input.email,
        attendee_name: input.name,
        status: 'open' as const,
        escalated_at: null,
        created_at: now,
        updated_at: now,
    };
    store.threads.unshift(row);
    writeFileStore(store);
    return mapThread(row, { eventName: 'Gate Protocol' });
}

export async function openThread(input: {
    kind: ChatKind;
    email: string;
    name?: string;
    eventId?: string;
}): Promise<ChatThread> {
    const email = normalizeChatEmail(input.email);
    if (!email) throw new Error('Enter a valid email address.');
    const name = (input.name || '').trim();
    return withChatStore(
        async () => {
            if (!isSupabaseConfigured) throw new Error('Database is not configured.');
            const db = getSupabase();
            if (input.kind === 'host') {
                const eventId = (input.eventId || '').trim();
                if (!eventId) throw new Error('eventId is required.');
                const registration = await requireRegistered(eventId, email);
                const existing = await db
                    .from('chat_threads')
                    .select('*')
                    .eq('kind', 'host')
                    .eq('event_id', eventId)
                    .ilike('attendee_email', email)
                    .maybeSingle();
                if (existing.error) throw existing.error;
                if (existing.data) {
                    const names = await eventNameMap();
                    return mapThread(existing.data, { eventName: names.get(eventId.toLowerCase()) ?? null });
                }
                const inserted = await db
                    .from('chat_threads')
                    .insert({
                        kind: 'host',
                        event_id: eventId,
                        attendee_email: email,
                        attendee_name: name || registration.name || '',
                    })
                    .select('*')
                    .single();
                if (inserted.error) throw inserted.error;
                const names = await eventNameMap();
                return mapThread(inserted.data, { eventName: names.get(eventId.toLowerCase()) ?? null });
            }

            const existing = await db
                .from('chat_threads')
                .select('*')
                .eq('kind', 'platform')
                .is('event_id', null)
                .ilike('attendee_email', email)
                .maybeSingle();
            if (existing.error) throw existing.error;
            if (existing.data) return mapThread(existing.data, { eventName: 'Gate Protocol' });
            const inserted = await db
                .from('chat_threads')
                .insert({
                    kind: 'platform',
                    event_id: null,
                    attendee_email: email,
                    attendee_name: name,
                })
                .select('*')
                .single();
            if (inserted.error) throw inserted.error;
            return mapThread(inserted.data, { eventName: 'Gate Protocol' });
        },
        () => openFileThread({ kind: input.kind, email, name, eventId: input.eventId })
    );
}

async function mapStoredThreads(
    rows: Array<{
        id: string;
        kind: string;
        event_id: string | null;
        attendee_email: string;
        attendee_name: string | null;
        status: string;
        escalated_at: string | null;
        created_at: string;
        updated_at: string;
    }>,
    lasts: Map<string, string>
): Promise<ChatThread[]> {
    const names = await eventNameMap();
    return rows.map((row) =>
        mapThread(row, {
            eventName: row.event_id ? names.get(String(row.event_id).toLowerCase()) ?? null : 'Gate Protocol',
            lastMessage: lasts.get(row.id) ?? null,
        })
    );
}

function fileLastMessages(threadIds: string[]): Map<string, string> {
    const map = new Map<string, string>();
    const messages = readFileStore()
        .messages.filter((message) => threadIds.includes(message.thread_id))
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
    for (const message of messages) {
        if (!map.has(message.thread_id)) map.set(message.thread_id, message.body);
    }
    return map;
}

export async function listThreadsForAttendee(email: string): Promise<ChatThread[]> {
    const clean = normalizeChatEmail(email);
    if (!clean) return [];
    return withChatStore(
        async () => {
            if (!isSupabaseConfigured) return [];
            const { data, error } = await getSupabase()
                .from('chat_threads')
                .select('*')
                .ilike('attendee_email', clean)
                .order('updated_at', { ascending: false });
            if (error) throw error;
            const rows = data ?? [];
            return mapStoredThreads(rows, await lastMessages(rows.map((row) => row.id)));
        },
        async () => {
            const rows = readFileStore()
                .threads.filter((thread) => thread.attendee_email.toLowerCase() === clean)
                .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
            return mapStoredThreads(rows, fileLastMessages(rows.map((row) => row.id)));
        }
    );
}

export async function listThreadsForHost(eventIds: string[]): Promise<ChatThread[]> {
    if (!eventIds.length) return [];
    const owned = new Set(eventIds.map((id) => id.toLowerCase()));
    return withChatStore(
        async () => {
            if (!isSupabaseConfigured) return [];
            const { data, error } = await getSupabase()
                .from('chat_threads')
                .select('*')
                .eq('kind', 'host')
                .in('event_id', eventIds)
                .order('updated_at', { ascending: false });
            if (error) throw error;
            const rows = data ?? [];
            return mapStoredThreads(rows, await lastMessages(rows.map((row) => row.id)));
        },
        async () => {
            const rows = readFileStore()
                .threads.filter((thread) => thread.kind === 'host' && owned.has((thread.event_id || '').toLowerCase()))
                .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
            return mapStoredThreads(rows, fileLastMessages(rows.map((row) => row.id)));
        }
    );
}

export async function listThreadsForAdmin(): Promise<ChatThread[]> {
    return withChatStore(
        async () => {
            if (!isSupabaseConfigured) return [];
            const { data, error } = await getSupabase()
                .from('chat_threads')
                .select('*')
                .or('kind.eq.platform,status.eq.escalated')
                .order('updated_at', { ascending: false });
            if (error) throw error;
            const rows = data ?? [];
            return mapStoredThreads(rows, await lastMessages(rows.map((row) => row.id)));
        },
        async () => {
            const rows = readFileStore()
                .threads.filter((thread) => thread.kind === 'platform' || thread.status === 'escalated')
                .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
            return mapStoredThreads(rows, fileLastMessages(rows.map((row) => row.id)));
        }
    );
}

export function canViewThread(thread: ChatThread, viewer: ChatViewer): boolean {
    if (viewer === 'attendee') return true;
    if (viewer === 'host') return thread.kind === 'host';
    if (thread.kind === 'platform') return true;
    return thread.status === 'escalated';
}

export async function listMessages(threadId: string): Promise<ChatMessage[]> {
    return withChatStore(
        async () => {
            if (!isSupabaseConfigured) return [];
            const { data, error } = await getSupabase()
                .from('chat_messages')
                .select('*')
                .eq('thread_id', threadId)
                .order('created_at', { ascending: true });
            if (error) throw error;
            return (data ?? []).map((row) => ({
                id: row.id,
                threadId: row.thread_id,
                senderRole: row.sender_role,
                body: row.body,
                createdAt: row.created_at,
            }));
        },
        () =>
            readFileStore()
                .messages.filter((message) => message.thread_id === threadId)
                .sort((a, b) => a.created_at.localeCompare(b.created_at))
                .map((row) => ({
                    id: row.id,
                    threadId: row.thread_id,
                    senderRole: row.sender_role,
                    body: row.body,
                    createdAt: row.created_at,
                }))
    );
}

export async function postMessage(input: {
    threadId: string;
    senderRole: ChatSender;
    body: string;
}): Promise<ChatMessage> {
    const body = input.body.trim();
    if (body.length < 1) throw new Error('Write a message first.');
    if (body.length > 4000) throw new Error('Message is too long.');
    return withChatStore(
        async () => {
            const db = getSupabase();
            const inserted = await db
                .from('chat_messages')
                .insert({
                    thread_id: input.threadId,
                    sender_role: input.senderRole,
                    body,
                })
                .select('*')
                .single();
            if (inserted.error) throw inserted.error;
            await db.from('chat_threads').update({ updated_at: new Date().toISOString() }).eq('id', input.threadId);
            return {
                id: inserted.data.id,
                threadId: inserted.data.thread_id,
                senderRole: inserted.data.sender_role,
                body: inserted.data.body,
                createdAt: inserted.data.created_at,
            };
        },
        () => {
            const store = readFileStore();
            const now = new Date().toISOString();
            const row = {
                id: randomUUID(),
                thread_id: input.threadId,
                sender_role: input.senderRole,
                body,
                created_at: now,
            };
            store.messages.push(row);
            const thread = store.threads.find((item) => item.id === input.threadId);
            if (thread) thread.updated_at = now;
            writeFileStore(store);
            return {
                id: row.id,
                threadId: row.thread_id,
                senderRole: row.sender_role,
                body: row.body,
                createdAt: row.created_at,
            };
        }
    );
}

export async function escalateThread(threadId: string): Promise<ChatThread> {
    return withChatStore(
        async () => {
            const db = getSupabase();
            const { data, error } = await db
                .from('chat_threads')
                .update({
                    status: 'escalated',
                    escalated_at: new Date().toISOString(),
                    updated_at: new Date().toISOString(),
                })
                .eq('id', threadId)
                .eq('kind', 'host')
                .select('*')
                .single();
            if (error) throw error;
            const names = await eventNameMap();
            return mapThread(data, {
                eventName: data.event_id ? names.get(String(data.event_id).toLowerCase()) ?? null : null,
            });
        },
        async () => {
            const store = readFileStore();
            const thread = store.threads.find((item) => item.id === threadId && item.kind === 'host');
            if (!thread) throw new Error('Chat not found.');
            const now = new Date().toISOString();
            thread.status = 'escalated';
            thread.escalated_at = now;
            thread.updated_at = now;
            writeFileStore(store);
            const names = await eventNameMap();
            return mapThread(thread, {
                eventName: thread.event_id ? names.get(String(thread.event_id).toLowerCase()) ?? null : null,
            });
        }
    );
}

export function hostOwnsEvent(event: Event, session: { email?: string; wallet?: string }): boolean {
    return serverOrganizerMatchesEvent(event.organizer, {
        organizerEmail: session.email,
        organizerWallet: session.wallet,
    });
}
