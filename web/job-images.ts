// ภาพที่ทีมอัปโหลดเองในงาน → เก็บใน IndexedDB ของเครื่องนี้ ต่อรหัสงาน (localStorage เล็กเกินไป เดิมจึงหายเมื่อรีโหลด/เปิดงานใหม่)
import type { Img } from '../src/eqcamp-core';
export interface JobImgs { act?: Img[]; venue?: Img[] }   // มีเฉพาะกลุ่มที่ทีมอัปโหลดเอง (ภาพระบบดึงใหม่ได้)
let dbp: Promise<IDBDatabase> | null = null;
const db = () => dbp || (dbp = new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('eqcamp-jobimg', 1); r.onupgradeneeded = () => r.result.createObjectStore('img'); r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; no(r.error); };
}));
const run = async <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const d = await db(); return new Promise<T>((ok, no) => { const t = d.transaction('img', mode), r = f(t.objectStore('img')); t.oncomplete = () => ok(r.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error); });
};
export const getJobImgs = (id: string): Promise<JobImgs | null> => run<any>('readonly', s => s.get(id)).then(v => v || null).catch(() => null);
export const putJobImgs = (id: string, v: JobImgs): Promise<boolean> => (v.act || v.venue ? run<any>('readwrite', s => s.put(v, id)) : run<any>('readwrite', s => s.delete(id))).then(() => true).catch(() => false);
