'use client';

/**
 * Stellar wallet connect — sign and submit USDC ticket payments.
 * The wallet picker supports Varial/Freighter and other Stellar wallets.
 */

import { isConnected as freighterIsConnected } from '@stellar/varial-sdk';
import {
    Asset,
    Horizon,
    Memo,
    Networks,
    Operation,
    TransactionBuilder,
} from '@stellar/stellar-sdk';
import {
    clientStellarHorizonUrl,
    clientStellarNetwork,
    clientStellarTreasury,
    clientStellarUsdcIssuer,
    formatStellarAmount,
} from '@/lib/stellar-client-config';
import {
    clearStellarAddress,
    readStellarConnectMode,
    writeStellarAddress,
    type StellarConnectMode,
} from '@/lib/stellar-session';
import {
    connectStellarWallet,
    disconnectStellarWallet,
    signStellarTransaction,
} from '@/lib/stellar-wallets-kit';
import { disconnectWalletConnect } from '@/lib/stellar-walletconnect';

export type FreighterPayResult =
    | { ok: true; hash: string; address: string }
    | { ok: false; error: string };

function networkPassphrase(): string {
    return clientStellarNetwork() === 'testnet' ? Networks.TESTNET : Networks.PUBLIC;
}

/** True if Freighter extension is available in the browser. */
export async function freighterAvailable(): Promise<boolean> {
    try {
        const r = await freighterIsConnected();
        return !!r.isConnected;
    } catch {
        return false;
    }
}

/**
 * Open the Stellar wallet picker and return the public key (G…).
 * Supports Varial/Freighter, LOBSTR, xBull, Albedo, and other Stellar wallets.
 */
export async function connectFreighter(): Promise<
    { ok: true; address: string; mode: StellarConnectMode } | { ok: false; error: string }
> {
    const connected = await connectStellarWallet();
    if (!connected.ok) return connected;
    writeStellarAddress(connected.address, 'kit');
    return { ok: true, address: connected.address, mode: 'kit' };
}

/** Disconnect the selected Stellar wallet and clear the local session. */
export async function disconnectFreighter(): Promise<void> {
    const mode = readStellarConnectMode();
    clearStellarAddress();
    await disconnectStellarWallet();
    if (mode === 'walletconnect') {
        await disconnectWalletConnect();
    }
}

/**
 * Build a classic USDC payment, sign with the selected Stellar wallet, submit to Horizon.
 */
export async function payTicketUsdcWithFreighter(
    amountUsdc: number,
    memo?: string
): Promise<FreighterPayResult> {
    const treasury = clientStellarTreasury();
    if (!treasury || !/^G[A-Z0-9]{55}$/.test(treasury)) {
        return {
            ok: false,
            error: 'Stellar treasury not configured (NEXT_PUBLIC_STELLAR_TREASURY).',
        };
    }
    if (!Number.isFinite(amountUsdc) || amountUsdc <= 0) {
        return { ok: false, error: 'Invalid ticket amount' };
    }

    const connected = await connectFreighter();
    if (!connected.ok) return connected;
    const address = connected.address;

    const server = new Horizon.Server(clientStellarHorizonUrl());
    let account;
    try {
        account = await server.loadAccount(address);
    } catch {
        return {
            ok: false,
            error:
                clientStellarNetwork() === 'testnet'
                    ? 'Account not found on Testnet. Fund it via Friendbot first.'
                    : 'Stellar account not found or not funded on Public Network.',
        };
    }

    const usdc = new Asset('USDC', clientStellarUsdcIssuer());
    const amount = formatStellarAmount(amountUsdc);
    const builder = new TransactionBuilder(account, {
        fee: '100000',
        networkPassphrase: networkPassphrase(),
    }).addOperation(
        Operation.payment({
            destination: treasury,
            asset: usdc,
            amount,
        })
    );

    const memoText = (memo ?? '').trim().slice(0, 28);
    if (memoText) builder.addMemo(Memo.text(memoText));

    const tx = builder.setTimeout(180).build();
    const unsignedXdr = tx.toXDR();

    try {
        const signed = await signStellarTransaction(unsignedXdr, {
            networkPassphrase: networkPassphrase(),
            address,
        });
        if (!signed.ok) return signed;
        const signedXdr = signed.signedXdr;

        const signedTx = TransactionBuilder.fromXDR(signedXdr, networkPassphrase());
        const result = await server.submitTransaction(signedTx);
        const hash = (result as { hash?: string }).hash;
        if (!hash || !/^[a-fA-F0-9]{64}$/.test(hash)) {
            return { ok: false, error: 'Payment submitted but hash missing from Horizon response' };
        }
        return { ok: true, hash, address };
    } catch (e: unknown) {
        const anyErr = e as {
            response?: { data?: { extras?: { result_codes?: unknown } } };
            message?: string;
        };
        const codes = anyErr?.response?.data?.extras?.result_codes;
        if (codes) {
            return { ok: false, error: `Stellar rejected payment: ${JSON.stringify(codes)}` };
        }
        const msg = e instanceof Error ? e.message : 'Payment failed';
        if (/User declined|rejected|denied/i.test(msg)) {
            return { ok: false, error: 'Payment cancelled in wallet' };
        }
        return { ok: false, error: msg };
    }
}
