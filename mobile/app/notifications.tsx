import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import {
    listNotifications,
    markNotificationsRead,
    requestProfileCode,
    verifyProfileCode,
    type EventNotification,
} from '../lib/api';
import { readSession } from '../lib/session';
import { colors } from '../lib/theme';
import { Loader } from '../components/Loader';

function when(iso: string) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export default function NotificationsScreen() {
    const router = useRouter();
    const [rows, setRows] = useState<EventNotification[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [needsVerify, setNeedsVerify] = useState(false);
    const [email, setEmail] = useState('');
    const [name, setName] = useState('');
    const [otp, setOtp] = useState('');
    const [otpSent, setOtpSent] = useState(false);
    const [hint, setHint] = useState('');
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        setError('');
        try {
            const session = await readSession();
            setEmail((session?.email || '').trim().toLowerCase());
            setName(session?.name || '');
            const data = await listNotifications();
            if (data.authenticated === false) {
                setNeedsVerify(true);
                setRows([]);
                return;
            }
            setNeedsVerify(false);
            setRows(data.notifications || []);
            if ((data.unread || 0) > 0) await markNotificationsRead().catch(() => null);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not load updates.');
        } finally {
            setLoading(false);
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            setLoading(true);
            void load();
        }, [load])
    );

    return (
        <ScrollView contentContainerStyle={styles.screen}>
            <Text style={styles.lead}>Event changes from hosts are emailed to you and saved here.</Text>
            {loading ? <Loader label="Loading updates" /> : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {!loading && needsVerify ? (
                <View style={styles.card}>
                    <Text style={styles.title}>Verify your email</Text>
                    <Text style={styles.body}>
                        Updates are tied to the email on your ticket. Enter that email and the 6-digit code we send.
                    </Text>
                    <TextInput
                        value={email}
                        onChangeText={setEmail}
                        autoCapitalize="none"
                        keyboardType="email-address"
                        placeholder="Email on your ticket"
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
                            const mail = email.trim().toLowerCase();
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
                                    await load();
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
                </View>
            ) : null}
            {!loading && !needsVerify && !rows.length ? <Text style={styles.meta}>No event updates yet.</Text> : null}
            {!needsVerify
                ? rows.map((row) => (
                      <Pressable key={row.id} style={styles.card} onPress={() => router.push(`/event/${row.eventId}`)}>
                          <Text style={styles.title}>{row.title}</Text>
                          <Text style={styles.body}>{row.body}</Text>
                          <Text style={styles.meta}>{when(row.createdAt)}</Text>
                      </Pressable>
                  ))
                : null}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    screen: { padding: 20, gap: 10, paddingBottom: 40 },
    lead: { color: colors.muted, fontSize: 14, lineHeight: 20 },
    card: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, padding: 14, gap: 6 },
    title: { color: colors.text, fontSize: 16, fontWeight: '700' },
    body: { color: colors.muted, fontSize: 13, lineHeight: 18 },
    meta: { color: colors.faint, fontSize: 12 },
    error: { color: colors.danger },
    input: {
        borderWidth: 1,
        borderColor: colors.line,
        color: colors.text,
        paddingHorizontal: 12,
        paddingVertical: 10,
        fontSize: 15,
    },
    primary: { backgroundColor: colors.text, paddingVertical: 12, alignItems: 'center' },
    primaryText: { color: '#000', fontWeight: '700' },
});
