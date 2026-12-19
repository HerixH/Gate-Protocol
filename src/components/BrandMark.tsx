export function BrandMark({ size = 40 }: { size?: number }) {
    return (
        <span
            className="inline-flex shrink-0 items-center justify-center overflow-hidden border border-white/18 bg-black"
            style={{ width: size, height: size }}
        >
            <svg
                viewBox="0 0 64 64"
                width={size}
                height={size}
                role="img"
                aria-label="Gate Protocol"
            >
                <rect width="64" height="64" fill="#000" />
                <path
                    d="M8 20V8h12M44 8h12v12M8 44v12h12M44 56h12V44"
                    fill="none"
                    stroke="#fff"
                    strokeWidth="2.4"
                    strokeLinecap="square"
                />
                <path d="M18 50V20h28v30h-8V28H26v22h-8Z" fill="#fff" />
                <circle cx="32" cy="36" r="4" fill="#22d3ee" />
            </svg>
        </span>
    );
}
