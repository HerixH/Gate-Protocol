import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'gate-attendee';
const VAULT_KEY = 'gate-wallet-profiles';

export type AttendeeSession = {
    name: string;
    email: string;
    stellarAddress?: string;
};

type WalletVault = Record<string, { name: string; email: string }>;

export async function readSession(): Promise<AttendeeSession | null> {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    try {
        const parsed = JSON.parse(raw) as AttendeeSession;
        if (!parsed.email && !parsed.stellarAddress) return null;
        return {
            name: parsed.name || '',
            email: parsed.email || '',
            stellarAddress: parsed.stellarAddress,
        };
    } catch {
        return null;
    }
}

export async function writeSession(session: AttendeeSession): Promise<void> {
    await AsyncStorage.setItem(KEY, JSON.stringify(session));
    if (session.stellarAddress && session.email) {
        await rememberWalletProfile(session.stellarAddress, {
            name: session.name,
            email: session.email,
        });
    }
}

export async function clearSession(): Promise<void> {
    const current = await readSession();
    if (current?.stellarAddress && current.email) {
        await rememberWalletProfile(current.stellarAddress, {
            name: current.name,
            email: current.email,
        });
    }
    await AsyncStorage.removeItem(KEY);
}

async function readVault(): Promise<WalletVault> {
    const raw = await AsyncStorage.getItem(VAULT_KEY);
    if (!raw) return {};
    try {
        const parsed = JSON.parse(raw) as WalletVault;
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
        return {};
    }
}

export async function rememberWalletProfile(
    wallet: string,
    profile: { name: string; email: string }
): Promise<void> {
    const address = wallet.trim().toUpperCase();
    if (!address || !profile.email.trim()) return;
    const vault = await readVault();
    vault[address] = { name: profile.name.trim(), email: profile.email.trim().toLowerCase() };
    await AsyncStorage.setItem(VAULT_KEY, JSON.stringify(vault));
}

export async function readWalletProfile(wallet: string): Promise<{ name: string; email: string } | null> {
    const vault = await readVault();
    const row = vault[wallet.trim().toUpperCase()];
    if (!row?.email) return null;
    return { name: row.name || '', email: row.email };
}
