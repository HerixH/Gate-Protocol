import type { GeoPoint } from './geo';

export type MapPin = {
    id: string;
    name: string;
    point: GeoPoint;
};

export type MapRoute = {
    coordinates: [number, number][];
    mode: 'driving' | 'walking';
};

export function buildMapHtml(opts: {
    center: GeoPoint;
    zoom: number;
    user?: GeoPoint | null;
    pins: MapPin[];
    selectedId?: string | null;
    baseLayer?: 'street' | 'satellite';
    route?: MapRoute | null;
    follow?: boolean;
    userLabel?: string;
}) {
    const pins = JSON.stringify(
        opts.pins.map((pin) => ({
            id: pin.id,
            name: pin.name,
            lat: pin.point.lat,
            lon: pin.point.lon,
            selected: pin.id === opts.selectedId,
        }))
    );
    const user = opts.user ? JSON.stringify({ lat: opts.user.lat, lon: opts.user.lon }) : 'null';
    const route = JSON.stringify(opts.route?.coordinates || []);
    const routeColor = opts.route?.mode === 'walking' ? '#34d399' : '#3b82f6';
    const satellite = opts.baseLayer === 'satellite';
    const follow = opts.follow === true;
    const userLabel = JSON.stringify(opts.userLabel || (follow ? 'Following you' : 'You'));
    const tiles = satellite
        ? `L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Tiles &copy; Esri' }).addTo(map);`
        : `L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);`;

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { margin:0; height:100%; background:#111; }
    .leaflet-container { background:#111; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const pins = ${pins};
    const user = ${user};
    const route = ${route};
    const follow = ${follow ? 'true' : 'false'};
    const userLabel = ${userLabel};
    const map = L.map('map').setView([${opts.center.lat}, ${opts.center.lon}], ${opts.zoom});
    ${tiles}
    const bounds = [];
    pins.forEach((pin) => {
      const marker = L.circleMarker([pin.lat, pin.lon], {
        radius: pin.selected ? 10 : 8,
        color: '#fff',
        weight: 2,
        fillColor: pin.selected ? '#f59e0b' : '#3b82f6',
        fillOpacity: 1
      }).addTo(map);
      marker.bindPopup(pin.name);
      marker.on('click', () => {
        if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(pin.id);
        else window.parent.postMessage({ type: 'gate-event', id: pin.id }, '*');
      });
      bounds.push([pin.lat, pin.lon]);
    });
    if (user) {
      L.circleMarker([user.lat, user.lon], {
        radius: 8, color: '#fff', weight: 2, fillColor: '#22c55e', fillOpacity: 1
      }).addTo(map).bindPopup(userLabel);
      bounds.push([user.lat, user.lon]);
    }
    if (follow && user) {
      map.setView([user.lat, user.lon], 16);
    } else if (route.length) {
      const line = L.polyline(route, { color: '${routeColor}', weight: 4 }).addTo(map);
      map.fitBounds(line.getBounds(), { padding: [24, 24] });
    } else if (bounds.length > 1) map.fitBounds(bounds, { padding: [24, 24] });
    else if (bounds.length === 1) map.setView(bounds[0], 13);
    if (route.length && follow) {
      L.polyline(route, { color: '${routeColor}', weight: 4 }).addTo(map);
    }
  </script>
</body>
</html>`;
}
