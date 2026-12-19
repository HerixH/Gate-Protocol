import { NextResponse } from 'next/server';
import { getAttendance, mintResultToDbFields, peekCode, updateAttendanceMint, verifyCode } from '@/lib/codes';
import { getEventByCode, incrementAttendee } from '@/lib/events';
import { getRegistrationForEvent } from '@/lib/registrations';
import { getAttendeeProfile } from '@/lib/attendee-profile';
import { sendAttendanceVerifiedEmail } from '@/lib/email';
import { explorerUrlForMint, mintAttendanceProof } from '@/lib/attendance-mint';
import { publicMintError } from '@/lib/mint-copy';
import { gate } from '@/protocol';
import { createPublicClient, http, parseAbi } from 'viem';
import { base } from 'viem/chains';

const publicClient = createPublicClient({
    chain: base,
    transport: http()
});

const MINIMAL_ERC20_ABI = parseAbi([
    'function balanceOf(address account) view returns (uint256)'
]);

export async function POST(request: Request) {
    try {
        const { code: codeRaw, wallet, email: emailRaw, stellarAddress: stellarRaw } = await request.json();
        const code = typeof codeRaw === 'string' ? codeRaw.trim().toUpperCase() : '';
        const email = typeof emailRaw === 'string' ? emailRaw.trim().toLowerCase() : '';
        let stellarAddress =
            typeof stellarRaw === 'string' && /^G[A-Z0-9]{55}$/i.test(stellarRaw.trim())
                ? stellarRaw.trim().toUpperCase()
                : '';

        if (!code) {
            return NextResponse.json({ error: 'Code is required' }, { status: 400 });
        }

        const preview = await gate.attendance.previewCheckIn({
            code,
            wallet: typeof wallet === 'string' ? wallet : undefined,
            email: email || undefined,
        });
        if (preview.security.severity === 'block') {
            const status = preview.security.code === 'missing_code' || preview.security.code === 'unknown_code' ? 400 : 403;
            return NextResponse.json({ success: false, message: preview.security.message }, { status });
        }

        // Peek remains for VIP and mint. Security AI already allowed this code.
        const claim = await peekCode(code);
        const event = await getEventByCode(code);

        // 4. If it's a VIP event, check token balance
        if (event?.isVip && event.vipTokenAddress) {
            if (!wallet || wallet === '0xDEV') {
                return NextResponse.json({ success: false, message: 'Wallet connection required for VIP verification.' }, { status: 400 });
            }

            try {
                const balance = await publicClient.readContract({
                    address: event.vipTokenAddress as `0x${string}`,
                    abi: MINIMAL_ERC20_ABI,
                    functionName: 'balanceOf',
                    args: [wallet as `0x${string}`],
                });

                const minBalance = BigInt(event.vipMinBalance || '1');

                if (balance < minBalance) {
                    return NextResponse.json({
                        success: false,
                        message: `VIP Access Denied: You need at least ${event.vipMinBalance} tokens. Current balance: ${balance.toString()}`
                    }, { status: 403 });
                }
            } catch (err) {
                console.error('VIP Balance Check Error:', err);
                return NextResponse.json({ success: false, message: 'Failed to verify token ownership. Please check token address.' }, { status: 500 });
            }
        }

        // Resolve the registration wallet before writing attendance so mint can use it.
        let paymentTxHash: string | null = null;
        let toEmail = email;
        let attendeeName: string | null = null;
        if (event) {
            try {
                let reg = null as Awaited<ReturnType<typeof getRegistrationForEvent>>;
                if (email) {
                    reg = await getRegistrationForEvent(event.id, { email });
                }
                if (!reg && wallet && wallet !== '0xDEV') {
                    reg = await getRegistrationForEvent(event.id, { wallet });
                }
                toEmail = reg?.email?.trim() || email || '';
                attendeeName = reg?.name ?? null;
                paymentTxHash = reg?.paymentTxHash?.trim() || null;
                const registeredWallet =
                    reg?.wallet && /^G[A-Z0-9]{55}$/i.test(reg.wallet.trim())
                        ? reg.wallet.trim().toUpperCase()
                        : '';
                const profile = toEmail ? await getAttendeeProfile({ email: toEmail }) : null;
                const lockedWallet =
                    profile?.wallet && /^G[A-Z0-9]{55}$/i.test(profile.wallet.trim())
                        ? profile.wallet.trim().toUpperCase()
                        : '';
                if (registeredWallet) {
                    if (!stellarAddress) {
                        return NextResponse.json(
                            { success: false, message: 'Connect the Stellar wallet on this ticket to check in.' },
                            { status: 400 }
                        );
                    }
                    if (stellarAddress !== registeredWallet) {
                        return NextResponse.json(
                            { success: false, message: 'This ticket is locked to a different wallet.' },
                            { status: 409 }
                        );
                    }
                } else if (event.isBlockchain !== false && !stellarAddress) {
                    return NextResponse.json(
                        { success: false, message: 'Connect the Stellar wallet you used to register.' },
                        { status: 400 }
                    );
                } else if (stellarAddress && lockedWallet && stellarAddress !== lockedWallet) {
                    return NextResponse.json(
                        { success: false, message: 'This email is locked to a different wallet.' },
                        { status: 409 }
                    );
                }
                if (!stellarAddress && registeredWallet) stellarAddress = registeredWallet;
            } catch (e) {
                console.error('[verify] check-in email lookup error:', e);
            }
        }

        const attendanceWallet =
            (wallet && wallet !== '0xDEV' ? wallet : '') || stellarAddress || undefined;
        const { success, newCheckin, error: verifyError } = await verifyCode(
            code,
            attendanceWallet,
            event?.id,
            email || undefined
        );

        if (success) {
            let mint:
                | {
                      ok: boolean;
                      chain?: string;
                      txHash?: string;
                      tokenId?: string;
                      explorerUrl?: string;
                      baseTxHash?: string;
                      baseExplorerUrl?: string;
                      status?: string;
                      error?: string;
                  }
                | undefined;

            if (event) {
                if (newCheckin) {
                    await incrementAttendee(event.id);
                }

                // Mint on first check-in, and retry if a previous check-in recorded without a hash.
                try {
                    const existingMint = (await getAttendance()).find((row) => {
                        if (String(row.eventId || '').toLowerCase() !== event.id.toLowerCase()) return false;
                        if (email && (row.email || '').toLowerCase() === email) return true;
                        if (attendanceWallet && (row.wallet || '').toLowerCase() === attendanceWallet.toLowerCase()) {
                            return true;
                        }
                        return false;
                    });
                    if (
                        existingMint &&
                        (existingMint.mintStatus || '').toLowerCase() === 'minted' &&
                        (existingMint.mintTxHash || existingMint.mintBaseTxHash)
                    ) {
                        const txHash = existingMint.mintTxHash || existingMint.mintBaseTxHash || undefined;
                        mint = {
                            ok: true,
                            chain: existingMint.mintChain || 'soroban',
                            txHash,
                            tokenId: existingMint.mintTokenId || existingMint.mintBaseTokenId || undefined,
                            explorerUrl: explorerUrlForMint(existingMint.mintChain, txHash) || undefined,
                            baseTxHash: existingMint.mintBaseTxHash || undefined,
                            baseExplorerUrl: existingMint.mintBaseTxHash
                                ? explorerUrlForMint('base', existingMint.mintBaseTxHash) || undefined
                                : undefined,
                        };
                    } else {
                        const mintResult = await mintAttendanceProof({
                            eventId: event.id,
                            stellarAddress: stellarAddress || null,
                            evmWallet: wallet && wallet !== '0xDEV' && wallet.startsWith('0x') ? wallet : null,
                        });
                        mint = mintResult.ok
                            ? {
                                  ok: true,
                                  chain: mintResult.chain,
                                  txHash: mintResult.txHash,
                                  tokenId: mintResult.tokenId,
                                  explorerUrl: mintResult.explorerUrl,
                                  baseTxHash: mintResult.also?.txHash,
                                  baseExplorerUrl: mintResult.also?.explorerUrl,
                              }
                            : {
                                  ok: false,
                                  chain: mintResult.chain,
                                  status: mintResult.status,
                                  error: mintResult.error,
                              };

                        const fields = mintResultToDbFields(mintResult);
                        await updateAttendanceMint({
                            eventId: event.id,
                            wallet: attendanceWallet || null,
                            email: email || toEmail || null,
                            ...fields,
                        });
                    }
                } catch (e) {
                    console.error('[verify] attendance mint error:', e);
                    mint = {
                        ok: false,
                        chain: 'both',
                        status: 'failed',
                        error: e instanceof Error ? e.message : 'Mint failed',
                    };
                }

                if (newCheckin && toEmail) {
                    void sendAttendanceVerifiedEmail({
                        to: toEmail,
                        event,
                        attendeeName,
                        paymentTxHash,
                        ...(mint?.ok
                            ? {
                                  chain: mint.chain,
                                  txHash: mint.txHash,
                                  tokenId: mint.tokenId,
                                  explorerUrl: mint.explorerUrl,
                                  baseTxHash: mint.baseTxHash,
                                  baseExplorerUrl: mint.baseExplorerUrl,
                              }
                            : {}),
                    }).catch((e) => console.error('[verify] check-in email failed:', e));
                }
            }

            const publicMint = mint
                ? { ...mint, error: mint.ok ? undefined : publicMintError(mint.error) || undefined }
                : undefined;
            const mintedMessage = publicMint?.ok
                ? 'Attendance verified and minted on-chain.'
                : 'Attendance recorded.';

            if (event && !newCheckin) {
                return NextResponse.json({
                    success: true,
                    alreadyVerified: true,
                    message: publicMint?.ok
                        ? mintedMessage
                        : 'You have already verified attendance for this event.',
                    mint: publicMint,
                    paymentTxHash,
                });
            }

            return NextResponse.json({
                success: true,
                alreadyVerified: false,
                message: mintedMessage,
                mint: publicMint,
                paymentTxHash,
            });
        }

        return NextResponse.json(
            { success: false, message: verifyError || 'Verification failed.' },
            { status: 400 }
        );
    } catch (error) {
        console.error('Verification Route Error:', error);
        return NextResponse.json({ error: 'Verification failed' }, { status: 500 });
    }
}
