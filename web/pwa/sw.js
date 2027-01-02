// EQ Camp service worker — เปิดได้แม้ไม่มีเน็ต (หลังเปิดครั้งแรก) รวมสร้าง Word/PDF
// หน้าเว็บ (index.html ก้อนเล็ก): ดึงใหม่จากเน็ตก่อน = ได้เวอร์ชันล่าสุดเสมอ ออฟไลน์ใช้ฉบับที่เก็บไว้
// assets/ (ชื่อไฟล์มีรหัสเนื้อหา เปลี่ยนเนื้อหา = ชื่อใหม่) และ photos/: ใช้ที่เก็บไว้ก่อน ไม่โหลดซ้ำทุกครั้งที่เปิด
// ค่าใน 2 บรรทัดถัดไป (รายชื่อไฟล์ + รหัสรุ่น) เติมโดย scripts/build-web.mjs
const ASSETS = __ASSETS__;
const CACHE = 'eqcamp-v4-__VERSION__', PHOTOS = 'eqcamp-photos-__PHOTOS__';
const CORE = ['./manifest.webmanifest', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.add(new Request('./', { cache: 'no-cache' }));   // ให้ตรงรุ่นกับ sw.js นี้ ไม่ใช้ฉบับค้างใน HTTP cache
  await c.addAll(CORE);
  for (const a of ASSETS) { const had = await caches.match(a); if (had) await c.put(a, had); else await c.add(a); }   // ไฟล์ที่ไม่เปลี่ยนจากรุ่นก่อน = ไม่โหลดใหม่ · ทีละไฟล์ ไม่แย่งเน็ตกับหน้าเว็บ
  await self.skipWaiting();
})()); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('eqcamp-') && k !== CACHE && k !== PHOTOS).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const keep = (name, r, res) => { if (res.ok) { const cp = res.clone(); caches.open(name).then(c => c.put(r, cp)).catch(() => { /* พื้นที่เต็ม = ใช้จากเน็ต */ }); } return res; };
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return;
  const sub = u.pathname.slice(new URL(self.registration.scope).pathname.length);
  const store = /^assets\//.test(sub) ? CACHE : /^photos\//.test(sub) ? PHOTOS : '';
  if (store) { e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => keep(store, r, res)))); return; }
  e.respondWith(fetch(r).then(res => keep(CACHE, r, res)).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || (r.mode === 'navigate' ? caches.match('./') : undefined) || Response.error())));
});
