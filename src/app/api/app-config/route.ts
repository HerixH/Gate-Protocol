import { NextResponse } from 'next/server';
import { attendanceMintChain, mintWantsBase, mintWantsSoroban } from '@/lib/attendance-mint';
import { stellarNetwork, stellarTreasury } from '@/lib/stellar-payment';
import { stepayConfigured } from '@/lib/stepay';
import { isSupabaseConfigured } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

/** Public client hints: DB + which attendance mint chains are enabled. */
export async function GET() {
    const mintChain = attendanceMintChain();
    return NextResponse.json(
        {
            databaseConfigured: isSupabaseConfigured,
            mintChain,
            mintSoroban: mintWantsSoroban(mintChain),
            mintBase: mintWantsBase(mintChain),
            stepayEnabled: stepayConfigured(),
            stellarNetwork: stellarNetwork(),
            stellarTreasury: stellarTreasury(),
            walletConnectProjectId: (process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || '').trim(),
        },
        { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
    );
}
