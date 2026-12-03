import { attendanceMintChain, mintWantsSoroban } from '@/lib/attendance-mint';

/** Soroban contracts — attendance proof is the live contract surface. */
export const sorobanContracts = {
    status() {
        const chain = attendanceMintChain();
        return {
            contract: 'attendance_proof',
            path: 'contracts/soroban/attendance_proof',
            chain,
            live: mintWantsSoroban(chain),
            rules: [
                'One proof per event and attendee',
                'Non-transferable',
                'Minted after a verified check-in',
            ],
        };
    },
};
