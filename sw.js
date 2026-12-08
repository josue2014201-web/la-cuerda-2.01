
const CACHE = "lacuerda2-shell-v2";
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
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key =>
            ![CACHE, SONG_CACHE].includes(key)
          )
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  // Always try the network first for the song catalog.
  if (url.pathname.endsWith("/data/songs.json")) {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();

            caches.open(SONG_CACHE).then(cache =>
              cache.put("./data/songs.json", copy)
            );
          }

          return response;
        })
        .catch(async () => {
          const cached = await caches.match(
            "./data/songs.json"
          );

          if (cached) return cached;

          return new Response(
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

  // Keep the main app available offline.
  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;

      return fetch(request).catch(() =>
        caches.match("./index.html")
      );
    })
  );
});
