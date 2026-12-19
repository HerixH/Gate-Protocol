import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
    getAttendeeSession,
    listAttendeeEvents,
    listChatThreads,
    openChatThread,
    requestProfileCode,
    verifyProfileCode,
    type AttendeeEvent,
    type ChatThread,
} from '../../lib/api';
import { readSession } from '../../lib/session';
import { colors } from '../../lib/theme';
import { Loader } from '../../components/Loader';

function when(iso: string) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export default function MineScreen() {
    const router = useRouter();
    const [email, setEmail] = useState('');
    const [name, setName] = useState('');
    const [draftEmail, setDraftEmail] = useState('');
    const [events, setEvents] = useState<AttendeeEvent[]>([]);
    const [threads, setThreads] = useState<ChatThread[]>([]);
    const [tab, setTab] = useState<'events' | 'history' | 'chats'>('events');
    const [query, setQuery] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [needsVerify, setNeedsVerify] = useState(false);
    const [otp, setOtp] = useState('');
    const [otpSent, setOtpSent] = useState(false);
    const [hint, setHint] = useState('');
    const [busy, setBusy] = useState(false);

    const load = useCallback(async (nextEmail?: string) => {
        setError('');
        const session = await readSession();
        const resolved = (nextEmail || session?.email || '').trim().toLowerCase();
        setName(session?.name || '');
        try {
            const verifiedEmail = await getAttendeeSession();
            if (!verifiedEmail) {
                setEmail(resolved);
                setNeedsVerify(true);
                setEvents([]);
                setThreads([]);
                return;
            }
            setNeedsVerify(false);
            setEmail(verifiedEmail);
            const mine = await listAttendeeEvents();
            setEvents(mine.events || []);
            try {
                const chats = await listChatThreads();
                setThreads(chats.threads || []);
            } catch (chatError) {
                setThreads([]);
                setError(chatError instanceof Error ? chatError.message : 'Could not load chats.');
            }
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not load your events.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    async function openHostChat(event: AttendeeEvent) {
        try {
            const opened = await openChatThread({ kind: 'host', email, name, eventId: event.id });
            router.push(`/chat/${opened.thread.id}`);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not open chat.');
        }
    }

    async function openPlatformChat() {
        try {
            const opened = await openChatThread({ kind: 'platform', email, name });
            router.push(`/chat/${opened.thread.id}`);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not open platform chat.');
        }
    }

    const live = events.filter((event) => event.status !== 'past');
    const needle = query.trim().toLowerCase();
    const history = events.filter((event) => event.status === 'past').filter((event) => {
        if (!needle) return true;
        const hay = [event.name, event.location, when(event.date), event.verified ? 'verified' : 'did not verify']
            .join(' ')
            .toLowerCase();
        return hay.includes(needle);
    });
    const visibleThreads = threads.filter((thread) => {
        if (!needle) return true;
        const title = thread.kind === 'platform' ? 'Gate Protocol' : thread.eventName || 'Event chat';
        const who =
            thread.kind === 'platform'
                ? 'Platform owner'
                : thread.status === 'escalated'
                  ? 'Escalated to Gate Protocol'
                  : 'Event owner';
        return [title, who, thread.attendeeName || '', thread.lastMessage || ''].join(' ').toLowerCase().includes(needle);
    });

    return (
        <ScrollView
            contentContainerStyle={styles.screen}
            refreshControl={<RefreshControl refreshing={false} onRefresh={() => void load()} tintColor="#fff" />}
        >
            <Text style={styles.title}>Mine</Text>
            <Text style={styles.lead}>Your registered events, attendance history, and chats.</Text>

            {loading ? <Loader label="Loading your events" /> : null}

            {!loading && needsVerify ? (
                <View style={styles.card}>
                    <Text style={styles.meta}>Verify the email you used to register. Your tickets and chats stay private until then.</Text>
                    <TextInput
                        value={draftEmail || email}
                        onChangeText={setDraftEmail}
                        autoCapitalize="none"
                        keyboardType="email-address"
                        placeholder="you@example.com"
                        placeholderTextColor={colors.faint}
                        style={styles.input}
                    />
                    {otpSent ? (
                        <TextInput
                            value={otp}
                            onChangeText={setOtp}
                            keyboardType="number-pad"
                            placeholder="6-digit code"
                            placeholderTextColor={colors.faint}
                            style={styles.input}
                        />
                    ) : null}
                    {hint ? <Text style={styles.meta}>{hint}</Text> : null}
                    <Pressable
                        style={styles.primary}
                        onPress={() => {
                            const mail = (draftEmail || email).trim().toLowerCase();
                            if (!mail.includes('@')) {
                                setError('Enter a valid email address.');
                                return;
                            }
                            setBusy(true);
                            setError('');
                            void (async () => {
                                try {
                                    if (!otpSent) {
                                        const sent = await requestProfileCode(mail);
                                        setOtpSent(true);
                                        setHint(sent.message || 'Check your email for a 6-digit code.');
                                        if (sent.devCode) setOtp(sent.devCode);
                                        return;
                                    }
                                    await verifyProfileCode({
                                        email: mail,
                                        name: name || mail.split('@')[0],
                                        code: otp.trim(),
                                    });
                                    setLoading(true);
                                    await load(mail);
                                } catch (e) {
                                    setError(e instanceof Error ? e.message : 'Could not verify that email.');
                                } finally {
                                    setBusy(false);
                                }
                            })();
                        }}
                    >
                        <Text style={styles.primaryText}>{busy ? 'Please wait' : otpSent ? 'Verify and open' : 'Send code'}</Text>
                    </Pressable>
                    <Pressable style={styles.secondary} onPress={() => router.push('/signup')}>
                        <Text style={styles.secondaryText}>Save details on Sign up</Text>
                    </Pressable>
                </View>
            ) : !loading && !needsVerify && email ? (
                <>
                    <Text style={styles.meta}>{name || email}</Text>
                    <View style={styles.tabs}>
                        {(['events', 'history', 'chats'] as const).map((item) => (
                            <Pressable
                                key={item}
                                style={[styles.tab, tab === item && styles.tabOn]}
                                onPress={() => {
                                    setTab(item);
                                    setQuery('');
                                }}
                            >
                                <Text style={[styles.tabText, tab === item && styles.tabTextOn]}>
                                    {item === 'events' ? 'My events' : item === 'history' ? 'History' : 'Chats'}
                                </Text>
                            </Pressable>
                        ))}
                    </View>

                    {tab === 'events' ? (
                        live.length ? (
                            live.map((event) => (
                                <View key={event.id} style={styles.eventCard}>
                                    <Pressable style={styles.eventMain} onPress={() => router.push(`/event/${event.id}`)}>
                                        <View style={styles.eventTop}>
                                            <Text style={styles.eventName} numberOfLines={1}>{event.name}</Text>
                                            <Text style={event.verified ? styles.ok : styles.meta}>
                                                {event.verified ? 'Verified' : 'Open'}
                                            </Text>
                                        </View>
                                        <Text style={styles.meta} numberOfLines={1}>{when(event.date)}</Text>
                                        <Text style={styles.meta} numberOfLines={1}>{event.location || 'Location to be announced'}</Text>
                                        {event.cancelledAt ? <Text style={styles.warn}>Cancelled{event.cancelReason ? ` · ${event.cancelReason}` : ''}</Text> : null}
                                    </Pressable>
                                    <Pressable style={styles.chatBtn} onPress={() => void openHostChat(event)}>
                                        <Text style={styles.chatBtnText}>Chat</Text>
                                    </Pressable>
                                </View>
                            ))
                        ) : (
                            <Text style={styles.meta}>No upcoming or live events yet.</Text>
                        )
                    ) : null}

                    {tab === 'history' ? (
                        <>
                        <TextInput
                            value={query}
                            onChangeText={setQuery}
                            placeholder="Search history"
                            placeholderTextColor={colors.faint}
                            style={styles.search}
                        />
                        {history.length ? (
                            history.map((event) => (
                                <View key={event.id} style={styles.eventCard}>
                                    <Pressable style={styles.eventMain} onPress={() => router.push(`/event/${event.id}`)}>
                                        <View style={styles.eventTop}>
                                            <Text style={styles.eventName} numberOfLines={1}>{event.name}</Text>
                                            <Text style={event.verified ? styles.ok : styles.warn}>
                                                {event.verified ? 'Verified' : 'Did not verify'}
                                            </Text>
                                        </View>
                                        <Text style={styles.meta}>{when(event.date)}</Text>
                                    </Pressable>
                                    <Pressable style={styles.chatBtn} onPress={() => void openHostChat(event)}>
                                        <Text style={styles.chatBtnText}>Chat</Text>
                                    </Pressable>
                                </View>
                            ))
                        ) : (
                            <Text style={styles.meta}>{needle ? 'No matching events.' : 'No past events yet.'}</Text>
                        )}
                        </>
                    ) : null}

                    {tab === 'chats' ? (
                        <>
                            <TextInput
                                value={query}
                                onChangeText={setQuery}
                                placeholder="Search chats"
                                placeholderTextColor={colors.faint}
                                style={styles.search}
                            />
                            <Pressable style={styles.primary} onPress={() => void openPlatformChat()}>
                                <Text style={styles.primaryText}>Talk to Gate Protocol</Text>
                            </Pressable>
                            <Text style={styles.meta}>
                                Event chats stay between you and the event owner. Ask Gate Protocol only if that chat is not resolved.
                            </Text>
                            {visibleThreads.length ? (
                                visibleThreads.map((thread) => (
                                    <Pressable key={thread.id} style={styles.eventCard} onPress={() => router.push(`/chat/${thread.id}`)}>
                                        <View style={styles.eventMain}>
                                            <Text style={styles.eventName} numberOfLines={1}>
                                                {thread.kind === 'platform' ? 'Gate Protocol' : thread.eventName || 'Event chat'}
                                            </Text>
                                            <Text style={styles.meta}>
                                                {thread.kind === 'platform'
                                                    ? 'Platform owner'
                                                    : thread.status === 'escalated'
                                                      ? 'Escalated to Gate Protocol'
                                                      : 'Event owner'}
                                            </Text>
                                            {thread.lastMessage ? <Text style={styles.meta} numberOfLines={1}>{thread.lastMessage}</Text> : null}
                                        </View>
                                    </Pressable>
                                ))
                            ) : (
                                <Text style={styles.meta}>{needle ? 'No matching chats.' : 'No chats yet.'}</Text>
                            )}
                        </>
                    ) : null}
                </>
            ) : null}
            {error ? (
                <View style={styles.card}>
                    <Text style={styles.error}>{error}</Text>
                    <Pressable
                        style={styles.secondary}
                        onPress={() => {
                            setLoading(true);
                            void load();
                        }}
                    >
                        <Text style={styles.secondaryText}>Try again</Text>
                    </Pressable>
                </View>
            ) : null}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    screen: { padding: 20, gap: 10, paddingBottom: 40 },
    title: { color: colors.text, fontSize: 32, fontWeight: '700' },
    lead: { color: colors.muted, fontSize: 14, lineHeight: 20 },
    tabs: { flexDirection: 'row', gap: 8 },
    tab: { borderWidth: 1, borderColor: colors.line, paddingHorizontal: 10, paddingVertical: 10, flex: 1, alignItems: 'center' },
    tabOn: { backgroundColor: colors.text },
    tabText: { color: colors.text, fontWeight: '700', fontSize: 12 },
    tabTextOn: { color: '#000' },
    card: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, padding: 14, gap: 8 },
    eventCard: {
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.card,
        paddingVertical: 10,
        paddingHorizontal: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    eventMain: { flex: 1, gap: 2 },
    eventTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    eventName: { color: colors.text, fontSize: 15, fontWeight: '700', flex: 1 },
    meta: { color: colors.muted, fontSize: 12, lineHeight: 16 },
    ok: { color: colors.ok, fontWeight: '700', fontSize: 11 },
    warn: { color: '#fbbf24', fontWeight: '700', fontSize: 11 },
    chatBtn: { borderWidth: 1, borderColor: colors.line, paddingHorizontal: 10, paddingVertical: 7 },
    chatBtnText: { color: colors.text, fontWeight: '700', fontSize: 11, textTransform: 'uppercase' },
    search: { borderWidth: 1, borderColor: colors.line, color: colors.text, paddingHorizontal: 12, minHeight: 40, fontSize: 14 },
    input: { borderWidth: 1, borderColor: colors.line, color: colors.text, paddingHorizontal: 12, minHeight: 46 },
    primary: { backgroundColor: colors.text, minHeight: 46, alignItems: 'center', justifyContent: 'center' },
    primaryText: { color: '#000', fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, fontSize: 12 },
    secondary: { borderWidth: 1, borderColor: colors.line, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
    secondaryText: { color: colors.text, fontWeight: '700', fontSize: 12, textTransform: 'uppercase' },
    error: { color: colors.danger },
});
