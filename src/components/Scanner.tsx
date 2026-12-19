'use client';

import React, { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/library';
import { GateLoader } from '@/components/GateLoader';
import { ConnectStellarButton } from '@/components/ConnectStellarButton';

interface ScannerProps {
    onScan: (data: string, email?: string) => void | Promise<void>;
    onClose: () => void;
    /** Parent is calling /api/verify */
    busy?: boolean;
    /** Inline status / error shown above the actions */
    status?: string | null;
    /** Email-only events: collect the registration email at the door */
    needEmail?: boolean;
    /** Prefill from session / profile */
    initialEmail?: string;
    onWalletConnected?: (address: string) => void;
}

export const Scanner: React.FC<ScannerProps> = ({
    onScan,
    onClose,
    busy = false,
    status = null,
    needEmail = false,
    initialEmail = '',
    onWalletConnected,
}) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [manualMode, setManualMode] = useState(true);
    const [manualCode, setManualCode] = useState('');
    const [email, setEmail] = useState(initialEmail);
    const submittingRef = useRef(false);
    const onScanRef = useRef(onScan);
    const needEmailRef = useRef(needEmail);
    const emailRef = useRef(email);
    onScanRef.current = onScan;
    needEmailRef.current = needEmail;
    emailRef.current = email;

    useEffect(() => {
        setEmail(initialEmail);
    }, [initialEmail]);

    useEffect(() => {
        if (manualMode || busy) return;
        const video = videoRef.current;
        if (!video) return;
        const codeReader = new BrowserMultiFormatReader();
        let cancelled = false;
        codeReader.tryPlayVideo = async (videoElement: HTMLVideoElement) => {
            if (!videoElement.paused && videoElement.readyState >= 2) return;
            try {
                await videoElement.play();
            } catch {
                /* Autoplay can fail until the user gesture; ZXing retries on canplay. */
            }
        };

        void codeReader.decodeFromVideoDevice(null, video, (result, err) => {
            if (cancelled) return;
            if (result && !submittingRef.current) {
                if (needEmailRef.current && !emailRef.current.trim()) {
                    setManualMode(true);
                    return;
                }
                submittingRef.current = true;
                void Promise.resolve(
                    onScanRef.current(result.getText().trim().toUpperCase(), emailRef.current.trim() || undefined)
                ).finally(() => {
                    submittingRef.current = false;
                });
                codeReader.reset();
            }
            if (err && err.name !== 'NotFoundException') {
                console.error(err);
            }
        });

        return () => {
            cancelled = true;
            codeReader.reset();
            video.pause();
            const stream = video.srcObject;
            if (stream instanceof MediaStream) {
                stream.getTracks().forEach((track) => track.stop());
            }
            video.srcObject = null;
        };
    }, [manualMode, busy]);

    const handleManualSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (busy || submittingRef.current) return;
        const code = manualCode.trim().toUpperCase();
        if (!code) return;
        if (needEmail && !email.trim()) return;
        submittingRef.current = true;
        void Promise.resolve(onScan(code, email.trim() || undefined)).finally(() => {
            submittingRef.current = false;
        });
    };

    const fieldClass =
        'w-full min-h-[52px] bg-white/[0.03] border border-white/15 px-4 py-3 text-center font-mono text-white placeholder:text-white/35 focus:outline-none focus:border-white/40 transition-colors disabled:opacity-50';

    return (
        <div className="fixed inset-0 z-[300] bg-black/95 backdrop-blur-3xl flex items-start sm:items-center justify-center px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[calc(4.75rem+env(safe-area-inset-bottom))] sm:p-6 md:pb-6">
            <div className="relative w-full max-w-xl max-h-[min(100%,calc(100dvh-6.25rem))] sm:max-h-[min(92dvh,44rem)] border border-white/10 bg-black overflow-y-auto">
                <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6 border-b border-white/10 bg-black">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-[10px] font-bold tracking-[0.22em] uppercase truncate">
                            {busy ? 'Verifying…' : 'Auth session active'}
                        </span>
                        <div
                            className={`w-1.5 h-1.5 rounded-full shrink-0 animate-pulse ${busy ? 'bg-amber-400' : 'bg-accent'}`}
                        />
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={busy}
                        aria-label="Close"
                        className="shrink-0 h-9 w-9 border border-white/20 text-white/80 hover:bg-white/10 disabled:opacity-40"
                    >
                        ×
                    </button>
                </div>

                <div className="px-4 py-5 sm:px-6 sm:py-6 space-y-5">
                    {needEmail ? (
                        <div className="space-y-2">
                            <label
                                htmlFor="scan-email"
                                className="block text-[10px] uppercase tracking-[0.18em] text-white/55 font-bold"
                            >
                                Registration email
                            </label>
                            <input
                                id="scan-email"
                                type="email"
                                value={email}
                                disabled={busy}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="you@example.com"
                                autoComplete="email"
                                className={`${fieldClass} text-sm`}
                            />
                        </div>
                    ) : null}

                    {manualMode ? (
                        <form onSubmit={handleManualSubmit} className="space-y-5">
                            <div className="space-y-2">
                                <label
                                    htmlFor="scan-code"
                                    className="block text-[10px] uppercase tracking-[0.18em] text-white/55 font-bold"
                                >
                                    Enter verification code
                                </label>
                                <input
                                    id="scan-code"
                                    type="text"
                                    value={manualCode}
                                    disabled={busy}
                                    onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                                    placeholder="E.G. XJ39K2L"
                                    autoCapitalize="characters"
                                    autoCorrect="off"
                                    spellCheck={false}
                                    inputMode="text"
                                    className={`${fieldClass} text-lg sm:text-xl tracking-[0.16em] sm:tracking-[0.22em] uppercase`}
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={busy || !manualCode.trim() || (needEmail && !email.trim())}
                                className="w-full min-h-[52px] px-4 border border-white/25 bg-white text-black hover:bg-neutral-200 transition-colors text-[11px] font-bold tracking-[0.16em] uppercase disabled:opacity-40 disabled:hover:bg-white"
                            >
                                {busy ? 'Verifying attendance…' : 'Authenticate'}
                            </button>
                        </form>
                    ) : (
                        <div className="space-y-3">
                            <p className="text-[10px] uppercase tracking-[0.18em] text-white/55 font-bold">
                                Optical scan
                            </p>
                            <div className="relative aspect-[4/3] sm:aspect-video bg-neutral-950 overflow-hidden border border-white/10">
                                <video ref={videoRef} className="w-full h-full object-cover opacity-60 grayscale" />
                                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                    <div className="relative w-40 h-40 sm:w-48 sm:h-48 border border-white/20">
                                        <div className="absolute top-0 left-0 w-2 h-2 border-t border-l border-white -translate-x-px -translate-y-px" />
                                        <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-white translate-x-px -translate-y-px" />
                                        <div className="absolute bottom-0 left-0 w-2 h-2 border-b border-l border-white -translate-x-px translate-y-px" />
                                        <div className="absolute bottom-0 right-0 w-2 h-2 border-b border-r border-white translate-x-px translate-y-px" />
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                {!busy ? <div className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse" /> : null}
                                <span className="text-[10px] uppercase tracking-[0.16em] font-mono text-white/55">
                                    {busy ? 'Verifying' : 'Point the camera at the code'}
                                </span>
                            </div>
                        </div>
                    )}

                    {busy ? <GateLoader label="Verifying attendance" className="py-1" /> : null}
                    {status ? (
                        <p
                            className={`text-[11px] tracking-[0.04em] text-center leading-relaxed ${
                                /fail|denied|invalid|register|connect|closed|error|network|email/i.test(status)
                                    ? 'text-amber-300/90'
                                    : 'text-white/70'
                            }`}
                        >
                            {status}
                        </p>
                    ) : (
                        <p className="text-[11px] text-white/50 text-center leading-relaxed">
                            {busy
                                ? 'Hang tight — check-in can take a few seconds.'
                                : needEmail
                                  ? 'Use the same email you registered with for this event.'
                                  : manualMode
                                    ? 'Verification codes are 8-character strings issued by the organizer.'
                                    : 'Keep the verification code inside the frame.'}
                        </p>
                    )}

                    <div className="pt-1">
                        <ConnectStellarButton onConnected={onWalletConnected} />
                    </div>

                    <div className="flex flex-col items-stretch gap-3 pt-1">
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => setManualMode(!manualMode)}
                            className="w-full min-h-[48px] border border-white/15 text-[11px] font-bold tracking-[0.14em] uppercase text-white/80 hover:bg-white/5 disabled:opacity-30"
                        >
                            {manualMode ? 'Switch to optical scan' : 'Enter code manually'}
                        </button>

                        <button
                            type="button"
                            onClick={onClose}
                            disabled={busy}
                            className="w-full min-h-[48px] border border-white/10 text-[11px] tracking-[0.16em] uppercase font-bold text-white/45 hover:bg-white/5 disabled:opacity-40"
                        >
                            Cancel session
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
