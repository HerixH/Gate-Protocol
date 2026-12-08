'use client';

import { useState } from 'react';

type Props = {
    eventId: string;
    email: string;
    name: string;
    wallet?: string | null;
    amountUsdc: number;
    disabled?: boolean;
    onAlreadyRegistered?: (info: {
        email?: string | null;
        name?: string | null;
        wallet?: string | null;
    }) => void;
};

/**
 * Starts a Stepay checkout. Docs: https://stepay.pro/developers
 */
export function StepayPayButton({
    eventId,
    email,
    name,
    wallet,
    amountUsdc,
    disabled,
    onAlreadyRegistered,
}: Props) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const startCheckout = async () => {
        setError('');
        setBusy(true);
        try {
            const res = await fetch('/api/payments/stepay/checkout', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    eventId,
                    email: email.trim(),
                    name: name.trim(),
                    ...(wallet ? { wallet } : {}),
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                if (
                    data.alreadyRegistered === true ||
                    data.error === 'Already registered'
                ) {
                    if (onAlreadyRegistered) {
                        onAlreadyRegistered({
                            email: data.email ?? email.trim().toLowerCase(),
                            name: data.name ?? name.trim(),
                            wallet: data.wallet ?? wallet ?? null,
                        });
                        return;
                    }
                    setError('Already registered — use Connect with email to verify.');
                    return;
                }
                setError(typeof data.error === 'string' ? data.error : 'Could not start Mobile money checkout.');
                return;
            }
            const url = typeof data.checkoutUrl === 'string' ? data.checkoutUrl : '';
            if (!url) {
                setError('Mobile money checkout did not return a payment link.');
                return;
            }
            // Persist identity so return redirect can show "registered" before/without webhook race.
            try {
                const pending = {
                    email: email.trim().toLowerCase(),
                    name: name.trim(),
                    eventId,
                    at: Date.now(),
                };
                sessionStorage.setItem(`gatefy-stepay-pending-${eventId}`, JSON.stringify(pending));
                localStorage.setItem(
                    `gatefy-reg-${eventId}`,
                    JSON.stringify({ email: pending.email, name: pending.name })
                );
                sessionStorage.setItem(
                    `gatefy-reg-${eventId}`,
                    JSON.stringify({ email: pending.email, name: pending.name })
                );
            } catch {
                /* ignore */
            }
            window.location.href = url;
        } catch {
            setError('Network error starting Mobile money checkout.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="space-y-4 rounded-sm border border-emerald-400/30 bg-emerald-500/[0.07] p-4">
            <div>
                <p className="text-[11px] uppercase tracking-[0.22em] text-emerald-200 font-black">
                    Pay with Mobile money
                </p>
                <p className="mt-1 text-[13px] leading-snug text-white/70">
                    Pay <span className="text-white font-semibold">{amountUsdc} USDC</span> with mobile money.
                    You come back here and registration finishes on its own.
                </p>
            </div>
            {!email.trim() || !name.trim() ? (
                <p className="text-[12px] leading-relaxed text-white/45">
                    Enter your name and email first.
                </p>
            ) : null}
            {error ? <p className="text-[12px] leading-relaxed text-red-300">{error}</p> : null}
            <button
                type="button"
                disabled={disabled || busy || !email.trim() || !name.trim()}
                onClick={() => void startCheckout()}
                className="min-h-12 w-full bg-emerald-400 px-4 text-[12px] font-black uppercase tracking-[0.16em] text-black hover:bg-emerald-300 disabled:opacity-50"
            >
                {busy ? 'Opening checkout…' : `Pay ${amountUsdc} USDC`}
            </button>
        </div>
    );
}
