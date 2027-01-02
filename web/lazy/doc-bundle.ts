// ก้อน "ตัวสร้างไฟล์" ของเวอร์ชันเว็บ — โหลดเมื่อสร้าง Word/PDF ครั้งแรก (service worker เก็บไว้ให้หลังเปิดเว็บ จึงใช้ออฟไลน์ได้)
import * as docx from 'docx';
import JSZip from 'jszip';
import { FULL_HEADERS } from '../../src/letterhead-full-data';
import { FOOTER_BAR } from '../../src/footer-data';
import { STEAM_GALLERY } from '../../src/steam-gallery-data';
import { FONT_REG_B64, FONT_BOLD_B64 } from '../../src/font-data';
(window as any).__eqDoc = { ...docx, JSZip, FULL_HEADERS, FOOTER_BAR, STEAM_GALLERY, FONT_REG_B64, FONT_BOLD_B64 };
