import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { EventMap } from './EventMap';
import { Loader } from './Loader';
import {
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

export function EventVenueMap({ location }: { location: string }) {
    const [dest, setDest] = useState<GeoPoint | null>(null);
    const [origin, setOrigin] = useState<GeoPoint | null>(null);
    const [route, setRoute] = useState<RouteResult | null>(null);
    const [baseLayer, setBaseLayer] = useState<'street' | 'satellite'>('street');
    const [travelMode, setTravelMode] = useState<TravelMode>('driving');
    const [following, setFollowing] = useState(false);
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState('');
    const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>('loading');
    const lastRouteAt = useRef(0);
    const lastRouteFrom = useRef<GeoPoint | null>(null);
    const destRef = useRef<GeoPoint | null>(null);
    const modeRef = useRef<TravelMode>(travelMode);
    destRef.current = dest;
    modeRef.current = travelMode;

    useEffect(() => {
        let cancelled = false;
        const query = location.trim();
        if (query.length < 2) {
            setStatus('missing');
            setDest(null);
            return;
        }
        setStatus('loading');
        setOrigin(null);
        setRoute(null);
        setFollowing(false);
        setMsg('');
        const parsed = parseCoordLocation(query);
        const lookup = parsed ? Promise.resolve(parsed) : geocodeLocation(query);
        lookup
            .then((point) => {
                if (cancelled) return;
                if (!point) {
                    setDest(null);
                    setStatus('missing');
                    setMsg('Could not place this location on the map.');
                    return;
                }
                setDest(point);
                setStatus('ready');
            })
            .catch(() => {
                if (!cancelled) {
                    setDest(null);
                    setStatus('missing');
                    setMsg('Map could not load for this location.');
                }
            });
        return () => {
            cancelled = true;
        };
    }, [location]);

    useEffect(() => {
        if (!following || !dest) return;
        let stop: (() => void) | undefined;
        let cancelled = false;
        void watchPoint(
            (point) => {
                if (cancelled) return;
                setOrigin(point);
                const to = destRef.current;
                if (!to) return;
                const now = Date.now();
                const movedFar = !lastRouteFrom.current || distanceMeters(lastRouteFrom.current, point) > 35;
                const stale = now - lastRouteAt.current > 20000;
                if (!movedFar && !stale) return;
                lastRouteAt.current = now;
                lastRouteFrom.current = point;
                void fetchRoute(point, to, modeRef.current).then((next) => {
                    if (cancelled || !next) return;
                    setRoute(next);
                    setMsg(
                        `Following · ${next.distanceKm} km · ~${next.durationMin} min ${next.mode === 'walking' ? 'walk' : 'drive'}`
                    );
                });
            },
            (err) => {
                setMsg(err);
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
    }, [following, dest]);

    useEffect(() => {
        if (!origin || !dest || !route) return;
        if (route.mode === travelMode) return;
        let cancelled = false;
        void fetchRoute(origin, dest, travelMode).then((next) => {
            if (cancelled || !next) return;
            setRoute(next);
            lastRouteAt.current = Date.now();
            lastRouteFrom.current = origin;
            setMsg(
                `${following ? 'Following · ' : ''}${next.distanceKm} km · ~${next.durationMin} min ${
                    next.mode === 'walking' ? 'walk' : 'drive'
                }`
            );
        });
        return () => {
            cancelled = true;
        };
        // Recalculate only when the travel mode changes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [travelMode]);

    async function applyRoute(startFollow: boolean) {
        if (!dest) {
            setMsg('This event has no mapped location yet.');
            return;
        }
        setBusy(true);
        setMsg('');
        try {
            const me = await getCurrentPoint();
            setOrigin(me);
            const next = await fetchRoute(me, dest, travelMode);
            if (!next) {
                setRoute(null);
                setFollowing(false);
                setMsg(`Could not build a ${travelMode === 'walking' ? 'walking' : 'driving'} route.`);
                return;
            }
            setRoute(next);
            lastRouteAt.current = Date.now();
            lastRouteFrom.current = me;
            setMsg(`${next.distanceKm} km · ~${next.durationMin} min ${next.mode === 'walking' ? 'walk' : 'drive'}`);
            setFollowing(startFollow);
        } catch (e) {
            setRoute(null);
            setFollowing(false);
            setMsg(e instanceof Error ? e.message : 'Directions failed.');
        } finally {
            setBusy(false);
        }
    }

    function startNavigation() {
        if (!dest) return;
        const from = origin ? `&origin=${origin.lat},${origin.lon}` : '';
        const mode = travelMode === 'walking' ? 'walking' : 'driving';
        void Linking.openURL(
            `https://www.google.com/maps/dir/?api=1${from}&destination=${dest.lat},${dest.lon}&travelmode=${mode}`
        );
    }

    const center = dest || { lat: -13.1, lon: 27.8, label: 'Zambia' };
    const html = buildMapHtml({
        center,
        zoom: dest ? 14 : 6,
        user: origin,
        pins: dest ? [{ id: 'venue', name: dest.label, point: dest }] : [],
        selectedId: dest ? 'venue' : null,
        baseLayer,
        route,
        follow: following,
    });

    if (status === 'loading') {
        return (
            <View style={[styles.mapBox, styles.mapLoading]}>
                <Loader label="Loading map" />
            </View>
        );
    }

    return (
        <View style={styles.wrap}>
            <View style={styles.mapBox}>
                <EventMap html={html} />
                <View style={styles.overlayTop} pointerEvents="box-none">
                    {following ? (
                        <View style={styles.live}>
                            <Text style={styles.liveText}>Live · {travelMode === 'walking' ? 'walk' : 'drive'}</Text>
                        </View>
                    ) : null}
                    <View style={styles.chips}>
                        {([
                            ['street', 'Street'],
                            ['satellite', 'Satellite'],
                        ] as const).map(([value, label]) => (
                            <Pressable
                                key={value}
                                style={[styles.chip, baseLayer === value && styles.chipOn]}
                                onPress={() => setBaseLayer(value)}
                            >
                                <Text style={[styles.chipText, baseLayer === value && styles.chipTextOn]}>{label}</Text>
                            </Pressable>
                        ))}
                        {([
                            ['driving', 'Drive'],
                            ['walking', 'Walk'],
                        ] as const).map(([value, label]) => (
                            <Pressable
                                key={value}
                                style={[styles.chip, travelMode === value && styles.chipOn]}
                                onPress={() => setTravelMode(value)}
                            >
                                <Text style={[styles.chipText, travelMode === value && styles.chipTextOn]}>{label}</Text>
                            </Pressable>
                        ))}
                    </View>
                </View>
                <View style={styles.overlayBottom} pointerEvents="box-none">
                    {msg ? <Text style={styles.msg}>{msg}</Text> : null}
                    <View style={styles.chips}>
                        <Pressable style={styles.action} disabled={busy || !dest} onPress={() => void applyRoute(false)}>
                            <Text style={styles.actionText}>{busy && !following ? 'Routing…' : 'Directions'}</Text>
                        </Pressable>
                        <Pressable
                            style={styles.action}
                            disabled={busy || !dest}
                            onPress={() => {
                                if (following) {
                                    setFollowing(false);
                                    setMsg(
                                        route
                                            ? `${route.distanceKm} km · ~${route.durationMin} min ${
                                                  route.mode === 'walking' ? 'walk' : 'drive'
                                              }`
                                            : ''
                                    );
                                    return;
                                }
                                void applyRoute(true);
                            }}
                        >
                            <Text style={styles.actionText}>{following ? 'Stop' : 'Follow'}</Text>
                        </Pressable>
                        <Pressable style={styles.action} disabled={!dest} onPress={startNavigation}>
                            <Text style={styles.actionText}>Start</Text>
                        </Pressable>
                        {route || origin ? (
                            <Pressable
                                style={styles.action}
                                onPress={() => {
                                    setFollowing(false);
                                    setOrigin(null);
                                    setRoute(null);
                                    setMsg('');
                                    lastRouteFrom.current = null;
                                }}
                            >
                                <Text style={styles.actionText}>Clear</Text>
                            </Pressable>
                        ) : null}
                    </View>
                </View>
            </View>
            <Text style={styles.meta}>
                {baseLayer === 'satellite' ? 'Satellite' : 'Street'}
                {dest ? ` · ${dest.label}` : ''}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { gap: 8 },
    mapBox: { position: 'relative' },
    mapLoading: { minHeight: 280, justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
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
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end' },
    chip: {
        backgroundColor: 'rgba(0,0,0,0.78)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.2)',
        paddingHorizontal: 8,
        paddingVertical: 6,
    },
    chipOn: { borderColor: 'rgba(255,255,255,0.7)', backgroundColor: 'rgba(255,255,255,0.92)' },
    chipText: { color: 'rgba(255,255,255,0.7)', fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
    chipTextOn: { color: '#000' },
    action: {
        backgroundColor: 'rgba(0,0,0,0.78)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.28)',
        paddingHorizontal: 10,
        paddingVertical: 7,
    },
    actionText: { color: '#fff', fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
    live: {
        backgroundColor: 'rgba(6,78,59,0.9)',
        borderWidth: 1,
        borderColor: 'rgba(52,211,153,0.5)',
        paddingHorizontal: 8,
        paddingVertical: 6,
    },
    liveText: { color: '#a7f3d0', fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
    msg: {
        color: '#fff',
        backgroundColor: 'rgba(0,0,0,0.78)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.15)',
        paddingHorizontal: 8,
        paddingVertical: 6,
        fontSize: 11,
        alignSelf: 'flex-start',
    },
    meta: { color: colors.muted, fontSize: 12 },
});
