import { useCallback, useState } from 'react';
import { FlatList, Image, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Link, useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { discover, listEvents, listNotifications, type PublicEvent } from '../../lib/api';
import { isPast } from '../../lib/event-status';
import { colors } from '../../lib/theme';
import { Loader } from '../../components/Loader';
import { BrandMark } from '../../components/BrandMark';
import { ConnectWalletButton } from '../../components/ConnectWalletButton';
import { EventsNearMe } from '../../components/EventsNearMe';

function liveEvents(rows: PublicEvent[]) {
    return rows.filter((event) => !isPast(event.date, event.endDate));
}

function when(iso: string) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export default function HomeScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const [events, setEvents] = useState<PublicEvent[]>([]);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const [query, setQuery] = useState('');
    const [hint, setHint] = useState('');
    const [unread, setUnread] = useState(0);
    const [nearbyOrder, setNearbyOrder] = useState<string[]>([]);

    const load = useCallback(async () => {
        setError('');
        try {
            const data = await listEvents();
            setEvents(liveEvents(Array.isArray(data.events) ? data.events : []));
            const notes = await listNotifications().catch(() => ({ unread: 0 }));
            setUnread(notes.unread || 0);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not load events.');
        } finally {
            setLoading(false);
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            void load();
        }, [load])
    );

    const header = (
        <View style={[styles.hero, { paddingTop: Math.max(insets.top, 12) }]}>
            <View style={styles.nav}>
                <BrandMark size={44} />
                <View style={styles.actionsRight}>
                    <Pressable
                        style={styles.bell}
                        onPress={() => router.push('/notifications')}
                        accessibilityRole="button"
                        accessibilityLabel={unread ? 'Notifications, new updates' : 'Notifications'}
                    >
                        <Ionicons name="notifications-outline" size={22} color="#fff" />
                        {unread ? <View style={styles.bellDot} /> : null}
                    </Pressable>
                    <View style={styles.wallet}>
                        <ConnectWalletButton compact />
                    </View>
                </View>
            </View>
            <View style={styles.kickerRow}>
                <Text style={styles.kicker}>Autonomous Verification Protocol</Text>
                <Text style={styles.kickerMeta}>Mobile app</Text>
            </View>
            <Text style={styles.heroTitle}>THE{'\n'}PRESENT{'\n'}IS PROOF</Text>
            <Text style={styles.lead}>
                A digital imprint of your physical journey. Immutable, elegant, and verified on the Blockchain architecture.
            </Text>
            <View style={styles.actions}>
                <Pressable style={styles.primary} onPress={() => router.push('/checkin')}>
                    <Text style={styles.primaryText}>Initiate Scan</Text>
                </Pressable>
                <Pressable style={styles.secondary} onPress={() => router.push('/host')}>
                    <Text style={styles.secondaryText}>Create Event</Text>
                </Pressable>
            </View>
            <View style={styles.sectionRow}>
                <Text style={styles.section}>Live events</Text>
                <Text style={styles.sectionCount}>{loading ? '…' : `${events.length} active`}</Text>
            </View>
            <TextInput
                value={query}
                onChangeText={setQuery}
                onSubmitEditing={() => {
                    void Promise.all([listEvents(), discover(query)])
                        .then(([all, data]) => {
                            const ids = new Set((data.recommendations || []).map((item) => item.eventId));
                            const rows = liveEvents(Array.isArray(all.events) ? all.events : []);
                            setEvents(query.trim() ? rows.filter((event) => ids.has(event.id)) : rows);
                            setHint(query.trim() ? data.recommendations?.[0]?.plan || 'No matching events.' : '');
                        })
                        .catch((e) => setError(e instanceof Error ? e.message : 'Search failed.'));
                }}
                placeholder="Search events"
                placeholderTextColor={colors.faint}
                style={styles.search}
            />
            {hint ? <Text style={styles.meta}>{hint}</Text> : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {loading ? <Loader label="Loading events" /> : null}
        </View>
    );

    return (
        <FlatList
            style={styles.screen}
            data={
                loading
                    ? []
                    : [...events].sort((a, b) => {
                          if (!nearbyOrder.length) return 0;
                          const ia = nearbyOrder.indexOf(a.id);
                          const ib = nearbyOrder.indexOf(b.id);
                          if (ia === -1 && ib === -1) return 0;
                          if (ia === -1) return 1;
                          if (ib === -1) return -1;
                          return ia - ib;
                      })
            }
            keyExtractor={(item) => item.id}
            ListHeaderComponent={header}
            refreshControl={<RefreshControl refreshing={false} onRefresh={() => void load()} tintColor="#fff" />}
            contentContainerStyle={styles.list}
            ListEmptyComponent={loading ? <View /> : <Text style={styles.muted}>No active events.</Text>}
            ListFooterComponent={loading ? undefined : <EventsNearMe events={events} onNearbyIds={setNearbyOrder} />}
            renderItem={({ item }) => (
                <Link href={`/event/${item.id}`} asChild>
                    <Pressable style={styles.card}>
                        {item.bannerUrl ? <Image source={{ uri: item.bannerUrl }} style={styles.banner} alt="" /> : null}
                        <Text style={styles.name}>{item.name}</Text>
                        <Text style={styles.meta}>{when(item.date)}</Text>
                        <Text style={styles.meta}>{item.location || 'Location to be announced'}</Text>
                        <Text style={styles.price}>
                            {(item.ticketPriceUsdc ?? 0) > 0 ? `${item.ticketPriceUsdc} USDC` : 'Free'}
                        </Text>
                    </Pressable>
                </Link>
            )}
        />
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg, width: '100%' },
    hero: { paddingHorizontal: 20, paddingBottom: 8, gap: 10 },
    nav: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
        minHeight: 44,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.1)',
    },
    actionsRight: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
    bell: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    bellDot: {
        position: 'absolute',
        top: 8,
        right: 8,
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#67e8f9',
    },
    wallet: { flexShrink: 0 },
    kickerRow: { gap: 3, marginTop: 4, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.12)' },
    kicker: { color: colors.faint, letterSpacing: 1.6, textTransform: 'uppercase', fontSize: 11, fontWeight: '700' },
    kickerMeta: { color: 'rgba(255,255,255,0.38)', letterSpacing: 1.4, textTransform: 'uppercase', fontSize: 10, fontWeight: '700' },
    heroTitle: { color: colors.text, fontSize: 36, lineHeight: 34, fontWeight: '600', letterSpacing: -1.1 },
    lead: { color: colors.muted, fontSize: 14, lineHeight: 20 },
    actions: { flexDirection: 'row', gap: 8, marginTop: 2, marginBottom: 6 },
    primary: { flex: 1, backgroundColor: colors.text, minHeight: 46, alignItems: 'center', justifyContent: 'center' },
    primaryText: { color: '#000', fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1.1, fontSize: 12 },
    secondary: { flex: 1, borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)', minHeight: 46, alignItems: 'center', justifyContent: 'center' },
    secondaryText: { color: colors.text, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, fontSize: 11 },
    sectionRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 8 },
    section: { color: colors.text, fontSize: 22, fontWeight: '800' },
    sectionCount: { color: colors.faint, fontSize: 11, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 4 },
    search: { borderWidth: 1, borderColor: colors.line, color: colors.text, paddingHorizontal: 12, minHeight: 46 },
    meta: { color: colors.muted, fontSize: 13 },
    list: { paddingBottom: 28, gap: 12 },
    card: { marginHorizontal: 20, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, padding: 16, gap: 4, overflow: 'hidden' },
    banner: { height: 112, marginBottom: 8, marginHorizontal: -16, marginTop: -16 },
    name: { color: colors.text, fontSize: 18, fontWeight: '700' },
    price: { color: colors.text, marginTop: 6, fontWeight: '700' },
    muted: { color: colors.muted, textAlign: 'center', marginTop: 24 },
    error: { color: colors.danger },
});
