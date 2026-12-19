import { randomUUID } from 'crypto';
import fs from 'fs';
import path from 'path';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';

export type EventNotification = {
    id: string;
    eventId: string;
    email: string;
    title: string;
    body: string;
    readAt: string | null;
    createdAt: string;
};

type FileRow = {
    id: string;
    event_id: string;
    attendee_email: string;
    title: string;
    body: string;
    read_at: string | null;
    created_at: string;
};

const FILE_STORE = path.join(process.cwd(), 'data', 'notifications.json');

function readFileStore(): FileRow[] {
    try {
        const parsed = JSON.parse(fs.readFileSync(FILE_STORE, 'utf8')) as { notifications?: FileRow[] };
        return Array.isArray(parsed.notifications) ? parsed.notifications : [];
    } catch {
        return [];
    }
}

function writeFileStore(rows: FileRow[]) {
    fs.mkdirSync(path.dirname(FILE_STORE), { recursive: true });
    fs.writeFileSync(FILE_STORE, JSON.stringify({ notifications: rows }, null, 2));
}

function missingTable(error: unknown): boolean {
    const message =
        error instanceof Error
            ? error.message
            : typeof (error as { message?: string })?.message === 'string'
              ? (error as { message: string }).message
              : '';
    return /event_notifications/i.test(message) || /schema cache/i.test(message);
}

function mapRow(row: FileRow): EventNotification {
    return {
        id: row.id,
        eventId: row.event_id,
        email: row.attendee_email,
        title: row.title,
        body: row.body,
        readAt: row.read_at,
        createdAt: row.created_at,
    };
}

export async function createEventNotifications(
    rows: Array<{ eventId: string; email: string; title: string; body: string }>
): Promise<void> {
    if (!rows.length) return;
    const now = new Date().toISOString();
    const payload = rows.map((row) => ({
        id: randomUUID(),
        event_id: row.eventId,
        attendee_email: row.email.trim().toLowerCase(),
        title: row.title,
        body: row.body,
        read_at: null,
        created_at: now,
    }));

    if (isSupabaseConfigured) {
        const { error } = await getSupabase().from('event_notifications').insert(payload);
        if (!error) return;
        if (!missingTable(error)) throw error;
    }

    writeFileStore([...payload, ...readFileStore()].slice(0, 2000));
}

export async function listEventNotifications(email: string): Promise<EventNotification[]> {
    const mail = email.trim().toLowerCase();
    if (isSupabaseConfigured) {
        const { data, error } = await getSupabase()
            .from('event_notifications')
            .select('*')
            .ilike('attendee_email', mail)
            .order('created_at', { ascending: false })
            .limit(50);
        if (!error) {
            const remote = (data ?? []).map((row) => mapRow(row as FileRow));
            if (remote.length) return remote;
        } else if (!missingTable(error)) {
            throw error;
        }
    }
    return readFileStore()
        .filter((row) => row.attendee_email === mail)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 50)
        .map(mapRow);
}

export async function markEventNotificationsRead(email: string): Promise<void> {
    const mail = email.trim().toLowerCase();
    const now = new Date().toISOString();
    if (isSupabaseConfigured) {
        const { error } = await getSupabase()
            .from('event_notifications')
            .update({ read_at: now })
            .eq('attendee_email', mail)
            .is('read_at', null);
        if (!error) return;
        if (!missingTable(error)) throw error;
    }
    writeFileStore(
        readFileStore().map((row) =>
            row.attendee_email === mail && !row.read_at ? { ...row, read_at: now } : row
        )
    );
}
