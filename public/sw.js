// Network first, falling back to the cached copy, so the app opens without a connection.
const CACHE = 'workout-v1'
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE)
  const html = await (await fetch('./', { cache: 'reload' })).text()
  const assets = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1])
  await c.addAll(['./', ...assets])
  await self.skipWaiting()
})()))
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)) }
    return res
  }).catch(async () => (await caches.match(e.request, { ignoreVary: true })) ?? caches.match('./')))
})
