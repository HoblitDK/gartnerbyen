// Keeps hjaelp.html and its few files on the phone, so that the page opens without a connection. It only looks after hjaelp.html (its scope), never the 3D page.
// The net comes first, so a corrected number is shown at once; the copy is used when the net fails or takes more than 3 seconds.
const C = 'hjaelp-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('hjaelp-') && n !== C).map(n => caches.delete(n)))).then(() => clients.claim())));
self.addEventListener('message', e => e.waitUntil(caches.open(C).then(c => c.addAll([...new Set(e.data)].filter(u => { const x = new URL(u, location); return x.origin === location.origin && /\.(html|js|json)$/.test(x.pathname); }))).then(() => e.ports[0]?.postMessage(true), () => e.ports[0]?.postMessage(false))));
let slow = 0; // when the net last failed or was too slow: for a minute after that the copy comes at once
self.addEventListener('fetch', e => { const q = e.request; if (q.method !== 'GET' || new URL(q.url).origin !== location.origin) return; e.respondWith((async () => {
  const c = await caches.open(C), old = await c.match(q, { ignoreSearch: q.mode === 'navigate' }), net = fetch(q).then(r => { if (r.ok) { slow = 0; c.put(q.mode === 'navigate' ? new URL(q.url).pathname : q, r.clone()); } else if (old) throw Error(r.status); return r; });
  if (!old) return net; const back = net.catch(() => { slow = Date.now(); return old; }); if (Date.now()-slow < 6e4) return old;
  return Promise.race([back, new Promise(r => setTimeout(() => { slow = Date.now(); r(old); }, 3000))]); })()); });
