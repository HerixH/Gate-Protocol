'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { BrandMark } from '@/components/BrandMark';
import { GateLoader } from '@/components/GateLoader';

type Thread = {
    id: string;
    kind: 'host' | 'platform';
    eventName: string | null;
    attendeeName?: string;
    status: string;
};

type Message = {
    id: string;
    senderRole: string;
    body: string;
};

type RecordRow = {
    id: string;
    name: string;
    date: string;
    paid: boolean;
    paymentLabel: string;
    paymentTxHash: string | null;
    paymentExplorerUrl: string | null;
    checkedIn: boolean;
    checkInTxHash: string | null;
    checkInExplorerUrl: string | null;
    baseTxHash: string | null;
    baseExplorerUrl: string | null;
};

function when(iso: string) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function shortHash(hash: string) {
    return hash.length > 18 ? `${hash.slice(0, 8)}…${hash.slice(-6)}` : hash;
}

function ChatInner() {
    const params = useParams<{ id: string }>();
    const search = useSearchParams();
    const email = (search.get('email') || '').trim().toLowerCase();
    const [thread, setThread] = useState<Thread | null>(null);
    const [messages, setMessages] = useState<Message[]>([]);
    const [viewer, setViewer] = useState('attendee');
    const [attendeeName, setAttendeeName] = useState('Attendee');
    const [hostName, setHostName] = useState('Host');
    const [draft, setDraft] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const [recordOpen, setRecordOpen] = useState(false);
    const [recordLoading, setRecordLoading] = useState(false);
    const [record, setRecord] = useState<RecordRow[]>([]);

    const load = useCallback(async () => {
        setError('');
        const q = new URLSearchParams({ threadId: params.id });
        if (email) q.set('email', email);
        const res = await fetch(`/api/chat/messages?${q.toString()}`, { credentials: 'include' });
        const data = await res.json();
        if (!res.ok) {
            setError(data.error || 'Could not load this chat.');
            setLoading(false);
            return;
        }
        setThread(data.thread);
        setMessages(data.messages || []);
        setViewer(data.viewer);
        setAttendeeName(data.attendeeName || data.thread?.attendeeName || 'Attendee');
        setHostName(data.hostName || 'Host');
        setLoading(false);
    }, [email, params.id]);

    useEffect(() => {
        void load();
    }, [load]);

    function senderLabel(role: string) {
        if (role === 'attendee') return attendeeName;
        if (role === 'host') return hostName;
        return 'Gate Protocol';
    }

    async function openRecord() {
        if (thread?.kind !== 'host') return;
        setRecordOpen((open) => !open);
        if (recordOpen || record.length) return;
        setRecordLoading(true);
        const q = new URLSearchParams({ threadId: params.id });
        if (email) q.set('email', email);
        const res = await fetch(`/api/chat/attendee-record?${q.toString()}`, { credentials: 'include' });
        const data = await res.json();
        setRecordLoading(false);
        if (!res.ok) {
            setError(data.error || 'Could not load this record.');
            return;
        }
        setRecord(data.events || []);
        if (data.attendeeName) setAttendeeName(data.attendeeName);
        if (data.hostName) setHostName(data.hostName);
    }

    async function send() {
        if (!draft.trim()) return;
        const res = await fetch('/api/chat/messages', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ threadId: params.id, body: draft.trim(), email: email || undefined }),
        });
        const data = await res.json();
        if (!res.ok) {
            setError(data.error || 'Could not send.');
            return;
        }
        setDraft('');
        await load();
    }

    async function escalate() {
        const res = await fetch('/api/chat/escalate', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ threadId: params.id, email: email || undefined }),
        });
        const data = await res.json();
        if (!res.ok) {
            setError(data.error || 'Could not escalate.');
            return;
        }
        await load();
    }

    return (
        <div className="min-h-screen bg-background text-foreground flex flex-col">
            <nav className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-4 sm:px-6 py-4 sm:py-5 lg:px-12 pt-[max(1rem,env(safe-area-inset-top))] bg-black/95 backdrop-blur-xl border-b border-white/5">
                <Link href="/" aria-label="Gate Protocol">
                    <BrandMark size={40} />
                </Link>
                <Link href="/mine" className="text-[9px] tracking-[0.3em] uppercase text-white/40 hover:text-white font-bold">
                    Mine
                </Link>
            </nav>
            <main className="pt-28 pb-10 px-5 max-w-2xl mx-auto w-full flex-1 flex flex-col gap-4">
                {loading ? <GateLoader label="Loading chat" /> : null}
                {!loading ? (
                    <>
                        <div>
                            <h1 className="text-3xl font-black tracking-tighter">
                                {thread?.kind === 'platform' ? 'Gate Protocol' : thread?.eventName || 'Event chat'}
                            </h1>
                            {thread?.kind === 'host' ? (
                                <button type="button" onClick={() => void openRecord()} className="mt-3 text-left">
                                    <p className="text-base font-bold underline">{attendeeName}</p>
                                    <p className="text-sm text-white/50 mt-1">
                                        Tap the name for events, payment, check-in, and hashes with {hostName}.
                                    </p>
                                </button>
                            ) : null}
                            <p className="text-sm text-white/50 mt-2">
                                {thread?.kind === 'platform'
                                    ? 'This chat goes to the platform owner.'
                                    : thread?.status === 'escalated'
                                      ? 'This chat was escalated. Gate Protocol can now advise.'
                                      : 'This chat stays between you and the event owner.'}
                            </p>
                        </div>
                        {recordOpen ? (
                            <div className="border border-white/10 p-3 space-y-3">
                                <p className="text-sm font-bold">Events with {hostName}</p>
                                {recordLoading ? <GateLoader label="Loading record" className="py-4" /> : null}
                                {!recordLoading && record.length === 0 ? (
                                    <p className="text-sm text-white/40">No events with this host yet.</p>
                                ) : null}
                                {record.map((event) => (
                                    <div key={event.id} className="border border-white/10 px-3 py-2.5 space-y-1">
                                        <p className="text-sm font-bold">{event.name}</p>
                                        <p className="text-xs text-white/50">{when(event.date)}</p>
                                        <p className={`text-xs font-bold ${event.paid ? 'text-emerald-300' : 'text-amber-300'}`}>
                                            {event.paymentLabel}
                                        </p>
                                        <p className={`text-xs font-bold ${event.checkedIn ? 'text-emerald-300' : 'text-amber-300'}`}>
                                            {event.checkedIn ? 'Checked in' : 'Not checked in'}
                                        </p>
                                        {event.paymentTxHash ? (
                                            event.paymentExplorerUrl ? (
                                                <a
                                                    href={event.paymentExplorerUrl}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="block text-xs underline text-white/80"
                                                >
                                                    Payment {shortHash(event.paymentTxHash)}
                                                </a>
                                            ) : (
                                                <p className="text-xs text-white/70">Payment {shortHash(event.paymentTxHash)}</p>
                                            )
                                        ) : (
                                            <p className="text-xs text-white/40">No payment hash</p>
                                        )}
                                        {event.checkInTxHash ? (
                                            event.checkInExplorerUrl ? (
                                                <a
                                                    href={event.checkInExplorerUrl}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="block text-xs underline text-white/80"
                                                >
                                                    Check-in {shortHash(event.checkInTxHash)}
                                                </a>
                                            ) : (
                                                <p className="text-xs text-white/70">Check-in {shortHash(event.checkInTxHash)}</p>
                                            )
                                        ) : (
                                            <p className="text-xs text-white/40">No check-in hash</p>
                                        )}
                                        {event.baseTxHash ? (
                                            event.baseExplorerUrl ? (
                                                <a
                                                    href={event.baseExplorerUrl}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="block text-xs underline text-white/80"
                                                >
                                                    Base {shortHash(event.baseTxHash)}
                                                </a>
                                            ) : (
                                                <p className="text-xs text-white/70">Base {shortHash(event.baseTxHash)}</p>
                                            )
                                        ) : null}
                                    </div>
                                ))}
                            </div>
                        ) : null}
                        <div className="space-y-3 flex-1">
                            {messages.map((message) => (
                                <div
                                    key={message.id}
                                    className={`border border-white/10 p-3 max-w-[88%] ${
                                        message.senderRole === viewer ? 'ml-auto bg-white/[0.06]' : 'bg-white/[0.02]'
                                    }`}
                                >
                                    {message.senderRole === 'attendee' && thread?.kind === 'host' ? (
                                        <button
                                            type="button"
                                            onClick={() => void openRecord()}
                                            className="text-[10px] uppercase tracking-widest text-white/55 underline"
                                        >
                                            {senderLabel(message.senderRole)}
                                        </button>
                                    ) : (
                                        <p className="text-[10px] uppercase tracking-widest text-white/35">
                                            {senderLabel(message.senderRole)}
                                        </p>
                                    )}
                                    <p className="text-sm mt-1 leading-relaxed">{message.body}</p>
                                </div>
                            ))}
                        </div>
                        {thread?.kind === 'host' && thread.status !== 'escalated' ? (
                            <button
                                type="button"
                                onClick={() => void escalate()}
                                className="min-h-[44px] border border-white/15 text-[10px] font-black uppercase tracking-widest"
                            >
                                No resolution? Ask Gate Protocol
                            </button>
                        ) : null}
                        <div className="flex gap-2">
                            <input
                                value={draft}
                                onChange={(e) => setDraft(e.target.value)}
                                placeholder="Write a message"
                                className="flex-1 bg-white/[0.04] border border-white/10 px-3 py-3 text-white"
                            />
                            <button
                                type="button"
                                onClick={() => void send()}
                                className="px-5 bg-white text-black text-[11px] font-black uppercase tracking-widest"
                            >
                                Send
                            </button>
                        </div>
                        {error ? <p className="text-sm text-red-300">{error}</p> : null}
                    </>
                ) : null}
            </main>
        </div>
    );
}

export default function ChatPage() {
    return (
        <Suspense fallback={<GateLoader label="Loading chat" />}>
            <ChatInner />
        </Suspense>
    );
}
