// Fuzz the core with random briefs + junk camp values (as typed by people / imported JSON).
// รัน: node scripts/qa/run-ts.mjs scripts/qa/fuzz-core.ts [N] [seed]
import JSZip from 'jszip';
import { packDocx, buildDoc, blankCamp, readBrief, buildSchedule, compose, check, migrateCamp, COURSES, TEMPLATES, DocKind } from '../../src/eqcamp-core';
const N = Number(process.argv[2] || 2000); let seed = Number(process.argv[3] || 1);
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)];
const SCH = ['โรงเรียนบดินทรเดชา (สิงห์ สิงหเสนี) ๔', 'โรงเรียนอำนาจเจริญ', 'โรงเรียน', 'รร.ชุมแสงชนูทิศ', 'โรงเรียนสาธิต"มศว"', ''];
const DUR = ['ครึ่งวัน', '1 วัน', '2 วัน', '3 วัน', '2 วัน 1 คืน', '3 วัน 2 คืน', '4 วัน 3 คืน', 'ไป-กลับ', 'ค้างคืน', '0 วัน', '9 วัน 8 คืน', ''];
const SUBJ = ['STEM', 'หุ่นยนต์ Robotics', 'ภาษาอังกฤษ', 'ภาษาจีน', 'คณิตศาสตร์', 'ดาราศาสตร์', 'นิติวิทยาศาสตร์', 'ทะเล', 'ภูมิศาสตร์', 'Coding', 'ผู้นำ', 'ไม่รู้หลักสูตร', ''];
const NUM = ['120', '๑๒๐', '1,200', '0', '-5', '99999', 'สามสิบ', '45.5', '', '1e3'];
const DATE = ['วันที่ 14-16 มกราคม 2570', '3 ธ.ค. 69', '31 กุมภาพันธ์ 2570', '29 ก.พ. 2571', 'วันที่ 1 ม.ค.', '20/12/2026', ''];
const PRICE = ['ราคาปกติ 6,290 ลดเหลือ 5,290 บาท', 'ท่านละ 3500 บาท', 'ราคา ๒,๙๐๐ บาท', 'ราคาปกติ 100 ลดเหลือ 900', 'ราคา 0 บาท', ''];
const VEN = ['ณ กาสะรอง รีสอร์ท', 'พักที่ Kasalong Resort and Spa', 'ที่โรงเรียน', 'ณ พัทยา', 'เขาใหญ่', 'โรงแรม<script>alert(1)</script>', ''];
const EXTRA = ['เสริมภาษาอังกฤษ', 'พ่วงจีนและคณิต', 'วันแรก อังกฤษ วันที่ 2 ทะเล', 'ปาร์ตี้ธีม Netflix', 'ครูผู้ควบคุม 8 คน', 'ม.4-6', '\u0000\u0007', '🙂🚀', ''];
const KINDS: DocKind[] = ['program', 'quotation', 'booking', 'runsheet'] as any;
const issues: Record<string, string[]> = {};
const bad = (k: string, ex: string) => { (issues[k] = issues[k] || []).length < 3 && issues[k].push(ex); (issues[k] as any).n = ((issues[k] as any).n || 0) + 1; };
const toMin = (t: string) => { const m = /(\d{1,2})[.:](\d{2})/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };
let done = 0;
for (let i = 0; i < N; i++) {
  const parts = [pick(SCH), 'จำนวน', pick(NUM), 'คน', pick(['ค่าย ', 'อยากจัดค่าย ']) + pick(SUBJ), pick(DUR), pick(DATE), pick(VEN), pick(PRICE), pick(EXTRA), pick(EXTRA)];
  const brief = parts.filter(() => rnd() > 0.1).join(pick([' ', '\n', '  ', ', ']));
  let tag = `#${i} ${brief.slice(0, 90).replace(/\n/g, ' / ')}`;
  let c: any;
  try { c = readBrief(brief, blankCamp()).camp; } catch (e: any) { bad('readBrief throws', tag + ' :: ' + e.message); continue; }
  // junk a few fields like an imported/edited job would
  if (rnd() < 0.3) { const j = JSON.parse(JSON.stringify(c)); const f = pick(['students', 'teachers', 'days', 'nights', 'startTime', 'travelHours', 'priceNormal', 'priceSpecial', 'courseCode', 'durationMode', 'templateId']);
    j[f] = pick([null, '', 'abc', -3, 0, 99, '25:99', 'PL XXX 9999', 'overnight', 'half', undefined] as any); tag += ` [${f}=${JSON.stringify(j[f])}]`; try { c = migrateCamp(j); } catch (e: any) { bad('migrateCamp throws', tag + ` ${f}=` + j[f] + ' :: ' + e.message); continue; } }
  if (rnd() < 0.25) { const j = JSON.parse(JSON.stringify(c)); const f = pick(['rowEdits', 'dayExtends', 'rowAdds', 'retimes', 'addons', 'dayCourses', 'picks', 'budgetItems', 'actsOverride', 'dayOrders', 'quoteCustomer', 'coreSlotIds', 'activityIds']);
    j[f] = pick([[{}], [null], [{ day: 'x', end: '25.99', from: 5, keys: 'a' }], 'oops', 7, [{ code: 'PL XXX 1', day: 99, time: 'ab', title: '' }], [{ day: 1, end: '18.00' }], [{ day: 2, time: '13.00', title: 'กิจกรรมทดสอบ' }], ['PL ENG 0104', 'zzz'], [{ id: 'nope', at: '9|x' }, { name: 'ฐานใหม่', min: -5 }], [{ day: 1, key: 'x', ds: 30, de: 9e9 }, { day: 1, key: 'ออกเดินทาง', ds: -600, de: 900, ripple: 'no' }]] as any);
    tag += ` [${f}=${JSON.stringify(j[f]).slice(0, 60)}]`; try { c = migrateCamp(j); } catch (e: any) { bad('migrateCamp throws', tag + ' :: ' + e.message); continue; } }
  if (rnd() < 0.2 && TEMPLATES.length) { c.templateId = pick(TEMPLATES).id; tag += ' tpl=' + c.templateId; }
  tag += ` {${c.durationMode} d${c.days} n${c.nights} s${c.students}}`;
  let plan: any, k: any;
  try { plan = buildSchedule(c); k = compose(c, plan); check(c, plan); } catch (e: any) { bad('schedule/compose throws', tag + ' :: ' + String(e.stack || e).slice(0, 200)); continue; }
  for (const d of plan.days || []) {
    let prev = -1; for (const r of d.rows || []) { const t = toMin(r.time); if (t !== null) { if (t < prev - 1) { bad('time goes backwards', tag + ` day${d.day} ${r.time} ${r.title}`); break; } prev = t; } if (!r.title || /undefined|NaN|\[object|null/.test(String(r.title) + String(r.time || ''))) bad('bad row text', tag + ' ' + JSON.stringify(r).slice(0, 120)); }
    if (c.durationMode !== 'overnight' && (d.items || []).some((r: any) => /เช็คอิน|อาหารเย็น|ฝันดี|Sweet dream/i.test(r.title))) bad('night rows in non-overnight', tag + ' ' + c.durationMode);
  }
  if (!plan.days?.length || plan.days.some((d: any) => !d.items?.length)) bad('empty day', tag);
  for (const kind of KINDS) {
    try {
      const doc = buildDoc(kind, c, plan, k);
      if (rnd() < 0.15) { const buf: any = await packDocx(doc); const zip = await JSZip.loadAsync(buf); const xml = await zip.file('word/document.xml')!.async('string');
        const text = xml.replace(/<[^>]+>/g, ' ');
        if (/\bNaN\b|undefined|\[object|\{S\}|\{V\}|\{P\}|\{Y\}|⟦|⟧/.test(text)) bad('junk text in ' + kind, tag + ' :: ' + (text.match(/.{0,40}(NaN|undefined|\[object|\{[SVPY]\}|⟦|⟧).{0,40}/) || [''])[0]);
        if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(xml)) bad('control chars in xml ' + kind, tag);
        if (kind !== 'runsheet' && /ต้นทุน|กำไร|เช็คลิสต์อุปกรณ์กิจกรรม/.test(text)) bad('internal data leaked in ' + kind, tag);
      }
    } catch (e: any) { bad('buildDoc throws ' + kind, tag + ' :: ' + String(e.stack || e).slice(0, 200)); }
  }
  done++;
}
console.log(JSON.stringify({ runs: N, completed: done, issues: Object.fromEntries(Object.entries(issues).map(([k, v]) => [k, { n: (v as any).n, ex: v }])) }, null, 1));
