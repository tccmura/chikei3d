/* 地形3D: ページと部品をスマホに残し、電波がなくても開けるようにする
   - ページ本体: ネットが先(新しい版があれば入れ替える)。取れない・4秒待っても来ないときは残してある版
   - 3D・地図・AR の部品(版を固定した CDN): 残してある物が先
   - 地図・標高のタイルなど、ほかの通信には手を出さない */
const CACHE = 'chikei3d-v1';
const LIBS = [
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.css',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.js',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/layers.png',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/layers-2x.png',
  'https://cdn.jsdelivr.net/npm/three@0.147.0/build/three.min.js',
  'https://cdn.jsdelivr.net/npm/three@0.147.0/examples/js/controls/OrbitControls.js',
  'https://cdn.jsdelivr.net/npm/three@0.147.0/examples/js/lines/LineSegmentsGeometry.js',
  'https://cdn.jsdelivr.net/npm/three@0.147.0/examples/js/lines/LineMaterial.js',
  'https://cdn.jsdelivr.net/npm/three@0.147.0/examples/js/lines/LineSegments2.js'
];
const OWN = ['manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const isLib = u => u.startsWith('https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/') || u.startsWith('https://cdn.jsdelivr.net/npm/three@0.147.0/') || u.startsWith('https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/');

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(LIBS.map(u => c.add(new Request(u, { mode: 'cors' })).catch(() => {})));
    await Promise.all(OWN.concat(['./', 'index.html']).map(u => c.add(u).catch(() => {}))); // 初めて開いた時にも、ページ本体を残しておく
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const q = e.request; if (q.method !== 'GET') return;
  const u = q.url;
  if (q.mode === 'navigate') { e.respondWith(page(e)); return; }
  if (isLib(u)) { e.respondWith(libFirst(q)); return; }
  if (u.startsWith(self.registration.scope) && OWN.some(n => u.split('?')[0].endsWith('/' + n))) e.respondWith(libFirst(q));
});
/** ページ本体: ネットが先。4秒で来なければ残してある版を出し、届いた新しい版は次のために残す */
async function page(e) {
  const c = await caches.open(CACHE), key = e.request.url.split('#')[0].split('?')[0];
  const sc = self.registration.scope, old = await c.match(key) || await c.match(sc) || await c.match(sc + 'index.html');
  if (!old) return fetch(e.request).then(r => { if (r.ok) c.put(key, r.clone()); return r; });
  const net = fetch(e.request).then(r => { if (!r.ok) throw new Error(r.status); c.put(key, r.clone()); return r; }); // つながっても中身が来なければ残してある版
  e.waitUntil(net.catch(() => {}));
  return Promise.race([net.catch(() => old), new Promise(r => setTimeout(() => r(old), 4000))]);
}
async function libFirst(q) {
  const c = await caches.open(CACHE), hit = await c.match(q, { ignoreSearch: true });
  if (hit) return hit;
  const r = await fetch(q); if (r.ok || r.type === 'opaque') c.put(q, r.clone()); return r;
}
