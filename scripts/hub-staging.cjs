// สร้างไฟล์ตรวจศูนย์กลางในโปรเจกต์ Apps Script แยก (ไม่ต่อของจริง) → docs/hub/hub-v<รุ่น>-staging.gs
// = ค่าสมมติ + ไฟล์ body รุ่นนั้นทุกตัวอักษร + ฟังก์ชัน stagingCheck ที่รันจากตัวแก้ไข ไม่ต้องทำให้ใช้งานได้ (ไม่มี URL)
// รัน: node scripts/hub-staging.cjs [รุ่น=18] [ไฟล์ออก]
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '../docs/hub');
const HEAD = `// ไฟล์ตรวจเท่านั้น · วางในสเปรดชีตเปล่าไฟล์ใหม่ · ห้ามวางในโปรเจกต์ศูนย์กลางจริง และห้ามกดทำให้ใช้งานได้
// ค่าทั้งหมดเป็นค่าสมมติ ไม่มีรหัส ชีต หรือโฟลเดอร์ของจริง
const TEAM_KEY = 'eq-staging-only';
const NSR_ID = '';
const OWNER_CODE = 'staging-owner-only';
const MEMBERS_SEED = [{"id":"a","nick":"ทดสอบเอ","email":"a@test.local","role":"admin"},{"id":"b","nick":"ทดสอบบี","email":"b@test.local","role":"member"}];
const CONFIG_SEED = {};
const PAST_FOLDER = '';
`;
const CHECK = `
// ── ส่วนตรวจ (ไม่มีในไฟล์ติดตั้งจริง) ──
function stagingCheck() {
  var WANT = __V__, ss = SpreadsheetApp.getActiveSpreadsheet(), P = PropertiesService.getScriptProperties(), out = [], bad = 0;
  if (NSR_ID || PAST_FOLDER || TEAM_KEY !== 'eq-staging-only') throw new Error('หยุด: ไม่ใช่ค่าสมมติ ห้ามรันในโปรเจกต์จริง');
  if (!ss) throw new Error('หยุด: ต้องเปิดจากสเปรดชีตเปล่า เมนู ส่วนขยาย → Apps Script');
  if (P.getProperty('STAGING') !== ss.getId()) {
    if (P.getProperty('HUB_ID') || ss.getSheets().some(function (s) { return s.getLastRow() > 0; })) throw new Error('หยุด: สเปรดชีตนี้มีข้อมูลอยู่แล้ว ให้ใช้ไฟล์เปล่าไฟล์ใหม่');
    P.setProperty('STAGING', ss.getId()); P.setProperty('HUB_ID', ss.getId());   // ข้อมูลกลางลงไฟล์เดียวกันนี้ ไม่สร้างไฟล์เพิ่ม
  }
  var ok = function (t, c, x) { if (!c) bad++; out.push((c ? 'ผ่าน  ' : 'ไม่ผ่าน  ') + t + (c ? '' : '  → ' + String(x === undefined ? '' : x).slice(0, 300))); };
  var call = function (key, dev, op, b) { var q = b || {}; q.op = op; q.key = key; q.dev = q.dev || dev; q.dl = 'staging'; return JSON.parse(doPost({ postData: { contents: JSON.stringify(q) } }).getContent()); };
  var tag = Utilities.getUuid().slice(0, 6), js = function (x) { return JSON.stringify(x); };
  try {
    ok('แสดงรุ่น ' + WANT, JSON.parse(doGet().getContent()).version === WANT, doGet().getContent());
    var ak = call(TEAM_KEY, 'd-shared', 'admin.claim', { owner: OWNER_CODE }).key; ok('รับสิทธิ์แอดมิน', !!ak);
    var mk = call(ak, 'd-a', 'members.key', { id: 'b' }).key, r = call(mk, 'd-b', 'rev'); ok('ลิงก์ส่วนตัวรู้ชื่อคน', r.ok && r.me.nick === 'ทดสอบบี', js(r));
    ok('สมาชิกทำงานของแอดมินไม่ได้', call(mk, 'd-b', 'members.list').error === 'forbidden');
    var id = 'S' + tag, job = function (i, n, done) { return { id: i, name: 'งานสมมติ', school: 'โรงเรียนสมมติ', snap: { n: n }, done: done }; };
    var p1 = call(mk, 'd-b', 'job.put', { job: job(id, 1, false) }), p2 = call(mk, 'd-b', 'job.put', { job: job(id, 2, true) }), g = call(ak, 'd-a', 'job.get', { id: id });
    ok('บันทึกงาน แก้ แล้วอ่านจากอีกเครื่องได้ค่าล่าสุด', p1.ok && p2.ok && g.ok && g.job.snap.n === 2, js([p1, p2, g]));
    var vs = call(ak, 'd-a', 'job.versions', { id: id }).versions || []; ok('มีฉบับเดิมให้กู้', vs.length >= 1, js(vs));
    var t = 'สมมติ@' + tag, c = call(mk, 'd-b', 'nsr.create', { title: t, rows: [['ชื่อ', 5], ['=SUM(B1:B1)', '']] }), e = call(mk, 'd-b', 'nsr.edit', { title: t, edits: [{ r: 1, c: 2, v: 7, was: '5' }] });
    ok('สร้างและแก้แท็บ NSR', c.ok && e.ok && Number(ss.getSheetByName(t).getRange(1, 2).getValue()) === 7, js([c, e]));
    var odd = '=1+' + Math.floor(Math.random() * 1e6), s1 = call(TEAM_KEY, '=1+1', 'job.put', { by: '=3+3', job: job(odd, 1, true) }), s2 = call(TEAM_KEY, '=1+1', 'job.put', { by: '=3+3', job: job(odd, 2, true) });
    SpreadsheetApp.flush();
    var f = ss.getSheets().filter(function (s) { return s.getName().indexOf('สมมติ@') !== 0 && s.getLastRow() > 0 && s.getDataRange().getFormulas().some(function (w) { return w.some(String); }); }).map(function (s) { return s.getName(); });
    ok('ข้อความที่ขึ้นต้นด้วย = ไม่กลายเป็นสูตรในแท็บข้อมูลกลาง', s1.ok && s2.ok && !f.length, js([s1, s2, f]));
    var au = ss.getSheetByName('Audit'), n0 = au ? au.getLastRow() : 0;
    for (var i = 0; i < 40; i++) call('eq-wrong-' + tag + i, 'x-' + tag + i, 'rev');
    var n1 = ss.getSheetByName('Audit').getLastRow(); ok('คำขอรหัสผิด 40 ครั้ง เพิ่มประวัติไม่เกิน 20 แถว (' + (n1 - n0) + ')', n1 - n0 <= 20);
    warmCache(); ok('ตัวอุ่นแคชรันได้', true);
  } catch (x) { ok('รันจนจบ', false, x && x.message); }
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });   // เฉพาะตัวตั้งเวลาของโปรเจกต์ตรวจนี้
  P.setProperty('warm', '');
  out.push(bad ? 'สรุป: ไม่ผ่าน ' + bad + ' ข้อ ห้ามติดตั้ง' : 'สรุป: ผ่านครบ ' + out.length + ' ข้อ'); console.log(out.join('\\n')); return out;
}
`;
const build = v => HEAD + fs.readFileSync(`${dir}/hub-v${v}-body.gs`, 'utf8') + CHECK.replace('__V__', v);
module.exports = { build };
if (require.main === module) { const v = process.argv[2] || '18', out = process.argv[3] || `${dir}/hub-v${v}-staging.gs`, s = build(v); fs.writeFileSync(out, s);
  console.log(path.relative(process.cwd(), out), s.split('\n').length - 1, 'บรรทัด · SHA-256', require('crypto').createHash('sha256').update(s).digest('hex')); }
