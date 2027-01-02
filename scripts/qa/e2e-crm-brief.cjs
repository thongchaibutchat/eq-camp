// บรีฟจาก CRM → วางในเวอร์ชันเว็บแยกไฟล์ (dist/web) → อ่านครบ → Word มีชื่อโรงเรียนเต็ม (ลูกค้าสมมติ)
// รัน: LANG=C.UTF-8 node scripts/qa/e2e-crm-brief.cjs <index.html ของ repo eq-camp-crm>  (เว็บที่ http://localhost:8765)
// ใช้ฟังก์ชัน programBrief ตัวจริงจากไฟล์ CRM ไม่ก๊อปมาไว้ที่นี่
const fs = require('fs'), JSZip = require('jszip'); const { chromium, devices } = require('playwright');
const BASE = process.env.URL || 'http://localhost:8765', src = fs.readFileSync(process.argv[2], 'utf8');
const cut = (from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a); if (a < 0 || b < 0) throw new Error('ไม่พบ ' + from); return src.slice(a, b); };
const programBrief = new Function(cut('function crmDisplayText', '\nfunction ') + '\n' + cut('const PROGRAM_BUILDERS', 'async function openProgramBuilder') + '\nreturn programBrief;')();
let pass = 0, fail = 0; const ok = (n, v, x = '') => { v ? pass++ : fail++; console.log((v ? 'ok   ' : 'FAIL ') + n + (v ? '' : ' | ' + x)); };
const LEADS = [['นครขอนแก่น', 'ขอนแก่น'], ['บ้านค่าย', 'ระยอง'], ['ราชวินิต มัธยม', 'กรุงเทพมหานคร'], ['พิริยาลัยจังหวัดแพร่', 'แพร่'], ['ปัญญาวรคุณ', 'กรุงเทพมหานคร']];
(async () => {
  const br = await chromium.launch();
  for (const [tag, o] of [['คอม', { viewport: { width: 1360, height: 900 } }], ['iPhone', { ...devices['iPhone 13'] }]]) {
    const ctx = await br.newContext({ ...o, acceptDownloads: true }); const errs = [];
    for (const [i, [school, province]] of LEADS.entries()) {
      const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message));
      const b = programBrief({ school, province, targetGroup: 'EQC (โรงเรียน)', program: 'ค่าย STEM 2 วัน 1 คืน โทร 000-000-0000' }, '');
      const full = 'โรงเรียน' + school, T = `${tag} ${full}`;
      ok(T + ' · บรีฟไม่มีเบอร์', !/000-?000/.test(b.text), b.text); ok(T + ' · ลิงก์ไปหน้าสร้างเอกสาร', b.url.endsWith('/eq-camp/#/build'), b.url);
      await pg.goto(BASE + '/' + new URL(b.url).hash); const ta = pg.locator('textarea').first(); await ta.waitFor();
      await ta.fill(b.text.replace('จำนวน ___', 'จำนวน 80').replace('วันที่ ___', 'วันที่ 20-21 มกราคม 2570'));
      await pg.getByRole('button', { name: /เริ่มงานใหม่/ }).first().click(); await pg.getByText('ข้อมูลที่อ่านได้จากบรีฟ').first().waitFor();
      const f = await pg.evaluate(() => Object.fromEntries([...document.querySelectorAll('dl > div')].map(d => [d.querySelector('dt')?.textContent, d.querySelector('dd')?.textContent])));
      const all = JSON.stringify(f);
      ok(T + ' · ชื่อครบ', Object.values(f).includes(full), all); ok(T + ' · จังหวัด', all.includes(province), all); ok(T + ' · 80 คน', /80/.test(all), all); ok(T + ' · 2 วัน 1 คืน', /2 วัน 1 คืน/.test(all), all); ok(T + ' · หลักสูตร STEM', /STM 0101|STEM|สะเต็ม/.test(all), all);
      if (tag === 'คอม' && i < 3) {   // ตัวสร้างไฟล์โหลดทีหลัง → ชื่อต้องยังครบในไฟล์จริง
        const [d] = await Promise.all([pg.waitForEvent('download', { timeout: 90000 }), pg.getByRole('button', { name: /^ดาวน์โหลด/ }).first().click()]);
        const xml = await (await JSZip.loadAsync(fs.readFileSync(await d.path()))).file('word/document.xml').async('string');
        ok(T + ' · Word มีชื่อเต็ม', xml.replace(/<[^>]+>/g, '').includes(full.replace(/&/g, '&amp;')), d.suggestedFilename());
      }
      await pg.close();
    }
    ok(tag + ' · ไม่มี error', !errs.length, errs.join(' | ')); await ctx.close();
  }
  await br.close(); console.log(`${pass}/${pass + fail} ผ่าน`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
