'use client';

import dynamic from 'next/dynamic';
import { GateLoader } from '@/components/GateLoader';

const OrganizerDashboard = dynamic(
    () =>
        import('@/components/organizer/OrganizerDashboard').then((m) => m.OrganizerDashboard),
    {
        ssr: false,
        loading: () => <GateLoader fullScreen label="Loading host dashboard" />,
    }
);

export function OrganizerDashboardClient() {
    return <OrganizerDashboard />;
}
