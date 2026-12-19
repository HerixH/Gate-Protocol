'use client';

import Link from 'next/link';
import { BrandMark } from '@/components/BrandMark';
import { ConnectWalletButton } from '@/components/ConnectWalletButton';
import { PageFooter } from '@/components/PageFooter';

const ITEMS = [
    { label: 'Mine', href: '/mine' },
    { label: 'Your events', href: '/organizer' },
    { label: 'Leaderboard', href: '/leaderboard' },
    { label: 'About', href: '/about' },
    { label: 'Developer', href: '/developer' },
    { label: 'Terms', href: '/terms' },
    { label: 'Privacy', href: '/privacy' },
] as const;

export default function MenuPage() {
    return (
        <div className="min-h-screen bg-background text-foreground flex flex-col">
            <nav className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-4 sm:px-6 py-4 sm:py-5 lg:px-12 pt-[max(1rem,env(safe-area-inset-top))] bg-black/95 backdrop-blur-xl border-b border-white/5">
                <Link href="/" aria-label="Gate Protocol">
                    <BrandMark size={40} />
                </Link>
                <Link href="/" className="text-[9px] tracking-[0.3em] uppercase text-white/40 hover:text-white font-bold">
                    Home
                </Link>
            </nav>
            <main className="pt-28 pb-16 px-5 max-w-2xl mx-auto w-full flex-1 space-y-6">
                <div>
                    <p className="text-[9px] tracking-[0.35em] uppercase text-white/35 font-bold">Gate Protocol</p>
                    <h1 className="text-4xl font-black tracking-tighter mt-2">Menu</h1>
                </div>
                <div className="border border-white/10 bg-white/[0.02]">
                    {ITEMS.map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            className="flex min-h-[56px] items-center justify-between gap-3 border-b border-white/10 px-4 text-[15px] font-bold text-white last:border-b-0"
                        >
                            <span>{item.label}</span>
                            <span className="text-white/35" aria-hidden="true">
                                ›
                            </span>
                        </Link>
                    ))}
                </div>
                <div className="border border-white/10 p-5 space-y-3">
                    <p className="text-[9px] tracking-[0.35em] uppercase text-white/35 font-bold">Stellar wallet</p>
                    <ConnectWalletButton fullWidth />
                </div>
            </main>
            <PageFooter />
        </div>
    );
}
