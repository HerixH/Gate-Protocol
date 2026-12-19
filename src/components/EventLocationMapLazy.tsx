'use client';

import dynamic from 'next/dynamic';
import type { GeoPoint } from '@/lib/osm-location';
import { GateLoader } from '@/components/GateLoader';

const EventLocationMap = dynamic(
    () => import('@/components/EventLocationMap').then((m) => m.EventLocationMap),
    {
        ssr: false,
        loading: () => (
            <div className="h-40 border border-white/10 bg-white/[0.02] flex items-center justify-center">
                <GateLoader label="Loading map" className="py-0" />
            </div>
        ),
    }
);

export function EventLocationMapLazy({
    location,
    countryCode,
    allowPin,
    onPinned,
    compact,
    className,
}: {
    location: string;
    countryCode?: string;
    allowPin?: boolean;
    onPinned?: (point: GeoPoint) => void;
    compact?: boolean;
    className?: string;
}) {
    if (!location.trim() && !countryCode) return null;
    return (
        <EventLocationMap
            location={location.trim()}
            countryCode={countryCode}
            allowPin={allowPin}
            onPinned={onPinned}
            compact={compact}
            className={className}
        />
    );
}
