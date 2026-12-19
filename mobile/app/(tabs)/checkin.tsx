import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import {
    checkIn,
    getRegistration,
    getVerifiedAttendance,
    listEvents,
    mintAttendance,
    verifyAttendance,
} from '../../lib/api';
import { writeSession } from '../../lib/session';
import { readSignedInAttendee } from '../../lib/signed-in';
import { connectWallet } from '../../lib/wallet';
import { mintCheckInProof } from '../../lib/mint-proof';
import { readVerifiedCache, writeVerifiedCache } from '../../lib/verified-cache';
import { colors } from '../../lib/theme';
import { Loader } from '../../components/Loader';
import { VerifiedAttendanceCard } from '../../components/VerifiedAttendanceCard';

function stellarOf(value?: string | null) {
    const addr = (value || '').trim();
    return /^G[A-Z0-9]{55}$/i.test(addr) ? addr.toUpperCase() : '';
}

function stopOpenCameras() {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.querySelectorAll('video').forEach((video) => {
        const stream = video.srcObject;
        if (stream instanceof MediaStream) {
            stream.getTracks().forEach((track) => track.stop());
            video.srcObject = null;
        }
    });
}

type VerifiedView = {
    eventId: string;
    eventName: string;
    name: string;
    email: string;
    tokenId: string;
    paymentTx: string;
    paymentExplorer: string;
    checkInTx: string;
    checkInExplorer: string;
    baseTx: string;
    baseExplorer: string;
    mintError: string;
};

