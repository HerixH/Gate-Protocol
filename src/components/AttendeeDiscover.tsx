'use client';

import { useEffect, useState } from 'react';

type Recommendation = {
    eventId: string;
    name: string;
    location: string;
    priceUsdc: number;
    plan: string;
};

/** Attendee AI — discovery and purchase plans from the protocol layer. */
export function AttendeeDiscover({ onSelect }: { onSelect?: (eventId: string) => void }) {
    const [rows, setRows] = useState<Recommendation[]>([]);

    useEffect(() => {
        let cancelled = false;
        fetch('/api/v1/discover', { cache: 'no-store' })
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                if (cancelled || !data || !Array.isArray(data.recommendations)) return;
                setRows(data.recommendations.slice(0, 3));
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, []);

    if (!rows.length) return null;

    return (
        <section aria-label="Attendee AI" className="space-y-2">
            <p className="text-[10px] uppercase tracking-[0.3em] font-black text-white">Attendee AI</p>
            <div className="grid gap-2">
                {rows.map((row) => (
                    <button
                        key={row.eventId}
                        type="button"
                        onClick={() => onSelect?.(row.eventId)}
                        className="text-left border border-white/10 bg-white/[0.02] px-3 py-3 hover:border-white/25"
                    >
                        <p className="text-[11px] font-bold text-white">{row.name}</p>
                        <p className="mt-1 text-[10px] text-white/45">
                            {row.priceUsdc > 0 ? `${row.priceUsdc} USDC` : 'Free'}
                            {row.location ? ` · ${row.location}` : ''}
                        </p>
                        <p className="mt-1 text-[10px] text-white/55 leading-relaxed">{row.plan}</p>
                    </button>
                ))}
            </div>
        </section>
    );
}
