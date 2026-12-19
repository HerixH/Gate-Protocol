import { Platform } from 'react-native';
import { getAttendeeProfile, getAttendeeSession, getConfig, saveAttendeeProfile } from './api';
import { createGateWalletConnectModule } from './gate-wallet-connect';
import { isLikelyMobileDevice, pickMobileWallet } from './mobile-wallet-picker';
import { readSession, readWalletProfile, rememberWalletProfile, writeSession } from './session';

const ADDR = /^G[A-Z0-9]{55}$/i;

type KitModule = typeof import('@creit.tech/stellar-wallets-kit');
type KitGlobal = typeof globalThis & {
    __gateStellarKit?: Promise<KitModule>;
    __gateWalletConnectModule?: unknown;
};

export function shortAddr(addr: string) {
    if (addr.length < 12) return addr;
    return `${addr.slice(0, 4)}…${addr.slice(-4)}`;
}

export async function readWalletAddress() {
    const session = await readSession();
    return session?.stellarAddress && ADDR.test(session.stellarAddress) ? session.stellarAddress : null;
}

export async function lookupWalletProfile(address: string) {
    const local = await readWalletProfile(address);
    try {
        const remote = await getAttendeeProfile({ wallet: address });
        if (remote.found && remote.email) {
            const profile = { name: remote.name || local?.name || '', email: remote.email };
            await rememberWalletProfile(address, profile);
            return profile;
        }
    } catch {
        /* Use the local binding if the server is unreachable. */
    }
    return local;
}

export async function saveWalletAddress(address: string) {
    const session = await readSession();
    const profile = await lookupWalletProfile(address);
    const verifiedEmail = await getAttendeeSession().catch(() => null);
    const email = verifiedEmail || profile?.email || session?.email || '';
    const name = profile?.name || session?.name || '';
    if (verifiedEmail) {
        await saveAttendeeProfile({ name: name || 'Attendee', email: verifiedEmail, wallet: address });
    }
    await writeSession({
        name,
        email,
        stellarAddress: address,
    });
}

export async function clearWalletAddress() {
    const session = await readSession();
    if (!session) return;
    await writeSession({ name: session.name, email: session.email });
}

async function ensureKit(): Promise<KitModule> {
    const g = globalThis as KitGlobal;
    if (!g.__gateStellarKit) {
        g.__gateStellarKit = (async () => {
            const litHost = globalThis as typeof globalThis & { litIssuedWarnings?: Set<string> };
            litHost.litIssuedWarnings ??= new Set();
            litHost.litIssuedWarnings.add('dev-mode');
            const kit = await import('@creit.tech/stellar-wallets-kit');
            const { defaultModules } = await import('@creit.tech/stellar-wallets-kit/modules/utils');
            const config = await getConfig().catch(() => null);
            const testnet = (config?.stellarNetwork || 'testnet').toLowerCase() !== 'public';
            const origin = typeof window !== 'undefined' ? window.location.origin : 'https://gatefy.vercel.app';
            const projectId = (config?.walletConnectProjectId || process.env.EXPO_PUBLIC_WALLETCONNECT_PROJECT_ID || '').trim();
            const modules = [...defaultModules()];
            if (projectId) {
                if (!g.__gateWalletConnectModule) {
                    try {
                        g.__gateWalletConnectModule = await createGateWalletConnectModule({
                            projectId,
                            metadata: {
                                name: 'GATE PROTOCOL',
                                description: 'Stellar ticket payments and attendance verification',
                                url: origin,
                                icons: [`${origin}/favicon.ico`],
                            },
                            allowedChains: [testnet ? 'stellar:testnet' : 'stellar:pubnet'],
                        });
                    } catch {
                        g.__gateWalletConnectModule = undefined;
                    }
                }
                if (g.__gateWalletConnectModule) {
                    modules.push(g.__gateWalletConnectModule as (typeof modules)[number]);
                }
            }
            kit.StellarWalletsKit.init({
                modules,
                network: testnet ? kit.Networks.TESTNET : kit.Networks.PUBLIC,
            });
            return kit;
        })().catch((error) => {
            g.__gateStellarKit = undefined;
            throw error;
        });
    }
    return g.__gateStellarKit;
}

export async function connectWallet(): Promise<{ ok: true; address: string } | { ok: false; error: string }> {
    if (Platform.OS !== 'web') {
        return {
            ok: false,
            error: 'On the phone, paste the Stellar address from your wallet. Varial, LOBSTR, xBull, and other Stellar wallets all work.',
        };
    }
    try {
        const kit = await ensureKit();
        const connected = isLikelyMobileDevice()
            ? await (async () => {
                const walletId = await pickMobileWallet({
                    includeWalletConnect: true,
                });
                if (walletId === 'wallet_connect' && !(globalThis as KitGlobal).__gateWalletConnectModule) {
                    throw new Error('WalletConnect could not start on this site.');
                }
                kit.StellarWalletsKit.setWallet(walletId);
                const result = await kit.StellarWalletsKit.fetchAddress();
                document.getElementById('gate-mobile-wallet-picker')?.remove();
                document.querySelectorAll('w3m-modal').forEach((node) => {
                    const modal = node as HTMLElement & { close?: () => void };
                    try {
                        modal.close?.();
                    } catch {
                        /* ignore */
                    }
                    modal.style.display = 'none';
                });
                return result;
            })()
            : await kit.StellarWalletsKit.authModal();
        const address = (connected.address || '').trim().toUpperCase();
        if (!ADDR.test(address)) {
            return { ok: false, error: 'That wallet did not return a Stellar address.' };
        }
        await saveWalletAddress(address);
        return { ok: true, address };
    } catch (e) {
        const msg = e instanceof Error ? e.message : 'Wallet connection failed';
        if (/closed|cancel|reject|denied/i.test(msg)) {
            return { ok: false, error: 'Wallet connection cancelled.' };
        }
        if (/locked|another email|another wallet/i.test(msg)) {
            return { ok: false, error: msg };
        }
        return {
            ok: false,
            error: `${msg} Pick a Stellar wallet, or paste the address that starts with G.`,
        };
    }
}
