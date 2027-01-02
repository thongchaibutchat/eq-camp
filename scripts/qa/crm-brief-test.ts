// บรีฟที่ปุ่ม "คัดลอกบรีฟ" ใน CRM ส่งมา: ชื่อโรงเรียนต้องครบทั้งบรรทัด · บรีฟเขียนอิสระต้องตัดชื่อเหมือนเดิม
// รัน: node scripts/qa/run-ts.mjs scripts/qa/crm-brief-test.ts
import { readBrief, blankCamp } from '../../src/eqcamp-core';
let pass = 0, fail = 0;
const eq = (name: string, got: unknown, want: unknown) => { if (got === want) pass++; else { fail++; console.log('FAIL', name, '| got', got, '| want', want); } };
const crm = (school: string, prov: string, course: string, len: string) => readBrief(`${school}\nจังหวัด${prov}\nหลักสูตร ${course}\nจำนวน 80 คน\nวันที่ 20 มกราคม 2570\nระยะเวลา ${len}`, blankCamp()).camp;
for (const [s, p] of [['โรงเรียนนครขอนแก่น', 'ขอนแก่น'], ['โรงเรียนบ้านค่าย', 'ระยอง'], ['โรงเรียนราชวินิต มัธยม', 'กรุงเทพมหานคร'], ['โรงเรียนปัญญาวรคุณ', 'กรุงเทพมหานคร'], ['โรงเรียนพิริยาลัยจังหวัดแพร่', 'แพร่'], ['โรงเรียนชลบุรี"สุขบท"', 'ชลบุรี'], ['โรงเรียนสตรีวิทยา', 'กรุงเทพมหานคร']] as const) {
  const c = crm(s, p, 'ค่าย STEM', '2 วัน 1 คืน');
  eq('CRM ' + s, c.school, s); eq('CRM จังหวัด ' + s, c.province, p); eq('CRM นักเรียน ' + s, c.students, 80); eq('CRM หลักสูตร ' + s, c.courseCode, 'PL STM 0101'); eq('CRM คืน ' + s, c.nights, 1);
}
eq('ไป-กลับ 2 วัน', crm('โรงเรียนทดสอบ', 'ตรัง', 'ค่ายคณิตศาสตร์', '2 วัน (ไป-กลับ)').durationMode, 'day');
const free = (t: string) => readBrief(t, blankCamp()).camp.school;
eq('อิสระ ต้องการ', free('โรงเรียนสตรีวิทยาต้องการจัดค่าย STEM นักเรียน 80 คน'), 'โรงเรียนสตรีวิทยา');
eq('อิสระ ขอ', free('โรงเรียนสตรีวิทยาขอใบเสนอราคาค่าย STEM'), 'โรงเรียนสตรีวิทยา');
eq('อิสระ ค่าย', free('โรงเรียนสตรีวิทยา ค่าย STEM 2 วัน 1 คืน'), 'โรงเรียนสตรีวิทยา');
eq('อิสระ ณ', free('โรงเรียนสตรีวิทยา ณ พัทยา 80 คน'), 'โรงเรียนสตรีวิทยา');
eq('อิสระ ขอนแก่น', free('โรงเรียนนครขอนแก่น ม.2 จำนวน 80 คน'), 'โรงเรียนนครขอนแก่น');
eq('อิสระ คุณ', free('โรงเรียนปัญญาวรคุณ ม.2 จำนวน 80 คน'), 'โรงเรียนปัญญาวรคุณ');
console.log(`crm-brief: ${pass} pass, ${fail} fail`); if (fail) process.exit(1);
