// สร้างเวอร์ชันเว็บ (GitHub Pages) → dist/web/ — แยกไฟล์ให้มือถือโหลดเฉพาะที่ใช้
//   index.html (เล็ก) · assets/app.<hash>.js (แอป) · assets/doc.<hash>.js (docx + หัวกระดาษ + ฟอนต์เอกสาร) · assets/jspdf|html2canvas.<hash>.js · ฟอนต์ woff2
// โค้ดแอป/core ชุดเดียวกับ EQ_Camp_Generator.html ทุกบรรทัด ต่างกันแค่ "โหลดตอนไหน":
//   โมดูลหนัก (HEAVY) ถูกแทนด้วยตัวแปรว่างที่ ensureDocAssets() เติมค่าให้เมื่อสร้างไฟล์ครั้งแรก (ES live binding)
// รันหลัง build.sh (ใช้ web/out.css) · ตรวจ: node scripts/qa/perf-load.cjs dist/web
import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import { createRequire } from 'module';
import { build } from 'esbuild'; import * as docx from 'docx';
const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); process.chdir(ROOT);
const OUT = 'dist/web', A = OUT + '/assets'; fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(A, { recursive: true });
const TARGET = ['es2019', 'safari13', 'chrome70', 'firefox68'];
const sha = b => crypto.createHash('sha256').update(b).digest('hex').slice(0, 10);
const put = (name, ext, body) => { const f = `assets/${name}.${sha(body)}.${ext}`; fs.writeFileSync(path.join(OUT, f), body); return f; };
const common = { bundle: true, minify: true, format: 'iife', target: TARGET, charset: 'utf8', write: false, logLevel: 'warning', define: { 'process.env.NODE_ENV': '"production"' } };

