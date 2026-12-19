'use client';

import { clientStellarNetwork } from '@/lib/stellar-client-config';
import { pickMobileWallet } from '@/lib/mobile-wallet-picker';
import { isLikelyMobileDevice } from '@/lib/stellar-walletconnect';

type KitModule = typeof import('@creit.tech/stellar-wallets-kit');

type KitGlobal = typeof globalThis & {
    __gateStellarKit?: Promise<KitModule>;
    __gateWalletConnectModule?: unknown;
};

function kitSlot(): KitGlobal {
    return globalThis as KitGlobal;
}

function walletConnectProjectId(): string {
    return process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID?.trim() || '';
}

function appOrigin(): string {
    if (typeof window !== 'undefined' && window.location?.origin) {
        return window.location.origin;
    }
    return (process.env.NEXT_PUBLIC_APP_URL || 'https://www.gateprotocol.xyz').replace(/\/$/, '');
}

function kitErrorMessage(error: unknown, fallback: string): string {
    if (!error) return fallback;
    if (typeof error === 'string' && error.trim()) return error;
    if (error instanceof Error && error.message.trim()) return error.message;
    if (typeof error === 'object' && error && 'message' in error) {
        const message = String((error as { message?: unknown }).message || '').trim();
        if (message) return message;
    }
    return fallback;
}

/** Load the multi-wallet kit once in the browser. */
export async function ensureStellarWalletsKit(): Promise<KitModule> {
    if (typeof window === 'undefined') {
        throw new Error('Stellar wallets are only available in the browser.');
    }
    const g = kitSlot();
    if (!g.__gateStellarKit) {
        g.__gateStellarKit = (async () => {
            await import('@/lib/suppress-lit-dev-mode');
            const kit = await import('@creit.tech/stellar-wallets-kit');
            const { defaultModules } = await import('@creit.tech/stellar-wallets-kit/modules/utils');
            const testnet = clientStellarNetwork() === 'testnet';
            const projectId = walletConnectProjectId();
            const modules = [...defaultModules()];
            if (projectId) {
                if (!g.__gateWalletConnectModule) {
                    const litHost = window as Window & { litIssuedWarnings?: Set<string> };
                    litHost.litIssuedWarnings ??= new Set();
                    litHost.litIssuedWarnings.add('dev-mode');
                    const { createGateWalletConnectModule } = await import('@/lib/gate-wallet-connect');
                    const created = createGateWalletConnectModule({
                        projectId,
                        metadata: {
                            name: 'GATE PROTOCOL',
                            description: 'Stellar ticket payments and attendance verification',
                            url: appOrigin(),
                            icons: [`${appOrigin()}/favicon.ico`],
                        },
                        allowedChains: [testnet ? 'stellar:testnet' : 'stellar:pubnet'],
                    });
                    const waitMs = isLikelyMobileDevice() ? 8000 : 2500;
                    g.__gateWalletConnectModule = await Promise.race([
                        created,
                        new Promise<null>((resolve) => {
                            window.setTimeout(() => resolve(null), waitMs);
                        }),
                    ]);
                    if (!g.__gateWalletConnectModule) {
                        void created.then((mod) => {
                            g.__gateWalletConnectModule = mod;
                        }).catch(() => undefined);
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

export async function connectStellarWallet(): Promise<
    { ok: true; address: string } | { ok: false; error: string }
> {
    try {
        const kit = await ensureStellarWalletsKit();
        try {
            const current = await kit.StellarWalletsKit.getAddress();
            if (current.address && /^G[A-Z0-9]{55}$/.test(current.address)) {
                return { ok: true, address: current.address };
            }
        } catch {
            /* No wallet selected yet. */
        }
        if (isLikelyMobileDevice()) {
            const walletId = await pickMobileWallet({
                includeWalletConnect: Boolean(kitSlot().__gateWalletConnectModule),
            });
            kit.StellarWalletsKit.setWallet(walletId);
            const connected = await kit.StellarWalletsKit.fetchAddress();
            const address = connected.address?.trim().toUpperCase();
            if (!address || !/^G[A-Z0-9]{55}$/.test(address)) {
                return { ok: false, error: 'That wallet did not return a Stellar address.' };
            }
            return { ok: true, address };
        }
        const { address } = await kit.StellarWalletsKit.authModal();
        if (!address || !/^G[A-Z0-9]{55}$/.test(address)) {
            return { ok: false, error: 'That wallet did not return a Stellar address.' };
        }
        return { ok: true, address };
    } catch (error) {
        const message = kitErrorMessage(error, 'Wallet connection failed');
        if (/closed|cancel|reject|denied/i.test(message)) {
            return { ok: false, error: 'Wallet connection cancelled.' };
        }
        return { ok: false, error: message };
    }
}

export async function signStellarTransaction(
    xdr: string,
    opts: { address: string; networkPassphrase: string }
): Promise<{ ok: true; signedXdr: string } | { ok: false; error: string }> {
    try {
        const kit = await ensureStellarWalletsKit();
        const signed = await kit.StellarWalletsKit.signTransaction(xdr, {
            address: opts.address,
            networkPassphrase: opts.networkPassphrase,
        });
        const signedXdr = signed.signedTxXdr?.trim();
        if (!signedXdr) return { ok: false, error: 'Wallet returned an empty signature.' };
        return { ok: true, signedXdr };
    } catch (error) {
        const message = kitErrorMessage(error, 'Wallet declined to sign');
        if (/closed|cancel|reject|denied/i.test(message)) {
            return { ok: false, error: 'Payment cancelled in wallet' };
        }
        return { ok: false, error: message };
    }
}

export async function disconnectStellarWallet(): Promise<void> {
    try {
        const kit = await ensureStellarWalletsKit();
        await kit.StellarWalletsKit.disconnect();
    } catch {
        /* ignore */
    }
}
