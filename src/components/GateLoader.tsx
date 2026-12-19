type Props = {
    label?: string;
    /** Fill the viewport. Use for route and dashboard waits. */
    fullScreen?: boolean;
    className?: string;
};

/** Shared waiting state: a spinner and a short label. */
export function GateLoader({ label = 'Loading', fullScreen = false, className = '' }: Props) {
    return (
        <div
            role="status"
            aria-live="polite"
            className={
                fullScreen
                    ? `min-h-screen bg-black text-white flex flex-col items-center justify-center gap-4 ${className}`
                    : `flex flex-col items-center justify-center gap-3 py-8 text-white ${className}`
            }
        >
            <span className="relative flex h-11 w-11" aria-hidden>
                <span className="absolute inset-0 rounded-full border border-white/15" />
                <span className="absolute inset-0 rounded-full border-2 border-transparent border-t-white animate-spin" />
                <span className="absolute inset-[7px] rounded-full border border-white/10 border-b-white/70 animate-spin [animation-duration:1.4s] [animation-direction:reverse]" />
            </span>
            <p className="text-[11px] uppercase tracking-[0.22em] text-white/55">{label}</p>
        </div>
    );
}
