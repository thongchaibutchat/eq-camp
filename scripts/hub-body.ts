// ส่วนโค้ดของศูนย์กลางทีม "ตั้งแต่บรรทัด const VERSION ลงไป" → ไฟล์สำหรับวางแทนของเดิมใน Apps Script
// บรรทัดเหนือ const VERSION (รหัสทีม/รหัสเจ้าของ/สมาชิก/บัญชี/โฟลเดอร์) อยู่ในสคริปต์ของเจ้าของเท่านั้น ไม่ถูกแตะและไม่อยู่ในไฟล์นี้
// รัน: node scripts/qa/run-ts.mjs scripts/hub-body.ts [ไฟล์ออก]   (ไม่ใส่ = docs/hub/hub-v<รุ่น>-body.gs)
import fs from 'fs'; import crypto from 'crypto';
(globalThis as any).localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { hubAppsScript } = await import('../web/hub');
const cut = (code: string) => { const i = code.indexOf('\nconst VERSION = '); if (i < 0) throw new Error('ไม่พบ const VERSION'); return code.slice(i + 1).trimEnd() + '\n'; };
const body = cut(hubAppsScript('', ''));
// ค่าเฉพาะของเจ้าของต้องอยู่เหนือเส้นตัดทั้งหมด: เปลี่ยนค่าทุกตัวแล้วส่วนล่างต้องเหมือนเดิม
const other = cut(hubAppsScript('eq-PROBE', 'SHEETPROBE', { owner: 'OWNPROBE', seed: [{ id: 'p', nick: 'p', email: 'p@test.local' }], config: { sme: { url: 'https://probe.test.local/' } }, pastFolder: 'FOLDERPROBE' }));
if (body !== other) throw new Error('มีค่าเฉพาะของเจ้าของอยู่ใต้ const VERSION — ห้ามส่งออก');
new Function(body);   // ไวยากรณ์ผ่าน
const v = body.match(/^const VERSION = (\d+);/)![1], out = process.argv[2] || `docs/hub/hub-v${v}-body.gs`;
fs.mkdirSync(out.replace(/\/[^/]*$/, '') || '.', { recursive: true }); fs.writeFileSync(out, body);
console.log(`${out} รุ่น ${v} · ${body.split('\n').length - 1} บรรทัด · SHA-256 ${crypto.createHash('sha256').update(body).digest('hex')}`);
process.exit(0);
