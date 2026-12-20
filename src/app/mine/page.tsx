'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { BrandMark } from '@/components/BrandMark';
import { PageFooter } from '@/components/PageFooter';
import { GateLoader } from '@/components/GateLoader';
import { ConnectWalletButton } from '@/components/ConnectWalletButton';
import { readApiJson } from '@/lib/read-api-json';
import { readStellarAddress } from '@/lib/stellar-session';

type AttendeeEvent = {
    id: string;
    name: string;
    date: string;
    location: string;
    status: 'upcoming' | 'ongoing' | 'past';
    cancelledAt?: string;
    cancelReason?: string;
    verified: boolean;
};

type Thread = {
    id: string;
    kind: 'host' | 'platform';
    eventName: string | null;
    attendeeName?: string;
    status: string;
    lastMessage: string | null;
};

function readSavedEmail(): { email: string; name: string } {
    if (typeof window === 'undefined') return { email: '', name: '' };
    try {
        const raw = localStorage.getItem('gatefy-attendee');
        if (raw) {
            const parsed = JSON.parse(raw) as { email?: string; name?: string };
            if (parsed.email) return { email: parsed.email, name: parsed.name || '' };
        }
    } catch {
        /* ignore */
    }
    for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (!key?.startsWith('gatefy-reg-')) continue;
        try {
            const parsed = JSON.parse(localStorage.getItem(key) || '') as { email?: string; name?: string };
            if (parsed.email) return { email: parsed.email, name: parsed.name || '' };
        } catch {
            /* ignore */
        }
    }
    return { email: '', name: '' };
}

