// ตรวจเอกสารจริงทั้งชุด: 14 หลักสูตร × 7 ระยะเวลา × 4 เอกสาร จากบรีฟภาษาคน (เส้นทางเดียวกับที่ทีมใช้)
// รัน: node scripts/qa/run-ts.mjs scripts/qa/audit-matrix.ts  → /tmp/audit/*.docx + /tmp/audit/report.json
import JSZip from 'jszip';
import * as fs from 'fs';
import { packDocx, buildDoc, blankCamp, readBrief, buildSchedule, compose, check, photoIdsFor, COURSES, DocKind, staffText, templateFor } from '../../src/eqcamp-core';
import { PHOTO_FLAGS } from '../../src/photo-flags-data';

const OUT = '/tmp/audit'; fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const THEME: Record<string, string> = {
  'PL STM 0101': 'ค่าย STEM', 'PL LEA 0102': 'ค่ายผู้นำ', 'PL SEA 0103': 'ค่ายวิทยาศาสตร์ทางทะเล', 'PL ENG 0104': 'ค่ายภาษาอังกฤษ',
  'PL PRE 0105': 'ค่าย Pre-Genius', 'PL ENV 0106': 'ค่ายสิ่งแวดล้อม', 'PL MAT 0107': 'ค่ายคณิตศาสตร์', 'PL AST 0108': 'ค่ายดาราศาสตร์',
  'PL CHI 0109': 'ค่ายภาษาจีน', 'PL FOR 0110': 'ค่ายนิติวิทยาศาสตร์', 'PL COD 0111': 'ค่ายหุ่นยนต์และโค้ดดิ้ง', 'PL GEO 0112': 'ค่ายธรณีวิทยา',
  'PL ITD 0113': 'ค่ายเทคโนโลยีสารสนเทศ', 'PL TI 0116': 'ค่ายโดรน',
};
const DUR: [string, string, number, number][] = [
  ['half', 'ครึ่งวัน', 1, 0], ['day1', '1 วัน', 1, 0], ['day2', '2 วัน (ไป-กลับ)', 2, 0], ['day3', '3 วัน ไป-กลับ', 3, 0],
  ['o21', '2 วัน 1 คืน', 2, 1], ['o32', '3 วัน 2 คืน', 3, 2], ['o43', '4 วัน 3 คืน', 4, 3],
];
const SCHOOL = 'โรงเรียนตรวจระบบวิทยาคม';
const kinds: DocKind[] = ['program', 'quotation', 'booking', 'runsheet'];
const textOf = async (u8: Uint8Array) => {
  const z = await JSZip.loadAsync(u8); const x = await z.file('word/document.xml')!.async('string');
  return x.split(/<\/w:p>/).map(p => (p.match(/<w:t[^>]*>([^<]*)<\/w:t>|<w:tab\/>/g) || []).map(t => t === '<w:tab/>' ? '\t' : t.replace(/<[^>]+>/g, '')).join('')).join('\n')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
};
const NIGHT = /เช็คอิน|อาหารเย็น|พักผ่อนฝันดี|อาหารเช้า|ภาคค่ำ|Sweet dream|Check.?in|Dinner|Breakfast/i;
const LOGI = /อาหาร|Lunch|Dinner|Breakfast|Break|ลงทะเบียน|เดินทาง|เช็ค|พักผ่อน|ว่าง|Registration|ล้างหน้า|ทำธุระ|Check|Sweet|อาบน้ำ|ห้องพัก/i;
const issues: { id: string; sev: 'BUG' | 'WARN'; msg: string }[] = [];
const add = (id: string, sev: 'BUG' | 'WARN', msg: string) => issues.push({ id, sev, msg });

