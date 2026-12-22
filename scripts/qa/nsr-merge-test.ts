// แก้/บันทึก NSR ไม่หาย: สูตรราคาในชีตคำนวณสด · เพิ่ม/ลบบรรทัดในแท็บเดิม · รวมการแก้สองฝ่าย
import { newJob, jobToGrid, parseNsrTab, diffForTab, mergeNsr, computeNsr, evalFormula, readNum, NsrJob, Grid } from '../../src/nsr-core';
let bad = 0; const ok = (n: string, c: any, x: any = '') => { console.log((c ? 'PASS ' : 'FAIL ') + 'merge: ' + n + (c ? '' : ' ' + JSON.stringify(x))); if (!c) bad++; };
// ชีตจำลอง: คำนวณสูตรทุกช่องจากตารางจริง (อิสระจากตัวคำนวณสดของงาน)
type F = { v: string; f?: string }[][];
const calc = (g: F): Grid => { const val = (r: number, c: number, d = 0): number | null => { const x = g[r - 1]?.[c - 1]; if (!x) return 0; if (x.f) return d > 30 ? null : evalFormula(x.f.replace(/IFERROR\((.*),0\)/i, '($1)'), (a, b) => val(a, b, d + 1)); return readNum(x.v).n ?? 0; }; return g.map((row, r) => row.map((x, c) => (x.f ? { v: String(Math.round((val(r + 1, c + 1) || 0) * 100) / 100), f: x.f } : x))); };
const toF = (j: NsrJob): F => jobToGrid(j, 't').map(r => r.map(c => (typeof c === 'object' ? { v: '', f: c.f } : { v: String(c) })));
const j0 = newJob(); j0.name = 'STEM@ทดสอบ'; j0.participants = 80; j0.teachers = 4; j0.price = 3990; j0.staff = j0.staff.map(s => ({ ...s, people: 2, days: 3 }));
j0.lines = j0.lines.map(l => (l.key === 'room' ? { ...l, price: 400, qty: 2 } : l.key === 'mealHotel' ? { ...l, price: 120, qty: 5 } : ['trainerRoom', 'teacher', 'trainerTravel', 'vehicle'].includes(l.key!) ? { ...l, auto: true, qty: 1 } : l));
const F0 = toF(j0); const read = (g: F) => parseNsrTab('T', calc(g), 7, 1)!; const base = read(F0);
const write = (g: F, edits: any[]) => { const h = g.map(r => r.map(c => ({ ...c }))); for (const e of edits) h[e.r - 1][e.c - 1] = { v: String(e.v) }; return h; };
const near = (a: any, b: any) => Math.abs((a ?? 0) - (b ?? 0)) < 0.06; const cl = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

ok('formula engine', evalFormula('=sum(E5+E6)*J8/D3', (r, c) => ({ '5,5': 100, '6,5': 20, '8,10': 10, '3,4': 80 } as any)[r + ',' + c] ?? null) === 15 && evalFormula('=IMPORTXML("x")', () => 1) === null && evalFormula('=A1:', () => 1) === null && evalFormula('=8000*MAX(K3:K5)/80', r => r) === 500);
ok('formula lines are live', base.lines.filter(l => l.live != null).length >= 5, base.lines.map(l => [l.label, l.priceFormula, l.live]));
ok('no phantom change right after reading', (diffForTab(base, base) as any).edits.length === 0 && near(computeNsr(base).subtotal, base.sheet!.subtotal));
{ const m = cl(base); m.participants = 60; m.staff[1].people = 4; const d = diffForTab(base, m) as any; const after = read(write(F0, d.edits));
  ok('change people/staff: only those 2 cells written (formulas kept)', d.edits.length === 2, d.edits);
  ok('web NSR before saving = sheet after saving', near(computeNsr(m).subtotal, after.sheet!.subtotal), [computeNsr(m).subtotal, after.sheet!.subtotal]); }
{ const m = cl(base); m.lines = m.lines.filter(l => l.key !== 'shirt'); const d = diffForTab(base, m) as any; ok('delete line in place', d.ok, d);
  const g = write(F0, d.edits), a = read(g); ok('deleted line gone, row reusable', a.lines.length === base.lines.length - 1 && a.layout!.freeRows!.length === 1 && near(computeNsr(m).subtotal, a.sheet!.subtotal), a.layout);
  const n = cl(a); n.lines.push({ label: 'ค่าพิธีกร', price: 55, qty: 2, key: 'other' }); const d2 = diffForTab(a, n) as any; const b = read(write(g, d2.edits));
  ok('add line into free row', d2.ok && b.lines.some(l => l.label === 'ค่าพิธีกร' && l.price === 55 && l.qty === 2) && near(b.sheet!.subtotal, computeNsr(n).subtotal), d2);
  ok('saved baseline has no leftover diff', (diffForTab(d2.saved, d2.saved) as any).edits.length === 0 && (diffForTab(b, d2.saved) as any).edits.length === 0, (diffForTab(b, d2.saved) as any).edits);
  const x = cl(base); x.lines = [...x.lines.filter(l => l.key !== 'band'), { label: 'ค่าแสงสี', price: 9, qty: 1, key: 'other' }]; const d3 = diffForTab(base, x) as any; const y = read(write(F0, d3.edits)); ok('replace line in one save', d3.ok && y.lines.length === base.lines.length && y.lines.some(l => l.label === 'ค่าแสงสี'), d3); }
{ const m = cl(base); m.lines.push({ label: 'x', price: 1, qty: 1 }); const d = diffForTab(base, m) as any; ok('no free row → refused with a way out', !d.ok && /แถวว่างไม่พอ/.test(d.reason), d); }
{ const m = cl(base); m.vatMode = 'fixed'; m.vatFixed = 100; const d = diffForTab(base, m) as any; const a = read(write(F0, d.edits)); ok('VAT → fixed in place', a.vatMode === 'fixed' && a.vatFixed === 100, d);
  const n = cl(base); n.vatMode = 'none'; ok('VAT → none in place', read(write(F0, (diffForTab(base, n) as any).edits)).vatMode === 'none'); }
{ const mine = cl(base), theirs = cl(base); mine.price = 4200; theirs.participants = 90; theirs.lines[0].price = 450; const m = mergeNsr(base, mine, theirs)!;
  ok('merge different cells', m.conflicts.length === 0 && m.job.price === 4200 && m.job.participants === 90 && m.job.lines[0].price === 450, m.conflicts);
  ok('save after merge never writes back their cells', (diffForTab(theirs, m.job) as any).edits.length === 1);
  theirs.price = 4100; const c = mergeNsr(base, mine, theirs)!; ok('same cell → conflict, mine kept', c.conflicts.join() === 'ราคาขาย' && c.job.price === 4200, c.conflicts); }
{ const mine = cl(base); mine.lines = mine.lines.filter(l => l.key !== 'shirt'); mine.lines.push({ label: 'ใหม่', price: 5, qty: 1 }); const t = cl(base); t.province = 'เลย'; const m = mergeNsr(base, mine, t)!;
  ok('merge keeps my added/removed lines', m.conflicts.length === 0 && m.job.province === 'เลย' && !m.job.lines.some(l => l.key === 'shirt') && m.job.lines.some(l => l.label === 'ใหม่')); }
ok('Thai digits / trailing dot', readNum('๓,๙๙๐').n === 3990 && readNum('3990.').n === 3990 && readNum('.5').n === 0.5 && readNum('12x').bad);
console.log(bad ? `merge: ${bad} FAILED` : 'merge: all pass'); if (bad) process.exit(1);
