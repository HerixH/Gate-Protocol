import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
    createEvent,
    hostSession,
    listHostChatThreads,
    managedEvents,
    requestHostCode,
    signOutHost,
    verifyHostCode,
    type ChatThread,
    type ManagedEvent,
} from '../../lib/api';
import { colors } from '../../lib/theme';
import { Loader } from '../../components/Loader';
import { DateTimeSelect } from '../../components/DateTimeSelect';
import { LocationSelect } from '../../components/LocationSelect';
import { BannerSelect } from '../../components/BannerSelect';

export default function HostScreen() {
    const router = useRouter();
    const [email, setEmail] = useState('');
    const [code, setCode] = useState('');
    const [sent, setSent] = useState(false);
    const [signedIn, setSignedIn] = useState(false);
    const [sessionEmail, setSessionEmail] = useState('');
    const [sessionWallet, setSessionWallet] = useState('');
    const [events, setEvents] = useState<ManagedEvent[]>([]);
    const [chats, setChats] = useState<ChatThread[]>([]);
    const [chatQuery, setChatQuery] = useState('');
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [creating, setCreating] = useState(false);
    const [name, setName] = useState('');
    const [displayName, setDisplayName] = useState('');
    const [description, setDescription] = useState('');
    const [date, setDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [location, setLocation] = useState('');
    const [capacity, setCapacity] = useState('');
    const [price, setPrice] = useState('');
    const [stellar, setStellar] = useState(true);
    const [mobileMoney, setMobileMoney] = useState(true);
    const [bannerUrl, setBannerUrl] = useState('');
    const [walletSignup, setWalletSignup] = useState(false);
    const [vip, setVip] = useState(false);
    const [vipToken, setVipToken] = useState('');
    const [vipMin, setVipMin] = useState('');

    const load = useCallback(async () => {
        setError('');
        try {
            const session = await hostSession();
            setSignedIn(session.authenticated);
            setSessionEmail(session.email || '');
            setSessionWallet(session.wallet || '');
            if (session.authenticated) {
                const [rows, inbox] = await Promise.all([
                    managedEvents(),
                    listHostChatThreads().catch(() => ({ threads: [] as ChatThread[] })),
                ]);
                setEvents(
                    (Array.isArray(rows) ? rows : []).slice().sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                );
                setChats(inbox.threads || []);
            } else {
                setEvents([]);
                setChats([]);
            }
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not load host session.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    async function sendCode() {
        setBusy(true);
        setError('');
        try {
            await requestHostCode(email.trim());
            setSent(true);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not send the code.');
        } finally {
            setBusy(false);
        }
    }

    async function verify() {
        setBusy(true);
        setError('');
        try {
            await verifyHostCode(email.trim(), code.trim());
            await load();
        } catch (e) {
            setError(e instanceof Error ? e.message : 'That code did not work.');
        } finally {
            setBusy(false);
        }
    }

    async function publish() {
        if (!date.trim()) {
            setError('Select a start date and time.');
            return;
        }
        if (!location.trim()) {
            setError('Select a location.');
            return;
        }
        const ticket = parseFloat(price);
        const paid = Number.isFinite(ticket) && ticket > 0;
        if (paid && !stellar && !mobileMoney) {
            setError('Enable Stellar and/or Pay with Mobile money for a paid ticket.');
            return;
        }
        const hostWallet = /^0x[a-fA-F0-9]{40}$/.test(sessionWallet) ? sessionWallet : '';
        if (walletSignup && !hostWallet) {
            setError('Connect a wallet for wallet signup, or keep registration on email.');
            return;
        }
        if (vip && !vipToken.trim()) {
            setError('VIP events require a token contract address.');
            return;
        }
        setBusy(true);
        setError('');
        try {
            const created = await createEvent({
                name: name.trim(),
                description: description.trim(),
                date,
                endDate: endDate || undefined,
                location: location.trim(),
                maxAttendees: capacity.trim() ? Number(capacity) : undefined,
                organizerEmail: sessionEmail,
                organizerDisplayName: displayName.trim(),
                ...(walletSignup && hostWallet ? { organizer: hostWallet } : {}),
                isBlockchain: walletSignup,
                bannerUrl: bannerUrl || undefined,
                isVip: vip,
                vipTokenAddress: vip ? vipToken.trim() : '',
                vipMinBalance: vip ? vipMin.trim() : '',
                ticketPriceUsdc: paid ? ticket : undefined,
                ticketAcceptUsdc: false,
                ticketAcceptStellar: paid ? stellar : false,
                ticketAcceptStepay: paid ? mobileMoney : false,
            });
            setCreating(false);
            await load();
            router.push(`/host-event/${created.id}`);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not create the event.');
        } finally {
            setBusy(false);
        }
    }

    return (
        <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
            {loading ? <Loader label="Loading host" /> : null}
            {!loading && !signedIn ? (
                <View style={styles.card}>
                    <Text style={styles.title}>Host sign-in</Text>
                    <Text style={styles.meta}>We email a 6-digit code, the same as the website.</Text>
                    <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="you@company.com" placeholderTextColor={colors.faint} style={styles.input} />
                    {!sent ? (
                        <Pressable style={styles.primary} disabled={busy} onPress={() => void sendCode()}>
                            <Text style={styles.primaryText}>{busy ? 'Sending…' : 'Send code'}</Text>
                        </Pressable>
                    ) : (
                        <>
                            <TextInput value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} placeholder="6-digit code" placeholderTextColor={colors.faint} style={styles.input} />
                            <Pressable style={styles.primary} disabled={busy || code.length !== 6} onPress={() => void verify()}>
                                <Text style={styles.primaryText}>{busy ? 'Checking…' : 'Verify'}</Text>
                            </Pressable>
                        </>
                    )}
                </View>
            ) : !loading && signedIn ? (
                <>
                    <Text style={styles.title}>Your events</Text>
                    <Text style={styles.meta}>{sessionEmail}</Text>
                    <View style={styles.row}>
                        <Pressable style={styles.primary} onPress={() => setCreating((v) => !v)}>
                            <Text style={styles.primaryText}>{creating ? 'Close' : 'Create event'}</Text>
                        </Pressable>
                        <Pressable style={styles.secondary} onPress={() => void signOutHost().then(load)}>
                            <Text style={styles.secondaryText}>Sign out</Text>
                        </Pressable>
                    </View>
                    {creating ? (
                        <View style={styles.card}>
                            <Text style={styles.label}>Host name</Text>
                            <TextInput value={displayName} onChangeText={setDisplayName} placeholder="Jane Doe or Acme Inc." placeholderTextColor={colors.faint} style={styles.input} />
                            <Text style={styles.label}>Event name</Text>
                            <TextInput value={name} onChangeText={setName} placeholder="Event name" placeholderTextColor={colors.faint} style={styles.input} />
                            <Text style={styles.label}>Start</Text>
                            <DateTimeSelect value={date} onChange={setDate} placeholder="Select start date and time" />
                            <Text style={styles.label}>End</Text>
                            <DateTimeSelect value={endDate} onChange={setEndDate} placeholder="Select end date and time" min={date || undefined} />
                            <Text style={styles.label}>Location</Text>
                            <LocationSelect value={location} onChange={setLocation} />
                            <Text style={styles.label}>Capacity</Text>
                            <TextInput value={capacity} onChangeText={setCapacity} keyboardType="number-pad" placeholder="Leave empty for unlimited" placeholderTextColor={colors.faint} style={styles.input} />
                            <Text style={styles.label}>Ticket price USDC</Text>
                            <TextInput value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="0 for free" placeholderTextColor={colors.faint} style={styles.input} />
                            {parseFloat(price) > 0 ? (
                                <>
                                    <View style={styles.switchRow}>
                                        <Text style={styles.meta}>Accept Stellar</Text>
                                        <Switch value={stellar} onValueChange={setStellar} />
                                    </View>
                                    <View style={styles.switchRow}>
                                        <Text style={styles.meta}>Pay with Mobile money</Text>
                                        <Switch value={mobileMoney} onValueChange={setMobileMoney} />
                                    </View>
                                </>
                            ) : null}
                            <Text style={styles.label}>Description</Text>
                            <TextInput
                                value={description}
                                onChangeText={setDescription}
                                placeholder="Brief event description..."
                                placeholderTextColor={colors.faint}
                                style={[styles.input, styles.area]}
                                multiline
                            />
                            <Text style={styles.label}>Banner image</Text>
                            <BannerSelect value={bannerUrl} onChange={setBannerUrl} organizerEmail={sessionEmail} />
                            <View style={styles.switchRow}>
                                <View style={styles.switchCopy}>
                                    <Text style={styles.switchTitle}>{walletSignup ? 'Registration: wallet' : 'Registration: email'}</Text>
                                    <Text style={styles.meta}>
                                        {walletSignup ? 'Attendees connect a wallet' : 'Attendees sign up with email'}
                                    </Text>
                                </View>
                                <Switch
                                    value={walletSignup}
                                    disabled={!/^0x[a-fA-F0-9]{40}$/.test(sessionWallet)}
                                    onValueChange={setWalletSignup}
                                />
                            </View>
                            {!/^0x[a-fA-F0-9]{40}$/.test(sessionWallet) ? (
                                <Text style={styles.meta}>Wallet signup needs a connected host wallet. Email signup is on.</Text>
                            ) : null}
                            <View style={styles.switchRow}>
                                <View style={styles.switchCopy}>
                                    <Text style={styles.switchTitle}>VIP access gate</Text>
                                    <Text style={styles.meta}>Require token to verify</Text>
                                </View>
                                <Switch value={vip} onValueChange={setVip} />
                            </View>
                            {vip ? (
                                <>
                                    <TextInput
                                        value={vipToken}
                                        onChangeText={setVipToken}
                                        placeholder="Token address 0x…"
                                        placeholderTextColor={colors.faint}
                                        autoCapitalize="none"
                                        style={styles.input}
                                    />
                                    <TextInput
                                        value={vipMin}
                                        onChangeText={setVipMin}
                                        placeholder="Min balance"
                                        placeholderTextColor={colors.faint}
                                        keyboardType="decimal-pad"
                                        style={styles.input}
                                    />
                                </>
                            ) : null}
                            <Pressable style={styles.primary} disabled={busy} onPress={() => void publish()}>
                                <Text style={styles.primaryText}>{busy ? 'Publishing…' : 'Publish'}</Text>
                            </Pressable>
                        </View>
                    ) : null}
                    {events.length === 0 && !creating ? <Text style={styles.meta}>Create an event to start.</Text> : null}
                    {events.map((event) => (
                        <Pressable key={event.id} style={styles.card} onPress={() => router.push(`/host-event/${event.id}`)}>
                            <Text style={styles.eventName}>{event.name}</Text>
                            <Text style={styles.meta}>
                                {new Date(event.date).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                            </Text>
                            <Text style={styles.meta}>{event.location}</Text>
                            <Text style={styles.meta}>
                                {event.registrationCount ?? 0} registered · {event.attendeeCount ?? 0} checked in
                            </Text>
                        </Pressable>
                    ))}
                    {chats.length ? (
                        <View style={styles.chatSection}>
                            <Text style={styles.eventName}>Guest chats</Text>
                            <Text style={styles.meta}>These stay between you and the guest until someone asks Gate Protocol.</Text>
                            <TextInput
                                value={chatQuery}
                                onChangeText={setChatQuery}
                                placeholder="Search attendee names"
                                placeholderTextColor={colors.faint}
                                style={styles.input}
                            />
                            {chats
                                .filter((thread) => {
                                    const needle = chatQuery.trim().toLowerCase();
                                    if (!needle) return true;
                                    return [thread.attendeeName, thread.attendeeEmail, thread.eventName || '', thread.lastMessage || '']
                                        .join(' ')
                                        .toLowerCase()
                                        .includes(needle);
                                })
                                .map((thread) => (
                                <Pressable key={thread.id} style={styles.card} onPress={() => router.push(`/chat/${thread.id}`)}>
                                    <Text style={styles.eventName}>{thread.attendeeName || thread.attendeeEmail}</Text>
                                    <Text style={styles.meta}>
                                        {thread.eventName || 'Event'}
                                        {thread.status === 'escalated' ? ' · escalated' : ''}
                                    </Text>
                                    {thread.lastMessage ? <Text style={styles.meta}>{thread.lastMessage}</Text> : null}
                                </Pressable>
                            ))}
                            {chatQuery.trim() &&
                            !chats.some((thread) =>
                                [thread.attendeeName, thread.attendeeEmail, thread.eventName || '', thread.lastMessage || '']
                                    .join(' ')
                                    .toLowerCase()
                                    .includes(chatQuery.trim().toLowerCase())
                            ) ? (
                                <Text style={styles.meta}>No matching attendees.</Text>
                            ) : null}
                        </View>
                    ) : null}
                </>
            ) : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    screen: { padding: 20, gap: 12, paddingBottom: 48 },
    title: { color: colors.text, fontSize: 28, fontWeight: '800' },
    meta: { color: colors.muted, fontSize: 14 },
    card: { borderWidth: 1, borderColor: colors.line, padding: 14, gap: 8 },
    chatSection: { gap: 10, marginTop: 8 },
    label: { color: colors.faint, textTransform: 'uppercase', letterSpacing: 1, fontSize: 11, fontWeight: '700' },
    input: { borderWidth: 1, borderColor: colors.line, color: colors.text, paddingHorizontal: 12, minHeight: 48 },
    area: { minHeight: 96, paddingVertical: 12, textAlignVertical: 'top' },
    primary: { backgroundColor: colors.text, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
    primaryText: { color: '#000', fontWeight: '800', textTransform: 'uppercase', fontSize: 12 },
    secondary: { borderWidth: 1, borderColor: colors.line, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
    secondaryText: { color: colors.text, fontWeight: '700', fontSize: 12 },
    row: { flexDirection: 'row', gap: 8 },
    switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
    switchCopy: { flex: 1, gap: 2 },
    switchTitle: { color: colors.text, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.6 },
    eventName: { color: colors.text, fontSize: 18, fontWeight: '700' },
    error: { color: colors.danger },
});
