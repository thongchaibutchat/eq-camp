// ตัวสร้างไฟล์ Word/PDF — ฉบับ "ไฟล์เดียว" (EQ_Camp_Generator.html / claude.ai): ทุกอย่างอยู่ในไฟล์แล้ว ไม่ต้องโหลดเพิ่ม
// เวอร์ชันเว็บ (GitHub Pages) scripts/build-web.mjs แทนโมดูลนี้ด้วยตัวที่โหลดทีหลัง → หน้าเว็บเปิดเร็วบนมือถือ
// ทุกจุดที่เรียก buildDoc / packDocx / letterheadFor / fontFaceCss ต้อง await ensureDocAssets() ก่อน
import { fontFaceCss } from '../src/eqcamp-core';
export const ensureDocAssets = async (): Promise<void> => { /* อยู่ในไฟล์แล้ว */ };
export const ensurePdfLibs = async (): Promise<void> => { /* อยู่ในไฟล์แล้ว */ };
export const previewFontCss = (): string => fontFaceCss();
