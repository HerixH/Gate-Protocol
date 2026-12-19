'use client';
import Link from 'next/link';

const LINKS = [
    { label: 'About', href: '/about' },
    { label: 'Mine', href: '/mine' },
    { label: 'Host', href: '/organizer' },
    { label: 'Leaderboard', href: '/leaderboard' },
    { label: 'Developer', href: '/developer' },
    { label: 'Terms', href: '/terms' },
    { label: 'Privacy', href: '/privacy' },
] as const;

export function PageFooter() {
    return (
        <footer className="relative z-10 hidden md:block border-t border-white/5 bg-[#050505] mt-auto w-full max-w-[100vw] overflow-x-clip pb-[env(safe-area-inset-bottom)]">
            <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 lg:px-12 py-5 sm:py-6">
                <nav
                    aria-label="Footer"
                    className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 sm:gap-x-5 sm:gap-y-2.5"
                >
                    {LINKS.map((link) => (
                        <Link
                            key={link.label}
                            href={link.href}
                            onClick={(e) => e.stopPropagation()}
                            className="min-h-[32px] px-1 flex items-center justify-center text-[10px] tracking-[0.14em] sm:tracking-[0.28em] uppercase text-white/55 hover:text-white transition-colors font-bold whitespace-nowrap"
                        >
                            {link.label}
                        </Link>
                    ))}
                </nav>
            </div>

            <div className="border-t border-white/[0.03] px-4 py-3 text-center">
                <span className="block text-[9px] font-mono tracking-[0.12em] sm:tracking-[0.28em] text-white/40 uppercase leading-relaxed">
                    © 2026 GATE PROTOCOL. Built on Stellar.
                </span>
            </div>
        </footer>
    );
}
