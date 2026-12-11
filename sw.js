// Service Worker - Torre di Controllo Viaggi PWA (v6)
// - Pagine dell'app (index, manifest, icona): prima la RETE, la cache solo offline
//   -> dopo un aggiornamento su GitHub Pages si vede subito la nuova versione.
// - Librerie da CDN (versione fissa): prima la CACHE.
// - Geocodifica, Booking, Airbnb: mai in cache.
const CACHE_NAME = 'torre-viaggi-v6';
const APP_SHELL = ['./', './index.html', './manifest.json', './icon.svg'];
const CDN_LIBS = [
    'https://cdnjs.cloudflare.com/ajax/libs/PapaParse/5.4.1/papaparse.min.js',
    'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js'
];

self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);
        // un file che non si scarica non blocca l'installazione
        await Promise.all([...APP_SHELL, ...CDN_LIBS].map(url => cache.add(url).catch(err => console.warn('[SW] non in cache:', url, err))));
        await self.skipWaiting();
    })());
});

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        const names = await caches.keys();
        await Promise.all(names.filter(n => n !== CACHE_NAME).map(n => caches.delete(n)));
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', event => {
    const req = event.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);

    if (CDN_LIBS.includes(req.url)) {
        event.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
            if (res.ok) { const copy = res.clone(); caches.open(CACHE_NAME).then(c => c.put(req, copy)); }
            return res;
        })));
        return;
    }

    if (url.origin === self.location.origin) {
        event.respondWith((async () => {
            try {
                const res = await fetch(req);
                if (res.ok) { const copy = res.clone(); caches.open(CACHE_NAME).then(c => c.put(req, copy)); }
                return res;
            } catch {
                const hit = await caches.match(req, { ignoreSearch: true });
                if (hit) return hit;
                if (req.mode === 'navigate') return caches.match('./index.html');
                return new Response('Offline', { status: 503, statusText: 'Offline' });
            }
        })());
    }
    // tutto il resto (OpenStreetMap, Booking, Airbnb) va direttamente in rete
});