(async () => {
  for (const co of COURSES) for (const [dk, dtxt, days, nights] of DUR) {
    const id = `${co.code.replace(/\s+/g, '_')}__${dk}`;
    const over = nights > 0;
    const brief = `${SCHOOL} จังหวัดขอนแก่น นักเรียน ม.2 จำนวน 85 คน ครู 6 คน ${THEME[co.code]} ${dtxt} วันที่ 12 – ${11 + days} กุมภาพันธ์ 2570` +
      (over ? ' ณ Kasalong Resort and Spa' : ' จัดที่โรงเรียน') + ' ราคาปกติ 4,500 บาท ลดเหลือ 3,900 บาท';
    const r = readBrief(brief, blankCamp());
    const c = r.camp;
    // 1) อ่านบรีฟถูกไหม
    if (c.courseCode !== co.code) add(id, 'BUG', `อ่านหลักสูตรผิด: ได้ ${c.courseCode || '-'} (บรีฟ "${THEME[co.code]}")`);
    if (c.days !== days || c.nights !== nights) add(id, 'BUG', `อ่านระยะเวลาผิด: ได้ ${c.days} วัน ${c.nights} คืน (${c.durationMode})`);
    if (dk === 'half' && c.durationMode !== 'half') add(id, 'BUG', `ครึ่งวันอ่านเป็น ${c.durationMode}`);
    if (c.students !== 85 || c.specialPrice !== 3900 || c.normalPrice !== 4500) add(id, 'BUG', `อ่านคน/ราคาผิด: ${c.students} คน ${c.normalPrice}/${c.specialPrice}`);
    if (c.school !== SCHOOL) add(id, 'BUG', `อ่านโรงเรียนผิด: "${c.school}"`);
    c.courseCode = co.code; c.days = days; c.nights = nights; c.durationMode = dk === 'half' ? 'half' : over ? 'overnight' : 'day';
    let plan, k;
    try { plan = buildSchedule(c); k = compose(c, plan); } catch (e: any) { add(id, 'BUG', 'throw ' + e.message); continue; }
    const tp = templateFor(c);
    // 2) กำหนดการ
    if (plan.days.length !== days) add(id, 'BUG', `กำหนดการมี ${plan.days.length} วัน (ควร ${days})`);
    plan.days.forEach((d, i) => { if (!d.items.length) add(id, 'BUG', `วันที่ ${i + 1} ว่าง`); });
    const rows = plan.days.flatMap((d, i) => d.items.map(r => ({ ...r, day: i + 1 })));
    if (!over) rows.filter(r => NIGHT.test(r.title)).forEach(r => add(id, 'BUG', `ไป-กลับมีรายการค้างคืน: วันที่ ${r.day} "${r.title}"`));
    const cont = rows.filter(r => /ต่อยอด/.test(r.title)).length; if (cont) add(id, 'WARN', `มีช่วง "(ต่อยอด)" ${cont} ช่วง (กิจกรรมในคลังไม่พอ)`);
    const acts = rows.filter(r => !/(Part|EP)\.?\s*[2-9]|#\s*[2-9]\b|ต่อยอด/i.test(r.title + ' ' + (r.sub || []).join(' '))).filter(r => !LOGI.test(r.title) && !/สรุป|AAR|พิธี|ปฐมนิเทศ|ชี้แจง|ทบทวน/.test(r.title)).map(r => (r.title + ((r.sub && /Mission/.test(r.title)) ? ' ' + r.sub[0] : '')).replace(/\s*\(ต่อยอด\)|\s*#?\s*\d+$|Part\.?\s*\d|\s+/gi, ''));
    const dup = [...new Set(acts.filter((a, i) => acts.indexOf(a) !== i))]; if (dup.length) add(id, 'WARN', `กิจกรรมซ้ำในกำหนดการ: ${dup.slice(0, 4).join(' | ')}`);
    // เวลาย้อน/ซ้อน
    const hm = (s: string) => { const m = String(s).match(/(\d{1,2})[.:](\d{2})/); return m ? +m[1] * 60 + +m[2] : NaN; };
    plan.days.forEach((d, i) => { let last = -1; for (const r of d.items) { const t = hm(r.time); if (!isNaN(t)) { if (t < last) add(id, 'BUG', `เวลาย้อน วันที่ ${i + 1} "${r.time} ${r.title}"`); last = t; } } });
    // 3) งบ: มื้อในงบ = มื้อในกำหนดการ
    if (k.budget.length < 3) add(id, 'BUG', `งบมีแค่ ${k.budget.length} บรรทัด`);
    const meals = rows.filter(r => /^อาหาร(เช้า|กลางวัน|เย็น)|Have (Breakfast|Lunch|Dinner)|Time for (Breakfast|Lunch|Dinner)/i.test(r.title)).length;
    const bm = k.budget.join(' ').match(/ค่าอาหาร\s*(\d+)\s*มื้อ/); const bMeals = bm ? +bm[1] : 0;
    if (meals && bMeals !== meals) add(id, 'BUG', `งบเขียนค่าอาหาร ${bMeals} มื้อ แต่กำหนดการมี ${meals} มื้อ`);
    if (over && !k.budget.some(b => new RegExp(`ที่พัก\\s*${nights}\\s*คืน`).test(b))) add(id, 'BUG', `งบไม่มี "ที่พัก ${nights} คืน": ${k.budget.join(' / ').slice(0, 120)}`);
    if (!over && k.budget.some(b => /ที่พัก/.test(b))) add(id, 'BUG', 'ไป-กลับแต่งบมีค่าที่พัก');
    // 4) check() ข้อผิดจริง
    check(c, plan).filter(x => !x.ok && !x.soft).concat(check(c, plan).filter(x => x.soft && /ที่พัก|ค่าอาหาร|อ่านรายการงบ/.test(x.msg)).map(x => ({ ...x, msg: "SOFT " + x.msg }))).forEach(x => add(id, 'BUG', 'หน้าตรวจ: ' + x.msg));
    // 5) ภาพ
    const ph = photoIdsFor(c); if (ph.length < 6) add(id, 'WARN', `ภาพกิจกรรม ${ph.length} รูป (<6)`);
    ph.filter(p => PHOTO_FLAGS[p] && PHOTO_FLAGS[p].kind !== 'site').forEach(p => add(id, 'BUG', 'ภาพสต็อก/ลายน้ำหลุดเข้าเอกสาร ' + p));
    // 6) เอกสาร 4 ชนิด
    for (const kind of kinds) {
      let txt = '';
      try { const u8 = await packDocx(buildDoc(kind, c, plan, k)); fs.writeFileSync(`${OUT}/${id}__${kind}.docx`, u8); txt = await textOf(u8); }
      catch (e: any) { add(id, 'BUG', `${kind} throw ${e.message}`); continue; }
      const tag = `${kind}: `;
      for (const bad of ['NaN', 'undefined', '[object', 'null', '{S}', '{V}', '{P}', '{Y}', '⟦', '⟧', 'Infinity']) if (txt.includes(bad)) add(id, 'BUG', tag + 'มีข้อความค้าง ' + bad);
      if (kind !== 'runsheet' && /ต้นทุน|กำไร|margin|NSR/i.test(txt)) add(id, 'BUG', tag + 'ต้นทุน/กำไรหลุดเอกสารลูกค้า');
      if (kind === 'booking' && /3,900|4,500/.test(txt)) add(id, 'BUG', tag + 'หนังสือโรงแรมมีราคาขาย');
      if (!txt.includes(SCHOOL)) add(id, 'BUG', tag + 'ไม่มีชื่อโรงเรียน');
      const others = [...new Set((txt.match(/โรงเรียน[ก-๙A-Za-z]{3,}/g) || []).filter(s => !s.startsWith(SCHOOL) && !/โรงเรียนตรวจ/.test(s)))];
      if (others.length) add(id, 'WARN', tag + 'ชื่อโรงเรียนอื่นในเอกสาร: ' + others.slice(0, 3).join(', '));
      if (kind === 'quotation' && !/331,500/.test(txt)) add(id, 'BUG', tag + 'ยอดรวมไม่ใช่ 85×3,900 = 331,500');
      if (kind === 'program') {
        if (!over && /ครูผู้ควบคุม|ครู\s*6/.test(txt)) add(id, 'BUG', tag + 'Day Camp มีบรรทัดครู');
        if (!txt.includes('หมายเหตุ')) add(id, 'BUG', tag + 'ไม่มีหมายเหตุกำหนดการ');
        if (!/รายละเอียดงบประมาณ/.test(txt)) add(id, 'BUG', tag + 'ไม่มีหัวข้องบ');
        const cover = txt.split(/\nกำหนดการ/)[0];
        cover.split('\n').filter(l => /^\s*\d+\.\s*กิจกรรม|^\s*\d+\.\s*\S/.test(l));
        if (txt.includes(staffText(85)) === false && !/ทีมงาน|วิทยากร/.test(txt)) add(id, 'WARN', tag + 'ไม่พบจำนวนวิทยากร');
      }
    }
    fs.writeFileSync(`${OUT}/${id}.meta.json`, JSON.stringify({ brief, tpl: tp ? tp.tpl.id : 'engine', exact: !!(tp && (tp as any).exact), budget: k.budget, cover: k.cover?.length }, null, 1));
  }
  fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(issues, null, 1));
  const by = (s: string) => issues.filter(i => i.sev === s);
  console.log('BUG', by('BUG').length, 'WARN', by('WARN').length);
  const grp = new Map<string, string[]>(); for (const i of issues) { const key = i.sev + ' ' + i.msg.replace(/PL_\w+|\d+/g, '#').slice(0, 70); grp.set(key, [...(grp.get(key) || []), i.id]); }
  [...grp.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).forEach(([k2, ids]) => console.log(`${ids.length}× ${k2}  ← ${ids.slice(0, 4).join(', ')}`));
})();
