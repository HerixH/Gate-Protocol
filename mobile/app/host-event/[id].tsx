import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import {
    eventAttendees,
    eventRegistrations,
    getEvent,
    hostSession,
    promotionChoices,
    sendPromotion,
    updateEvent,
    type PublicEvent,
    type RosterRow,
} from '../../lib/api';
import { isPast } from '../../lib/event-status';
import { colors } from '../../lib/theme';
import { Loader } from '../../components/Loader';
import { BannerSelect } from '../../components/BannerSelect';

export default function HostEventScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const [event, setEvent] = useState<PublicEvent | null>(null);
    const [email, setEmail] = useState('');
    const [regs, setRegs] = useState<RosterRow[]>([]);
    const [checkedIn, setCheckedIn] = useState<RosterRow[]>([]);
    const [countries, setCountries] = useState<{ code: string; name: string; people: number }[]>([]);
    const [communities, setCommunities] = useState<{ id: string; label: string; people: number }[]>([]);
    const [country, setCountry] = useState('');
    const [communityId, setCommunityId] = useState('');
    const [message, setMessage] = useState('');
    const [result, setResult] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [bannerBusy, setBannerBusy] = useState(false);

    useEffect(() => {
        (async () => {
            try {
                const [detail, session] = await Promise.all([getEvent(String(id)), hostSession()]);
                setEvent(detail.event);
                const hostEmail = session.email || '';
                setEmail(hostEmail);
                if (!hostEmail) throw new Error('Sign in as host first.');
                const [registrations, attendees, choices] = await Promise.all([
                    eventRegistrations(detail.event.id, hostEmail),
                    eventAttendees(detail.event.id, hostEmail),
                    promotionChoices(),
                ]);
                setRegs(registrations);
                setCheckedIn(attendees);
                setCountries(choices.countries || []);
                setCommunities(choices.communities || []);
            } catch (e) {
                setError(e instanceof Error ? e.message : 'Could not load this event.');
            } finally {
                setLoading(false);
            }
        })();
    }, [id]);

    async function promote() {
        if (!event) return;
        setBusy(true);
        setError('');
        setResult('');
        try {
            const sent = await sendPromotion({
                eventId: event.id,
                ...(country ? { country } : {}),
                ...(communityId ? { communityId } : {}),
                message: message.trim() || undefined,
            });
            setResult(sent.message || `Sent ${sent.sent}. Failed ${sent.failed}.`);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Promotion failed.');
        } finally {
            setBusy(false);
        }
    }

    async function saveBanner(url: string) {
        if (!event) return;
        setBannerBusy(true);
        setError('');
        try {
            await updateEvent({
                eventId: event.id,
                organizerEmail: email,
                bannerUrl: url || null,
            });
            setEvent({ ...event, bannerUrl: url || undefined });
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not save the banner.');
        } finally {
            setBannerBusy(false);
        }
    }

    if (loading) return <Loader label="Loading event" />;
    if (!event) return <Text style={styles.error}>{error || 'Event not found.'}</Text>;

    const ended = isPast(event.date, event.endDate);

    return (
        <ScrollView contentContainerStyle={styles.screen}>
            {event.bannerUrl ? <Image source={{ uri: event.bannerUrl }} style={styles.banner} alt="" /> : null}
            <Text style={styles.title}>{event.name}</Text>
            <Text style={styles.meta}>Door code {event.verificationCode}</Text>
            {!ended ? (
                <>
                    <Text style={styles.section}>Banner image</Text>
                    <BannerSelect
                        value={event.bannerUrl || ''}
                        onChange={(url) => void saveBanner(url)}
                        eventId={event.id}
                        organizerEmail={email}
                    />
                    {bannerBusy ? <Text style={styles.meta}>Saving banner…</Text> : null}
                </>
            ) : null}
            <Text style={styles.section}>Registered · {regs.length}</Text>
            {regs.map((row, i) => (
                <Text key={row.id ?? i} style={styles.meta}>
                    {row.name || 'Guest'} · {row.email || row.wallet || '—'} · {row.paymentStatus || 'none'}
                </Text>
            ))}
            <Text style={styles.section}>Checked in · {checkedIn.length}</Text>
            {checkedIn.map((row, i) => (
                <Text key={`${row.email}-${i}`} style={styles.meta}>
                    {row.email || row.wallet || 'Guest'}
                </Text>
            ))}
            <Text style={styles.section}>Promote</Text>
            <Text style={styles.meta}>Choose a country or a VIP community, then send an invitation.</Text>
            {countries.map((item) => (
                <Pressable key={item.code} style={[styles.choice, country === item.code && styles.choiceOn]} onPress={() => { setCountry(item.code); setCommunityId(''); }}>
                    <Text style={styles.choiceText}>{item.name} · {item.people}</Text>
                </Pressable>
            ))}
            {communities.map((item) => (
                <Pressable key={item.id} style={[styles.choice, communityId === item.id && styles.choiceOn]} onPress={() => { setCommunityId(item.id); setCountry(''); }}>
                    <Text style={styles.choiceText}>{item.label} · {item.people}</Text>
                </Pressable>
            ))}
            <TextInput value={message} onChangeText={setMessage} placeholder="Optional message" placeholderTextColor={colors.faint} style={styles.input} maxLength={500} />
            <Pressable style={styles.primary} disabled={busy || (!country && !communityId)} onPress={() => void promote()}>
                <Text style={styles.primaryText}>{busy ? 'Sending…' : 'Send invitation'}</Text>
            </Pressable>
            {result ? <Text style={styles.ok}>{result}</Text> : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {email ? <Text style={styles.meta}>Host {email}</Text> : null}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    screen: { padding: 20, gap: 8, paddingBottom: 48 },
    banner: { width: '100%', height: 140 },
    title: { color: colors.text, fontSize: 28, fontWeight: '800' },
    section: { color: colors.text, fontWeight: '800', marginTop: 12, fontSize: 16 },
    meta: { color: colors.muted, fontSize: 14, lineHeight: 20 },
    choice: { borderWidth: 1, borderColor: colors.line, padding: 12 },
    choiceOn: { borderColor: colors.text },
    choiceText: { color: colors.text },
    input: { borderWidth: 1, borderColor: colors.line, color: colors.text, paddingHorizontal: 12, minHeight: 48 },
    primary: { backgroundColor: colors.text, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
    primaryText: { color: '#000', fontWeight: '800', textTransform: 'uppercase', fontSize: 12 },
    ok: { color: colors.ok },
    error: { color: colors.danger, padding: 20 },
});
