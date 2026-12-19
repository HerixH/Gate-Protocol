import '@/lib/suppress-lit-dev-mode';
import { createAppKit } from '@reown/appkit/core';
import { mainnet } from '@reown/appkit/networks';
import { SignClient } from '@walletconnect/sign-client';
import UniversalProvider from '@walletconnect/universal-provider';
import { disconnect, parseError } from '@creit.tech/stellar-wallets-kit/sdk';
import { activeAddress, selectedNetwork, wcSessionPaths } from '@creit.tech/stellar-wallets-kit/state';
import { ModuleType, Networks } from '@creit.tech/stellar-wallets-kit/types';

const WALLET_CONNECT_ID = 'wallet_connect';
const PUBLIC = 'stellar:pubnet';
const TESTNET = 'stellar:testnet';

type SignClientInstance = Awaited<ReturnType<typeof SignClient.init>>;
type AppKitModal = ReturnType<typeof createAppKit>;

export type GateWalletConnectParams = {
    projectId: string;
    metadata: {
        name: string;
        description: string;
        url: string;
        icons: string[];
    };
    allowedChains: Array<typeof PUBLIC | typeof TESTNET>;
};

/**
 * WalletConnect Core warns when Init() runs twice. The kit module starts
 * SignClient and AppKit separately, and each one initializes Core. This module
 * creates one SignClient and gives that same client to AppKit.
 */
export class GateWalletConnectModule {
    moduleType = ModuleType.BRIDGE_WALLET;
    productId = WALLET_CONNECT_ID;
    productName = 'WalletConnect';
    productUrl = 'https://walletconnect.com/';
    productIcon = 'https://stellar.creit.tech/wallet-icons/walletconnect.png';
    signClient: SignClientInstance;
    modal: AppKitModal;
    private allowedChains: Array<typeof PUBLIC | typeof TESTNET>;

    constructor(
        params: GateWalletConnectParams,
        signClient: SignClientInstance,
        modal: AppKitModal
    ) {
        this.allowedChains = params.allowedChains;
        this.signClient = signClient;
        this.modal = modal;
        const events = signClient as unknown as {
            on: (event: string, listener: (payload: { topic?: string } | string) => void) => void;
        };
        events.on('display_uri', (uri) => {
            if (typeof uri === 'string') this.modal.open({ uri });
        });
        events.on('session_delete', (ev) => {
            if (typeof ev !== 'string' && ev.topic) void this.closeSession(ev.topic);
        });
    }

    async isAvailable() {
        return !!this.signClient && !!this.modal;
    }

    async isPlatformWrapper() {
        const stellar = (globalThis as { stellar?: { provider?: string; platform?: string } }).stellar;
        return (
            (stellar?.provider === 'freighter' || stellar?.provider === 'varial') &&
            stellar?.platform === 'mobile'
        );
    }

    private async runChecks() {
        if (!(await this.isAvailable())) {
            throw parseError(new Error('WalletConnect modules has not been started yet.'));
        }
    }

    async getAddress() {
        await this.runChecks();
        if (selectedNetwork.value !== Networks.PUBLIC && selectedNetwork.value !== Networks.TESTNET) {
            throw parseError(new Error(`Network ${selectedNetwork.value} is not supported by WalletConnect.`));
        }
        const chains = this.allowedChains.length ? this.allowedChains : [PUBLIC];
        const { uri, approval } = await this.signClient.connect({
            requiredNamespaces: {
                stellar: {
                    methods: ['stellar_signXDR'],
                    chains,
                    events: [],
                },
            },
            optionalNamespaces: {
                stellar: {
                    methods: [
                        'stellar_signAndSubmitXDR',
                        'stellar_signAuthEntry',
                        'stellar_signMessage',
                    ],
                    chains,
                    events: [],
                },
            },
        });
        if (uri) this.modal.open({ uri });
        try {
            const session = await approval();
            const accounts = session.namespaces.stellar.accounts.map((account) => account.split(':')[2]);
            wcSessionPaths.value = [
                ...wcSessionPaths.value,
                ...accounts.map((publicKey) => ({ publicKey, topic: session.topic })),
            ];
            this.modal.close();
            return { address: accounts[0] };
        } catch (e) {
            this.modal.close();
            throw e;
        }
    }

