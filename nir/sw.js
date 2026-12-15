// Service worker for the NIR tablet page: keeps a copy of the page's own files
// on the tablet, so the page opens in the field with no signal.
//
// build.ts writes CACHE (a new name each build) and SHELL (every file the page
// loads, with its ?v= stamp). Each build's files are kept under their own
// name; when a new build installs, the old copy is deleted.
//
// Only the page's own files are answered from the copy. Supabase requests
// (sign in, downloads) always go to the network; the field map itself is kept
// by main.js in the browser's storage, not here.

const CACHE = 'nir-1797344122598';
const SHELL = ["./","./manifest.webmanifest","./icon.svg","./main.js?v=1797344122598","./config.js?v=1797344122598","./lib/supabase.js?v=1797344122598","./lib/qrcode.js?v=1797344122598","./lib/walk.js?v=1797344122598","./lib/nir.js?v=1797344122598","./lib/nirPage.js?v=1797344122598","./lib/selections.js?v=1797344122598","./lib/highlights.js?v=1797344122598"];

self.addEventListener('install', (event) => {
  // cache: 'reload' skips the browser's own 10-minute copy, so index.html is this build's.
  event.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(SHELL.map((url) => new Request(url, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((n) => n.startsWith('nir-') && n !== CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;   // Supabase: straight to the network
  // Opening the page (any address of it): this build's copy, else the network.
  const key = req.mode === 'navigate' ? './' : req;
  event.respondWith(caches.open(CACHE)
    .then((c) => c.match(key))
    .then((hit) => hit ?? fetch(req)));
});
