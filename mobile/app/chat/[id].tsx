import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import {
    escalateChat,
    loadAttendeeRecord,
    loadChat,
    sendChatMessage,
    type AttendeeHostRecordRow,
    type ChatMessage,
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

function shortHash(hash: string) {
    return hash.length > 18 ? `${hash.slice(0, 8)}…${hash.slice(-6)}` : hash;
}

export default function ChatScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const [email, setEmail] = useState('');
    const [thread, setThread] = useState<ChatThread | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [viewer, setViewer] = useState('attendee');
    const [attendeeName, setAttendeeName] = useState('Attendee');
    const [hostName, setHostName] = useState('Host');
    const [draft, setDraft] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [recordOpen, setRecordOpen] = useState(false);
    const [recordLoading, setRecordLoading] = useState(false);
    const [record, setRecord] = useState<AttendeeHostRecordRow[]>([]);

    const load = useCallback(async () => {
        setError('');
        try {
            const session = await readSession();
            const nextEmail = session?.email || '';
            setEmail(nextEmail);
            const data = await loadChat(String(id), nextEmail || undefined);
            setThread(data.thread);
            setMessages(data.messages || []);
            setViewer(data.viewer);
            setAttendeeName(data.attendeeName || data.thread.attendeeName || 'Attendee');
            setHostName(data.hostName || 'Host');
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not load this chat.');
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        void load();
    }, [load]);

    function senderLabel(role: string) {
        if (role === 'attendee') return attendeeName;
        if (role === 'host') return hostName;
        return 'Gate Protocol';
    }

    async function openRecord() {
        if (thread?.kind !== 'host') return;
        setRecordOpen((open) => !open);
        if (recordOpen || record.length) return;
        setRecordLoading(true);
        try {
            const data = await loadAttendeeRecord(String(id), email || undefined);
            setRecord(data.events || []);
            if (data.attendeeName) setAttendeeName(data.attendeeName);
            if (data.hostName) setHostName(data.hostName);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not load this record.');
        } finally {
            setRecordLoading(false);
        }
    }

    async function send() {
        if (!draft.trim()) return;
        setBusy(true);
        setError('');
        try {
            await sendChatMessage({ threadId: String(id), body: draft.trim(), email: email || undefined });
            setDraft('');
            await load();
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not send.');
        } finally {
            setBusy(false);
        }
    }

    async function escalate() {
        setBusy(true);
        setError('');
        try {
            await escalateChat(String(id), email || undefined);
            await load();
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not escalate.');
        } finally {
            setBusy(false);
        }
    }

    if (loading) return <Loader label="Loading chat" />;

    return (
        <View style={styles.screen}>
            <ScrollView contentContainerStyle={styles.list}>
                <Text style={styles.title}>
                    {thread?.kind === 'platform' ? 'Gate Protocol' : thread?.eventName || 'Event chat'}
                </Text>
                {thread?.kind === 'host' ? (
                    <Pressable onPress={() => void openRecord()}>
                        <Text style={styles.nameLink}>{attendeeName}</Text>
                        <Text style={styles.meta}>Tap the name for events, payment, check-in, and hashes with {hostName}.</Text>
                    </Pressable>
                ) : null}
                <Text style={styles.meta}>
                    {thread?.kind === 'platform'
                        ? 'This chat goes to the platform owner.'
                        : thread?.status === 'escalated'
                          ? 'This chat was escalated. Gate Protocol can now advise.'
                          : 'This chat stays between you and the event owner.'}
                </Text>
                {recordOpen ? (
                    <View style={styles.record}>
                        <Text style={styles.recordTitle}>Events with {hostName}</Text>
                        {recordLoading ? <Loader label="Loading record" /> : null}
                        {!recordLoading && record.length === 0 ? (
                            <Text style={styles.meta}>No events with this host yet.</Text>
                        ) : null}
                        {record.map((event) => (
                            <View key={event.id} style={styles.recordCard}>
                                <Text style={styles.eventName}>{event.name}</Text>
                                <Text style={styles.meta}>{when(event.date)}</Text>
                                <Text style={event.paid ? styles.ok : styles.warn}>{event.paymentLabel}</Text>
                                <Text style={event.checkedIn ? styles.ok : styles.warn}>
                                    {event.checkedIn ? 'Checked in' : 'Not checked in'}
                                </Text>
                                {event.paymentTxHash ? (
                                    <Pressable
                                        onPress={() =>
                                            event.paymentExplorerUrl
                                                ? void WebBrowser.openBrowserAsync(event.paymentExplorerUrl)
                                                : undefined
                                        }
                                    >
                                        <Text style={styles.hash}>Payment {shortHash(event.paymentTxHash)}</Text>
                                    </Pressable>
                                ) : (
                                    <Text style={styles.meta}>No payment hash</Text>
                                )}
                                {event.checkInTxHash ? (
                                    <Pressable
                                        onPress={() =>
                                            event.checkInExplorerUrl
                                                ? void WebBrowser.openBrowserAsync(event.checkInExplorerUrl)
                                                : undefined
                                        }
                                    >
                                        <Text style={styles.hash}>Check-in {shortHash(event.checkInTxHash)}</Text>
                                    </Pressable>
                                ) : (
                                    <Text style={styles.meta}>No check-in hash</Text>
                                )}
                                {event.baseTxHash ? (
                                    <Pressable
                                        onPress={() =>
                                            event.baseExplorerUrl
                                                ? void WebBrowser.openBrowserAsync(event.baseExplorerUrl)
                                                : undefined
                                        }
                                    >
                                        <Text style={styles.hash}>Base {shortHash(event.baseTxHash)}</Text>
                                    </Pressable>
                                ) : null}
                            </View>
                        ))}
                    </View>
                ) : null}
                {messages.map((message) => (
                    <View
                        key={message.id}
                        style={[styles.bubble, message.senderRole === viewer ? styles.mine : styles.theirs]}
                    >
                        <Pressable
                            disabled={message.senderRole !== 'attendee' || thread?.kind !== 'host'}
                            onPress={() => void openRecord()}
                        >
                            <Text style={styles.role}>{senderLabel(message.senderRole)}</Text>
                        </Pressable>
                        <Text style={styles.body}>{message.body}</Text>
                    </View>
                ))}
                {error ? <Text style={styles.error}>{error}</Text> : null}
            </ScrollView>
            {thread?.kind === 'host' && thread.status !== 'escalated' ? (
                <Pressable style={styles.escalate} disabled={busy} onPress={() => void escalate()}>
                    <Text style={styles.escalateText}>No resolution? Ask Gate Protocol</Text>
                </Pressable>
            ) : null}
            <View style={styles.composer}>
                <TextInput
                    value={draft}
                    onChangeText={setDraft}
                    placeholder="Write a message"
                    placeholderTextColor={colors.faint}
                    style={styles.input}
                />
                <Pressable style={styles.send} disabled={busy} onPress={() => void send()}>
                    <Text style={styles.sendText}>Send</Text>
                </Pressable>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    list: { padding: 20, gap: 10, paddingBottom: 20 },
    title: { color: colors.text, fontSize: 24, fontWeight: '700' },
    nameLink: { color: colors.text, fontSize: 16, fontWeight: '700', textDecorationLine: 'underline' },
    meta: { color: colors.muted, fontSize: 13, lineHeight: 18 },
    record: { borderWidth: 1, borderColor: colors.line, padding: 12, gap: 10 },
    recordTitle: { color: colors.text, fontWeight: '700', fontSize: 14 },
    recordCard: { borderWidth: 1, borderColor: colors.line, padding: 10, gap: 3 },
    eventName: { color: colors.text, fontWeight: '700', fontSize: 14 },
    ok: { color: colors.ok, fontWeight: '700', fontSize: 12 },
    warn: { color: '#fbbf24', fontWeight: '700', fontSize: 12 },
    hash: { color: colors.text, fontSize: 12, textDecorationLine: 'underline' },
    bubble: { borderWidth: 1, borderColor: colors.line, padding: 12, gap: 4 },
    mine: { backgroundColor: '#111', alignSelf: 'flex-end', maxWidth: '88%' },
    theirs: { backgroundColor: colors.card, alignSelf: 'flex-start', maxWidth: '88%' },
    role: { color: colors.faint, fontSize: 10, textTransform: 'uppercase', letterSpacing: 1 },
    body: { color: colors.text, fontSize: 15, lineHeight: 21 },
    escalate: { marginHorizontal: 20, marginBottom: 8, borderWidth: 1, borderColor: colors.line, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
    escalateText: { color: colors.text, fontWeight: '700', fontSize: 12 },
    composer: { flexDirection: 'row', gap: 8, padding: 16, borderTopWidth: 1, borderTopColor: colors.line },
    input: { flex: 1, borderWidth: 1, borderColor: colors.line, color: colors.text, paddingHorizontal: 12, minHeight: 44 },
    send: { backgroundColor: colors.text, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
    sendText: { color: '#000', fontWeight: '800' },
    error: { color: colors.danger },
});
