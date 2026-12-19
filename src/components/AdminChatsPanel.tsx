'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { GateLoader } from '@/components/GateLoader';

type Thread = {
    id: string;
    kind: 'host' | 'platform';
    eventName: string | null;
    attendeeEmail: string;
    attendeeName: string;
    status: string;
    lastMessage: string | null;
};

export function AdminChatsPanel() {
    const [threads, setThreads] = useState<Thread[]>([]);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch('/api/admin/chats', { credentials: 'include' })
            .then(async (res) => {
                const data = await res.json();
                if (!res.ok) throw new Error(data.error || 'Could not load chats.');
                setThreads(data.threads || []);
            })
            .catch((e) => setError(e instanceof Error ? e.message : 'Could not load chats.'))
            .finally(() => setLoading(false));
    }, []);

    return (
        <div className="space-y-4">
            <div>
                <h2 className="text-2xl font-black tracking-tight">Chats</h2>
                <p className="text-sm text-white/45 mt-2 max-w-2xl leading-relaxed">
                    Platform chats and escalated event chats only. Private host chats stay hidden until someone asks Gate Protocol to step in.
                </p>
            </div>
            {error ? <p className="text-sm text-red-300">{error}</p> : null}
            {loading ? <GateLoader label="Loading chats" /> : null}
            {!loading && threads.length === 0 && !error ? <p className="text-sm text-white/35">No platform or escalated chats.</p> : null}
            <div className="divide-y divide-white/10 border border-white/10">
                {threads.map((thread) => (
                    <Link key={thread.id} href={`/chat/${thread.id}`} className="block p-4 hover:bg-white/[0.03]">
                        <p className="text-sm font-bold">
                            {thread.kind === 'platform' ? 'Gate Protocol' : thread.eventName || 'Escalated event chat'}
                        </p>
                        <p className="text-[12px] text-white/45 mt-1">
                            {thread.attendeeName || thread.attendeeEmail} · {thread.status}
                        </p>
                        {thread.lastMessage ? <p className="text-[13px] text-white/65 mt-1">{thread.lastMessage}</p> : null}
                    </Link>
                ))}
            </div>
        </div>
    );
}
