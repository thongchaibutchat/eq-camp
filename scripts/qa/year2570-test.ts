// รหัสเอกสาร: ปีท้ายรหัส = ปี พ.ศ. ที่ออกเอกสาร (เวลาไทย)
import { docCodeFor, thaiYearNow } from '../../src/eqcamp-core';
const t = (n: string, c: boolean) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) process.exitCode = 1; };
t('2026-12-31 23:00 ไทย = 2569', docCodeFor('PL STM 0101', new Date('2026-12-31T16:00:00Z')) === 'PL STM 0101/2569');
t('2027-01-01 00:30 ไทย = 2570', docCodeFor('PL STM 0101', new Date('2026-12-31T17:30:00Z')) === 'PL STM 0101/2570');
t('now', thaiYearNow() >= 2569);
// ชื่อค่ายในงานปี 2570: "…และสเต็มศึกษา (STEM Camp 2027)" ต้องเป็น STM ไม่ใช่ Pre-genius (กฎ คณิต+วิทย)
import { detectCourse } from '../../src/eqcamp-core';
const dc = (s: string) => detectCourse(s)?.code;
t('สเต็มศึกษา STEM Camp → STM', dc('ค่ายบูรณาการวิทยาศาสตร์ คณิตศาสตร์ และสเต็มศึกษา STEM Camp 2027') === 'PL STM 0101');
t('คณิต วิทย STEAM Camp → STM', dc('ค่ายบูรณาการวิชาการคณิตศาสตร์ วิทยาศาสตร์” STEAM Camp') === 'PL STM 0101');
t('Pre-genius ยังเป็น PRE', dc('ค่ายบูรณาการวิชาการวิทยาศาสตร์ คณิตศาสตร์และภาษาอังกฤษ (Pre-Genius & Camp 2027)') === 'PL PRE 0105' && dc('Pre-Genius STEM Camp') === 'PL PRE 0105');
t('ทะเลยังเป็น SEA', dc('ค่ายบูรณาการวิชาการวิทยาศาสตร์และสิ่งแวดล้อมทางทะเล STEM') === 'PL SEA 0103');
t('คณิตล้วน = MAT', dc('ค่ายคณิตศาสตร์') === 'PL MAT 0107');
// งานเก่า: ปีตามโฟลเดอร์ปีใน Drive ก่อน ไม่งั้นจากวันที่หน้าชื่อโฟลเดอร์
import { classifyPast } from '../../src/past-import';
t('ปีจากโฟลเดอร์', classifyPast({ id: 'a', name: '690108 ค่ายทะเล โรงเรียนก', files: [], year: '2570' }).year === '2570');
t('ปีจากวันที่ชื่อโฟลเดอร์', classifyPast({ id: 'b', name: '700115 STEM Camp 2027 โรงเรียนข', files: [] }).year === '2570' && classifyPast({ id: 'c', name: 'ไม่มีวันที่', files: [] }).year === '');
// แถวที่สแกนก่อนรุ่น 16 (ยังไม่มีปี) ได้ปีจากโฟลเดอร์ปีที่อยู่ — ชื่อโฟลเดอร์ไม่มีวันที่ก็ไม่ตกเป็น "ไม่ระบุปี"
(globalThis as any).localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { withRootYears } = await import('../../web/past-data');
const wr = withRootYears([{ id: 'x', name: 'งานไม่มีวันที่', files: [], root: 'R69' }, { id: 'y', name: 'z', files: [], root: 'R70', year: '2570' }, { id: 'w', name: 'q', files: [], root: 'ไม่รู้จัก' }],
  [{ id: 'R69', name: '2569', year: '2569', how: 'base', n: 1 }, { id: 'R70', name: '2570', year: '2570', how: 'auto', n: 1 }]);
t('ปีจากโฟลเดอร์ปี (แถวเก่า)', classifyPast(wr[0]).year === '2569' && wr[1].year === '2570' && !wr[2].year);
t('ศูนย์กลางรุ่นเก่า (ไม่มี roots) ไม่เปลี่ยน', withRootYears([{ id: 'a', name: 'b', files: [] }]).length === 1);
process.exit(process.exitCode || 0); // ศูนย์กลาง (web/hub) ตั้งตัวจับเวลาไว้
