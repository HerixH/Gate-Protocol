import { useCallback, useEffect, useState } from 'react';
import {
    Image,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import {
    getConfig,
    getEvent,
    getRegistration,
    getVerifiedAttendance,
    openChatThread,
    registerTicket,
    requestTicketCode,
    getAttendeeSession,
    saveAttendeeProfile,
    startMobileMoneyCheckout,
    verifyTicketCode,
    type AppConfig,
    type PublicEvent,
} from '../../lib/api';
import { writeSession } from '../../lib/session';
import { readSignedInAttendee } from '../../lib/signed-in';
import { mintCheckInProof } from '../../lib/mint-proof';
import { readVerifiedCache, writeVerifiedCache } from '../../lib/verified-cache';
import { isPast } from '../../lib/event-status';
import { colors } from '../../lib/theme';
import { Loader } from '../../components/Loader';
import { EventVenueMap } from '../../components/EventVenueMap';
import { VerifiedAttendanceCard } from '../../components/VerifiedAttendanceCard';

export default function EventScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const router = useRouter();
    const [event, setEvent] = useState<PublicEvent | null>(null);
    const [config, setConfig] = useState<AppConfig | null>(null);
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [wallet, setWallet] = useState('');
    const [txHash, setTxHash] = useState('');
    const [otp, setOtp] = useState('');
    const [otpSent, setOtpSent] = useState(false);
    const [registered, setRegistered] = useState(false);
    const [verified, setVerified] = useState(false);
    const [paymentTxHash, setPaymentTxHash] = useState('');
    const [paymentExplorerUrl, setPaymentExplorerUrl] = useState('');
    const [checkInTx, setCheckInTx] = useState('');
    const [checkInExplorer, setCheckInExplorer] = useState('');
    const [baseTx, setBaseTx] = useState('');
    const [baseExplorer, setBaseExplorer] = useState('');
    const [tokenId, setTokenId] = useState('');
    const [mintError, setMintError] = useState('');
    const [minting, setMinting] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);

    const price = event?.ticketPriceUsdc ?? 0;
    const stellar = price > 0 && event?.ticketAcceptStellar === true;
    const mobileMoney = price > 0 && event?.ticketAcceptStepay === true && config?.stepayEnabled === true;

    const loadTicket = useCallback(async () => {
        const [detail, cfg, who] = await Promise.all([
            getEvent(String(id)),
            getConfig().catch(() => null),
            readSignedInAttendee(),
        ]);
        setEvent(detail.event);
        setConfig(cfg);
        if (who.email) {
            setName(who.name);
            setEmail(who.email);
            setWallet(who.stellarAddress || '');
            const reg = await getRegistration(detail.event.id, who.email).catch(() => null);
            const cached = await readVerifiedCache(detail.event.id, who.email);
            if (reg?.registered || cached) {
                setRegistered(true);
                setPaymentTxHash(reg?.paymentTxHash || cached?.paymentTx || '');
                setPaymentExplorerUrl(reg?.paymentExplorerUrl || cached?.paymentExplorer || '');
                const attendance = await getVerifiedAttendance(detail.event.id, who.email).catch(() => null);
                if (attendance?.verified || cached) {
                    setVerified(true);
                    setCheckInTx(attendance?.mint?.txHash || cached?.checkInTx || '');
                    setCheckInExplorer(attendance?.mint?.explorerUrl || cached?.checkInExplorer || '');
                    setBaseTx(attendance?.mint?.baseTxHash || cached?.baseTx || '');
                    setBaseExplorer(attendance?.mint?.baseExplorerUrl || cached?.baseExplorer || '');
                    setTokenId(attendance?.mint?.tokenId || cached?.tokenId || '');
                    setMintError(attendance?.mint?.error || cached?.mintError || '');
                }
            }
        }
    }, [id]);

    useEffect(() => {
        let alive = true;
        (async () => {
            try {
                await loadTicket();
            } catch (e) {
                if (alive) setError(e instanceof Error ? e.message : 'Could not load this event.');
            } finally {
                if (alive) setLoading(false);
            }
        })();
        return () => {
            alive = false;
        };
    }, [loadTicket]);

    useFocusEffect(
        useCallback(() => {
            void loadTicket().catch(() => null);
        }, [loadTicket])
    );

    async function mintProof() {
        if (!event || !email.trim() || minting) return;
        setMinting(true);
        setError('');
        try {
            const minted = await mintCheckInProof(event.id, email);
            setCheckInTx(minted.txHash || '');
            setCheckInExplorer(minted.explorerUrl || '');
            setBaseTx(minted.baseTxHash || '');
            setBaseExplorer(minted.baseExplorerUrl || '');
            setTokenId(minted.tokenId || '');
            setMintError('');
            await writeVerifiedCache({
                eventId: event.id,
                email: email.trim().toLowerCase(),
                tokenId: minted.tokenId || '',
                paymentTx: paymentTxHash,
                paymentExplorer: paymentExplorerUrl,
                checkInTx: minted.txHash || '',
                checkInExplorer: minted.explorerUrl || '',
                baseTx: minted.baseTxHash || '',
                baseExplorer: minted.baseExplorerUrl || '',
                mintError: '',
            });
        } catch (e) {
            const message =
                e instanceof Error
                    ? e.message
                    : 'Check-in recorded. The on-chain proof will appear here once it is minted.';
            setMintError(message);
            setError(message);
        } finally {
            setMinting(false);
        }
    }

    async function remember() {
        await writeSession({
            name: name.trim(),
            email: email.trim().toLowerCase(),
            stellarAddress: wallet.trim() || undefined,
        });
        const mail = email.trim().toLowerCase();
        const verifiedEmail = await getAttendeeSession().catch(() => null);
        if (verifiedEmail === mail) {
            await saveAttendeeProfile({
                name: name.trim(),
                email: mail,
                wallet: wallet.trim() || undefined,
            }).catch(() => null);
        }
    }

    async function register(paidTxHash?: string) {
        if (!event) return;
        setBusy(true);
        setError('');
        try {
            if (event.isBlockchain !== false && !/^G[A-Z0-9]{55}$/i.test(wallet.trim())) {
                setError('Connect the Stellar wallet for this event before you register.');
                setBusy(false);
                return;
            }
            await remember();
            const created = await registerTicket({
                eventId: event.id,
                email: email.trim(),
                name: name.trim(),
                ...(wallet.trim() ? { wallet: wallet.trim() } : {}),
                ...(paidTxHash ? { paymentTxHash: paidTxHash, paymentRail: 'stellar' as const } : {}),
            });
            setRegistered(true);
            if (created.paymentTxHash) setPaymentTxHash(created.paymentTxHash);
            const reg = await getRegistration(event.id, email.trim().toLowerCase()).catch(() => null);
            if (reg?.paymentTxHash) setPaymentTxHash(reg.paymentTxHash);
            if (reg?.paymentExplorerUrl) setPaymentExplorerUrl(reg.paymentExplorerUrl);
            const attendance = await getVerifiedAttendance(event.id, email.trim().toLowerCase()).catch(() => null);
            if (attendance?.verified) {
                setVerified(true);
                setCheckInTx(attendance.mint?.txHash || '');
                setCheckInExplorer(attendance.mint?.explorerUrl || '');
                setTokenId(attendance.mint?.tokenId || '');
            }
        } catch (e) {
            const message = e instanceof Error ? e.message : 'Registration failed.';
            if (/already registered/i.test(message)) {
                setOtpSent(false);
                setError('You are already registered. Open your ticket with the email code.');
            } else if (/wallet is already registered/i.test(message)) {
                setError('This wallet is already registered for this event.');
            } else {
                setError(message);
            }
        } finally {
            setBusy(false);
        }
    }

    async function payMobileMoney() {
        if (!event) return;
        setBusy(true);
        setError('');
        try {
            await remember();
            const started = await startMobileMoneyCheckout({
                eventId: event.id,
                email: email.trim(),
                name: name.trim(),
                ...(wallet.trim() ? { wallet: wallet.trim() } : {}),
            });
            await WebBrowser.openBrowserAsync(started.checkoutUrl);
            const reg = await getRegistration(event.id, email.trim().toLowerCase());
            if (reg.registered) {
                setRegistered(true);
                setPaymentTxHash(reg.paymentTxHash || '');
                setPaymentExplorerUrl(reg.paymentExplorerUrl || '');
            } else setError('Payment is not confirmed yet. If you paid, open your ticket with the email code.');
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not start Mobile money checkout.');
        } finally {
            setBusy(false);
        }
    }

    async function sendCode() {
        if (!event) return;
        setBusy(true);
        setError('');
        try {
            const sent = await requestTicketCode(event.id, email.trim());
            setOtpSent(true);
            if (sent.devCode) setOtp(sent.devCode);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not send the code.');
        } finally {
            setBusy(false);
        }
    }

    async function openTicket() {
        if (!event) return;
        setBusy(true);
        setError('');
        try {
            const opened = await verifyTicketCode(event.id, email.trim(), otp.trim());
            await writeSession({
                name: opened.name || name.trim(),
                email: email.trim().toLowerCase(),
                stellarAddress: wallet.trim() || undefined,
            });
            setRegistered(true);
            const reg = await getRegistration(event.id, email.trim().toLowerCase()).catch(() => null);
            if (reg?.paymentTxHash) setPaymentTxHash(reg.paymentTxHash);
            if (reg?.paymentExplorerUrl) setPaymentExplorerUrl(reg.paymentExplorerUrl);
            const attendance = await getVerifiedAttendance(event.id, email.trim().toLowerCase()).catch(() => null);
            if (attendance?.verified) {
                setVerified(true);
                setCheckInTx(attendance.mint?.txHash || '');
                setCheckInExplorer(attendance.mint?.explorerUrl || '');
                setTokenId(attendance.mint?.tokenId || '');
            }
        } catch (e) {
            setError(e instanceof Error ? e.message : 'That code did not work.');
        } finally {
            setBusy(false);
        }
    }

    if (loading) return <Loader label="Loading event" />;
    if (!event) return <Text style={styles.error}>{error || 'Event not found.'}</Text>;

    return (
        <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
            {event.bannerUrl ? <Image source={{ uri: event.bannerUrl }} style={styles.banner} alt="" /> : null}
            <Text style={styles.title}>{event.name}</Text>
            {event.isVip ? <Text style={styles.vip}>VIP Exclusive</Text> : null}
            <Text style={styles.meta}>{event.location || 'Location to be announced'}</Text>
            {event.location ? <EventVenueMap location={event.location} /> : null}
            <Text style={styles.body}>{event.description || 'No description.'}</Text>
            <Text style={styles.price}>{price > 0 ? `${price} USDC` : 'Free entry'}</Text>

            {isPast(event.date, event.endDate) ? (
                <View style={styles.card}>
                    <Text style={styles.ok}>This event has ended</Text>
                    <Text style={styles.meta}>Registration and check-in are closed.</Text>
                </View>
            ) : registered ? (
                <>
                    {verified ? (
                        <VerifiedAttendanceCard
                            eventName={event.name}
                            name={name}
                            email={email}
                            tokenId={tokenId}
                            paymentTx={paymentTxHash}
                            paymentExplorer={paymentExplorerUrl}
                            checkInTx={checkInTx}
                            checkInExplorer={checkInExplorer}
                            baseTx={baseTx}
                            baseExplorer={baseExplorer}
                            mintError={mintError}
                            minting={minting}
                            onMint={() => void mintProof()}
                        />
                    ) : (
                        <View style={styles.ticket}>
                            <View style={styles.statusRow}>
                                <View style={[styles.statusDot, styles.statusDotWait]} />
                                <Text style={[styles.statusLabel, styles.statusLabelWait]}>You are registered</Text>
                            </View>
                            <Text style={styles.ticketName}>{name || email}</Text>
                            {email && name ? <Text style={styles.ticketEmail}>{email}</Text> : null}
                            {paymentTxHash ? (
                                <View style={styles.hashBlock}>
                                    <Text style={styles.hashLabel}>Payment tx</Text>
                                    <Text style={styles.hashValue}>{paymentTxHash}</Text>
                                    {paymentExplorerUrl ? (
                                        <Pressable
                                            style={styles.hashBtn}
                                            onPress={() => void WebBrowser.openBrowserAsync(paymentExplorerUrl)}
                                        >
                                            <Text style={styles.hashBtnText}>View payment hash</Text>
                                        </Pressable>
                                    ) : null}
                                </View>
                            ) : null}
                            {price > 0 ? <Text style={styles.meta}>A receipt is emailed when the ticket is paid.</Text> : null}
                            <Text style={styles.meta}>Scan the event QR at the door to verify attendance.</Text>
                            <Pressable
                                style={styles.primary}
                                onPress={() =>
                                    router.push(`/checkin?code=${encodeURIComponent(event.verificationCode)}`)
                                }
                            >
                                <Text style={styles.primaryText}>Verify Attendance</Text>
                            </Pressable>
                        </View>
                    )}
                    <Pressable
                        style={styles.secondary}
                        onPress={() => {
                            void openChatThread({
                                kind: 'host',
                                email: email.trim().toLowerCase(),
                                name: name.trim(),
                                eventId: event.id,
                            })
                                .then((opened) => router.push(`/chat/${opened.thread.id}`))
                                .catch((e) => setError(e instanceof Error ? e.message : 'Could not open chat.'));
                        }}
                    >
                        <Text style={styles.secondaryText}>Chat with event owner</Text>
                    </Pressable>
                </>
            ) : (
                <View style={styles.card}>
                    <Text style={styles.ok}>Sign up with email</Text>
                    <Text style={styles.meta}>Your name and email are used for the ticket.</Text>
                    <Text style={styles.label}>Name</Text>
                    <TextInput value={name} onChangeText={setName} placeholder="Jane Doe" placeholderTextColor={colors.faint} style={styles.input} />
                    <Text style={styles.label}>Email</Text>
                    <TextInput
                        value={email}
                        onChangeText={setEmail}
                        autoCapitalize="none"
                        keyboardType="email-address"
                        placeholder="you@example.com"
                        placeholderTextColor={colors.faint}
                        style={styles.input}
                    />
                    <Text style={styles.label}>
                        {event.isBlockchain === false ? 'Stellar address (optional)' : 'Stellar wallet'}
                    </Text>
                    <TextInput
                        value={wallet}
                        onChangeText={setWallet}
                        autoCapitalize="characters"
                        placeholder={
                            event.isBlockchain === false
                                ? 'Leave empty if this event does not use a wallet'
                                : 'Connect or paste the wallet for this ticket'
                        }
                        placeholderTextColor={colors.faint}
                        style={styles.input}
                    />

                    {stellar ? (
                        <View style={styles.pay}>
                            <Text style={styles.payTitle}>Pay with Stellar</Text>
                            <Text style={styles.meta}>
                                Send {price} USDC in Freighter to {config?.stellarTreasury || 'the event treasury'}, then paste the transaction hash.
                            </Text>
                            <TextInput
                                value={txHash}
                                onChangeText={setTxHash}
                                autoCapitalize="none"
                                placeholder="Stellar transaction hash"
                                placeholderTextColor={colors.faint}
                                style={styles.input}
                            />
                            <Pressable
                                style={styles.primary}
                                disabled={busy || txHash.trim().length < 16}
                                onPress={() => void register(txHash.trim())}
                            >
                                <Text style={styles.primaryText}>{busy ? 'Checking…' : 'Register after Stellar pay'}</Text>
                            </Pressable>
                        </View>
                    ) : null}

                    {mobileMoney ? (
                        <Pressable style={styles.money} disabled={busy} onPress={() => void payMobileMoney()}>
                            <Text style={styles.moneyText}>{busy ? 'Opening…' : `Pay ${price} USDC with Mobile money`}</Text>
                        </Pressable>
                    ) : null}

                    {price <= 0 ? (
                        <Pressable style={styles.primary} disabled={busy} onPress={() => void register()}>
                            <Text style={styles.primaryText}>{busy ? 'Registering…' : 'Register'}</Text>
                        </Pressable>
                    ) : null}

                    <Pressable style={styles.secondary} disabled={busy} onPress={() => void sendCode()}>
                        <Text style={styles.secondaryText}>Already registered? Email me a code</Text>
                    </Pressable>
                    {otpSent ? (
                        <>
                            <TextInput
                                value={otp}
                                onChangeText={setOtp}
                                keyboardType="number-pad"
                                maxLength={6}
                                placeholder="6-digit code"
                                placeholderTextColor={colors.faint}
                                style={styles.input}
                            />
                            <Pressable style={styles.primary} disabled={busy || otp.length !== 6} onPress={() => void openTicket()}>
                                <Text style={styles.primaryText}>Open my ticket</Text>
                            </Pressable>
                        </>
                    ) : null}
                </View>
            )}
            {error ? <Text style={styles.error}>{error}</Text> : null}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    screen: { padding: 20, gap: 10, paddingBottom: 48 },
    banner: { width: '100%', height: 160, marginBottom: 4 },
    vip: { color: '#eab308', fontWeight: '800', fontSize: 11, letterSpacing: 1, textTransform: 'uppercase' },
    title: { color: colors.text, fontSize: 28, fontWeight: '800' },
    meta: { color: colors.muted, fontSize: 14, lineHeight: 20 },
    body: { color: colors.text, fontSize: 15, lineHeight: 22 },
    price: { color: colors.text, fontWeight: '800', fontSize: 16, marginBottom: 8 },
    card: { borderWidth: 1, borderColor: colors.line, padding: 16, gap: 8 },
    ticket: {
        borderWidth: 1,
        borderColor: 'rgba(110,231,183,0.28)',
        backgroundColor: '#07110d',
        padding: 16,
        gap: 10,
    },
    statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    statusDot: { width: 8, height: 8, borderRadius: 4 },
    statusDotOk: { backgroundColor: colors.ok },
    statusDotWait: { backgroundColor: '#fbbf24' },
    statusLabel: { color: colors.ok, fontWeight: '800', fontSize: 13, letterSpacing: 1.2, textTransform: 'uppercase' },
    statusLabelWait: { color: colors.text },
    ticketName: { color: colors.text, fontSize: 20, fontWeight: '800' },
    ticketEmail: { color: colors.muted, fontSize: 13 },
    token: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '700', letterSpacing: 0.6 },
    hashBlock: {
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: '#000',
        padding: 12,
        gap: 8,
    },
    hashLabel: { color: colors.faint, fontSize: 11, fontWeight: '700', letterSpacing: 1.1, textTransform: 'uppercase' },
    hashValue: { color: colors.text, fontSize: 12, lineHeight: 18 },
    hashBtn: {
        minHeight: 40,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.22)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    hashBtnText: { color: colors.text, fontWeight: '800', fontSize: 11, letterSpacing: 1, textTransform: 'uppercase' },
    label: { color: colors.faint, textTransform: 'uppercase', letterSpacing: 1, fontSize: 11, fontWeight: '700' },
    input: {
        borderWidth: 1,
        borderColor: colors.line,
        color: colors.text,
        paddingHorizontal: 12,
        minHeight: 48,
        marginBottom: 4,
    },
    primary: { backgroundColor: colors.text, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
    primaryText: { color: '#000', fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, fontSize: 12 },
    secondary: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
    secondaryText: { color: colors.muted, fontWeight: '700', fontSize: 12 },
    money: { backgroundColor: '#34d399', minHeight: 48, alignItems: 'center', justifyContent: 'center' },
    moneyText: { color: '#000', fontWeight: '800', textTransform: 'uppercase', fontSize: 12 },
    pay: { gap: 8, marginTop: 8 },
    payTitle: { color: '#c4b5fd', fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, fontSize: 12 },
    ok: { color: colors.ok, fontWeight: '800', fontSize: 16 },
    error: { color: colors.danger, padding: 20 },
});