export default function CheckInScreen() {
    const { code: codeParam } = useLocalSearchParams<{ code?: string }>();
    const [permission, requestPermission] = useCameraPermissions();
    const [email, setEmail] = useState('');
    const [name, setName] = useState('');
    const [signedIn, setSignedIn] = useState(false);
    const [manual, setManual] = useState('');
    const [status, setStatus] = useState('');
    const [verified, setVerified] = useState<VerifiedView | null>(null);
    const [busy, setBusy] = useState(false);
    const [minting, setMinting] = useState(false);
    const [scanned, setScanned] = useState(false);
    const [cameraOpen, setCameraOpen] = useState(true);
    const [focused, setFocused] = useState(true);
    const scrollRef = useRef<ScrollView>(null);
    const manualRef = useRef(manual);
    manualRef.current = manual;
    const cameraLive = focused && cameraOpen && !verified;

    const loadSignedIn = useCallback(async () => {
        const who = await readSignedInAttendee();
        if (who.email) {
            setEmail(who.email);
            setName(who.name);
            setSignedIn(true);
        }
        return who;
    }, []);

    const showVerifiedIfReady = useCallback(async (codeRaw: string, mail: string, whoName: string) => {
        const code = codeRaw.trim().toUpperCase();
        if (!code || !mail) return;
        const events = await listEvents().catch(() => null);
        const event = events?.events.find((item) => item.verificationCode?.toUpperCase() === code);
        if (!event) return;
        const cached = await readVerifiedCache(event.id, mail);
        const attendance = await getVerifiedAttendance(event.id, mail).catch(() => null);
        const registration = await getRegistration(event.id, mail).catch(() => null);
        if (!attendance?.verified && !cached) return;
        const next: VerifiedView = {
            eventId: event.id,
            eventName: event.name,
            name: whoName || registration?.name || '',
            email: mail,
            tokenId: attendance?.mint?.tokenId || cached?.tokenId || '',
            paymentTx: registration?.paymentTxHash || cached?.paymentTx || '',
            paymentExplorer: registration?.paymentExplorerUrl || cached?.paymentExplorer || '',
            checkInTx: attendance?.mint?.txHash || cached?.checkInTx || '',
            checkInExplorer: attendance?.mint?.explorerUrl || cached?.checkInExplorer || '',
            baseTx: attendance?.mint?.baseTxHash || cached?.baseTx || '',
            baseExplorer: attendance?.mint?.baseExplorerUrl || cached?.baseExplorer || '',
            mintError: attendance?.mint?.error || cached?.mintError || '',
        };
        setVerified(next);
        setStatus('');
    }, []);

    useFocusEffect(
        useCallback(() => {
            setFocused(true);
            setCameraOpen(true);
            void (async () => {
                const who = await loadSignedIn();
                const code =
                    typeof codeParam === 'string' && codeParam.trim()
                        ? codeParam.trim().toUpperCase()
                        : manualRef.current;
                if (code && who.email) await showVerifiedIfReady(code, who.email, who.name);
            })();
            return () => {
                setFocused(false);
                setCameraOpen(false);
                stopOpenCameras();
            };
        }, [codeParam, loadSignedIn, showVerifiedIfReady])
    );

    useEffect(() => {
        if (!cameraLive) stopOpenCameras();
    }, [cameraLive]);

    useEffect(() => {
        if (typeof codeParam === 'string' && codeParam.trim()) {
            setManual(codeParam.trim().toUpperCase());
        }
    }, [codeParam]);

    async function submit(codeRaw: string) {
        const code = codeRaw.trim().toUpperCase();
        const who = await readSignedInAttendee();
        const mail = (who.email || email).trim().toLowerCase();
        if (!code || !mail) {
            setStatus('Sign in with the email you registered with, then scan.');
            return;
        }
        setEmail(mail);
        setBusy(true);
        setStatus('Checking in…');
        setVerified(null);
        try {
            const events = await listEvents();
            const event = events.events.find((item) => item.verificationCode?.toUpperCase() === code);
            const registration = event ? await getRegistration(event.id, mail).catch(() => null) : null;
            const registeredWallet = stellarOf(registration?.wallet);
            const connectedWallet = stellarOf(who.stellarAddress);
            if (registeredWallet && !connectedWallet) {
                setStatus('Connect the Stellar wallet on this ticket to check in.');
                setBusy(false);
                return;
            }
            if (registeredWallet && connectedWallet !== registeredWallet) {
                setStatus('This ticket is locked to a different wallet.');
                setBusy(false);
                return;
            }
            const stellarAddress = connectedWallet || undefined;
            if (event?.isBlockchain !== false && !stellarAddress) {
                setStatus('Connect the Stellar wallet you used to register.');
                setBusy(false);
                return;
            }

            await writeSession({
                name: who.name || registration?.name || '',
                email: mail,
                stellarAddress: stellarAddress || who.stellarAddress,
            });
            await checkIn({ code, email: mail, stellarAddress });
            const result = await verifyAttendance({
                code,
                email: mail,
                stellarAddress,
            });

            let paymentHash = result.paymentTxHash || registration?.paymentTxHash || '';
            let paymentUrl = registration?.paymentExplorerUrl || '';
            let mintHash = result.mint?.txHash || '';
            let mintUrl = result.mint?.explorerUrl || '';
            let mintBaseHash = result.mint?.baseTxHash || '';
            let mintBaseUrl = result.mint?.baseExplorerUrl || '';
            let mintError = result.mint?.ok === false ? result.mint.error || '' : '';
            let tokenId = '';

            if (event) {
                const current = await getVerifiedAttendance(event.id, mail).catch(() => null);
                if (current?.mint?.txHash) {
                    mintHash = current.mint.txHash;
                    mintUrl = current.mint.explorerUrl || mintUrl;
                    mintBaseHash = current.mint.baseTxHash || mintBaseHash;
                    mintBaseUrl = current.mint.baseExplorerUrl || mintBaseUrl;
                    tokenId = current.mint.tokenId || '';
                    mintError = '';
                } else if (!current?.minted && !mintHash) {
                    try {
                        let mintAddress = stellarAddress;
                        if (!mintAddress) {
                            const connected = await connectWallet();
                            if (connected.ok) mintAddress = connected.address;
                        }
                        const minted = await mintAttendance({
                            eventId: event.id,
                            email: mail,
                            stellarAddress: mintAddress,
                        });
                        if (minted.txHash) {
                            mintHash = minted.txHash;
                            mintUrl = minted.explorerUrl || '';
                            mintBaseHash = minted.baseTxHash || '';
                            mintBaseUrl = minted.baseExplorerUrl || '';
                            tokenId = minted.tokenId || '';
                            mintError = '';
                        } else if (minted.error) {
                            mintError = minted.error;
                        }
                    } catch (e) {
                        mintError = e instanceof Error ? e.message : mintError;
                    }
                }
                if (!paymentHash) {
                    const again = await getRegistration(event.id, mail).catch(() => null);
                    paymentHash = again?.paymentTxHash || '';
                    paymentUrl = again?.paymentExplorerUrl || paymentUrl;
                }
                await writeVerifiedCache({
                    eventId: event.id,
                    email: mail,
                    tokenId,
                    paymentTx: paymentHash,
                    paymentExplorer: paymentUrl,
                    checkInTx: mintHash,
                    checkInExplorer: mintUrl,
                    baseTx: mintBaseHash,
                    baseExplorer: mintBaseUrl,
                    mintError,
                });
            }

            setCameraOpen(false);
            stopOpenCameras();
            setVerified({
                eventId: event?.id || '',
                eventName: event?.name || '',
                name: who.name || registration?.name || '',
                email: mail,
                tokenId,
                paymentTx: paymentHash,
                paymentExplorer: paymentUrl,
                checkInTx: mintHash,
                checkInExplorer: mintUrl,
                baseTx: mintBaseHash,
                baseExplorer: mintBaseUrl,
                mintError,
            });
            setStatus('');
            requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
        } catch (e) {
            setStatus(e instanceof Error ? e.message : 'Check-in failed.');
            setScanned(false);
        } finally {
            setBusy(false);
        }
    }

    async function mintProof() {
        if (!verified?.eventId || !verified.email || minting) return;
        setMinting(true);
        setStatus('');
        try {
            const minted = await mintCheckInProof(verified.eventId, verified.email);
            const next: VerifiedView = {
                ...verified,
                tokenId: minted.tokenId || verified.tokenId,
                checkInTx: minted.txHash || '',
                checkInExplorer: minted.explorerUrl || '',
                baseTx: minted.baseTxHash || verified.baseTx,
                baseExplorer: minted.baseExplorerUrl || verified.baseExplorer,
                mintError: '',
            };
            setVerified(next);
            await writeVerifiedCache({
                eventId: next.eventId,
                email: next.email,
                tokenId: next.tokenId,
                paymentTx: next.paymentTx,
                paymentExplorer: next.paymentExplorer,
                checkInTx: next.checkInTx,
                checkInExplorer: next.checkInExplorer,
                baseTx: next.baseTx,
                baseExplorer: next.baseExplorer,
                mintError: '',
            });
        } catch (e) {
            const message = e instanceof Error ? e.message : 'Check-in recorded. The on-chain proof will appear here once it is minted.';
            setVerified((prev) => (prev ? { ...prev, mintError: message } : prev));
            setStatus(message);
        } finally {
            setMinting(false);
        }
    }

    if (!permission) return <Loader label="Loading camera" />;
    if (!permission.granted) {
        return (
            <View style={styles.screen}>
                <Text style={styles.copy}>The camera is needed to scan the door QR.</Text>
                <Pressable style={styles.primary} onPress={() => void requestPermission()}>
                    <Text style={styles.primaryText}>Allow camera</Text>
                </Pressable>
            </View>
        );
    }

    return (
        <ScrollView ref={scrollRef} style={styles.screen} contentContainerStyle={styles.content}>
            <Text style={styles.label}>{signedIn ? 'Signed in email' : 'Email'}</Text>
            {signedIn ? (
                <Text style={styles.signedEmail}>{email}</Text>
            ) : (
                <TextInput
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    placeholder="you@example.com"
                    placeholderTextColor={colors.faint}
                    style={styles.input}
                />
            )}
            {verified ? (
                <VerifiedAttendanceCard
                    eventName={verified.eventName}
                    name={verified.name || name}
                    email={verified.email}
                    tokenId={verified.tokenId}
                    paymentTx={verified.paymentTx}
                    paymentExplorer={verified.paymentExplorer}
                    checkInTx={verified.checkInTx}
                    checkInExplorer={verified.checkInExplorer}
                    baseTx={verified.baseTx}
                    baseExplorer={verified.baseExplorer}
                    mintError={verified.mintError}
                    minting={minting}
                    onMint={() => void mintProof()}
                />
            ) : (
                <>
                    <View style={styles.camera}>
                        {cameraLive ? (
                            <CameraView
                                style={StyleSheet.absoluteFill}
                                facing="back"
                                active={cameraLive}
                                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                                onBarcodeScanned={
                                    busy || scanned
                                        ? undefined
                                        : ({ data }) => {
                                              setScanned(true);
                                              void submit(data);
                                          }
                                }
                            />
                        ) : (
                            <View style={styles.cameraOff}>
                                <Text style={styles.copy}>Camera is closed.</Text>
                            </View>
                        )}
                    </View>
                    <Pressable
                        style={styles.secondary}
                        onPress={() => {
                            if (cameraOpen) {
                                setCameraOpen(false);
                                stopOpenCameras();
                            } else {
                                setScanned(false);
                                setCameraOpen(true);
                            }
                        }}
                    >
                        <Text style={styles.secondaryText}>{cameraOpen ? 'Close camera' : 'Open camera'}</Text>
                    </Pressable>
                    <Text style={styles.label}>Or type the event code</Text>
                    <TextInput
                        value={manual}
                        onChangeText={setManual}
                        autoCapitalize="characters"
                        placeholder="Event code"
                        placeholderTextColor={colors.faint}
                        style={styles.input}
                    />
                    <Pressable style={styles.primary} disabled={busy} onPress={() => void submit(manual)}>
                        <Text style={styles.primaryText}>{busy ? 'Checking…' : 'Check in'}</Text>
                    </Pressable>
                </>
            )}
            {busy ? <Loader label="Checking in" /> : null}
            {status ? <Text style={styles.status}>{status}</Text> : null}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    content: { padding: 20, gap: 10, paddingBottom: 40 },
    copy: { color: colors.muted, fontSize: 15, lineHeight: 22 },
    label: { color: colors.faint, textTransform: 'uppercase', letterSpacing: 1, fontSize: 11, fontWeight: '700' },
    signedEmail: {
        borderWidth: 1,
        borderColor: colors.line,
        color: colors.text,
        paddingHorizontal: 12,
        minHeight: 48,
        textAlignVertical: 'center',
        paddingTop: 14,
    },
    input: { borderWidth: 1, borderColor: colors.line, color: colors.text, paddingHorizontal: 12, minHeight: 48 },
    camera: { height: 180, overflow: 'hidden', borderWidth: 1, borderColor: colors.line },
    cameraOff: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#050505' },
    primary: { backgroundColor: colors.text, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
    primaryText: { color: '#000', fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, fontSize: 12 },
    secondary: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
    secondaryText: { color: colors.text, fontWeight: '700', fontSize: 12, textTransform: 'uppercase' },
    status: { color: colors.text, fontSize: 15 },
});
