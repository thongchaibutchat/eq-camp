// วัดเวลาเปิดเว็บบนมือถือ — node scripts/qa/perf-load.cjs <โฟลเดอร์เว็บ> [จำนวนรอบ] [--json ไฟล์]
// เสิร์ฟแบบ GitHub Pages (gzip, cache 10 นาที + ETag) จาก localhost · ลงทะเบียน service worker ให้เหมือนเว็บจริง (ตัวเว็บลงทะเบียนเองเฉพาะ *.github.io)
// มือถือจำลอง: iPhone 13 (Chromium ไม่ใช่ Safari) · CPU ช้า 4 เท่า · 4G ช้า 1.6 Mbps / หน่วง 150 ms (ค่าเดียวกับ Lighthouse)
// จำกัดความเร็วที่ตัวเสิร์ฟ (ไม่ใช่ในเบราว์เซอร์) เพราะการจำกัดในเบราว์เซอร์ไม่มีผลกับไฟล์ที่ service worker ดึง
const fs = require('fs'), path = require('path'), http = require('http'), zlib = require('zlib'), crypto = require('crypto');
const { chromium, devices } = require('playwright');
const dir = path.resolve(process.argv[2]), N = +(process.argv[3] || 3), jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : '';
const BPS = 1.6e6 / 8, LAT = 150, CHUNK = 4096;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let log = [], active = 0, last = Date.now(), lineFree = 0; const gz = new Map();
const srv = http.createServer(async (q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(dir, p); await sleep(LAT);
  if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  const ext = path.extname(f); let e = gz.get(f);
  if (!e) { const raw = fs.readFileSync(f), zip = /\.(html|js|css|json|webmanifest)$/.test(ext); e = { body: zip ? zlib.gzipSync(raw, { level: 6 }) : raw, zip, tag: '"' + crypto.createHash('md5').update(raw).digest('hex') + '"' }; gz.set(f, e); }
  const h = { 'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': 'max-age=600', etag: e.tag, vary: 'Accept-Encoding' };
  const row = { p: q.url, b: 0, c: q.headers['if-none-match'] === e.tag ? 304 : 200 }; log.push(row); last = Date.now();
  if (row.c === 304) { r.writeHead(304, h); return r.end(); }
  if (e.zip) h['content-encoding'] = 'gzip'; h['content-length'] = e.body.length; r.writeHead(200, h);
  active++; let gone = false; r.on('close', () => { gone = true; });
  for (let i = 0; i < e.body.length && !gone; i += CHUNK) {
    const part = e.body.subarray(i, i + CHUNK); lineFree = Math.max(lineFree, Date.now()) + part.length / BPS * 1000;   // สายเดียวใช้ร่วมกันทุกไฟล์
    const w = lineFree - Date.now(); if (w > 4) await sleep(w); r.write(part); row.b += part.length; last = Date.now();
  }
  active--; r.end();
});
const med = a => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; }, KB = b => Math.round(b / 1024), sum = () => log.reduce((s, x) => s + x.b, 0);
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const U = `http://localhost:${srv.address().port}/`;
  const br = await chromium.launch();
  const probe = async (ctx, hash, ready) => {
    const pg = await ctx.newPage(), c = await ctx.newCDPSession(pg); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await pg.addInitScript(() => {
      window.__lt = 0; window.__lcp = 0;
      try { new PerformanceObserver(l => l.getEntries().forEach(e => { window.__lt += Math.max(0, e.duration - 50); })).observe({ type: 'longtask', buffered: true }); new PerformanceObserver(l => l.getEntries().forEach(e => { window.__lcp = e.startTime; })).observe({ type: 'largest-contentful-paint', buffered: true }); } catch {}
      window.addEventListener('load', () => navigator.serviceWorker.register('sw.js'));
    });
    log = []; const t0 = Date.now(); await pg.goto(U + hash, { waitUntil: 'commit', timeout: 120000 });
    await pg.locator(ready).first().waitFor({ state: 'visible', timeout: 120000 }); const use = Date.now() - t0, atUse = sum();
    await pg.waitForLoadState('load'); do await sleep(500); while (active || Date.now() - last < 3000);
    const m = await pg.evaluate(() => ({ fcp: (performance.getEntriesByName('first-contentful-paint')[0] || {}).startTime || 0, lcp: window.__lcp, tbt: window.__lt }));
    await pg.close(); return { use, ...m, kbUse: KB(atUse), kbAll: KB(sum()), files: log.slice(), errs };
  };
  const PAGES = [['หน้าแรก', '#/', 'button:visible:has-text("สร้างเอกสาร")'], ['สร้างเอกสาร', '#/build', 'button:visible:has-text("งานทั้งหมด")'], ['คำนวณ NSR', '#/nsr', 'h1:visible, h2:visible']];
  const out = [];
  for (const [name, hash, ready] of PAGES) {
    const cold = [], warm = [], later = [];
    for (let i = 0; i < N; i++) {
      const ctx = await br.newContext({ ...devices['iPhone 13'] });
      cold.push(await probe(ctx, hash, ready)); warm.push(await probe(ctx, hash, ready));
      // เปิดวันหลัง: HTTP cache หมดอายุแล้ว (ล้างทิ้ง) เหลือเฉพาะที่ service worker เก็บ = กรณีแย่สุดของการเปิดซ้ำ
      const p = await ctx.newPage(), cc = await ctx.newCDPSession(p); await cc.send('Network.clearBrowserCache'); await p.close(); later.push(await probe(ctx, hash, ready));
      await ctx.close();
    }
    for (const [k, a] of [['ครั้งแรก', cold], ['เปิดซ้ำทันที', warm], ['เปิดวันหลัง', later]]) {
      const row = { name, k }; for (const f of ['fcp', 'lcp', 'use', 'tbt', 'kbUse', 'kbAll']) row[f] = Math.round(med(a.map(x => x[f]))); row.errs = a.flatMap(x => x.errs); row.files = a[0].files.map(x => `${x.p}:${x.c === 304 ? 304 : KB(x.b)}`);
      out.push(row); console.log(`${name} · ${k}: เห็นหน้าแรก ${(row.fcp / 1000).toFixed(1)} วิ · ใช้ได้ ${(row.use / 1000).toFixed(1)} วิ · หน้าจอค้าง ${(row.tbt / 1000).toFixed(1)} วิ · โหลดก่อนใช้ได้ ${row.kbUse} KB · รวม ${row.kbAll} KB${row.errs.length ? ' · ERROR ' + row.errs[0] : ''}`);
      console.log('   ' + row.files.slice(0, 14).join('  '));
    }
  }
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(out, null, 1));
  await br.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
