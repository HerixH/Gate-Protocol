import AsyncStorage from '@react-native-async-storage/async-storage';

export type VerifiedCache = {
    eventId: string;
    email: string;
    tokenId?: string;
    paymentTx?: string;
    paymentExplorer?: string;
    checkInTx?: string;
    checkInExplorer?: string;
    baseTx?: string;
    baseExplorer?: string;
    mintError?: string;
};

function key(eventId: string, email: string) {
    return `gate-verified-${eventId.trim().toLowerCase()}-${email.trim().toLowerCase()}`;
}

export async function writeVerifiedCache(row: VerifiedCache) {
    if (!row.eventId || !row.email) return;
    await AsyncStorage.setItem(key(row.eventId, row.email), JSON.stringify(row));
}

export async function readVerifiedCache(eventId: string, email: string): Promise<VerifiedCache | null> {
    if (!eventId || !email) return null;
    const raw = await AsyncStorage.getItem(key(eventId, email));
    if (!raw) return null;
    try {
        return JSON.parse(raw) as VerifiedCache;
    } catch {
        return null;
    }
}
