
const CACHE = "lacuerda2-shell-v3";
const SONG_CACHE = "lacuerda2-songs-v1";

const FILES = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./data/songs.json"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys =>
        Promise.all(
          keys
            .filter(key =>
              key !== CACHE && key !== SONG_CACHE
            )
            .map(key => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  // Song catalog: network first, saved copy as fallback.
  if (url.pathname.endsWith("/data/songs.json")) {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();

            const catalogURL = new URL(
              "./data/songs.json",
              self.registration.scope
            ).href;

            caches.open(SONG_CACHE).then(cache =>
              cache.put(catalogURL, copy)
            );
          }

          return response;
        })
        .catch(async () => {
          const catalogURL = new URL(
            "./data/songs.json",
            self.registration.scope
          ).href;

          const cached = await caches.match(catalogURL);

          return cached || new Response(
            JSON.stringify({ version: 1, songs: [] }),
            {
              headers: {
                "Content-Type": "application/json"
              }
            }
          );
        })
    );

    return;
  }

  // App files: network first, cache as offline fallback.
  event.respondWith(
    fetch(request)
      .then(response => {
        if (response.ok) {
          const copy = response.clone();

          caches.open(CACHE).then(cache =>
            cache.put(request, copy)
          );
        }

        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);

        if (cached) return cached;

        return caches.match("./index.html");
      })
  );
});
