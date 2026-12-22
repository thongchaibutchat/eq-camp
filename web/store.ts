// เขียน localStorage แบบ "งานของผู้ใช้สำคัญกว่าแคช": พื้นที่เต็ม → ลบแคชที่ดึงใหม่จากทีมได้ก่อน แล้วเขียนซ้ำ
// (เดิมเต็มแล้วเขียนไม่ลงแบบเงียบ ๆ หรือตัดงานเก่าทิ้ง = ผู้ใช้เห็นว่าบันทึกแล้วแต่เปิดใหม่หาย)
const CACHES = ['eqcamp.nsr.cache.v1', 'eqcamp.jobs.team.v1', 'eqcamp.past.v1', 'eqcamp.pastmedia.v1', 'eqcamp.pastlib.v1'];
export function putLS(k: string, v: string): boolean {
  const set = () => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
  if (set()) return true;
  for (const c of CACHES) { if (c === k) continue; try { if (localStorage.getItem(c) == null) continue; localStorage.removeItem(c); } catch { return false; } if (set()) return true; }
  return false;
}
