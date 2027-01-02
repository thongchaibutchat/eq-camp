// EQ Camp service worker — เปิดได้แม้ไม่มีเน็ต (หลังเปิดครั้งแรก) รวมสร้าง Word/PDF
// หน้าเว็บ (index.html ก้อนเล็ก): ดึงใหม่จากเน็ตก่อน = ได้เวอร์ชันล่าสุดเสมอ ออฟไลน์ใช้ฉบับที่เก็บไว้
// assets/ (ชื่อไฟล์มีรหัสเนื้อหา เปลี่ยนเนื้อหา = ชื่อใหม่) และ photos/: ใช้ที่เก็บไว้ก่อน ไม่โหลดซ้ำทุกครั้งที่เปิด
// ค่าใน 2 บรรทัดถัดไป (รายชื่อไฟล์ + รหัสรุ่น) เติมโดย scripts/build-web.mjs
const ASSETS = ["./assets/app.71fd2e8adb.js","./assets/doc.44d2e7684f.js","./assets/html2canvas.e87e550794.js","./assets/ibm-plex-sans-thai-latin-400.b8337f359e.woff2","./assets/ibm-plex-sans-thai-latin-500.b1979976c4.woff2","./assets/ibm-plex-sans-thai-latin-600.8657a85c88.woff2","./assets/ibm-plex-sans-thai-thai-400.20981667a9.woff2","./assets/ibm-plex-sans-thai-thai-500.cac0c7f9c5.woff2","./assets/ibm-plex-sans-thai-thai-600.268b2c03e1.woff2","./assets/jspdf.98ccf17aa1.js","./assets/sarabun-latin-400.0c18a7096d.woff2","./assets/sarabun-latin-600.c93f9a8e20.woff2","./assets/sarabun-new-bold.1d1d40099a.ttf","./assets/sarabun-new.5c6a323ed5.ttf","./assets/sarabun-thai-400.7255a0ff17.woff2","./assets/sarabun-thai-600.70ff14667d.woff2"];
const CACHE = 'eqcamp-v4-3f6a510b6b', PHOTOS = 'eqcamp-photos-bc2caf89d7';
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
