
const CACHE = "climora-shell-home-v1";

const SHELL = [
    "/",
    "/index.html",
    "/assets/css/style.css",
    "/assets/js/app.js", "/assets/js/home.js",
    "/assets/js/pwa.js",
    "/manifest.webmanifest",
    "/assets/icons/icon-180.png",
    "/assets/icons/icon-192.png",
    "/assets/icons/icon-512.png",
    "/assets/icons/icon-maskable-512.png"
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE)
            .then(cache => cache.addAll(SHELL))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys().then(keys => Promise.all(
            keys
                .filter(key =>
                    key.startsWith("climora-shell-")
                    && key !== CACHE
                )
                .map(key => caches.delete(key))
        )).then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", event => {
    const url = new URL(event.request.url);

    if (
        event.request.method !== "GET"
        || url.origin !== self.location.origin
        || !SHELL.includes(url.pathname)
    ) {
        return;
    }

    event.respondWith((async () => {
        const cache = await caches.open(CACHE);

        try {
            const response = await fetch(event.request);

            if (response.ok) {
                try {
                    await cache.put(
                        url.pathname,
                        response.clone()
                    );
                } catch (_) {}
            }

            return response;

        } catch (_) {
            return (
                await cache.match(url.pathname)
            ) || new Response(
                "CLIMORA : connexion indisponible.",
                {
                    status: 503,
                    headers: {
                        "Content-Type": "text/plain; charset=utf-8"
                    }
                }
            );
        }
    })());
});
