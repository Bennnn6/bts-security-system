const CACHE_VERSION = 'v4';
const CACHE_NAME = 'bts-security-' + CACHE_VERSION;
const OFFLINE_URL = '/offline';

const ASSETS_TO_CACHE = [
    '/offline',
    '/static/css/style.css',
    '/static/manifest.json',
    'https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css',
    'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/font/bootstrap-icons.css',
    'https://cdn.jsdelivr.net/npm/chart.js',
    'https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js',
    'https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Space+Grotesk:wght@500;600;700&display=swap'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            // Satu aset gagal (mis. CDN offline) tidak boleh menggagalkan instalasi.
            .then((cache) => Promise.allSettled(
                ASSETS_TO_CACHE.map((url) => cache.add(url))
            ))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys.map((key) => {
                    if (key !== CACHE_NAME) {
                        return caches.delete(key);
                    }
                })
            )),
        self.clients.claim()
    );
});

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') {
        return;
    }

    if (event.request.mode === 'navigate') {
        event.respondWith(
            fetch(event.request)
                .catch(() => caches.match(OFFLINE_URL))
        );
        return;
    }

    const url = new URL(event.request.url);

    // File milik aplikasi sendiri (CSS/JS/gambar/API): selalu ambil versi terbaru
    // dari server, cache hanya dipakai sebagai cadangan saat offline.
    if (url.origin === self.location.origin) {
        if (!url.pathname.startsWith('/static/')) {
            return; // API, media, dll: biarkan browser menangani langsung
        }
        event.respondWith(
            fetch(event.request)
                .then((response) => {
                    if (response && response.ok) {
                        const copy = response.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
                    }
                    return response;
                })
                .catch(() => caches.match(event.request))
        );
        return;
    }

    // Library CDN berversi: cache dulu, baru jaringan.
    event.respondWith(
        caches.match(event.request)
            .then((response) => response || fetch(event.request))
    );
});
