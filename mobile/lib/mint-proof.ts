import { getRegistration, mintAttendance } from './api';
import { publicMintPendingCopy } from './mint-copy';
import { readSignedInAttendee } from './signed-in';
import { connectWallet } from './wallet';

const ADDR = /^G[A-Z0-9]{55}$/i;

function stellarOf(value?: string | null) {
    const addr = (value || '').trim();
    return ADDR.test(addr) ? addr.toUpperCase() : '';
}

async function submitMint(eventId: string, email: string, stellarAddress?: string) {
    const minted = await mintAttendance({
        eventId,
        email,
        stellarAddress: stellarAddress || undefined,
    });
    if (minted.txHash) return minted;
    throw new Error(minted.error || 'Mint pending');
}

export async function mintCheckInProof(eventId: string, email: string) {
    const mail = email.trim().toLowerCase();
    const who = await readSignedInAttendee();
    const registration = await getRegistration(eventId, mail).catch(() => null);
    let stellarAddress = stellarOf(who.stellarAddress) || stellarOf(registration?.wallet);
    if (!stellarAddress) {
        const connected = await connectWallet();
        if (connected.ok) stellarAddress = stellarOf(connected.address);
    }

    try {
        return await submitMint(eventId, mail, stellarAddress);
    } catch (e) {
        const message = e instanceof Error ? e.message : '';
        throw new Error(publicMintPendingCopy(message));
    }
}
