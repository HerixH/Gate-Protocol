import { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { EventMap } from './EventMap';
import { COUNTRIES, findCountry, guessCountryFromLocation } from '../lib/countries';
import {
    distanceKm,
    distanceMeters,
    fetchRoute,
    geocodeLocation,
    getCurrentPoint,
    parseCoordLocation,
    watchPoint,
    type GeoPoint,
    type RouteResult,
    type TravelMode,
} from '../lib/geo';
import { buildMapHtml } from '../lib/map-html';
import { colors } from '../lib/theme';
import type { PublicEvent } from '../lib/api';
import { Loader } from './Loader';

type Located = PublicEvent & { point: GeoPoint; distance: number | null; countryCode: string };

export function EventsNearMe({
    events,
    onNearbyIds,
}: {
    events: PublicEvent[];
    onNearbyIds?: (ids: string[]) => void;
}) {
    const router = useRouter();
    const [user, setUser] = useState<GeoPoint | null>(null);
    const [locating, setLocating] = useState(false);
    const [geoError, setGeoError] = useState('');
    const [points, setPoints] = useState<Record<string, GeoPoint>>({});
    const [geocoding, setGeocoding] = useState(false);
    const [countryCode, setCountryCode] = useState('');
    const [countryQuery, setCountryQuery] = useState('');
    const [baseLayer, setBaseLayer] = useState<'street' | 'satellite'>('street');
    const [travelMode, setTravelMode] = useState<TravelMode>('driving');
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [route, setRoute] = useState<RouteResult | null>(null);
    const [routeMsg, setRouteMsg] = useState('');
    const [routing, setRouting] = useState(false);
    const [following, setFollowing] = useState(false);
    const lastRouteAt = useRef(0);
    const lastRouteFrom = useRef<GeoPoint | null>(null);
    const selectedRef = useRef<Located | null>(null);
    const modeRef = useRef<TravelMode>(travelMode);

    const withLocation = useMemo(
        () => events.filter((event) => (event.location || '').trim().length >= 2).slice(0, 24),
        [events]
    );

    useEffect(() => {
        let cancelled = false;
        const pending = withLocation.filter((event) => {
            const key = event.location.trim().toLowerCase();
            return !points[key] && !parseCoordLocation(event.location);
        });
        const seeded: Record<string, GeoPoint> = {};
        for (const event of withLocation) {
            const parsed = parseCoordLocation(event.location);
            if (parsed) seeded[event.location.trim().toLowerCase()] = parsed;
        }
        if (Object.keys(seeded).length) setPoints((prev) => ({ ...prev, ...seeded }));
        if (pending.length === 0) return;
        setGeocoding(true);
        (async () => {
            const next: Record<string, GeoPoint> = {};
            for (const event of pending) {
                if (cancelled) break;
                const key = event.location.trim().toLowerCase();
                const hint = guessCountryFromLocation(event.location) || countryCode || undefined;
                const point = await geocodeLocation(event.location, hint);
                if (point) next[key] = point;
            }
            if (!cancelled) {
                setPoints((prev) => ({ ...prev, ...next }));
                setGeocoding(false);
            }
        })().catch(() => {
            if (!cancelled) setGeocoding(false);
        });
        return () => {
            cancelled = true;
        };
    }, [withLocation, countryCode]);

    const located: Located[] = useMemo(() => {
        const rows: Located[] = [];
        for (const event of withLocation) {
            const key = event.location.trim().toLowerCase();
            const point = points[key] || parseCoordLocation(event.location);
            if (!point) continue;
            rows.push({
                ...event,
                point,
                distance: user ? distanceKm(user, point) : null,
                countryCode: guessCountryFromLocation(event.location) || guessCountryFromLocation(point.label),
            });
        }
        rows.sort((a, b) => {
            if (a.distance == null && b.distance == null) return a.name.localeCompare(b.name);
            if (a.distance == null) return 1;
            if (b.distance == null) return -1;
            return a.distance - b.distance;
        });
        return rows;
    }, [withLocation, points, user]);

    const country = countryCode ? findCountry(countryCode) : undefined;
    const filtered = useMemo(() => {
        if (!countryCode) return located;
        return located.filter((event) => {
            if (event.countryCode === countryCode) return true;
            return !!country && event.location.toLowerCase().includes(country.name.toLowerCase());
        });
    }, [located, countryCode, country]);

    const nearby = filtered.slice(0, 12);
    const nearbyKey = nearby.map((event) => event.id).join('|');

    useEffect(() => {
        onNearbyIds?.(nearbyKey ? nearbyKey.split('|') : []);
    }, [nearbyKey, onNearbyIds]);
    const countryOptions = COUNTRIES.filter((item) => {
        const q = countryQuery.trim().toLowerCase();
        if (!q) return true;
        return item.name.toLowerCase().includes(q) || item.code.toLowerCase().includes(q);
    }).slice(0, 8);

    const center = user || (country ? { lat: country.lat, lon: country.lon, label: country.name } : { lat: -13.1, lon: 27.8, label: 'Zambia' });
    const selected = nearby.find((event) => event.id === selectedId) ?? null;
    selectedRef.current = selected;
    modeRef.current = travelMode;
    const html = buildMapHtml({
        center,
        zoom: country?.zoom || 6,
        user,
        pins: nearby.map((event) => ({ id: event.id, name: event.name, point: event.point })),
        selectedId,
        baseLayer,
        route,
        follow: following,
    });

    useEffect(() => {
        if (!following || !selected) return;
        let stop: (() => void) | undefined;
        let cancelled = false;
        void watchPoint(
            (point) => {
                if (cancelled) return;
                setUser(point);
                const dest = selectedRef.current;
                if (!dest) return;
                const now = Date.now();
                const movedFar = !lastRouteFrom.current || distanceMeters(lastRouteFrom.current, point) > 35;
                const stale = now - lastRouteAt.current > 20000;
                if (!movedFar && !stale) return;
                lastRouteAt.current = now;
                lastRouteFrom.current = point;
                void fetchRoute(point, dest.point, modeRef.current).then((next) => {
                    if (cancelled || !next) return;
                    setRoute(next);
                    setRouteMsg(
                        `Following · ${next.distanceKm} km · ~${next.durationMin} min ${next.mode === 'walking' ? 'walk' : 'drive'}`
                    );
                });
            },
            (err) => {
                setRouteMsg(err);
                setFollowing(false);
            }
        ).then((unsub) => {
            if (cancelled) unsub();
            else stop = unsub;
        });
        return () => {
            cancelled = true;
            stop?.();
        };
    }, [following, selected?.id]);

    async function findNearMe() {
        setLocating(true);
        setGeoError('');
        try {
            const permission = await Location.requestForegroundPermissionsAsync();
            if (permission.status !== 'granted') {
                setGeoError('Allow location access and try again.');
                return;
            }
            const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
            setUser({ lat: pos.coords.latitude, lon: pos.coords.longitude, label: 'Your location' });
            setRoute(null);
            setFollowing(false);
        } catch {
            setGeoError('Could not read your location.');
        } finally {
            setLocating(false);
        }
    }

    useEffect(() => {
        void findNearMe();
        // Ask once on open so nearby events can sort without an extra tap.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <View style={styles.wrap}>
            <View style={styles.head}>
                <View style={{ flex: 1 }}>
                    <Text style={styles.title}>Events near me</Text>
                    <Text style={styles.meta}>
                        {locating
                            ? 'Finding events near you'
                            : country
                              ? `${nearby.length} in ${country.name}`
                              : user
                                ? `${nearby.length} closest to you`
                                : geocoding
                                  ? 'Finding venues'
                                  : 'Filter by country or share location'}
                    </Text>
                </View>
                <Pressable style={styles.locBtn} disabled={locating} onPress={() => void findNearMe()}>
                    <Text style={styles.locText}>{locating ? 'Locating…' : user ? 'Refresh' : 'Use my location'}</Text>
                </Pressable>
            </View>
            <TextInput
                value={countryQuery}
                onChangeText={setCountryQuery}
                placeholder="Search by country"
                placeholderTextColor={colors.faint}
                style={styles.search}
            />
            <View style={styles.chips}>
                <Pressable style={[styles.chip, !countryCode && styles.chipOn]} onPress={() => setCountryCode('')}>
                    <Text style={[styles.chipText, !countryCode && styles.chipTextOn]}>All</Text>
                </Pressable>
                {countryOptions.map((item) => (
                    <Pressable
                        key={item.code}
                        style={[styles.chip, countryCode === item.code && styles.chipOn]}
                        onPress={() => setCountryCode(item.code)}
                    >
                        <Text style={[styles.chipText, countryCode === item.code && styles.chipTextOn]}>{item.name}</Text>
                    </Pressable>
                ))}
            </View>
            {geoError ? <Text style={styles.error}>{geoError}</Text> : null}
            <View style={styles.mapBox}>
                <EventMap html={html} onSelectEvent={(id) => { setSelectedId(id); setRoute(null); setRouteMsg(''); setFollowing(false); }} />
                <View style={styles.overlayTop} pointerEvents="box-none">
                    {following ? (
                        <View style={styles.live}>
                            <Text style={styles.liveText}>Live · {travelMode === 'walking' ? 'walk' : 'drive'}</Text>
                        </View>
                    ) : null}
                    <View style={styles.overlayChips}>
                        {([
                            ['street', 'Street'],
                            ['satellite', 'Satellite'],
                        ] as const).map(([value, label]) => (
                            <Pressable
                                key={value}
                                style={[styles.mapChip, baseLayer === value && styles.mapChipOn]}
                                onPress={() => setBaseLayer(value)}
                            >
                                <Text style={[styles.mapChipText, baseLayer === value && styles.mapChipTextOn]}>{label}</Text>
                            </Pressable>
                        ))}
                        {([
                            ['driving', 'Drive'],
                            ['walking', 'Walk'],
                        ] as const).map(([value, label]) => (
                            <Pressable
                                key={value}
                                style={[styles.mapChip, travelMode === value && styles.mapChipOn]}
                                onPress={() => {
                                    setTravelMode(value);
                                    setRoute(null);
                                    setRouteMsg('');
                                }}
                            >
                                <Text style={[styles.mapChipText, travelMode === value && styles.mapChipTextOn]}>{label}</Text>
                            </Pressable>
                        ))}
                    </View>
                </View>
                <View style={styles.overlayBottom} pointerEvents="box-none">
                    {routeMsg ? <Text style={styles.mapMsg}>{routeMsg}</Text> : null}
                    <View style={styles.overlayChips}>
                        <Pressable
                            style={styles.mapAction}
                            disabled={routing || !selected}
                            onPress={() => {
                                void (async () => {
                                    if (!selected) {
                                        setRouteMsg('Select an event first.');
                                        return;
                                    }
                                    setRouting(true);
                                    setRouteMsg('');
                                    setFollowing(false);
                                    try {
                                        const me = user || (await getCurrentPoint());
                                        setUser(me);
                                        const next = await fetchRoute(me, selected.point, travelMode);
                                        if (!next) {
                                            setRoute(null);
                                            setRouteMsg(`Could not build a ${travelMode} route.`);
                                            return;
                                        }
                                        setRoute(next);
                                        lastRouteAt.current = Date.now();
                                        lastRouteFrom.current = me;
                                        setRouteMsg(
                                            `${next.distanceKm} km · ~${next.durationMin} min ${travelMode === 'walking' ? 'walk' : 'drive'}`
                                        );
                                    } catch (e) {
                                        setRoute(null);
                                        setRouteMsg(e instanceof Error ? e.message : 'Directions failed.');
                                    } finally {
                                        setRouting(false);
                                    }
                                })();
                            }}
                        >
                            <Text style={styles.mapActionText}>{routing && !following ? 'Routing…' : 'Directions'}</Text>
                        </Pressable>
                        <Pressable
                            style={styles.mapAction}
                            disabled={routing || !selected}
                            onPress={() => {
                                if (following) {
                                    setFollowing(false);
                                    setRouteMsg(
                                        route
                                            ? `${route.distanceKm} km · ~${route.durationMin} min ${
                                                  route.mode === 'walking' ? 'walk' : 'drive'
                                              }`
                                            : ''
                                    );
                                    return;
                                }
                                void (async () => {
                                    if (!selected) {
                                        setRouteMsg('Select an event first.');
                                        return;
                                    }
                                    setRouting(true);
                                    setRouteMsg('');
                                    try {
                                        const me = user || (await getCurrentPoint());
                                        setUser(me);
                                        const next = await fetchRoute(me, selected.point, travelMode);
                                        if (!next) {
                                            setRoute(null);
                                            setFollowing(false);
                                            setRouteMsg(`Could not build a ${travelMode} route.`);
                                            return;
                                        }
                                        setRoute(next);
                                        lastRouteAt.current = Date.now();
                                        lastRouteFrom.current = me;
                                        setFollowing(true);
                                        setRouteMsg(
                                            `Following · ${next.distanceKm} km · ~${next.durationMin} min ${
                                                travelMode === 'walking' ? 'walk' : 'drive'
                                            }`
                                        );
                                    } catch (e) {
                                        setRoute(null);
                                        setFollowing(false);
                                        setRouteMsg(e instanceof Error ? e.message : 'Could not start following.');
                                    } finally {
                                        setRouting(false);
                                    }
                                })();
                            }}
                        >
                            <Text style={styles.mapActionText}>{following ? 'Stop' : 'Follow'}</Text>
                        </Pressable>
                        <Pressable
                            style={styles.mapAction}
                            disabled={!selected}
                            onPress={() => {
                                if (!selected) return;
                                const origin = user ? `&origin=${user.lat},${user.lon}` : '';
                                const mode = travelMode === 'walking' ? 'walking' : 'driving';
                                void Linking.openURL(
                                    `https://www.google.com/maps/dir/?api=1${origin}&destination=${selected.point.lat},${selected.point.lon}&travelmode=${mode}`
                                );
                            }}
                        >
                            <Text style={styles.mapActionText}>Start</Text>
                        </Pressable>
                        {route || following ? (
                            <Pressable
                                style={styles.mapAction}
                                onPress={() => {
                                    setFollowing(false);
                                    setRoute(null);
                                    setRouteMsg('');
                                    lastRouteFrom.current = null;
                                }}
                            >
                                <Text style={styles.mapActionText}>Clear</Text>
                            </Pressable>
                        ) : null}
                    </View>
                </View>
            </View>
            <Text style={styles.meta}>
                {baseLayer === 'satellite' ? 'Satellite' : 'Street'}
                {selected ? ` · Directions to ${selected.name}` : ' · Select an event for directions'}
            </Text>
            {nearby.length === 0 ? (
                geocoding && withLocation.length > 0 ? (
                    <Loader label="Finding venues" />
                ) : (
                    <Text style={styles.empty}>
                        {withLocation.length === 0
                            ? 'No events with locations yet'
                            : country
                              ? `No mapped events in ${country.name}`
                              : 'Could not map event locations'}
                    </Text>
                )
            ) : (
                nearby.map((event) => (
                    <Pressable
                        key={event.id}
                        style={[styles.row, selectedId === event.id && styles.rowOn]}
                        onPress={() => {
                            setSelectedId(event.id);
                            setRoute(null);
                            setRouteMsg('');
                            setFollowing(false);
                        }}
                    >
                        <View style={{ flex: 1 }}>
                            <Text style={styles.name}>{event.name}</Text>
                            <Text style={styles.meta}>{event.location}</Text>
                            {selectedId === event.id ? <Text style={styles.meta}>Selected · use Directions, Follow, or Start</Text> : null}
                        </View>
                        <Pressable onPress={() => router.push(`/event/${event.id}`)}>
                            <Text style={styles.dist}>{user && event.distance != null ? `${event.distance.toFixed(1)} km` : 'Open'}</Text>
                        </Pressable>
                    </Pressable>
                ))
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { marginHorizontal: 20, marginTop: 20, gap: 10, paddingBottom: 24 },
    head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
    title: { color: colors.text, fontSize: 13, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1.4 },
    meta: { color: colors.muted, fontSize: 12, marginTop: 4 },
    locBtn: { borderWidth: 1, borderColor: colors.line, paddingHorizontal: 10, paddingVertical: 8 },
    locText: { color: colors.text, fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
    search: { borderWidth: 1, borderColor: colors.line, color: colors.text, paddingHorizontal: 12, minHeight: 44 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: { borderWidth: 1, borderColor: colors.line, paddingHorizontal: 10, paddingVertical: 6 },
    chipOn: { backgroundColor: colors.text },
    chipText: { color: colors.muted, fontSize: 11, fontWeight: '700' },
    chipTextOn: { color: '#000' },
    error: { color: colors.danger, fontSize: 12 },
    empty: { color: colors.muted, textAlign: 'center', paddingVertical: 16, textTransform: 'uppercase', letterSpacing: 1, fontSize: 11 },
    mapBox: { position: 'relative' },
    overlayTop: {
        position: 'absolute',
        top: 8,
        left: 8,
        right: 8,
        zIndex: 4,
        flexDirection: 'row',
        justifyContent: 'flex-end',
        flexWrap: 'wrap',
        gap: 6,
    },
    overlayBottom: { position: 'absolute', left: 8, right: 8, bottom: 8, gap: 6, zIndex: 4 },
    overlayChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end' },
    mapChip: {
        backgroundColor: 'rgba(0,0,0,0.78)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.2)',
        paddingHorizontal: 8,
        paddingVertical: 6,
    },
    mapChipOn: { borderColor: 'rgba(255,255,255,0.7)', backgroundColor: 'rgba(255,255,255,0.92)' },
    mapChipText: { color: 'rgba(255,255,255,0.7)', fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
    mapChipTextOn: { color: '#000' },
    mapAction: {
        backgroundColor: 'rgba(0,0,0,0.78)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.28)',
        paddingHorizontal: 10,
        paddingVertical: 7,
    },
    mapActionText: { color: '#fff', fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
    live: {
        backgroundColor: 'rgba(6,78,59,0.9)',
        borderWidth: 1,
        borderColor: 'rgba(52,211,153,0.5)',
        paddingHorizontal: 8,
        paddingVertical: 6,
    },
    liveText: { color: '#a7f3d0', fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
    mapMsg: {
        color: '#fff',
        backgroundColor: 'rgba(0,0,0,0.78)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.15)',
        paddingHorizontal: 8,
        paddingVertical: 6,
        fontSize: 11,
        alignSelf: 'flex-start',
    },
    row: { borderWidth: 1, borderColor: colors.line, padding: 14, flexDirection: 'row', gap: 12, alignItems: 'center' },
    rowOn: { backgroundColor: 'rgba(255,255,255,0.04)', borderColor: 'rgba(255,255,255,0.28)' },
    name: { color: colors.text, fontWeight: '700', textTransform: 'uppercase' },
    dist: { color: colors.text, fontSize: 12, fontWeight: '700' },
});
