/* Lemma's copy of itself on this device.
   Everything the app is made of is fetched once and kept under one version name, so the app opens at once and without a connection.
   A new version is fetched whole in the background and takes over the next time the app is opened.
   Requests to Claude's API go straight to the network and are never touched or kept here. */
const VERSION = '8b52665050f4';
const CACHE = 'lemma-' + VERSION;
const FILES = [
  "./",
  "app.js",
  "icons/apple-touch-icon-light.png",
  "icons/apple-touch-icon.png",
  "icons/icon-192-light.png",
  "icons/icon-192.png",
  "icons/icon-512-light.png",
  "icons/icon-512.png",
  "lib/katex/fonts/KaTeX_AMS-Regular.woff2",
  "lib/katex/fonts/KaTeX_Caligraphic-Bold.woff2",
  "lib/katex/fonts/KaTeX_Caligraphic-Regular.woff2",
  "lib/katex/fonts/KaTeX_Fraktur-Bold.woff2",
  "lib/katex/fonts/KaTeX_Fraktur-Regular.woff2",
  "lib/katex/fonts/KaTeX_Main-Bold.woff2",
  "lib/katex/fonts/KaTeX_Main-BoldItalic.woff2",
  "lib/katex/fonts/KaTeX_Main-Italic.woff2",
  "lib/katex/fonts/KaTeX_Main-Regular.woff2",
  "lib/katex/fonts/KaTeX_Math-BoldItalic.woff2",
  "lib/katex/fonts/KaTeX_Math-Italic.woff2",
  "lib/katex/fonts/KaTeX_SansSerif-Bold.woff2",
  "lib/katex/fonts/KaTeX_SansSerif-Italic.woff2",
  "lib/katex/fonts/KaTeX_SansSerif-Regular.woff2",
  "lib/katex/fonts/KaTeX_Script-Regular.woff2",
  "lib/katex/fonts/KaTeX_Size1-Regular.woff2",
  "lib/katex/fonts/KaTeX_Size2-Regular.woff2",
  "lib/katex/fonts/KaTeX_Size3-Regular.woff2",
  "lib/katex/fonts/KaTeX_Size4-Regular.woff2",
  "lib/katex/fonts/KaTeX_Typewriter-Regular.woff2",
  "lib/katex/katex.min.css",
  "lib/katex/katex.min.js",
  "lib/lm/LM-bold-italic.woff",
  "lib/lm/LM-bold.woff",
  "lib/lm/LM-italic.woff",
  "lib/lm/LM-regular.woff",
  "lib/marked.umd.js",
  "lib/purify.min.js",
  "light.html",
  "manifest-light.webmanifest",
  "manifest.webmanifest",
  "runtime.js",
  "theme.js"
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(FILES.map(async path => {
      const res = await fetch(new Request(path, { cache: 'reload' }));
      if (!res.ok) throw new Error('could not fetch ' + path);
      /* a redirected response may not answer a navigation, so keep a plain copy of its body */
      const copy = res.redirected ? new Response(await res.blob(), { status: 200, headers: res.headers }) : res;
      await cache.put(path, copy);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(n => n.indexOf('lemma-') === 0 && n !== CACHE).map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = (await cache.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? await cache.match('./') : undefined);
    return hit || fetch(req);
  })());
});
