'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { GateLoader } from '@/components/GateLoader';

type Thread = {
    id: string;
    eventName: string | null;
    attendeeEmail: string;
    attendeeName: string;
    status: string;
    lastMessage: string | null;
};

export function HostChatsPanel() {
    const [threads, setThreads] = useState<Thread[]>([]);
    const [query, setQuery] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const needle = query.trim().toLowerCase();
    const visible = threads.filter((thread) => {
        if (!needle) return true;
        return [thread.attendeeName, thread.attendeeEmail, thread.eventName || '', thread.lastMessage || '']
            .join(' ')
            .toLowerCase()
            .includes(needle);
    });

    useEffect(() => {
        fetch('/api/chat/threads?role=host', { credentials: 'include' })
            .then(async (res) => {
                const data = await res.json();
                if (!res.ok) throw new Error(data.error || 'Could not load chats.');
                setThreads(data.threads || []);
            })
            .catch((e) => setError(e instanceof Error ? e.message : 'Could not load chats.'))
            .finally(() => setLoading(false));
    }, []);

    return (
        <section className="border border-white/10 bg-white/[0.02] p-4 sm:p-5 space-y-3">
            <div>
                <p className="text-[10px] uppercase tracking-[0.22em] font-black text-white">Guest chats</p>
                <p className="text-[12px] text-white/45 mt-1 leading-relaxed">
                    These messages stay between you and the guest. Gate Protocol can see a chat only after it is escalated.
                </p>
            </div>
            {error ? <p className="text-[12px] text-red-300">{error}</p> : null}
            {loading ? <GateLoader label="Loading chats" className="py-4" /> : null}
            {!loading && threads.length > 0 ? (
                <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search attendee names"
                    className="w-full bg-white/[0.04] border border-white/10 px-3 py-2.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/25"
                />
            ) : null}
            {!loading && threads.length === 0 && !error ? <p className="text-[12px] text-white/35">No guest chats yet.</p> : null}
            {!loading && threads.length > 0 && visible.length === 0 ? (
                <p className="text-[12px] text-white/35">No matching attendees.</p>
            ) : null}
            <div className="space-y-2">
                {visible.map((thread) => (
                    <Link key={thread.id} href={`/chat/${thread.id}`} className="block border border-white/10 px-3 py-2.5 hover:bg-white/[0.03]">
                        <p className="text-sm font-bold text-white">{thread.attendeeName || thread.attendeeEmail}</p>
                        <p className="text-[11px] text-white/45">
                            {thread.eventName || 'Event'}
                            {thread.status === 'escalated' ? ' · Escalated' : ''}
                        </p>
                        {thread.lastMessage ? <p className="text-[12px] text-white/60 mt-1">{thread.lastMessage}</p> : null}
                    </Link>
                ))}
            </div>
        </section>
    );
}