    private targetSession(opts?: { address?: string }) {
        const address = opts?.address || activeAddress.value;
        const path = wcSessionPaths.value.find((item) => item.publicKey === address);
        if (!path) {
            throw parseError(new Error('No WalletConnect session found or it expired for the selected address.'));
        }
        return path;
    }

    private chainId(networkPassphrase?: string) {
        return networkPassphrase === Networks.PUBLIC ? PUBLIC : TESTNET;
    }

    async signTransaction(xdr: string, opts?: { networkPassphrase?: string; address?: string }) {
        await this.runChecks();
        const { topic } = this.targetSession(opts);
        const { signedXDR } = await this.signClient.request<{ signedXDR: string }>({
            topic,
            chainId: this.chainId(opts?.networkPassphrase),
            request: { method: 'stellar_signXDR', params: { xdr } },
        });
        return { signedTxXdr: signedXDR };
    }

    async signAndSubmitTransaction(xdr: string, opts?: { networkPassphrase?: string; address?: string }) {
        await this.runChecks();
        const { topic } = this.targetSession(opts);
        const result = await this.signClient.request<{ status: string }>({
            topic,
            chainId: this.chainId(opts?.networkPassphrase),
            request: { method: 'stellar_signAndSubmitXDR', params: { xdr } },
        });
        if (result.status !== 'success' && result.status !== 'pending') {
            throw parseError(new Error(`Unexpected status from wallet: ${result.status}`));
        }
        return { status: result.status };
    }

    async signAuthEntry(authEntry: string, opts?: { networkPassphrase?: string; address?: string }) {
        await this.runChecks();
        const { topic } = this.targetSession(opts);
        const { signedAuthEntry, signerAddress } = await this.signClient.request<{
            signedAuthEntry: string;
            signerAddress: string;
        }>({
            topic,
            chainId: this.chainId(opts?.networkPassphrase),
            request: { method: 'stellar_signAuthEntry', params: { entryXdr: authEntry } },
        });
        return { signedAuthEntry, signerAddress };
    }

    async signMessage(message: string, opts?: { networkPassphrase?: string; address?: string }) {
        await this.runChecks();
        const { topic } = this.targetSession(opts);
        const { signedMessage, signerAddress } = await this.signClient.request<{
            signedMessage: string;
            signerAddress: string;
        }>({
            topic,
            chainId: this.chainId(opts?.networkPassphrase),
            request: { method: 'stellar_signMessage', params: { message } },
        });
        return { signedMessage, signerAddress };
    }

    async disconnect() {
        const sessions = await this.getSessions();
        for (const session of sessions) {
            await this.closeSession(session.topic);
        }
    }

    async getSessions() {
        return this.signClient.session.values;
    }

    async closeSession(topic: string, reason?: string) {
        wcSessionPaths.value = wcSessionPaths.value.filter((path) => path.topic !== topic);
        if (wcSessionPaths.value.length === 0) disconnect();
        await this.signClient.disconnect({
            topic,
            reason: { message: reason || 'Session closed', code: -1 },
        });
    }

    async getNetwork(): Promise<{ network: string; networkPassphrase: string }> {
        throw { code: -3, message: 'WalletConnect does not support the "getNetwork" function' };
    }
}

export async function createGateWalletConnectModule(params: GateWalletConnectParams) {
    const signClient = await SignClient.init({
        projectId: params.projectId,
        metadata: params.metadata,
    });
    const provider = await UniversalProvider.init({
        client: signClient as never,
        projectId: params.projectId,
        metadata: params.metadata,
    });
    const modal = createAppKit({
        projectId: params.projectId,
        metadata: params.metadata,
        manualWCControl: true,
        enableReconnect: true,
        networks: [mainnet],
        universalProvider: provider as never,
        featuredWalletIds: [
            '997a355c8f682468706a76cff1b004a7115f505fb962dac54b6e9b442dd1c380',
            '76a3d548a08cf402f5c7d021f24fd2881d767084b387a5325df88bc3d4b6f21b',
            '9c78aee7d8a771255942334d06d2cbab89e2178ee49fee4ea3b6c78032fcac76',
        ],
    });
    return new GateWalletConnectModule(params, signClient, modal);
}