function when(iso: string) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export default function MinePage() {
    const [email, setEmail] = useState('');
    const [name, setName] = useState('');
    const [draft, setDraft] = useState('');
    const [events, setEvents] = useState<AttendeeEvent[]>([]);
    const [threads, setThreads] = useState<Thread[]>([]);
    const [tab, setTab] = useState<'events' | 'history' | 'chats'>('events');
    const [query, setQuery] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [needsVerify, setNeedsVerify] = useState(false);
    const [otp, setOtp] = useState('');
    const [otpSent, setOtpSent] = useState(false);
    const [hint, setHint] = useState('');
    const [busy, setBusy] = useState(false);
    const [updates, setUpdates] = useState<Array<{ id: string; eventId: string; title: string; body: string; createdAt: string }>>([]);
    const [wallet, setWallet] = useState('');
    const [lockedWallet, setLockedWallet] = useState('');
    const [draftWallet, setDraftWallet] = useState('');
    const [walletOtp, setWalletOtp] = useState('');
    const [walletOtpSent, setWalletOtpSent] = useState(false);
    const [walletHint, setWalletHint] = useState('');
    const [changingWallet, setChangingWallet] = useState(false);

    const load = useCallback(async (nextEmail?: string, nextName?: string) => {
        setError('');
        const saved = readSavedEmail();
        const resolved = (nextEmail || saved.email || '').trim().toLowerCase();
        setName(nextName || saved.name || '');
        try {
            const sessionRes = await fetch('/api/attendee/session', { credentials: 'include', cache: 'no-store' });
            const session = await readApiJson<{ authenticated?: boolean; email?: string | null }>(sessionRes).catch(
                (): { authenticated?: boolean; email?: string | null } => ({})
            );
            if (!sessionRes.ok || !session.authenticated || !session.email) {
                setEmail(resolved);
                setNeedsVerify(true);
                setEvents([]);
                setThreads([]);
                return;
            }
            setNeedsVerify(false);
            setEmail(session.email);
            const profile = await readApiJson<{
                wallet?: string | null;
                name?: string | null;
            }>(
                await fetch(`/api/profile/attendee?email=${encodeURIComponent(session.email)}`, {
                    credentials: 'include',
                    cache: 'no-store',
                })
            ).catch((): { wallet?: string | null; name?: string | null } => ({}));
            if (typeof profile.wallet === 'string' && profile.wallet.trim()) {
                setLockedWallet(profile.wallet.trim().toUpperCase());
            }
            if (typeof profile.name === 'string' && profile.name.trim()) {
                setName(profile.name.trim());
            }
            const connected = readStellarAddress();
            const savedWallet = typeof profile.wallet === 'string' ? profile.wallet.trim().toUpperCase() : '';
            if (connected && (!savedWallet || savedWallet === connected.toUpperCase())) {
                const boundRes = await fetch('/api/profile/attendee', {
                    method: 'POST',
                    credentials: 'include',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        email: session.email,
                        name: nextName || saved.name || session.email.split('@')[0],
                        wallet: connected,
                    }),
                });
                const bound = await readApiJson<{ error?: string; wallet?: string | null }>(boundRes).catch(
                    (): { error?: string; wallet?: string | null } => ({})
                );
                if (!boundRes.ok || bound.error) {
                    if (bound.error) setError(bound.error);
                } else if (bound.wallet) {
                    setLockedWallet(String(bound.wallet).toUpperCase());
                }
            } else if (connected && savedWallet && savedWallet !== connected.toUpperCase()) {
                setError('This email is locked to another wallet. Enter the code sent to that email to change it.');
            }
            const mineRes = await fetch('/api/attendee/events', { credentials: 'include', cache: 'no-store' });
            const mine = await readApiJson<{ error?: string; events?: AttendeeEvent[] }>(mineRes);
            if (!mineRes.ok || mine.error) {
                throw new Error(mine.error || 'Could not load your events.');
            }
            setEvents(mine.events || []);
            const chats = await readApiJson<{ error?: string; threads?: Thread[] }>(
                await fetch('/api/chat/threads', { credentials: 'include', cache: 'no-store' })
            );
            if (chats.error) setError(chats.error);
            setThreads(chats.threads || []);
            const notes = await readApiJson<{ notifications?: typeof updates; unread?: number }>(
                await fetch('/api/notifications', { credentials: 'include', cache: 'no-store' })
            ).catch((): { notifications?: typeof updates; unread?: number } => ({}));
            setUpdates(Array.isArray(notes.notifications) ? notes.notifications : []);
            if ((notes.unread || 0) > 0) {
                void fetch('/api/notifications', { method: 'PATCH', credentials: 'include' });
            }
            localStorage.setItem(
                'gatefy-attendee',
                JSON.stringify({ email: session.email, name: nextName || saved.name || '' })
            );
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not load your events.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    useEffect(() => {
        const address = readStellarAddress() || '';
        setWallet(address);
        if (!address) return;
        void fetch(`/api/profile/attendee?wallet=${encodeURIComponent(address)}`, { cache: 'no-store' })
            .then((res) => readApiJson<{ found?: boolean; name?: string | null; email?: string | null }>(res))
            .then((profile) => {
                if (!profile.found) return;
                if (profile.name) setName(profile.name);
                if (profile.email) setEmail((current) => current || profile.email || '');
            })
            .catch(() => undefined);
    }, []);

    async function openChat(kind: 'host' | 'platform', eventId?: string) {
        setError('');
        const res = await fetch('/api/chat/threads', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ kind, email, name, eventId }),
        });
        const data = await readApiJson<{ error?: string; thread?: { id: string } }>(res);
        if (!res.ok || !data.thread?.id) {
            setError(data.error || 'Could not open chat.');
            return;
        }
        window.location.href = `/chat/${data.thread.id}`;
    }

    const live = events.filter((event) => event.status !== 'past');
    const needle = query.trim().toLowerCase();
    const history = events.filter((event) => event.status === 'past').filter((event) => {
        if (!needle) return true;
        const hay = [event.name, event.location, when(event.date), event.verified ? 'verified' : 'did not verify']
            .join(' ')
            .toLowerCase();
        return hay.includes(needle);
    });
    const visibleThreads = threads.filter((thread) => {
        if (!needle) return true;
        const title = thread.kind === 'platform' ? 'Gate Protocol' : thread.eventName || 'Event chat';
        const who =
            thread.kind === 'platform'
                ? 'Platform owner'
                : thread.status === 'escalated'
                  ? 'Escalated to Gate Protocol'
                  : 'Event owner';
        return [title, who, thread.attendeeName || '', thread.lastMessage || ''].join(' ').toLowerCase().includes(needle);
    });

    return (
        <div className="min-h-screen bg-background text-foreground flex flex-col">
            <nav className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-4 sm:px-6 py-4 sm:py-5 lg:px-12 pt-[max(1rem,env(safe-area-inset-top))] bg-black/95 backdrop-blur-xl border-b border-white/5">
                <Link href="/" aria-label="Gate Protocol">
                    <BrandMark size={40} />
                </Link>
                <ConnectWalletButton compact />
            </nav>
            <main className="pt-28 pb-20 px-5 lg:px-10 max-w-2xl mx-auto w-full space-y-6">
                <div>
                    <p className="text-[9px] tracking-[0.35em] uppercase text-white/35 font-bold">Your tickets</p>
                    <h1 className="text-4xl font-black tracking-tighter mt-2">Mine</h1>
                    <p className="text-sm text-white/50 mt-2">Registered events, attendance history, and chats.</p>
                </div>

                <div className="border border-white/10 p-5 space-y-2">
                    <p className="text-[9px] tracking-[0.35em] uppercase text-white/35 font-bold">Profile</p>
                    <p className="text-sm text-white/80">{name || 'Name not saved yet'}</p>
                    <p className="text-sm text-white/55">{email || 'Email not saved yet'}</p>
                    <p className="text-xs font-mono text-white/70 break-all">{lockedWallet || wallet || 'No Stellar wallet connected'}</p>
                    {!needsVerify && email ? (
                        <div className="pt-2 space-y-2">
                            {changingWallet ? (
                                <>
                                    <input
                                        value={draftWallet}
                                        onChange={(e) => setDraftWallet(e.target.value.toUpperCase())}
                                        placeholder="New Stellar wallet starting with G"
                                        className="w-full bg-white/[0.04] border border-white/10 px-3 py-3 text-white font-mono text-xs"
                                    />
                                    {walletOtpSent ? (
                                        <input
                                            value={walletOtp}
                                            onChange={(e) => setWalletOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                            placeholder="6-digit code from your email"
                                            inputMode="numeric"
                                            autoComplete="one-time-code"
                                            className="w-full bg-white/[0.04] border border-white/10 px-3 py-3 text-white"
                                        />
                                    ) : null}
                                    {walletHint ? <p className="text-xs text-white/45">{walletHint}</p> : null}
                                    {error ? <p className="text-sm text-red-300">{error}</p> : null}
                                    <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => {
                                            const nextWallet = draftWallet.trim().toUpperCase();
                                            if (!/^G[A-Z0-9]{55}$/.test(nextWallet)) {
                                                setError('Enter a Stellar address that starts with G.');
                                                return;
                                            }
                                            if (walletOtpSent && !/^\d{6}$/.test(walletOtp.trim())) {
                                                setError('Enter the 6-digit code from your email.');
                                                return;
                                            }
                                            setBusy(true);
                                            setError('');
                                            void (async () => {
                                                try {
                                                    if (!walletOtpSent) {
                                                        const sent = await readApiJson<{
                                                            error?: string;
                                                            message?: string;
                                                            devCode?: string;
                                                        }>(
                                                            await fetch('/api/profile/attendee/request', {
                                                                method: 'POST',
                                                                headers: { 'Content-Type': 'application/json' },
                                                                body: JSON.stringify({ email }),
                                                            })
                                                        );
                                                        if (sent.error) throw new Error(sent.error);
                                                        setWalletOtpSent(true);
                                                        setWalletHint(sent.message || 'Check your email for a 6-digit code.');
                                                        if (sent.devCode) setWalletOtp(sent.devCode);
                                                        return;
                                                    }
                                                    const verifiedRes = await fetch('/api/profile/attendee/verify', {
                                                        method: 'POST',
                                                        credentials: 'include',
                                                        headers: { 'Content-Type': 'application/json' },
                                                        body: JSON.stringify({
                                                            email,
                                                            name: name || email.split('@')[0],
                                                            wallet: nextWallet,
                                                            code: walletOtp.trim(),
                                                        }),
                                                    });
                                                    const verified = await readApiJson<{ error?: string; wallet?: string | null }>(
                                                        verifiedRes
                                                    ).catch((): { error?: string; wallet?: string | null } => ({}));
                                                    if (!verifiedRes.ok || verified.error) {
                                                        throw new Error(verified.error || 'Could not change this wallet.');
                                                    }
                                                    setLockedWallet(nextWallet);
                                                    setWallet(nextWallet);
                                                    setChangingWallet(false);
                                                    setWalletOtpSent(false);
                                                    setWalletOtp('');
                                                    setWalletHint('');
                                                } catch (e) {
                                                    setError(e instanceof Error ? e.message : 'Could not change this wallet.');
                                                } finally {
                                                    setBusy(false);
                                                }
                                            })();
                                        }}
                                        className="w-full min-h-[48px] bg-white text-black text-[11px] font-black uppercase tracking-widest"
                                    >
                                        {walletOtpSent ? 'Verify and lock wallet' : 'Send email code'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setChangingWallet(false);
                                            setWalletOtpSent(false);
                                            setWalletOtp('');
                                            setWalletHint('');
                                        }}
                                        className="w-full min-h-[44px] border border-white/15 text-[11px] font-black uppercase tracking-widest text-white/70"
                                    >
                                        Cancel
                                    </button>
                                </>
                            ) : (
                                <button
                                    type="button"
                                        onClick={() => {
                                            setDraftWallet((wallet || lockedWallet || '').toUpperCase());
                                            setChangingWallet(true);
                                            setError('');
                                        }}
                                    className="text-[10px] tracking-[0.2em] uppercase text-white/45 hover:text-white font-bold"
                                >
                                    Change wallet
                                </button>
                            )}
                        </div>
                    ) : null}
                </div>

                {loading ? <GateLoader label="Loading your events" /> : null}

                {!loading && needsVerify ? (
                    <div className="border border-white/10 p-5 space-y-3">
                        <p className="text-sm text-white/55">Verify the email you used to register. Your tickets and chats stay private until then.</p>
                        <input
                            value={draft || email}
                            onChange={(e) => setDraft(e.target.value)}
                            placeholder="you@example.com"
                            className="w-full bg-white/[0.04] border border-white/10 px-3 py-3 text-white"
                        />
                        {otpSent ? (
                            <input
                                value={otp}
                                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                placeholder="6-digit code"
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                className="w-full bg-white/[0.04] border border-white/10 px-3 py-3 text-white"
                            />
                        ) : null}
                        {hint ? <p className="text-xs text-white/45">{hint}</p> : null}
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                                const mail = (draft || email).trim().toLowerCase();
                                if (!mail.includes('@')) {
                                    setError('Enter a valid email address.');
                                    return;
                                }
                                if (otpSent && !/^\d{6}$/.test(otp.trim())) {
                                    setError('Enter the 6-digit code from your email.');
                                    return;
                                }
                                setBusy(true);
                                setError('');
                                void (async () => {
                                    try {
                                        if (!otpSent) {
                                            const sent = await readApiJson<{
                                                error?: string;
                                                message?: string;
                                                devCode?: string;
                                            }>(
                                                await fetch('/api/profile/attendee/request', {
                                                    method: 'POST',
                                                    headers: { 'Content-Type': 'application/json' },
                                                    body: JSON.stringify({ email: mail }),
                                                })
                                            );
                                            if (sent.error) throw new Error(sent.error);
                                            setOtpSent(true);
                                            setHint(sent.message || 'Check your email for a 6-digit code.');
                                            if (sent.devCode) setOtp(sent.devCode);
                                            return;
                                        }
                                        const verified = await readApiJson<{ error?: string; wallet?: string | null }>(
                                            await fetch('/api/profile/attendee/verify', {
                                                method: 'POST',
                                                credentials: 'include',
                                                headers: { 'Content-Type': 'application/json' },
                                                body: JSON.stringify({
                                                    email: mail,
                                                    name: name || mail.split('@')[0],
                                                    code: otp.trim(),
                                                }),
                                            })
                                        );
                                        if (verified.error) throw new Error(verified.error);
                                        const connected = readStellarAddress();
                                        const locked =
                                            typeof verified.wallet === 'string' ? verified.wallet.trim().toUpperCase() : '';
                                        if (connected && (!locked || locked === connected.toUpperCase())) {
                                            await fetch('/api/profile/attendee', {
                                                method: 'POST',
                                                credentials: 'include',
                                                headers: { 'Content-Type': 'application/json' },
                                                body: JSON.stringify({
                                                    email: mail,
                                                    name: name || mail.split('@')[0],
                                                    wallet: connected,
                                                }),
                                            });
                                        }
                                        setLoading(true);
                                        await load(mail, name);
                                    } catch (e) {
                                        setError(e instanceof Error ? e.message : 'Could not verify that email.');
                                    } finally {
                                        setBusy(false);
                                    }
                                })();
                            }}
                            className="w-full min-h-[48px] bg-white text-black text-[11px] font-black uppercase tracking-widest"
                        >
                            {otpSent ? 'Verify and open' : 'Send code'}
                        </button>
                    </div>
                ) : null}

                {!loading && !needsVerify && email ? (
                    <>
                        <p className="text-sm text-white/50">{name || email}</p>
                        {updates.length ? (
                            <div className="space-y-2">
                                <p className="text-[10px] font-black uppercase tracking-widest text-white/40">Event updates</p>
                                {updates.slice(0, 5).map((row) => (
                                    <Link key={row.id} href={`/?event=${row.eventId}`} className="block border border-white/10 px-3 py-2.5">
                                        <p className="text-sm font-bold">{row.title}</p>
                                        <p className="text-xs text-white/50 mt-1 whitespace-pre-line">{row.body}</p>
                                    </Link>
                                ))}
                            </div>
                        ) : null}
                        <div className="flex gap-2">
                            {(['events', 'history', 'chats'] as const).map((item) => (
                                <button
                                    key={item}
                                    type="button"
                                    onClick={() => {
                                        setTab(item);
                                        setQuery('');
                                    }}
                                    className={`flex-1 min-h-[44px] text-[10px] font-black uppercase tracking-widest border ${
                                        tab === item ? 'bg-white text-black border-white' : 'border-white/15 text-white/70'
                                    }`}
                                >
                                    {item === 'events' ? 'My events' : item === 'history' ? 'History' : 'Chats'}
                                </button>
                            ))}
                        </div>

                        {tab === 'events'
                            ? live.map((event) => (
                                  <div key={event.id} className="border border-white/10 px-3 py-2.5 flex items-center gap-3">
                                      <Link href={`/?event=${event.id}`} className="min-w-0 flex-1">
                                          <div className="flex items-center justify-between gap-2">
                                              <p className="text-sm font-bold truncate">{event.name}</p>
                                              <p className={`text-[11px] font-bold shrink-0 ${event.verified ? 'text-emerald-300' : 'text-white/50'}`}>
                                                  {event.verified ? 'Verified' : 'Open'}
                                              </p>
                                          </div>
                                          <p className="text-xs text-white/50 truncate">{when(event.date)}</p>
                                          <p className="text-xs text-white/50 truncate">{event.location || 'Location to be announced'}</p>
                                          {event.cancelledAt ? (
                                              <p className="text-xs text-amber-300">Cancelled{event.cancelReason ? ` · ${event.cancelReason}` : ''}</p>
                                          ) : null}
                                      </Link>
                                      <button
                                          type="button"
                                          onClick={() => void openChat('host', event.id)}
                                          className="shrink-0 px-2.5 py-1.5 border border-white/15 text-[10px] font-black uppercase tracking-widest"
                                      >
                                          Chat
                                      </button>
                                  </div>
                              ))
                            : null}
                        {tab === 'events' && live.length === 0 ? <p className="text-sm text-white/40">No upcoming or live events yet.</p> : null}

                        {tab === 'history' ? (
                            <input
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="Search history"
                                className="w-full bg-white/[0.04] border border-white/10 px-3 py-2.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/25"
                            />
                        ) : null}
                        {tab === 'history'
                            ? history.map((event) => (
                                  <div key={event.id} className="border border-white/10 px-3 py-2.5 flex items-center gap-3">
                                      <div className="min-w-0 flex-1">
                                          <div className="flex items-center justify-between gap-2">
                                              <p className="text-sm font-bold truncate">{event.name}</p>
                                              <p className={`text-[11px] font-bold shrink-0 ${event.verified ? 'text-emerald-300' : 'text-amber-300'}`}>
                                                  {event.verified ? 'Verified' : 'Did not verify'}
                                              </p>
                                          </div>
                                          <p className="text-xs text-white/50">{when(event.date)}</p>
                                      </div>
                                      <button
                                          type="button"
                                          onClick={() => void openChat('host', event.id)}
                                          className="shrink-0 px-2.5 py-1.5 border border-white/15 text-[10px] font-black uppercase tracking-widest"
                                      >
                                          Chat
                                      </button>
                                  </div>
                              ))
                            : null}
                        {tab === 'history' && history.length === 0 ? (
                            <p className="text-sm text-white/40">{needle ? 'No matching events.' : 'No past events yet.'}</p>
                        ) : null}

                        {tab === 'chats' ? (
                            <div className="space-y-3">
                                <input
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Search chats"
                                    className="w-full bg-white/[0.04] border border-white/10 px-3 py-2.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/25"
                                />
                                <button
                                    type="button"
                                    onClick={() => void openChat('platform')}
                                    className="w-full min-h-[48px] bg-white text-black text-[11px] font-black uppercase tracking-widest"
                                >
                                    Talk to Gate Protocol
                                </button>
                                <p className="text-sm text-white/45 leading-relaxed">
                                    Event chats stay between you and the event owner. Ask Gate Protocol only if that chat is not resolved.
                                </p>
                                {visibleThreads.map((thread) => (
                                    <Link
                                        key={thread.id}
                                        href={`/chat/${thread.id}`}
                                        className="block border border-white/10 px-3 py-2.5"
                                    >
                                        <p className="text-sm font-bold">{thread.kind === 'platform' ? 'Gate Protocol' : thread.eventName || 'Event chat'}</p>
                                        <p className="text-xs text-white/45 mt-0.5">
                                            {thread.kind === 'platform'
                                                ? 'Platform owner'
                                                : thread.status === 'escalated'
                                                  ? 'Escalated to Gate Protocol'
                                                  : 'Event owner'}
                                        </p>
                                        {thread.lastMessage ? <p className="text-xs text-white/60 mt-1 truncate">{thread.lastMessage}</p> : null}
                                    </Link>
                                ))}
                                {visibleThreads.length === 0 ? (
                                    <p className="text-sm text-white/40">{needle ? 'No matching chats.' : 'No chats yet.'}</p>
                                ) : null}
                            </div>
                        ) : null}
                    </>
                ) : null}
                {error ? (
                    <div className="space-y-2">
                        <p className="text-sm text-red-300">{error}</p>
                        <button
                            type="button"
                            onClick={() => {
                                setLoading(true);
                                void load();
                            }}
                            className="min-h-[40px] px-3 border border-white/15 text-[10px] font-black uppercase tracking-widest"
                        >
                            Try again
                        </button>
                    </div>
                ) : null}
            </main>
            <PageFooter />
        </div>
    );
}
