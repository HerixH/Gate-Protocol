import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ConnectWalletButton } from '../components/ConnectWalletButton';
import {
    getRegistration,
    getVerifiedAttendance,
    listEvents,
    requestProfileCode,
    getAttendeeSession,
    saveAttendeeProfile,
    verifyProfileCode,
    type PublicEvent,
} from '../lib/api';
import { isPast } from '../lib/event-status';
import { clearSession, readSession, writeSession } from '../lib/session';
import { colors } from '../lib/theme';
import { Loader } from '../components/Loader';
import { clearWalletAddress, lookupWalletProfile, readWalletAddress, saveWalletAddress } from '../lib/wallet';

const ADDR = /^G[A-Z0-9]{55}$/;

export default function SignupScreen() {
    const router = useRouter();
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [wallet, setWallet] = useState<string | null>(null);
    const [saved, setSaved] = useState(false);
    const [showDetails, setShowDetails] = useState(false);
    const [editing, setEditing] = useState(false);
    const [draftName, setDraftName] = useState('');
    const [draftEmail, setDraftEmail] = useState('');
    const [draftWallet, setDraftWallet] = useState('');
    const [otp, setOtp] = useState('');
    const [otpSent, setOtpSent] = useState(false);
    const [events, setEvents] = useState<PublicEvent[]>([]);
    const [registeredIds, setRegisteredIds] = useState<Record<string, boolean>>({});
    const [verifiedIds, setVerifiedIds] = useState<Record<string, boolean>>({});
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [hint, setHint] = useState('');

    async function loadIdentity() {
        const session = await readSession();
        const address = await readWalletAddress();
        setWallet(address);
        if (session?.email) {
            setName(session.name);
            setEmail(session.email);
            setSaved(true);
            setShowDetails(true);
            return;
        }
        if (address) {
            const profile = await lookupWalletProfile(address);
            if (profile?.email) {
                setName(profile.name);
                setEmail(profile.email);
                setSaved(true);
                setShowDetails(true);
                return;
            }
            setSaved(true);
            setShowDetails(true);
            return;
        }
        setSaved(false);
        setShowDetails(false);
    }

    useEffect(() => {
        void loadIdentity();
        void (async () => {
            try {
                const [data, session] = await Promise.all([listEvents(), readSession()]);
                const rows = (Array.isArray(data.events) ? data.events : []).filter(
                    (event) => !isPast(event.date, event.endDate)
                );
                setEvents(rows);
                if (session?.email) {
                    const flags = await Promise.all(
                        rows.map(async (event) => {
                            const [reg, attendance] = await Promise.all([
                                getRegistration(event.id, session.email).catch(() => null),
                                getVerifiedAttendance(event.id, session.email).catch(() => null),
                            ]);
                            return [event.id, !!reg?.registered, !!attendance?.verified] as const;
                        })
                    );
                    setRegisteredIds(Object.fromEntries(flags.map(([id, registered]) => [id, registered])));
                    setVerifiedIds(Object.fromEntries(flags.map(([id, , verified]) => [id, verified])));
                }
            } catch (e) {
                setError(e instanceof Error ? e.message : 'Could not load events.');
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    async function onWallet(address: string | null) {
        setWallet(address);
        await loadIdentity();
        setShowDetails(true);
        setEditing(false);
    }

    async function save() {
        const mail = email.trim().toLowerCase();
        const who = name.trim();
        if (!who || !mail.includes('@')) {
            setError('Enter your name and email to sign up.');
            return;
        }
        const session = await readSession();
        const address = session?.stellarAddress || wallet || undefined;
        await writeSession({ name: who, email: mail, stellarAddress: address });
        const verifiedEmail = await getAttendeeSession().catch(() => null);
        if (address && verifiedEmail === mail) {
            try {
                await saveAttendeeProfile({ name: who, email: mail, wallet: address });
            } catch (e) {
                const message = e instanceof Error ? e.message : '';
                if (/locked|another email|another wallet/i.test(message)) {
                    setError(message);
                    return;
                }
            }
        }
        setName(who);
        setEmail(mail);
        setSaved(true);
        setShowDetails(false);
        setEditing(false);
        setError('');
        setWallet(await readWalletAddress());
        const flags = await Promise.all(
            events.map(async (event) => {
                const [reg, attendance] = await Promise.all([
                    getRegistration(event.id, mail).catch(() => null),
                    getVerifiedAttendance(event.id, mail).catch(() => null),
                ]);
                return [event.id, !!reg?.registered, !!attendance?.verified] as const;
            })
        );
        setRegisteredIds(Object.fromEntries(flags.map(([id, registered]) => [id, registered])));
        setVerifiedIds(Object.fromEntries(flags.map(([id, , verified]) => [id, verified])));
    }

    function startEdit() {
        setDraftName(name);
        setDraftEmail(email);
        setDraftWallet(wallet || '');
        setEditing(true);
        setShowDetails(true);
        setOtp('');
        setOtpSent(false);
        setHint('');
        setError('');
    }

    async function sendEditCode() {
        const mail = draftEmail.trim().toLowerCase();
        const who = draftName.trim();
        const nextWallet = draftWallet.trim().toUpperCase();
        if (!who || !mail.includes('@')) {
            setError('Enter your name and email to save.');
            return;
        }
        if (nextWallet && !ADDR.test(nextWallet)) {
            setError('Enter a Stellar address that starts with G.');
            return;
        }
        setBusy(true);
        setError('');
        try {
            const sent = await requestProfileCode(mail);
            setOtpSent(true);
            setHint(sent.message || 'Check your email for a 6-digit code.');
            if (sent.devCode) setOtp(sent.devCode);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not send the verification code.');
        } finally {
            setBusy(false);
        }
    }

    async function confirmEdits() {
        const mail = draftEmail.trim().toLowerCase();
        const who = draftName.trim();
        const nextWallet = draftWallet.trim().toUpperCase();
        if (otp.trim().length !== 6) {
            setError('Enter the 6-digit code from your email.');
            return;
        }
        setBusy(true);
        setError('');
        try {
            await verifyProfileCode({
                name: who,
                email: mail,
                wallet: nextWallet || undefined,
                code: otp.trim(),
            });
            await writeSession({
                name: who,
                email: mail,
                ...(nextWallet ? { stellarAddress: nextWallet } : {}),
            });
            if (nextWallet) await saveWalletAddress(nextWallet);
            setName(who);
            setEmail(mail);
            setWallet(nextWallet || null);
            setEditing(false);
            setOtpSent(false);
            setOtp('');
            setHint('');
            setShowDetails(true);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'That code did not work.');
        } finally {
            setBusy(false);
        }
    }

    async function signOut() {
        await clearSession();
        setSaved(false);
        setShowDetails(false);
        setEditing(false);
        setOtpSent(false);
        setOtp('');
        setName('');
        setEmail('');
        setWallet(null);
        setHint('');
        setError('');
        setRegisteredIds({});
        setVerifiedIds({});
    }

    return (
        <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>{saved || wallet ? 'Profile' : 'Sign up'}</Text>
            {saved || wallet ? (
                <View style={styles.savedCard}>
                    <Text style={styles.savedName}>{name.trim() || 'Your profile'}</Text>
                    <Pressable
                        style={styles.secondary}
                        onPress={() => {
                            const next = !showDetails;
                            setShowDetails(next);
                            setEditing(false);
                            setOtpSent(false);
                            if (next) void loadIdentity();
                        }}
                    >
                        <Text style={styles.secondaryText}>{showDetails ? 'Hide details' : 'View wallet'}</Text>
                    </Pressable>
                    {showDetails ? (
                        <View style={styles.details}>
                            {editing ? (
                                <>
                                    <Text style={styles.label}>Name</Text>
                                    <TextInput
                                        value={draftName}
                                        onChangeText={setDraftName}
                                        placeholder="Jane Doe or Acme Inc."
                                        placeholderTextColor={colors.faint}
                                        style={styles.input}
                                    />
                                    <Text style={styles.label}>Email</Text>
                                    <TextInput
                                        value={draftEmail}
                                        onChangeText={setDraftEmail}
                                        autoCapitalize="none"
                                        keyboardType="email-address"
                                        placeholder="you@example.com"
                                        placeholderTextColor={colors.faint}
                                        style={styles.input}
                                    />
                                    <Text style={styles.label}>Stellar wallet</Text>
                                    <TextInput
                                        value={draftWallet}
                                        onChangeText={setDraftWallet}
                                        autoCapitalize="characters"
                                        placeholder="G…"
                                        placeholderTextColor={colors.faint}
                                        style={styles.input}
                                    />
                                    {otpSent ? (
                                        <>
                                            <Text style={styles.label}>Email code</Text>
                                            <TextInput
                                                value={otp}
                                                onChangeText={setOtp}
                                                keyboardType="number-pad"
                                                maxLength={6}
                                                placeholder="6-digit code"
                                                placeholderTextColor={colors.faint}
                                                style={styles.input}
                                            />
                                            <Pressable style={styles.primary} disabled={busy} onPress={() => void confirmEdits()}>
                                                <Text style={styles.primaryText}>{busy ? 'Checking…' : 'Verify and save'}</Text>
                                            </Pressable>
                                        </>
                                    ) : (
                                        <Pressable style={styles.primary} disabled={busy} onPress={() => void sendEditCode()}>
                                            <Text style={styles.primaryText}>{busy ? 'Sending…' : 'Send email code'}</Text>
                                        </Pressable>
                                    )}
                                    <Pressable
                                        style={styles.secondary}
                                        onPress={() => {
                                            setEditing(false);
                                            setOtpSent(false);
                                            setOtp('');
                                            setHint('');
                                            setError('');
                                        }}
                                    >
                                        <Text style={styles.secondaryText}>Cancel</Text>
                                    </Pressable>
                                </>
                            ) : (
                                <>
                                    <Text style={styles.label}>Name</Text>
                                    <Text style={styles.detailValue}>{name.trim() || 'Not saved yet'}</Text>
                                    <Text style={styles.label}>Email</Text>
                                    <Text style={styles.detailValue}>{email.trim() || 'Not saved yet'}</Text>
                                    <Text style={styles.label}>Stellar wallet</Text>
                                    {wallet ? <Text style={styles.detailValue}>{wallet}</Text> : <Text style={styles.lead}>No wallet connected</Text>}
                                    <ConnectWalletButton stayOnPage onAddress={(address) => void onWallet(address)} />
                                    {wallet ? (
                                        <Pressable
                                            style={styles.secondary}
                                            onPress={() => {
                                                void clearWalletAddress().then(() => onWallet(null));
                                            }}
                                        >
                                            <Text style={styles.secondaryText}>Disconnect wallet</Text>
                                        </Pressable>
                                    ) : null}
                                    <Pressable style={styles.secondary} onPress={startEdit}>
                                        <Text style={styles.secondaryText}>Edit details</Text>
                                    </Pressable>
                                </>
                            )}
                        </View>
                    ) : null}
                    <Pressable style={styles.secondary} onPress={() => void signOut()}>
                        <Text style={styles.secondaryText}>Sign out</Text>
                    </Pressable>
                </View>
            ) : (
                <>
                    <Text style={styles.lead}>Your name and email are used for the ticket, the same as the website. Connect the same wallet later to bring them back.</Text>
                    <Text style={styles.label}>Name</Text>
                    <TextInput
                        value={name}
                        onChangeText={setName}
                        placeholder="Jane Doe or Acme Inc."
                        placeholderTextColor={colors.faint}
                        style={styles.input}
                    />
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
                    <Pressable style={styles.primary} onPress={() => void save()}>
                        <Text style={styles.primaryText}>Save signup</Text>
                    </Pressable>
                    <Text style={styles.section}>Stellar wallet</Text>
                    <ConnectWalletButton stayOnPage onAddress={(address) => void onWallet(address)} />
                </>
            )}
            <Text style={styles.section}>Register for an event</Text>
            {loading ? <Loader label="Loading events" /> : null}
            {hint ? <Text style={styles.lead}>{hint}</Text> : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {!loading && events.length === 0 ? <Text style={styles.lead}>No active events to register for yet.</Text> : null}
            {events.map((event) => (
                <View key={event.id} style={styles.card}>
                    <Pressable onPress={() => router.push(`/event/${event.id}`)}>
                        <Text style={styles.eventName}>{event.name}</Text>
                        <Text style={styles.lead}>{event.location || 'Location to be announced'}</Text>
                    </Pressable>
                    {verifiedIds[event.id] ? (
                        <Text style={styles.verified}>Attendance verified</Text>
                    ) : registeredIds[event.id] ? (
                        <Pressable
                            style={styles.primary}
                            onPress={() =>
                                router.push(`/checkin?code=${encodeURIComponent(event.verificationCode)}`)
                            }
                        >
                            <Text style={styles.primaryText}>Verify Attendance</Text>
                        </Pressable>
                    ) : (
                        <Pressable style={styles.secondary} onPress={() => router.push(`/event/${event.id}`)}>
                            <Text style={styles.secondaryText}>Register</Text>
                        </Pressable>
                    )}
                </View>
            ))}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    screen: { padding: 20, gap: 10, paddingBottom: 48 },
    title: { color: colors.text, fontSize: 28, fontWeight: '800' },
    lead: { color: colors.muted, fontSize: 14, lineHeight: 20 },
    label: { color: colors.faint, textTransform: 'uppercase', letterSpacing: 1, fontSize: 11, fontWeight: '700', marginTop: 6 },
    input: { borderWidth: 1, borderColor: colors.line, color: colors.text, paddingHorizontal: 12, minHeight: 48 },
    primary: { backgroundColor: colors.text, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
    primaryText: { color: '#000', fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, fontSize: 12 },
    secondary: { borderWidth: 1, borderColor: colors.line, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
    secondaryText: { color: colors.text, fontWeight: '700', textTransform: 'uppercase', fontSize: 12 },
    section: { color: colors.text, fontSize: 16, fontWeight: '800', marginTop: 16 },
    card: { borderWidth: 1, borderColor: colors.line, padding: 14, gap: 4 },
    eventName: { color: colors.text, fontWeight: '700' },
    verified: { color: colors.ok, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, fontSize: 12, marginTop: 6 },
    error: { color: colors.danger },
    savedCard: { gap: 10, marginTop: 8 },
    savedName: { color: colors.text, fontSize: 22, fontWeight: '800' },
    details: { borderWidth: 1, borderColor: colors.line, padding: 14, gap: 4 },
    detailValue: { color: colors.text, fontSize: 15 },
});
