function Node({
    title,
    subtitle,
}: {
    title: string;
    subtitle?: string;
}) {
    return (
        <div className="border border-white/10 bg-white/[0.03] px-3 py-3 text-center">
            <p className="text-[10px] sm:text-[11px] font-black tracking-[0.16em] uppercase text-white">{title}</p>
            {subtitle ? (
                <p className="mt-1 text-[10px] font-mono tracking-wide text-white/40">{subtitle}</p>
            ) : null}
        </div>
    );
}

function Spine() {
    return <div className="mx-auto h-5 w-px bg-white/15" aria-hidden />;
}

const AI = [
    {
        title: 'Organizer AI',
        items: ['Event creation', 'Analytics', 'Pricing', 'Insights'],
    },
    {
        title: 'Attendee AI',
        items: ['Discovery', 'Recommendations', 'Purchasing', 'Planning'],
    },
    {
        title: 'Security AI',
        items: ['Fraud', 'Risk', 'Abuse', 'Detection'],
    },
] as const;

export function ProtocolArchitecture() {
    return (
        <section aria-label="GATE PROTOCOL architecture" className="space-y-0">
            <h2 className="text-lg font-black tracking-tight text-white mb-6 uppercase">Architecture</h2>

            <Node title="GATE PROTOCOL" />
            <Spine />

            <div className="grid grid-cols-2 gap-3">
                <div className="space-y-3">
                    <Node title="Event engine" />
                    <Node title="Event database" />
                </div>
                <div className="space-y-3">
                    <Node title="Ticket engine" />
                    <Node title="Ticket state" />
                </div>
            </div>

            <Spine />
            <Node title="Payment engine" />
            <Spine />
            <Node title="Stellar / USDC" />
            <Spine />
            <Node title="Soroban contracts" />
            <Spine />

            <div className="grid grid-cols-2 gap-3">
                <div className="space-y-3">
                    <Node title="Access engine" />
                    <Node title="QR / NFC" />
                </div>
                <div className="space-y-3">
                    <Node title="Attendance" />
                    <Node title="Check-in" />
                </div>
            </div>

            <Spine />
            <Node title="GATE AI layer" />
            <Spine />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {AI.map((col) => (
                    <div key={col.title} className="border border-white/10 bg-white/[0.02] p-3">
                        <p className="text-[10px] font-black tracking-[0.14em] uppercase text-white mb-2">{col.title}</p>
                        <ul className="space-y-1">
                            {col.items.map((item) => (
                                <li key={item} className="text-[11px] text-white/50">
                                    {item}
                                </li>
                            ))}
                        </ul>
                    </div>
                ))}
            </div>

            <Spine />
            <Node title="GATE API / SDK" />
            <Spine />
            <Node title="Third-party apps" />
        </section>
    );
}
