'use client';

import { useEffect, useState } from 'react';
import {
    clientStellarNetwork,
    clientStellarTreasury,
    clientStellarUsdcIssuer,
    setClientStellarTreasury,
} from '@/lib/stellar-client-config';
import { connectFreighter, freighterAvailable, payTicketUsdcWithFreighter } from '@/lib/stellar-freighter-pay';
import { readStellarAddress } from '@/lib/stellar-session';
import { isLikelyMobileDevice } from '@/lib/stellar-walletconnect';

type Props = {
    amountUsdc: number;
    /** Optional memo (e.g. email) — max 28 chars on Stellar text memo */
    memoHint?: string;
    onPaid: (txHash: string) => void;
    onConnected?: (address: string) => void;
    disabled?: boolean;
};

/**
 * Stellar USDC pay panel (wallet connect → pay → parent gets tx hash).
 * Desktop: Freighter extension. Mobile: WalletConnect → Freighter Mobile.
 */
export function StellarPayPanel({ amountUsdc, memoHint, onPaid, onConnected, disabled }: Props) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [address, setAddress] = useState<string | null>(null);
    const [mobileHint, setMobileHint] = useState(false);
    const [treasury, setTreasury] = useState(clientStellarTreasury);
    const network = clientStellarNetwork();
    const issuer = clientStellarUsdcIssuer();

    useEffect(() => {
        const saved = readStellarAddress();
        setAddress(saved);
        void freighterAvailable().then((ok) => {
            setMobileHint(!ok && isLikelyMobileDevice());
        });
        if (!clientStellarTreasury()) {
            void fetch('/api/app-config', { cache: 'no-store' })
                .then((res) => (res.ok ? res.json() : null))
                .then((data) => {
                    const next = typeof data?.stellarTreasury === 'string' ? data.stellarTreasury.trim() : '';
                    if (/^G[A-Z0-9]{55}$/.test(next)) {
                        setClientStellarTreasury(next);
                        setTreasury(next);
                    }
                })
                .catch(() => {});
        }
    }, []);

    const handleConnect = async () => {
        setError('');
        setBusy(true);
        try {
            const r = await connectFreighter();
            if (!r.ok) {
                setError(r.error);
                return;
            }
            setAddress(r.address);
            onConnected?.(r.address);
        } finally {
            setBusy(false);
        }
    };

    const handlePay = async () => {
        setError('');
        setBusy(true);
        try {
            const r = await payTicketUsdcWithFreighter(amountUsdc, memoHint);
            if (!r.ok) {
                setError(r.error);
                return;
            }
            setAddress(r.address);
            onConnected?.(r.address);
            onPaid(r.hash);
        } finally {
            setBusy(false);
        }
    };

    const short = address ? `${address.slice(0, 4)}…${address.slice(-4)}` : '';

    return (
        <div className="space-y-4 rounded-sm border border-violet-400/30 bg-violet-500/[0.07] p-4">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-[11px] uppercase tracking-[0.22em] text-violet-200 font-black">
                        Pay with Stellar
                    </p>
                    <p className="mt-1 text-[13px] text-white/70 leading-snug">
                        Send <span className="text-white font-semibold">{amountUsdc} USDC</span>, then register.
                    </p>
                </div>
                <span className="shrink-0 rounded-full border border-violet-300/30 px-2 py-1 text-[10px] uppercase tracking-widest text-violet-200/80">
                    {network}
                </span>
            </div>
            {address ? (
                <p className="flex items-center gap-2 text-[12px] font-mono text-violet-100">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Connected {short}
                </p>
            ) : (
                <p className="text-[12px] leading-relaxed text-white/50">
                    {mobileHint
                        ? 'On a phone, pick Freighter in the prompt. The Freighter app opens for approval.'
                        : 'Connect Freighter, then pay. The transaction hash fills in automatically.'}
                </p>
            )}
            {!treasury ? (
                <p className="text-[12px] leading-relaxed text-amber-300/90">
                    Stellar payments are not ready yet. The treasury address is missing.
                </p>
            ) : null}
            <div className="flex flex-col gap-2">
                {!address ? (
                    <button
                        type="button"
                        disabled={busy || disabled}
                        onClick={() => void handleConnect()}
                        className="min-h-12 w-full border border-violet-300/40 px-4 text-[12px] font-black uppercase tracking-[0.16em] text-violet-50 hover:bg-violet-500/20 disabled:opacity-40"
                    >
                        {busy ? 'Connecting…' : 'Connect wallet'}
                    </button>
                ) : null}
                <button
                    type="button"
                    disabled={busy || disabled}
                    onClick={() => void handlePay()}
                    className="min-h-12 w-full bg-violet-500 px-4 text-[12px] font-black uppercase tracking-[0.16em] text-black hover:bg-violet-400 disabled:opacity-40"
                >
                    {busy ? 'Waiting for wallet…' : `Pay ${amountUsdc} USDC`}
                </button>
            </div>
            {error ? <p className="text-[12px] leading-relaxed text-red-300">{error}</p> : null}
            <p className="sr-only">Asset issuer {issuer}</p>
        </div>
    );
}
