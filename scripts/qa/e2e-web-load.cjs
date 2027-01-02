// เวอร์ชันเว็บแยกไฟล์ (dist/web) — node scripts/qa/e2e-web-load.cjs [โฟลเดอร์เว็บรุ่นก่อน (ทดสอบอัปเกรด)]
// หน้าแรกไม่โหลดตัวสร้างไฟล์ · โหลดไม่สำเร็จ = บอกสาเหตุ กดใหม่ได้ · ออฟไลน์สร้าง Word/PDF ได้ · เครื่องที่ใช้รุ่นเดิมอยู่อัปเกรดเอง · ไฟล์ Word ตรงกับฉบับไฟล์เดียวทุกไบต์ใน document.xml
const http = require('http'), fs = require('fs'), path = require('path'), JSZip = require('jszip'); const { chromium, devices } = require('playwright');
const NEW = path.resolve('dist/web'), OLD = process.argv[2] && path.resolve(process.argv[2]);
const T = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
let root = NEW, single = false, hits = [], down = false;
const srv = http.createServer((q, r) => {
  if (down) return q.socket.destroy();
  let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; hits.push(p);
  const f = single && p === '/index.html' ? path.resolve(process.env.ONE || 'EQ_Camp_Generator.html') : path.join(root, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'max-age=600' }); fs.createReadStream(f).pipe(r);
});
let pass = 0, fail = 0; const ok = (n, v, x = '') => { v ? pass++ : fail++; console.log((v ? 'ok   ' : 'FAIL ') + n + (v ? '' : ' ' + x)); };
const BRIEF = 'โรงเรียนตัวอย่างวิทยา ม.2 จำนวน 80 คน ครู 6 คน ค่ายวิทยาศาสตร์ทางทะเล 2 วัน 1 คืน วันที่ 20-21 ม.ค. 2570 ณ โรงแรมกาสะลองรีสอร์ท ราคาปกติ 4590 ลดเหลือ 3790 บาท';
(async () => {
  await new Promise(r => srv.listen(0, r)); const U = `http://localhost:${srv.address().port}/`; const br = await chromium.launch();
  const reg = () => window.addEventListener('load', () => navigator.serviceWorker && navigator.serviceWorker.register('sw.js'));
  const open = async (o = {}) => { const ctx = await br.newContext({ viewport: { width: 1360, height: 900 }, acceptDownloads: true, ...o }); const pg = await ctx.newPage(); pg.errs = []; pg.on('pageerror', e => pg.errs.push(e.message)); return [ctx, pg]; };
  const brief = async pg => { await pg.goto(U + '#/build'); await pg.locator('textarea').first().waitFor(); await pg.locator('textarea').first().fill(BRIEF); await pg.getByRole('button', { name: /เริ่มงานใหม่/ }).first().click(); await pg.waitForTimeout(3000); };
  const btnAll = pg => pg.getByRole('button', { name: /ดาวน์โหลดครบชุด 4 ไฟล์/ }).first(), btnPdf = pg => pg.getByRole('button', { name: /บันทึกโปรแกรมค่ายเป็น PDF/ });
  const all4 = async pg => { const got = []; const on = d => got.push(d); pg.on('download', on); await btnAll(pg).click(); for (let i = 0; i < 120 && got.length < 4; i++) await pg.waitForTimeout(500); pg.off('download', on); const m = {}; for (const d of got) m[d.suggestedFilename()] = fs.readFileSync(await d.path()); return m; };
  const pdf = async pg => { const [d] = await Promise.all([pg.waitForEvent('download', { timeout: 180000 }), btnPdf(pg).click()]); return fs.readFileSync(await d.path()); };
  const pages = b => (b.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
  let webDocs, webPdf;

  { // 1) ไม่มี service worker (เบราว์เซอร์ในแอป): โหลดเท่าที่ใช้ + โหลดไม่สำเร็จแล้วลองใหม่
    hits = []; const [ctx, pg] = await open({ serviceWorkers: 'block' }); await pg.goto(U); await pg.locator('button:visible:has-text("สร้างเอกสาร")').first().waitFor(); await pg.waitForTimeout(1500);
    ok('หน้าแรกไม่โหลดตัวสร้างไฟล์', !hits.some(h => /assets\/(doc|jspdf|html2canvas)\./.test(h)), hits.join(' '));
    await brief(pg); ok('ขั้นบรีฟ/พรีวิวไม่โหลดตัวสร้างไฟล์', !hits.some(h => /assets\/(doc|jspdf|html2canvas)\./.test(h)));
    ok('พรีวิวใช้ฟอนต์เอกสาร', await pg.evaluate(async () => { await document.fonts.ready; return [...document.fonts].some(f => /EQSarabun/.test(f.family) && f.status === 'loaded'); }));
    await pg.route(/assets\/doc\./, r => r.abort()); await btnAll(pg).click(); await pg.getByText(/โหลดตัวสร้างไฟล์ไม่สำเร็จ/).first().waitFor({ timeout: 15000 }).then(() => ok('โหลดไม่สำเร็จ = บอกสาเหตุ', true), () => ok('โหลดไม่สำเร็จ = บอกสาเหตุ', false));
    ok('ปุ่มกลับมากดได้', await btnAll(pg).isEnabled()); await pg.unroute(/assets\/doc\./);
    webDocs = await all4(pg); ok('กดใหม่ได้ Word ครบ 4', Object.keys(webDocs).length === 4, Object.keys(webDocs).join());
    await pg.route(/assets\/jspdf\./, r => r.abort()); await btnPdf(pg).click(); await pg.getByText(/โหลดตัวสร้างไฟล์ไม่สำเร็จ/).first().waitFor({ timeout: 15000 }).then(() => ok('PDF โหลดไม่สำเร็จ = บอกสาเหตุ', true), () => ok('PDF โหลดไม่สำเร็จ = บอกสาเหตุ', false));
    await pg.unroute(/assets\/jspdf\./); await pg.waitForTimeout(500); webPdf = await pdf(pg); ok('กดใหม่ได้ PDF', webPdf.slice(0, 4).toString() === '%PDF'); ok('ไม่มี error ในหน้า', !pg.errs.length, pg.errs[0]); await ctx.close(); }

  { // 2) เทียบกับฉบับไฟล์เดียว: โค้ดเดียวกัน ผลต้องเท่ากัน
    single = true; const [ctx, pg] = await open({ serviceWorkers: 'block' }); await brief(pg); const one = await all4(pg), p1 = await pdf(pg); single = false; await ctx.close();
    for (const n of Object.keys(webDocs)) { const a = await JSZip.loadAsync(webDocs[n]), b = one[n] && await JSZip.loadAsync(one[n]); let diff = b ? '' : 'ไม่มีไฟล์';
      // ชื่อไฟล์ภาพ/รหัส rel สุ่มใหม่ทุกครั้งที่สร้าง (docx) → ตัดออกก่อนเทียบ · ไฟล์ภาพเทียบเนื้อหา
      const norm = s => s.replace(/media\/[\w-]+\.(\w+)/g, 'media/x.$1').replace(/rId[\w-]+/g, 'rId').replace(/(r:embed|name|id|w:fontKey)="[^"]*"/g, '$1');
      if (b) { for (const f of ['word/document.xml', 'word/styles.xml', 'word/settings.xml']) if (norm(await a.file(f).async('string')) !== norm(await b.file(f).async('string'))) diff += f + ' ';
        const media = async z => (await Promise.all(Object.keys(z.files).filter(f => /word\/media\/./.test(f)).map(async f => require('crypto').createHash('md5').update(await z.file(f).async('nodebuffer')).digest('hex')))).sort().join();
        if (await media(a) !== await media(b)) diff += 'ภาพ '; if (Object.keys(a.files).filter(f => /fonts\//.test(f)).length !== Object.keys(b.files).filter(f => /fonts\//.test(f)).length) diff += 'ฟอนต์'; }
      ok('Word ตรงกับฉบับไฟล์เดียว: ' + n.slice(0, 40), !diff, diff); }
    ok(`PDF จำนวนหน้าเท่ากัน (${pages(webPdf)})`, pages(webPdf) > 1 && pages(webPdf) === pages(p1), pages(p1)); ok('PDF ขนาดใกล้กัน (±1%)', Math.abs(webPdf.length - p1.length) < p1.length * .01, webPdf.length + '/' + p1.length); }

  { // 3) ออฟไลน์หลังเปิดครั้งแรก
    const [ctx, pg] = await open(); await pg.addInitScript(reg); await pg.goto(U); await pg.evaluate(() => navigator.serviceWorker.ready); await pg.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 }); await pg.waitForTimeout(500);
    down = true; await pg.reload(); await brief(pg); ok('ออฟไลน์: เปิดได้ + อ่านบรีฟ', /ตัวอย่างวิทยา/.test(await pg.locator('body').innerText()));
    ok('ออฟไลน์: Word ครบ 4', Object.keys(await all4(pg)).length === 4); ok('ออฟไลน์: PDF', (await pdf(pg)).slice(0, 4).toString() === '%PDF'); down = false; await ctx.close(); }

  if (OLD) { // 4) เครื่องที่ใช้รุ่นก่อนอยู่ → เปิดครั้งถัดไปได้รุ่นใหม่ งานเดิมอยู่ครบ
    root = OLD; const [ctx, pg] = await open({ ...devices['iPhone 13'] }); await pg.addInitScript(reg); await brief(pg); await pg.waitForTimeout(1500); await pg.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    root = NEW; const c = await ctx.newCDPSession(pg); await c.send('Network.clearBrowserCache'); await pg.goto('about:blank'); await pg.goto(U + '#/build'); await pg.locator('button:visible:has-text("งานทั้งหมด")').first().waitFor();
    ok('อัปเกรด: ได้หน้ารุ่นใหม่', await pg.evaluate(() => !!document.querySelector('script[src^="assets/app."]'))); ok('อัปเกรด: งานเดิมยังอยู่', /ตัวอย่างวิทยา/.test(await pg.locator('body').innerText()));
    await pg.waitForFunction(async () => { const k = await caches.keys(); return k.some(x => /^eqcamp-v4-/.test(x)) && !k.includes('eqcamp-v3'); }, null, { timeout: 60000 }).then(() => ok('อัปเกรด: แคชรุ่นเก่าถูกล้าง', true), () => ok('อัปเกรด: แคชรุ่นเก่าถูกล้าง', false));
    down = true; await pg.reload(); ok('อัปเกรดแล้วออฟไลน์เปิดได้', await pg.locator('button:visible:has-text("งานทั้งหมด")').first().waitFor({ timeout: 20000 }).then(() => true, () => false)); down = false; ok('อัปเกรด: ไม่มี error', !pg.errs.length, pg.errs[0]); await ctx.close(); }

  { // 5) โหลดแอปไม่สำเร็จ = มีข้อความ + ลองใหม่ (ไม่ขาวเฉย ๆ)
    const [ctx, pg] = await open({ serviceWorkers: 'block' }); await pg.route(/assets\/app\./, r => r.abort()); await pg.goto(U); ok('โหลดแอปไม่ได้ = มีข้อความลองใหม่', await pg.getByText('แตะเพื่อลองใหม่').isVisible());
    await pg.unroute(/assets\/app\./); await pg.getByText('แตะเพื่อลองใหม่').click(); ok('แตะลองใหม่แล้วเปิดได้', await pg.locator('button:visible:has-text("สร้างเอกสาร")').first().waitFor({ timeout: 15000 }).then(() => true, () => false)); await ctx.close(); }
  console.log(`\n${pass} ผ่าน · ${fail} ไม่ผ่าน`); await br.close(); srv.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