// 1) ก้อนตัวสร้างไฟล์ + ไลบรารี PDF
const docJs = put('doc', 'js', (await build({ ...common, entryPoints: ['web/lazy/doc-bundle.ts'], inject: ['web/shim.js'] })).outputFiles[0].contents);
const jspdfJs = put('jspdf', 'js', fs.readFileSync('node_modules/jspdf/dist/jspdf.umd.min.js'));
const h2cJs = put('html2canvas', 'js', fs.readFileSync('node_modules/html2canvas/dist/html2canvas.min.js'));
const fontSrc = fs.readFileSync('src/font-data.ts', 'utf8');
const ttf = n => put(n === 'FONT_REG_B64' ? 'sarabun-new' : 'sarabun-new-bold', 'ttf', Buffer.from(fontSrc.match(new RegExp(`${n} = "([^"]+)"`))[1], 'base64'));
const ttfR = ttf('FONT_REG_B64'), ttfB = ttf('FONT_BOLD_B64'), fontName = fontSrc.match(/FONT_NAME = ("[^"]+")/)[1];

// 2) ตัวแทนโมดูลหนัก: ค่าคงที่ของ docx (AlignmentType ฯลฯ ที่ core ใช้ตอนเริ่ม) ฝังจากของจริง · คลาส/ข้อมูลเติมทีหลัง
const ident = /^[A-Za-z_$][\w$]*$/, keys = Object.keys(docx).filter(k => ident.test(k) && k !== 'default');
const enums = keys.filter(k => typeof docx[k] === 'object'), live = [...keys.filter(k => typeof docx[k] === 'function'), 'JSZip', 'FULL_HEADERS', 'FOOTER_BAR', 'STEAM_GALLERY', 'FONT_REG_B64', 'FONT_BOLD_B64'];
const stub = `${enums.map(k => `export const ${k}=${JSON.stringify(docx[k])};`).join('\n')}
export const FONT_NAME=${fontName};
export let ${live.join(',')};
const pend={};
const load=(src,ok)=>ok()?Promise.resolve():pend[src]||(pend[src]=new Promise((res,rej)=>{
  const s=document.createElement('script');s.src=src;s.async=true;
  const fail=()=>{delete pend[src];s.remove();rej(new Error('โหลดตัวสร้างไฟล์ไม่สำเร็จ — ตรวจสัญญาณอินเทอร์เน็ตแล้วกดใหม่อีกครั้ง'));};
  s.onload=()=>ok()?res():fail();s.onerror=fail;document.head.appendChild(s);}));
export const ensureDocAssets=()=>load(${JSON.stringify(docJs)},()=>!!window.__eqDoc).then(()=>{if(!JSZip)({${live.join(',')}}=window.__eqDoc);});
export const ensurePdfLibs=()=>Promise.all([load(${JSON.stringify(jspdfJs)},()=>!!window.jspdf),load(${JSON.stringify(h2cJs)},()=>!!window.html2canvas)]).then(()=>{});
export const previewFontCss=()=>"@font-face{font-family:'EQSarabun';font-weight:400;font-display:swap;src:url(${ttfR}) format('truetype')}@font-face{font-family:'EQSarabun';font-weight:700;font-display:swap;src:url(${ttfB}) format('truetype')}";`;
const HEAVY = /^(docx|\.{1,2}\/(src\/)?(letterhead-full-data|footer-data|steam-gallery-data|font-data)|\.\/doc-assets)$/;
const lazy = { name: 'eq-lazy', setup(b) {
  b.onResolve({ filter: HEAVY }, () => ({ path: 'lazy', namespace: 'eq' }));
  b.onResolve({ filter: /^jszip$/ }, () => ({ path: 'jszip', namespace: 'eq' }));
  b.onLoad({ filter: /^lazy$/, namespace: 'eq' }, () => ({ contents: stub, loader: 'js' }));
  b.onLoad({ filter: /^jszip$/, namespace: 'eq' }, () => ({ contents: `export { JSZip as default } from 'eq:lazy';`, loader: 'js' }));
  b.onResolve({ filter: /^eq:lazy$/ }, () => ({ path: 'lazy', namespace: 'eq' }));
} };
const appRes = await build({ ...common, entryPoints: ['web/entry.tsx'], plugins: [lazy], metafile: true });
const inputs = Object.keys(appRes.metafile.inputs);
for (const bad of ['letterhead-full-data', 'footer-data', 'steam-gallery-data', 'font-data', 'node_modules/docx', 'node_modules/jszip']) if (inputs.some(i => i.includes(bad))) throw new Error('ก้อนแอปยังมีโมดูลหนัก: ' + bad);
const appJs = put('app', 'js', appRes.outputFiles[0].contents);

// 3) ฟอนต์หน้าจอเป็นไฟล์แยก (font-display: swap → เห็นข้อความทันทีด้วยฟอนต์เครื่อง)
const faces = require('./fonts-css.cjs').faces.map(f => ({ ...f, url: put(f.file.replace(/-normal\.woff2$/, ''), 'woff2', fs.readFileSync(f.path)) }));
const css = faces.map(f => `@font-face{font-family:'${f.fam}';font-style:normal;font-weight:${f.w};font-display:swap;src:url(${f.url}) format('woff2');unicode-range:${f.range}}`).join('\n') + '\n' + fs.readFileSync('web/out.css', 'utf8');

// 4) index.html — มีข้อความระหว่างโหลด และบอกทางออกถ้าโหลดแอปไม่สำเร็จ
const SPLASH = `<div id="root"><div style="min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;padding:24px"><div style="font-size:20px;font-weight:600;color:#0C2A41">EQ Camp</div><div id="eq-boot" role="status" style="color:#6E6E73">กำลังเปิด…</div></div></div>`;
const ONERR = `var b=document.getElementById('eq-boot');if(b)b.innerHTML='โหลดไม่สำเร็จ ตรวจสัญญาณอินเทอร์เน็ต แล้ว <a href=&quot;javascript:location.reload()&quot; style=&quot;text-decoration:underline&quot;>แตะเพื่อลองใหม่</a>'`;
const tpl = fs.readFileSync('web/index.html', 'utf8'); const sub = (s, a, b) => { if (!s.includes(a)) throw new Error('index.html ไม่มี ' + a); return s.replace(a, () => b); };
let html = sub(tpl, '<!--INLINE_CSS-->', `<style>${css}</style>`);
html = sub(html, '<!--INLINE_LIBS-->', '');
html = sub(html, '<script src="./bundle.js"></script>', `<script defer src="${appJs}" onerror="${ONERR}"></script>`);
html = sub(html, '<div id="root"></div>', SPLASH);
if (/<script[^>]+src=\s*["']?https?:|<link[^>]+href=\s*["']?https?:/i.test(html)) throw new Error('ยังมีการโหลดไฟล์จากเว็บภายนอก');
fs.writeFileSync(OUT + '/index.html', html);

// 5) PWA + ภาพ · service worker รู้รายชื่อไฟล์ของรุ่นนี้ (ใช้ออฟไลน์ได้หลังเปิดครั้งแรก รวมสร้าง Word/PDF)
for (const f of fs.readdirSync('web/pwa')) fs.copyFileSync('web/pwa/' + f, OUT + '/' + f);
fs.cpSync('web/photos', OUT + '/photos', { recursive: true }); fs.writeFileSync(OUT + '/.nojekyll', '');
const assets = fs.readdirSync(A).sort().map(f => './assets/' + f);
const photoVer = sha(fs.readdirSync('web/photos').sort().map(f => f + sha(fs.readFileSync('web/photos/' + f))).join());
const sw = sub(sub(sub(fs.readFileSync('web/pwa/sw.js', 'utf8'), '__ASSETS__', JSON.stringify(assets)), '__VERSION__', sha(html + assets.join() + fs.readFileSync('web/pwa/sw.js', 'utf8'))), '__PHOTOS__', photoVer);
if (/__[A-Z]+__/.test(sw)) throw new Error('sw.js ยังเติมค่าไม่ครบ'); new Function(sw);   // ไวยากรณ์ต้องผ่าน
fs.writeFileSync(OUT + '/sw.js', sw);
const kb = f => Math.round(fs.statSync(path.join(OUT, f)).size / 1024) + ' KB';
console.log(`built ${OUT}: index.html ${kb('index.html')} · ${appJs} ${kb(appJs)} · โหลดทีหลัง: ${docJs} ${kb(docJs)}, ${jspdfJs} ${kb(jspdfJs)}, ${h2cJs} ${kb(h2cJs)}`);
