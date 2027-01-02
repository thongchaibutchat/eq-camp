// ภาค 4 ภาค (ชื่อ + จังหวัด → ภาค) — ภาพหัว/ท้ายกระดาษจริงอยู่ที่ letterhead-full-data.ts และ footer-data.ts
// (ภาพหัวกระดาษชุดเก่า 1000 px ที่เคยอยู่ไฟล์นี้ไม่มีที่ไหนใช้แล้ว ตัดออก 2 ม.ค. 2570 — เว็บเบาลง ~300 KB)
export type Region = 'central' | 'isan' | 'south' | 'north';
export interface Letterhead { label: string }
export const LETTERHEADS: Record<Region, Letterhead> = {
  central: { label: "ภาคกลาง" },
  isan: { label: "ภาคอีสาน" },
  south: { label: "ภาคใต้" },
  north: { label: "ภาคเหนือ" },
};
// จังหวัด → ภาค (ไม่พบ = ภาคกลาง รวม กทม./ตะวันออก/ตะวันตก)
const PROV: Record<string, Region> = {
  "เชียงใหม่": "north",
  "เชียงราย": "north",
  "ลำปาง": "north",
  "ลำพูน": "north",
  "แพร่": "north",
  "น่าน": "north",
  "พะเยา": "north",
  "แม่ฮ่องสอน": "north",
  "อุตรดิตถ์": "north",
  "ตาก": "north",
  "สุโขทัย": "north",
  "พิษณุโลก": "north",
  "เพชรบูรณ์": "north",
  "กำแพงเพชร": "north",
  "นครสวรรค์": "north",
  "พิจิตร": "north",
  "อุทัยธานี": "north",
  "เลย": "isan",
  "หนองคาย": "isan",
  "บึงกาฬ": "isan",
  "อุดรธานี": "isan",
  "หนองบัวลำภู": "isan",
  "ขอนแก่น": "isan",
  "นครราชสีมา": "isan",
  "บุรีรัมย์": "isan",
  "สุรินทร์": "isan",
  "ศรีสะเกษ": "isan",
  "อุบลราชธานี": "isan",
  "ยโสธร": "isan",
  "ร้อยเอ็ด": "isan",
  "มหาสารคาม": "isan",
  "กาฬสินธุ์": "isan",
  "สกลนคร": "isan",
  "นครพนม": "isan",
  "มุกดาหาร": "isan",
  "อำนาจเจริญ": "isan",
  "ชัยภูมิ": "isan",
  "สงขลา": "south",
  "ภูเก็ต": "south",
  "สุราษฎร์ธานี": "south",
  "นครศรีธรรมราช": "south",
  "กระบี่": "south",
  "พังงา": "south",
  "ตรัง": "south",
  "ชุมพร": "south",
  "ระนอง": "south",
  "พัทลุง": "south",
  "สตูล": "south",
  "ปัตตานี": "south",
  "ยะลา": "south",
  "นราธิวาส": "south",
};
export function regionOf(province: string): Region {
  const p = (province || '').replace(/^จังหวัด/, '').trim();
  for (const key in PROV) if (p.includes(key)) return PROV[key];
  return 'central';
}
