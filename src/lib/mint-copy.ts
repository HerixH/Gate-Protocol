/** Attendee-facing mint status. Never expose server setup details. */
export function publicMintPendingCopy(error?: string | null): string {
    const raw = (error || '').trim();
    if (
        raw &&
        /wallet|Freighter|stellar address|Connect a Base/i.test(raw) &&
        !/SOROBAN_|STELLAR_MINTER|BASE_POAP|BASE_MINTER|README|not configured|ATTENDANCE_MINT/i.test(raw)
    ) {
        return 'Check-in recorded. Connect a Stellar wallet to mint the on-chain proof.';
    }
    return 'Check-in recorded. The on-chain proof will appear here once it is minted.';
}

export function publicMintError(error?: string | null): string | null {
    if (!error) return null;
    return publicMintPendingCopy(error);
}
