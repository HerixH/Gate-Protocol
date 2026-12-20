'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { connectFreighter, disconnectFreighter, freighterAvailable } from '@/lib/stellar-freighter-pay';
import { readStellarAddress, STELLAR_SESSION_EVENT } from '@/lib/stellar-session';
import { isLikelyMobileDevice } from '@/lib/stellar-walletconnect';
import { readApiJson } from '@/lib/read-api-json';

function shortAddr(addr: string) {
    if (addr.length < 12) return addr;
    return `${addr.slice(0, 4)}…${addr.slice(-4)}`;
}

type Props = {
    className?: string;
    compact?: boolean;
    /** Full-width trigger (e.g. inside mobile menu). */
    fullWidth?: boolean;
    onStellarConnected?: (address: string) => void;
};

/** Connect / disconnect a Stellar wallet. The picker lists Varial and other Stellar wallets. */
export function ConnectWalletButton({
    className = '',
    compact = false,
    fullWidth = false,
    onStellarConnected,
}: Props) {
    const router = useRouter();
    const pathname = usePathname();
    const [stellar, setStellar] = useState<string | null>(null);
    const [pending, setPending] = useState<'connect' | 'disconnect' | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [mobileHint, setMobileHint] = useState(false);
    const onProfile = pathname === '/mine';
    const busy = pending !== null;

    useEffect(() => {
        const sync = () => setStellar(readStellarAddress());
        sync();
        window.addEventListener(STELLAR_SESSION_EVENT, sync);
        window.addEventListener('focus', sync);
        void freighterAvailable().then((ok) => {
            setMobileHint(!ok && isLikelyMobileDevice());
        });
        return () => {
            window.removeEventListener(STELLAR_SESSION_EVENT, sync);
            window.removeEventListener('focus', sync);
        };
    }, []);

    const connectStellar = async () => {
        setPending('connect');
        setError(null);
        const r = await connectFreighter();
        if (!r.ok) {
            setPending(null);
            setError(r.error);
            return;
        }
        setStellar(r.address);
        try {
            const sessionRes = await fetch('/api/attendee/session', { credentials: 'include', cache: 'no-store' });
            const session = await readApiJson<{ authenticated?: boolean; email?: string | null }>(sessionRes).catch(
                (): { authenticated?: boolean; email?: string | null } => ({})
            );
            if (session?.authenticated && session.email) {
                const profile = await readApiJson<{
                    wallet?: string | null;
                    name?: string | null;
                }>(
                    await fetch(`/api/profile/attendee?email=${encodeURIComponent(session.email)}`, {
                        credentials: 'include',
                        cache: 'no-store',
                    })
                ).catch((): { wallet?: string | null; name?: string | null } => ({}));
                const locked = typeof profile.wallet === 'string' ? profile.wallet.trim().toUpperCase() : '';
                if (locked && locked !== r.address.toUpperCase()) {
                    await disconnectFreighter();
                    setStellar(null);
                    setPending(null);
                    setError('This email is locked to another wallet. Enter the code sent to that email to change it.');
                    return;
                }
                const savedRes = await fetch('/api/profile/attendee', {
                    method: 'POST',
                    credentials: 'include',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        email: session.email,
                        name: profile.name || session.email.split('@')[0],
                        wallet: r.address,
                    }),
                });
                const saved = await readApiJson<{ error?: string }>(savedRes).catch((): { error?: string } => ({}));
                if (!savedRes.ok || saved.error) {
                    const lockError =
                        typeof saved.error === 'string' &&
                        /locked to another wallet|locked to a different wallet/i.test(saved.error);
                    if (lockError) {
                        await disconnectFreighter();
                        setStellar(null);
                        setPending(null);
                        setError(saved.error || 'This email is locked to another wallet.');
                        return;
                    }
                    setError(saved.error || 'Wallet connected. Could not save it to your email yet.');
                }
            }
        } catch {
            setError('Wallet connected. Could not save it to your email yet.');
        }
        setPending(null);
        onStellarConnected?.(r.address);
        if (!onProfile) router.push('/mine');
    };

    const onDisconnect = async () => {
        setPending('disconnect');
        setError(null);
        await disconnectFreighter();
        setStellar(null);
        setPending(null);
    };

    const openProfile = () => {
        if (!onProfile) router.push('/mine');
    };

    const btnClass = fullWidth
        ? 'w-full min-h-[48px] px-4 py-3 border border-white/25 bg-white text-black text-[12px] font-black tracking-[0.16em] uppercase hover:bg-neutral-200 disabled:opacity-50'
        : compact
          ? 'px-3 py-2 border border-white/25 bg-white text-black text-[9px] font-bold tracking-wide hover:bg-neutral-200 disabled:opacity-50'
          : 'px-4 py-2.5 border border-white/25 bg-white text-black text-[11px] font-bold tracking-wide hover:bg-neutral-200 disabled:opacity-50';

    const disconnectClass = fullWidth
        ? 'w-full min-h-[48px] px-4 py-3 border border-white/20 text-[12px] font-mono tracking-[0.12em] text-white/85 hover:bg-white/5 disabled:opacity-50'
        : compact
          ? 'px-3 py-2 border border-white/20 text-[9px] font-mono uppercase tracking-wider text-white/80 hover:bg-white/5 disabled:opacity-50'
          : 'px-4 py-2.5 border border-white/20 text-[11px] font-mono text-white/80 hover:bg-white/5 disabled:opacity-50';

    if (stellar) {
        return (
            <div className={`flex flex-col items-stretch gap-1 ${fullWidth ? 'w-full' : ''} ${className}`}>
                <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                        if (onProfile) void onDisconnect();
                        else openProfile();
                    }}
                    title={onProfile ? 'Disconnect wallet' : 'View profile'}
                    className={disconnectClass}
                >
                    {pending === 'disconnect'
                        ? 'Disconnecting…'
                        : pending === 'connect'
                          ? 'Connecting…'
                          : `Stellar ${shortAddr(stellar)}`}
                </button>
                {error ? (
                    <p className={`text-[9px] text-amber-300/90 leading-snug ${fullWidth ? '' : 'text-right'}`}>
                        {error}
                    </p>
                ) : null}
            </div>
        );
    }

    return (
        <div className={`flex flex-col gap-1 ${fullWidth ? 'w-full' : ''} ${className}`}>
            <button
                type="button"
                disabled={busy}
                onClick={() => void connectStellar()}
                className={btnClass}
            >
                {pending === 'connect' ? 'Connecting…' : 'Connect Wallet'}
            </button>
            {mobileHint && !error && !compact ? (
                <p
                    className={`text-[9px] text-white/40 leading-snug ${fullWidth ? '' : 'text-right'}`}
                >
                    On this phone, open WalletConnect
                </p>
            ) : null}
            {error ? (
                <p className={`text-[9px] text-amber-300/90 leading-snug ${fullWidth ? '' : 'text-right'}`}>
                    {error}
                </p>
            ) : null}
        </div>
    );
}
