// ย้อนรุ่นเว็บ — node scripts/qa/e2e-rollback.cjs <รุ่นเดิม> <รุ่นใหม่ที่ขึ้นแล้ว> <หลังย้อน> (โฟลเดอร์ gh-pages 3 ช่วง สร้างด้วย scripts/qa/rollback-rehearsal.sh)
// เครื่องที่ใช้รุ่นใหม่แล้ว → ย้อน → ได้รุ่นเดิม งานอยู่ครบ สร้างไฟล์ได้ ออฟไลน์ได้ · แท็บค้างไม่พัง · ขึ้นรุ่นใหม่ซ้ำได้
const http = require('http'), fs = require('fs'), path = require('path'); const { chromium, devices } = require('playwright');
const [OLD, NEW, BACK] = process.argv.slice(2).map(p => path.resolve(p));
const T = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.png': 'image/png' };
let root = OLD, down = false;
const srv = http.createServer((q, r) => { if (down) return q.socket.destroy(); let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(root, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'max-age=600' }); fs.createReadStream(f).pipe(r); });
let pass = 0, fail = 0; const ok = (n, v, x = '') => { v ? pass++ : fail++; console.log((v ? 'ok   ' : 'FAIL ') + n + (v ? '' : ' ' + x)); };
const brief = s => `${s} ม.2 จำนวน 80 คน ครู 6 คน ค่ายวิทยาศาสตร์ทางทะเล 2 วัน 1 คืน วันที่ 20-21 ม.ค. 2570 ณ โรงแรมกาสะลองรีสอร์ท ราคาปกติ 4590 ลดเหลือ 3790 บาท`;
(async () => {
  await new Promise(r => srv.listen(0, r)); const U = `http://localhost:${srv.address().port}/`, br = await chromium.launch();
  const reg = () => window.addEventListener('load', () => navigator.serviceWorker && navigator.serviceWorker.register('sw.js'));
  const isNew = pg => pg.evaluate(() => !!document.querySelector('script[src^="assets/app."]'));
  const ready = pg => pg.locator('button:visible:has-text("งานทั้งหมด")').first().waitFor({ timeout: 30000 }).then(() => true, () => false);
  const go = async pg => { const c = await pg.context().newCDPSession(pg); await c.send('Network.clearBrowserCache'); await c.detach(); await pg.goto('about:blank'); await pg.goto(U + '#/build'); return ready(pg); };   // = เปิดใหม่หลังแคช 10 นาทีของ GitHub หมด
  const make = async (pg, s) => { await pg.locator('textarea').first().waitFor(); await pg.locator('textarea').first().fill(brief(s)); await pg.getByRole('button', { name: /เริ่มงานใหม่/ }).first().click(); await pg.waitForTimeout(3000); };
  const cacheIs = (pg, re) => pg.waitForFunction(s => caches.keys().then(k => k.length > 0 && k.some(x => new RegExp(s).test(x)) && (s !== '^eqcamp-v3$' || k.every(x => !/^eqcamp-v4/.test(x)))), re, { timeout: 60000 }).then(() => true, () => false);
  const jobs = pg => pg.evaluate(() => localStorage.getItem('eqcamp.jobs.v1') || '');
  const word = async (pg, mob) => { if (mob) { await pg.getByRole('button', { name: /ดาวน์โหลดครบชุด 4 ไฟล์|ครบชุด/ }).first().click(); return pg.getByText('ไฟล์พร้อมแล้ว').first().waitFor({ timeout: 60000 }).then(() => true, () => false); }
    const got = []; pg.on('download', d => got.push(d)); await pg.getByRole('button', { name: /ดาวน์โหลดครบชุด 4 ไฟล์/ }).first().click(); for (let i = 0; i < 120 && got.length < 4; i++) await pg.waitForTimeout(500); return got.length === 4; };
  for (const [name, o, mob] of [['คอม', { viewport: { width: 1360, height: 900 } }, false], ['iPhone', devices['iPhone 13'], true]]) {
    const ctx = await br.newContext({ ...o, acceptDownloads: true }), pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.addInitScript(reg);
    root = OLD; await go(pg); await make(pg, 'โรงเรียนสมมติหนึ่ง'); ok(`${name}: เริ่มที่รุ่นเดิม`, !(await isNew(pg)) && await cacheIs(pg, '^eqcamp-v3$'));
    root = NEW; await go(pg); ok(`${name}: ขึ้นรุ่นใหม่`, await isNew(pg) && await cacheIs(pg, '^eqcamp-v4-')); await make(pg, 'โรงเรียนสมมติสอง'); await pg.waitForTimeout(1500);
    const stale = await ctx.newPage(); await stale.goto(U + '#/build'); await ready(stale); ok(`${name}: มีแท็บรุ่นใหม่เปิดค้าง`, await isNew(stale));
    root = BACK; ok(`${name}: ย้อนแล้วเปิดได้`, await go(pg)); ok(`${name}: ได้รุ่นเดิม`, !(await isNew(pg))); ok(`${name}: แคชรุ่นใหม่ถูกล้าง`, await cacheIs(pg, '^eqcamp-v3$'));
    const j = await jobs(pg); ok(`${name}: งานจากทั้งสองรุ่นอยู่ครบ`, /สมมติหนึ่ง/.test(j) && /สมมติสอง/.test(j)); ok(`${name}: งานที่ทำในรุ่นใหม่เปิดอยู่ในรุ่นเดิม`, /สมมติสอง/.test(await pg.locator('body').innerText()));
    ok(`${name}: รุ่นเดิมสร้าง Word ได้`, await word(pg, mob));
    ok(`${name}: แท็บรุ่นใหม่ที่เปิดค้างยังสร้าง Word ได้`, await isNew(stale) && await word(stale, mob)); await stale.close();
    await go(pg); await pg.waitForTimeout(1000); down = true; await pg.goto('about:blank'); await pg.goto(U + '#/build').catch(() => 0); ok(`${name}: หลังย้อน ออฟไลน์เปิดได้`, await ready(pg)); down = false;
    root = NEW; await go(pg); ok(`${name}: ขึ้นรุ่นใหม่ซ้ำได้`, await isNew(pg) && await cacheIs(pg, '^eqcamp-v4-')); const j2 = await jobs(pg); ok(`${name}: งานยังครบหลังขึ้นซ้ำ`, /สมมติหนึ่ง/.test(j2) && /สมมติสอง/.test(j2)); ok(`${name}: ไม่มี error`, !errs.length, errs[0]); await ctx.close();
  }
  { // เบราว์เซอร์ในแอป (ไม่มี service worker) ถือ index.html รุ่นใหม่ใน HTTP cache ≤10 นาทีหลังย้อน
    const ctx = await br.newContext({ viewport: { width: 1360, height: 900 }, serviceWorkers: 'block', acceptDownloads: true }), pg = await ctx.newPage(); root = NEW; await pg.goto(U + '#/build'); await ready(pg); root = BACK; await pg.goto('about:blank'); await pg.goto(U + '#/build');
    ok('แคชค้าง: เปิดได้ไม่ขาว', await ready(pg)); await make(pg, 'โรงเรียนสมมติสาม'); ok('แคชค้าง: สร้าง Word ได้', await word(pg, false)); await ctx.close(); }
  console.log(`\n${pass} ผ่าน · ${fail} ไม่ผ่าน`); await br.close(); srv.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
