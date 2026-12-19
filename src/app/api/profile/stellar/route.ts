import { NextResponse } from 'next/server';
import { getAttendeeProfile } from '@/lib/attendee-profile';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const STELLAR = /^G[A-Z0-9]{55}$/;

/**
 * Name and email already stored for a Freighter address:
 * host events they created, or registrations / check-ins under that wallet.
 */
export async function GET(request: Request) {
    const address = new URL(request.url).searchParams.get('address')?.trim() || '';
    if (!STELLAR.test(address)) {
        return NextResponse.json({ error: 'A Stellar address (G…) is required.' }, { status: 400 });
    }
    const saved = await getAttendeeProfile({ wallet: address });
    if (saved?.email) {
        return NextResponse.json({
            address,
            name: saved.name || null,
            email: saved.email,
            role: 'attendee',
        });
    }

    if (!isSupabaseConfigured) {
        return NextResponse.json({ address, name: null, email: null, role: null });
    }

    const db = getSupabase();
    const [hostEvent, registration, checkIn] = await Promise.all([
        db
            .from('events')
            .select('organizer_display_name, organizer, created_at')
            .eq('organizer', address)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle(),
        db
            .from('registrations')
            .select('name, email, registered_at')
            .eq('wallet', address)
            .order('registered_at', { ascending: false })
            .limit(1)
            .maybeSingle(),
        db
            .from('attendance')
            .select('email, checked_in_at')
            .eq('wallet', address)
            .order('checked_in_at', { ascending: false })
            .limit(1)
            .maybeSingle(),
    ]);

    const hostName =
        typeof hostEvent.data?.organizer_display_name === 'string'
            ? hostEvent.data.organizer_display_name.trim()
            : '';
    const regName = typeof registration.data?.name === 'string' ? registration.data.name.trim() : '';
    const regEmail = typeof registration.data?.email === 'string' ? registration.data.email.trim() : '';
    const checkEmail = typeof checkIn.data?.email === 'string' ? checkIn.data.email.trim() : '';

    const name = hostName || regName || null;
    const email = (regEmail || checkEmail || '').toLowerCase() || null;
    const role = hostName ? 'host' : name || email ? 'attendee' : null;

    return NextResponse.json({ address, name, email, role });
}
