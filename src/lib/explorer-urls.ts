import { clientStellarNetwork } from '@/lib/stellar-client-config';

export function baseExplorerTxUrl(txHash: string): string {
    const raw = (process.env.NEXT_PUBLIC_BASE_CHAIN || process.env.BASE_CHAIN || 'baseSepolia')
        .trim()
        .toLowerCase();
    const host = raw === 'base' || raw === 'mainnet' ? 'basescan.org' : 'sepolia.basescan.org';
    return `https://${host}/tx/${txHash}`;
}

export function stellarExplorerTxUrl(txHash: string): string {
    const net = clientStellarNetwork() === 'testnet' ? 'testnet' : 'public';
    return `https://stellar.expert/explorer/${net}/tx/${txHash}`;
}

export function explorerUrlForMint(chain: string | null | undefined, txHash: string | null | undefined): string | null {
    if (!txHash) return null;
    const c = (chain || '').toLowerCase();
    if (c === 'base') return baseExplorerTxUrl(txHash);
    if (txHash.startsWith('0x')) return baseExplorerTxUrl(txHash);
    return stellarExplorerTxUrl(txHash);
}
