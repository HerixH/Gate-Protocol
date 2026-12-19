import * as Location from 'expo-location';
import { API_URL } from './api';

export type GeoPoint = { lat: number; lon: number; label: string };

export async function geocodeLocation(query: string, countryCode?: string): Promise<GeoPoint | null> {
    const q = query.trim();
    if (q.length < 2) return null;
    const params = new URLSearchParams({ q });
    if (countryCode?.trim()) params.set('country', countryCode.trim().toLowerCase());
    const res = await fetch(`${API_URL}/api/geo/search?${params}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { found?: boolean; lat?: number; lon?: number; label?: string };
    if (!data.found || data.lat == null || data.lon == null) return null;
    return { lat: data.lat, lon: data.lon, label: data.label || q };
}

export async function searchPlaces(
    query: string,
    countryCode?: string
): Promise<{ results: GeoPoint[]; hint?: string }> {
    const q = query.trim();
    if (q.length < 2) return { results: [] };
    const params = new URLSearchParams({ q });
    if (countryCode?.trim()) params.set('country', countryCode.trim().toLowerCase());
    const res = await fetch(`${API_URL}/api/geo/search?${params}`);
    const data = (await res.json().catch(() => ({}))) as {
        results?: GeoPoint[];
        found?: boolean;
        lat?: number;
        lon?: number;
        label?: string;
        hint?: string;
        error?: string;
    };
    if (Array.isArray(data.results) && data.results.length) return { results: data.results, hint: data.hint };
    if (data.found && data.lat != null && data.lon != null) {
        return { results: [{ lat: data.lat, lon: data.lon, label: data.label || q }], hint: data.hint };
    }
    return { results: [], hint: data.hint || data.error || 'No places found.' };
}

export async function reverseGeocode(lat: number, lon: number): Promise<GeoPoint | null> {
    const params = new URLSearchParams({ lat: String(lat), lon: String(lon) });
    const res = await fetch(`${API_URL}/api/geo/reverse?${params}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { found?: boolean; lat?: number; lon?: number; label?: string };
    if (!data.found || data.lat == null || data.lon == null) return null;
    return { lat: data.lat, lon: data.lon, label: data.label || `${lat.toFixed(5)}, ${lon.toFixed(5)}` };
}

export function distanceKm(a: GeoPoint, b: GeoPoint) {
    const R = 6371;
    const toRad = (d: number) => (d * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLon = toRad(b.lon - a.lon);
    const lat1 = toRad(a.lat);
    const lat2 = toRad(b.lat);
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
}

export function distanceMeters(a: GeoPoint, b: GeoPoint) {
    return distanceKm(a, b) * 1000;
}

export async function getCurrentPoint(): Promise<GeoPoint> {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== 'granted') {
        throw new Error('Allow location access and try again.');
    }
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    return { lat: pos.coords.latitude, lon: pos.coords.longitude, label: 'Your location' };
}

export async function watchPoint(
    onUpdate: (point: GeoPoint) => void,
    onError?: (message: string) => void
): Promise<() => void> {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== 'granted') {
        onError?.('Allow location access and try again.');
        return () => {};
    }
    const sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, distanceInterval: 10, timeInterval: 4000 },
        (pos) => {
            onUpdate({
                lat: pos.coords.latitude,
                lon: pos.coords.longitude,
                label: 'Your location',
            });
        }
    );
    return () => sub.remove();
}

export type TravelMode = 'driving' | 'walking';

export type RouteResult = {
    mode: TravelMode;
    coordinates: [number, number][];
    distanceKm: number;
    durationMin: number;
};

export async function fetchRoute(from: GeoPoint, to: GeoPoint, mode: TravelMode = 'driving'): Promise<RouteResult | null> {
    const params = new URLSearchParams({
        fromLat: String(from.lat),
        fromLon: String(from.lon),
        toLat: String(to.lat),
        toLon: String(to.lon),
        mode,
    });
    const res = await fetch(`${API_URL}/api/geo/route?${params}`);
    if (!res.ok) return null;
    const data = (await res.json()) as RouteResult & { error?: string };
    if (!data.coordinates?.length) return null;
    return {
        mode: data.mode === 'walking' ? 'walking' : 'driving',
        coordinates: data.coordinates,
        distanceKm: data.distanceKm,
        durationMin: data.durationMin,
    };
}

export function parseCoordLocation(loc: string): GeoPoint | null {
    const m = loc.trim().match(/^(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/);
    if (!m) return null;
    const lat = Number(m[1]);
    const lon = Number(m[2]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    return { lat, lon, label: loc.trim() };
}
