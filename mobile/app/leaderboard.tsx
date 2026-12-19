import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { leaderboard, type LeaderRow } from '../lib/api';
import { colors } from '../lib/theme';
import { Loader } from '../components/Loader';

export default function LeaderboardScreen() {
    const [tab, setTab] = useState<'attendees' | 'organizers'>('attendees');
    const [attendees, setAttendees] = useState<LeaderRow[]>([]);
    const [organizers, setOrganizers] = useState<LeaderRow[]>([]);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        leaderboard()
            .then((data) => {
                setAttendees(data.attendees || []);
                setOrganizers(data.organizers || []);
            })
            .catch((e) => setError(e instanceof Error ? e.message : 'Could not load the leaderboard.'))
            .finally(() => setLoading(false));
    }, []);

    const rows = tab === 'attendees' ? attendees : organizers;

    return (
        <ScrollView contentContainerStyle={styles.screen}>
            <Text style={styles.title}>Leaderboard</Text>
            <View style={styles.row}>
                <Pressable style={[styles.tab, tab === 'attendees' && styles.tabOn]} onPress={() => setTab('attendees')}>
                    <Text style={styles.tabText}>Attendees</Text>
                </Pressable>
                <Pressable style={[styles.tab, tab === 'organizers' && styles.tabOn]} onPress={() => setTab('organizers')}>
                    <Text style={styles.tabText}>Organizers</Text>
                </Pressable>
            </View>
            {loading ? <Loader label="Loading leaderboard" /> : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {!loading
                ? rows.map((row) => (
                      <View key={`${row.rank}-${row.displayLabel}`} style={styles.card}>
                          <Text style={styles.rank}>{row.rank}</Text>
                          <View style={{ flex: 1 }}>
                              <Text style={styles.name}>{row.displayLabel}</Text>
                              <Text style={styles.meta}>{row.eventCount} events</Text>
                          </View>
                      </View>
                  ))
                : null}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    screen: { padding: 20, gap: 10, paddingBottom: 40 },
    title: { color: colors.text, fontSize: 28, fontWeight: '800' },
    row: { flexDirection: 'row', gap: 8 },
    tab: { borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, paddingVertical: 10 },
    tabOn: { backgroundColor: colors.text },
    tabText: { color: colors.text, fontWeight: '700' },
    card: { borderWidth: 1, borderColor: colors.line, padding: 12, flexDirection: 'row', gap: 12, alignItems: 'center' },
    rank: { color: colors.text, fontWeight: '800', width: 28 },
    name: { color: colors.text, fontWeight: '700' },
    meta: { color: colors.muted },
    error: { color: colors.danger },
});
