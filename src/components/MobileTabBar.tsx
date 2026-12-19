'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Calendar, Home, Menu, ScanLine, User } from 'lucide-react';

const MENU_PATHS = new Set([
    '/menu',
    '/about',
    '/leaderboard',
    '/developer',
    '/terms',
    '/privacy',
]);

const TABS = [
    { href: '/', label: 'Home', icon: Home },
    { href: '/?scan=1', label: 'Scan', icon: ScanLine },
    { href: '/organizer', label: 'Host', icon: Calendar },
    { href: '/mine', label: 'Mine', icon: User },
    { href: '/menu', label: 'Menu', icon: Menu },
] as const;

function tabIsActive(label: string, pathname: string, scanOpen: boolean) {
    if (label === 'Home') return pathname === '/' && !scanOpen;
    if (label === 'Scan') return scanOpen;
    if (label === 'Host') return pathname.startsWith('/organizer');
    if (label === 'Mine') return pathname === '/mine' || pathname.startsWith('/chat');
    if (label === 'Menu') return MENU_PATHS.has(pathname);
    return false;
}

export function MobileTabBar() {
    const pathname = usePathname() || '/';
    const searchParams = useSearchParams();
    const scanOpen = pathname === '/' && searchParams.get('scan') === '1';

    if (pathname.startsWith('/admin')) return null;

    return (
        <nav
            aria-label="App"
            className="md:hidden fixed bottom-0 left-0 right-0 z-[60] border-t border-white/10 bg-[#050505] pb-[max(0.5rem,env(safe-area-inset-bottom))]"
        >
            <div className="flex min-h-[56px] items-stretch">
                {TABS.map((tab) => {
                    const Icon = tab.icon;
                    const active = tabIsActive(tab.label, pathname, scanOpen);
                    return (
                        <Link
                            key={tab.label}
                            href={tab.href}
                            aria-current={active ? 'page' : undefined}
                            className={`flex min-h-[48px] flex-1 flex-col items-center justify-center gap-1 px-1 pt-2 ${
                                active ? 'text-white' : 'text-white/40'
                            }`}
                        >
                            <Icon size={22} strokeWidth={active ? 2.4 : 1.8} aria-hidden="true" />
                            <span className="text-[11px] font-bold tracking-[0.02em]">{tab.label}</span>
                        </Link>
                    );
                })}
            </div>
        </nav>
    );
}
