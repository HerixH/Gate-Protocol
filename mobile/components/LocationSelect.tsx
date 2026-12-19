import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { EventVenueMap } from './EventVenueMap';
import { COUNTRIES, findCountry, guessCountryFromLocation } from '../lib/countries';
import { getCurrentPoint, reverseGeocode, searchPlaces, type GeoPoint } from '../lib/geo';
import { colors } from '../lib/theme';

export function LocationSelect({
    value,
    onChange,
}: {
    value: string;
    onChange: (location: string) => void;
}) {
    const [countryCode, setCountryCode] = useState(() => guessCountryFromLocation(value));
    const [countryOpen, setCountryOpen] = useState(false);
    const [countryFilter, setCountryFilter] = useState('');
    const [search, setSearch] = useState('');
    const [results, setResults] = useState<GeoPoint[]>([]);
    const [hint, setHint] = useState('');
    const [busy, setBusy] = useState(false);
    const [gpsBusy, setGpsBusy] = useState(false);
    const [error, setError] = useState('');
    const country = countryCode ? findCountry(countryCode) : undefined;
    const filtered = COUNTRIES.filter((item) => {
        const q = countryFilter.trim().toLowerCase();
        if (!q) return true;
        return item.name.toLowerCase().includes(q) || item.code.toLowerCase().includes(q);
    });

    useEffect(() => {
        if (!value.trim() || countryCode) return;
        const guess = guessCountryFromLocation(value);
        if (guess) setCountryCode(guess);
    }, [value, countryCode]);

    async function runSearch() {
        if (!countryCode || search.trim().length < 2) {
            setResults([]);
            setHint('');
            return;
        }
        setBusy(true);
        setHint('');
        setError('');
        try {
            const found = await searchPlaces(search, countryCode);
            setResults(found.results);
            setHint(found.results.length ? '' : found.hint || 'No places found.');
        } catch {
            setResults([]);
            setHint('Search failed. Try again.');
        } finally {
            setBusy(false);
        }
    }

    async function locateWithGps() {
        if (!countryCode) {
            setError('Choose a country first.');
            return;
        }
        setGpsBusy(true);
        setError('');
        try {
            const me = await getCurrentPoint();
            const named = await reverseGeocode(me.lat, me.lon);
            const label = named?.label || `${me.lat.toFixed(5)}, ${me.lon.toFixed(5)}`;
            if (country && !label.toLowerCase().includes(country.name.toLowerCase())) {
                setError(`Your GPS looks outside ${country.name}. Search a place in that country instead.`);
                return;
            }
            onChange(label);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not read your location.');
        } finally {
            setGpsBusy(false);
        }
    }

    return (
        <View style={styles.wrap}>
            <Pressable style={styles.field} onPress={() => setCountryOpen((v) => !v)}>
                <Text style={[styles.fieldText, !country && styles.placeholder]}>
                    {country ? country.name : 'Select country'}
                </Text>
                <Text style={styles.pick}>{countryOpen ? 'Close' : 'Select'}</Text>
            </Pressable>
            {countryOpen ? (
                <View style={styles.panel}>
                    <TextInput
                        value={countryFilter}
                        onChangeText={setCountryFilter}
                        placeholder="Filter countries"
                        placeholderTextColor={colors.faint}
                        style={styles.input}
                    />
                    <ScrollView nestedScrollEnabled style={styles.countryList}>
                        {filtered.map((item) => (
                            <Pressable
                                key={item.code}
                                style={[styles.option, item.code === countryCode && styles.optionOn]}
                                onPress={() => {
                                    setCountryCode(item.code);
                                    setCountryOpen(false);
                                    setCountryFilter('');
                                    setResults([]);
                                    setSearch('');
                                    setError('');
                                }}
                            >
                                <Text style={styles.optionText}>{item.name}</Text>
                            </Pressable>
                        ))}
                    </ScrollView>
                </View>
            ) : null}
            <View style={styles.searchRow}>
                <TextInput
                    value={search}
                    onChangeText={setSearch}
                    editable={!!countryCode}
                    placeholder={countryCode ? `Search a place in ${country?.name}` : 'Select a country first'}
                    placeholderTextColor={colors.faint}
                    style={[styles.input, styles.searchInput]}
                    onSubmitEditing={() => void runSearch()}
                />
                <Pressable style={styles.searchBtn} disabled={!countryCode || search.trim().length < 2 || busy} onPress={() => void runSearch()}>
                    <Text style={styles.searchBtnText}>{busy ? '…' : 'Search'}</Text>
                </Pressable>
            </View>
            {results.map((item) => (
                <Pressable
                    key={`${item.lat}-${item.lon}-${item.label}`}
                    style={styles.option}
                    onPress={() => {
                        onChange(item.label);
                        setSearch('');
                        setResults([]);
                        setHint('');
                    }}
                >
                    <Text style={styles.optionText}>{item.label}</Text>
                </Pressable>
            ))}
            {hint ? <Text style={styles.hint}>{hint}</Text> : null}
            <View style={styles.actions}>
                <Pressable style={styles.smallBtn} disabled={!countryCode || gpsBusy} onPress={() => void locateWithGps()}>
                    <Text style={styles.smallBtnText}>{gpsBusy ? 'Locating…' : 'Use my GPS'}</Text>
                </Pressable>
                {value.trim() ? (
                    <Pressable style={styles.smallBtn} onPress={() => onChange('')}>
                        <Text style={styles.smallBtnText}>Clear place</Text>
                    </Pressable>
                ) : null}
            </View>
            {value.trim() ? <Text style={styles.selected}>Selected · {value}</Text> : <Text style={styles.hint}>Select a country, then search a place or use GPS.</Text>}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {value.trim() ? <EventVenueMap location={value} /> : null}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { gap: 8 },
    field: {
        borderWidth: 1,
        borderColor: colors.line,
        minHeight: 48,
        paddingHorizontal: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
    },
    fieldText: { color: colors.text, flex: 1, fontSize: 14 },
    placeholder: { color: colors.faint },
    pick: { color: colors.text, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
    panel: { borderWidth: 1, borderColor: colors.line, padding: 8, gap: 4 },
    countryList: { maxHeight: 220 },
    input: { borderWidth: 1, borderColor: colors.line, color: colors.text, paddingHorizontal: 12, minHeight: 44 },
    searchRow: { flexDirection: 'row', gap: 8 },
    searchInput: { flex: 1 },
    searchBtn: { borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
    searchBtnText: { color: colors.text, fontWeight: '800', textTransform: 'uppercase', fontSize: 11 },
    option: { borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, paddingVertical: 10 },
    optionOn: { backgroundColor: 'rgba(255,255,255,0.06)' },
    optionText: { color: colors.text, fontSize: 13 },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    smallBtn: { borderWidth: 1, borderColor: colors.line, paddingHorizontal: 10, paddingVertical: 8 },
    smallBtnText: { color: colors.text, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
    selected: { color: colors.ok, fontSize: 12, lineHeight: 18 },
    hint: { color: colors.muted, fontSize: 12, lineHeight: 18 },
    error: { color: colors.danger, fontSize: 12 },
});
