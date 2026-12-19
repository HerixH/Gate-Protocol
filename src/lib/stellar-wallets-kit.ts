'use client';

import { clientStellarNetwork } from '@/lib/stellar-client-config';
import { pickMobileWallet } from '@/lib/mobile-wallet-picker';
import { isLikelyMobileDevice } from '@/lib/stellar-walletconnect';

type KitModule = typeof import('@creit.tech/stellar-wallets-kit');

type KitGlobal = typeof globalThis & {
    __gateStellarKit?: Promise<KitModule>;
    __gateWalletConnectModule?: unknown;
    __gateWalletConnectPromise?: Promise<unknown | null>;
    __gateWalletConnectError?: string;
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

function walletConnectStartError(error: unknown): string {
    const message = kitErrorMessage(error, 'WalletConnect failed to start');
    if (/origin not allowed|unauthorized|interrupted while trying to subscribe/i.test(message)) {
        return 'WalletConnect is blocked on this domain. Add this site in the Reown allowlist, then try again.';
    }
    return message;
}

async function loadKitModules(): Promise<{
    kit: KitModule;
    defaultModules: () => unknown[];
    testnet: boolean;
}> {
    await import('@/lib/suppress-lit-dev-mode');
    const kit = await import('@creit.tech/stellar-wallets-kit');
    const { defaultModules } = await import('@creit.tech/stellar-wallets-kit/modules/utils');
    return {
        kit,
        defaultModules: defaultModules as () => unknown[],
        testnet: clientStellarNetwork() === 'testnet',
    };
}

function initKit(kit: KitModule, modules: unknown[], testnet: boolean) {
    kit.StellarWalletsKit.init({
        modules: modules as Parameters<typeof kit.StellarWalletsKit.init>[0]['modules'],
        network: testnet ? kit.Networks.TESTNET : kit.Networks.PUBLIC,
    });
}

async function ensureWalletConnectModule(): Promise<unknown | null> {
    const projectId = walletConnectProjectId();
    if (!projectId) return null;
    const g = kitSlot();
    if (g.__gateWalletConnectModule) return g.__gateWalletConnectModule;
    if (!g.__gateWalletConnectPromise) {
        g.__gateWalletConnectPromise = (async () => {
            const litHost = window as Window & { litIssuedWarnings?: Set<string> };
            litHost.litIssuedWarnings ??= new Set();
            litHost.litIssuedWarnings.add('dev-mode');
            const { createGateWalletConnectModule } = await import('@/lib/gate-wallet-connect');
            const testnet = clientStellarNetwork() === 'testnet';
            const created = await createGateWalletConnectModule({
                projectId,
                metadata: {
                    name: 'GATE PROTOCOL',
                    description: 'Stellar ticket payments and attendance verification',
                    url: appOrigin(),
                    icons: [`${appOrigin()}/favicon.ico`],
                },
                allowedChains: [testnet ? 'stellar:testnet' : 'stellar:pubnet'],
            });
            g.__gateWalletConnectModule = created;
            g.__gateWalletConnectError = undefined;
            return created;
        })().catch((error) => {
            g.__gateWalletConnectPromise = undefined;
            g.__gateWalletConnectError = walletConnectStartError(error);
            return null;
        });
    }
    return g.__gateWalletConnectPromise;
}

function dismissWalletPopups() {
    if (typeof document === 'undefined') return;
    document.getElementById('gate-mobile-wallet-picker')?.remove();
    const module = kitSlot().__gateWalletConnectModule as { modal?: { close?: () => void } } | undefined;
    try {
        module?.modal?.close?.();
    } catch {
        /* The WalletConnect modal may already be closed. */
    }
    document.querySelectorAll('w3m-modal').forEach((node) => {
        const modal = node as HTMLElement & { close?: () => void };
        try {
            modal.close?.();
        } catch {
            /* ignore */
        }
        modal.classList.remove('open');
        modal.style.display = 'none';
    });
}

async function ensureWalletConnectOnKit(kit: KitModule): Promise<KitModule> {
    const module = await ensureWalletConnectModule();
    if (!module) {
        throw new Error(
            kitSlot().__gateWalletConnectError ||
                'WalletConnect could not start on this site.'
        );
    }
    const { defaultModules, testnet } = await loadKitModules();
    initKit(kit, [...defaultModules(), module], testnet);
    return kit;
}

/** Load the multi-wallet kit once in the browser. */
export async function ensureStellarWalletsKit(): Promise<KitModule> {
    if (typeof window === 'undefined') {
        throw new Error('Stellar wallets are only available in the browser.');
    }
    const g = kitSlot();
    if (!g.__gateStellarKit) {
        g.__gateStellarKit = (async () => {
            const { kit, defaultModules, testnet } = await loadKitModules();
            const modules = [...defaultModules()];
            if (walletConnectProjectId()) {
                const waitMs = isLikelyMobileDevice() ? 8000 : 2500;
                const walletConnect = await Promise.race([
                    ensureWalletConnectModule(),
                    new Promise<null>((resolve) => {
                        window.setTimeout(() => resolve(null), waitMs);
                    }),
                ]);
                if (walletConnect) {
                    modules.push(walletConnect);
                }
            }
            initKit(kit, modules, testnet);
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
        if (isLikelyMobileDevice()) {
            const pickPromise = pickMobileWallet({
                includeWalletConnect: Boolean(walletConnectProjectId()),
            });
            const kitPromise = ensureStellarWalletsKit();
            const walletId = await pickPromise;
            let kit = await kitPromise;
            try {
                const current = await kit.StellarWalletsKit.getAddress();
                if (current.address && /^G[A-Z0-9]{55}$/.test(current.address)) {
                    return { ok: true, address: current.address };
                }
            } catch {
                /* No wallet selected yet. */
            }
            if (walletId === 'wallet_connect') {
                kit = await ensureWalletConnectOnKit(kit);
            }
            kit.StellarWalletsKit.setWallet(walletId);
            const connected = await kit.StellarWalletsKit.fetchAddress();
            dismissWalletPopups();
            const address = connected.address?.trim().toUpperCase();
            if (!address || !/^G[A-Z0-9]{55}$/.test(address)) {
                return { ok: false, error: 'That wallet did not return a Stellar address.' };
            }
            return { ok: true, address };
        }
        const kit = await ensureStellarWalletsKit();
        try {
            const current = await kit.StellarWalletsKit.getAddress();
            if (current.address && /^G[A-Z0-9]{55}$/.test(current.address)) {
                return { ok: true, address: current.address };
            }
        } catch {
            /* No wallet selected yet. */
        }
        const { address } = await kit.StellarWalletsKit.authModal();
        dismissWalletPopups();
        if (!address || !/^G[A-Z0-9]{55}$/.test(address)) {
            return { ok: false, error: 'That wallet did not return a Stellar address.' };
        }
        return { ok: true, address };
    } catch (error) {
        dismissWalletPopups();
        const message = kitErrorMessage(error, 'Wallet connection failed');
        if (/closed|cancel|reject|denied/i.test(message)) {
            return { ok: false, error: 'Wallet connection cancelled.' };
        }
        return { ok: false, error: walletConnectStartError(error) };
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
