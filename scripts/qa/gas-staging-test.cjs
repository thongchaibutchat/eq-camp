// ตรวจไฟล์ staging ในเครื่องจำลอง: รุ่น 18 ผ่านครบ · รุ่น 17 ต้องไม่ผ่านสองช่อง · ไม่รันบนไฟล์ที่มีข้อมูล · ไม่แตะ Drive
const fs = require('fs'), path = require('path'), { makeHub } = require('./gas-env.cjs'), { build } = require('../hub-staging.cjs');
let n = 0, fail = 0; const ok = (t, c, x = '') => { n++; console.log((c ? 'PASS ' : 'FAIL ') + t + (c ? '' : ' ' + x)); if (!c) fail++; };
const dir = path.join(__dirname, '../../docs/hub'), code = build('18');
ok('ไฟล์ในคู่มือตรงกับ body รุ่น 18', fs.readFileSync(dir + '/hub-v18-staging.gs', 'utf8') === code);
const log = console.log, run = (src, clean = true) => { let H = makeHub(src); if (clean) { H.NSR.deleteSheet(H.t1); H.NSR._sheets[0]._g.length = 0; }
  // เปิดฟังก์ชันตรวจผ่านช่อง setup และให้ผลลัพธ์มี getContent แบบ Apps Script
  H = makeHub(src.replace(/ContentService\.createTextOutput\(([^;]*?)\)\.setMimeType\(ContentService\.MimeType\.JSON\)/, '((s) => ({ s, getContent: () => s }))($1)').replace('function setup()', 'function setup0_()') + '\nvar SpreadsheetFlush_ = (SpreadsheetApp.flush = function () {});\nfunction setup() { return stagingCheck(); }', { from: H });
  console.log = () => {}; let r, err = ''; try { r = H.fn.setup(); } catch (x) { err = x.message; } console.log = log; return { H, r: r || [], err }; };
const a = run(code); ok('รุ่น 18 ผ่านครบ', /ผ่านครบ 10 /.test(a.r.at(-1) || ''), a.err + '\n' + a.r.join('\n'));
ok('ไม่สร้างสเปรดชีตเพิ่ม ไม่เหลือตัวตั้งเวลา', Object.keys(a.H.files).length === 1 && a.H.triggers.length === 0);
const a2 = (console.log = () => {}, a.H.fn.setup()); console.log = log; ok('รันซ้ำในไฟล์เดิมได้', /ผ่านครบ/.test(a2.at(-1)), a2.join('\n'));
const b = run(build('17')); ok('รุ่น 17 ไม่ผ่านเฉพาะสองช่องที่แก้', b.r.filter(x => x.startsWith('ไม่ผ่าน')).length === 2 && b.r.some(x => /^ไม่ผ่าน.*สูตร/.test(x)) && b.r.some(x => /^ไม่ผ่าน.*รหัสผิด/.test(x)), b.err + b.r.join('\n'));
ok('ไฟล์ที่มีข้อมูลอยู่แล้ว = หยุด', /มีข้อมูลอยู่แล้ว/.test(run(code, false).err));
ok('ใส่ค่าจริงแทนค่าสมมติ = หยุด', /ไม่ใช่ค่าสมมติ/.test(run(code.replace("const PAST_FOLDER = ''", "const PAST_FOLDER = 'X'")).err));
console.log(fail ? `${fail}/${n} FAIL` : `staging: all pass ${n}/${n}`); process.exit(fail ? 1 : 0);
