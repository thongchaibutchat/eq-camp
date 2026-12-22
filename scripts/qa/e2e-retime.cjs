// ปรับช่วงเวลาในกำหนดการเอง (22 ธ.ค. 2569): เวลาเริ่ม/จบ · ปุ่มด่วน · เลื่อนรายการถัดไปตาม · ไม่เลื่อน = เตือนทับ · เลื่อนทั้งวัน · คืนเวลาเดิม · โหลดหน้าใหม่ยังอยู่ — เดสก์ท็อป + iPhone
const { chromium, devices } = require('playwright');
const tm = s => (String(s).match(/(\d{1,2})[.:](\d{2})/g) || []).map(x => { const [h, m] = x.split(/[.:]/); return +h * 60 + +m; });
(async () => {
  const b = await chromium.launch(); const out = [];
  for (const [tag, opt] of [['desktop', { viewport: { width: 1360, height: 900 } }], ['mobile', devices['iPhone 13']]]) {
    const ctx = await b.newContext(opt); const pg = await ctx.newPage(); const errs = [];
    pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    const ok = (n, c, x = '') => out.push(`${tag} ${c ? 'PASS' : 'FAIL'} ${n}${c ? '' : ' :: ' + x}`);
    const URL = (process.env.URL || 'http://localhost:8765') + '/#/build';
    await pg.goto(URL); await pg.waitForTimeout(600);
    await pg.locator('textarea').first().fill('โรงเรียนสตรีวิทยา ม.2 จำนวน 80 คน ครู 6 คน ค่ายคณิตศาสตร์ 2 วัน 1 คืน วันที่ 12-13 ก.พ. 2570 ณ โรงแรมทดสอบ ราคา 3,990 บาท');
    await pg.getByRole('button', { name: /เริ่มงานใหม่/ }).first().click(); await pg.waitForTimeout(2500);
    for (let i = 0; i < 3; i++) { await pg.getByRole('button', { name: /^ถัดไป:/ }).click(); await pg.waitForTimeout(500); }
    const rows = async day => pg.locator(`[data-sched-day="${day}"] [data-row]`).evaluateAll(els => els.map(e => e.querySelector('span.font-semibold')?.textContent || ''));
    const r0 = await rows(1);
    const idx = r0.findIndex((t, i) => i >= 3 && tm(t).length > 1);
    const btns = pg.locator(`[data-sched-day="1"] [data-row] button[aria-label^="แก้ไขแถว"]`);
    await btns.nth(idx).click(); await pg.waitForTimeout(300);
    const st = await pg.getByLabel('เวลาเริ่ม').inputValue(), en = await pg.getByLabel('เวลาจบ').inputValue();
    ok('form shows start/end of row', tm(st.replace(':', '.'))[0] === tm(r0[idx])[0] && tm(en.replace(':', '.'))[0] === tm(r0[idx]).at(-1), `${st} ${en} vs ${r0[idx]}`);
    await pg.getByRole('button', { name: 'ยาวขึ้น 15' }).click(); await pg.getByRole('button', { name: 'ยาวขึ้น 15' }).click();
    const prevTxt = await pg.locator('body').innerText();
    ok('preview of ripple', /รายการจะช้าลง 30 นาที · เลิก/.test(prevTxt));
    await pg.getByRole('button', { name: 'บันทึก', exact: true }).click(); await pg.waitForTimeout(500);
    const r1 = await rows(1);
    ok('row is 30 min longer', tm(r1[idx]).at(-1) - tm(r0[idx]).at(-1) === 30, r1[idx]);
    const later = r0.map((t, i) => i > idx && tm(t).length ? tm(r1[i])[0] - tm(t)[0] : null).filter(x => x !== null);
    ok('all later rows +30', later.length > 0 && later.every(x => x === 30), JSON.stringify(later));
    ok('badge ปรับเวลา', /ปรับเวลา/.test(await pg.locator(`[data-sched-day="1"]`).innerText()));
    const pv = await pg.locator('.doc-preview').innerText();
    ok('preview doc uses new times', pv.includes(r1[idx].trim()) || pv.includes(r1[idx].replace(/\s*น\.\s*$/, '')), r1[idx]);
    // ไม่เลื่อนรายการถัดไป → เตือนทับก่อนบันทึก
    await btns.nth(idx).click(); await pg.waitForTimeout(300);
    await pg.getByRole('checkbox').first().uncheck(); await pg.getByRole('button', { name: 'ยาวขึ้น 15' }).click();
    ok('overlap hint when not rippling', /ทับรายการถัดไป/.test(await pg.locator('body').innerText()));
    await pg.getByRole('button', { name: 'ยกเลิก', exact: true }).click(); await pg.waitForTimeout(300);
    // เลื่อนทั้งวันที่ 2 ช้าลง 30
    const d2 = await rows(2);
    await pg.getByRole('button', { name: 'เลื่อนทั้งวันช้าลง 30 นาที' }).nth(1).click(); await pg.waitForTimeout(500);
    const d2b = await rows(2); const sh = d2.map((t, i) => tm(t).length ? tm(d2b[i])[0] - tm(t)[0] : null).filter(x => x !== null);
    ok('day 2 shifted +30', sh.length > 0 && sh.every(x => x === 30), JSON.stringify(sh));
    // โหลดหน้าใหม่ → ยังอยู่
    await pg.waitForTimeout(1200); await pg.reload(); await pg.waitForTimeout(1800);
    if (!(await pg.locator('[data-sched-day="1"]').count())) for (let i = 0; i < 3; i++) { await pg.getByRole('button', { name: /^ถัดไป:/ }).click(); await pg.waitForTimeout(400); }
    const r2 = await rows(1); ok('kept after reload', r2[idx] === r1[idx], `${r2[idx]} vs ${r1[idx]}`);
    // คืนเวลาเดิม
    await pg.getByRole('button', { name: 'คืนเวลาเดิมของวันนี้' }).first().click(); await pg.waitForTimeout(400);
    ok('reset day 1', (await rows(1))[idx] === r0[idx], (await rows(1))[idx]);
    ok('no overflow', await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    ok('no console errors', errs.length === 0, errs.join(' | ').slice(0, 300));
    await ctx.close();
  }
  await b.close(); console.log(out.join('\n')); const f = out.filter(x => / FAIL /.test(x)).length; console.log(f ? `${f} FAIL` : `ALL PASS ${out.length}`); process.exit(f ? 1 : 0);
})();
