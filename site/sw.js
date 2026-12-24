// 항상 새 파일을 먼저 받고, 연결이 없을 때만 저장해 둔 사본을 보여 줍니다. 개인 입력은 다루지 않습니다.
const NAME = 'life-observatory-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('life-observatory-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  u.search = ''; u.hash = '';
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(NAME).then(x => x.put(u.href, c))); } return r; }).catch(async err => { const hit = await (await caches.open(NAME)).match(u.href); if (hit) return hit; throw err; }));
});
