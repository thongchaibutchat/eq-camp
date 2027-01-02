#!/usr/bin/env bash
# Deploy the built web tool to GitHub Pages (branch gh-pages) → https://thongchaibutchat.github.io/eq-camp/
# Usage: npm run build && bash scripts/deploy-pages.sh        (DRY_RUN=1 = เตรียม commit แต่ไม่ push)
# ใช้ dist/web/ (แยกไฟล์ โหลดเร็วบนมือถือ — scripts/build-web.mjs) ไม่ใช่ EQ_Camp_Generator.html
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd); SRC="$ROOT/dist/web"; TMP=$(mktemp -d)
[ -f "$SRC/index.html" ] && [ -f "$SRC/sw.js" ] || { echo "ไม่มี dist/web — รัน npm run build ก่อน"; exit 1; }
git -C "$ROOT" fetch -q origin gh-pages
git -C "$ROOT" worktree add -q --detach "$TMP" origin/gh-pages
trap 'cd "$ROOT"; git worktree remove --force "$TMP"' EXIT
cd "$TMP"
# เก็บ assets/ ของรุ่นก่อนไว้ 30 วัน: เครื่องที่ยังถือ index.html เก่า (cache 10 นาที / แท็บเปิดค้าง) ต้องหาไฟล์รุ่นเดิมเจอ ไม่งั้นหน้าเว็บขาว
CUT=$(( $(date +%s) - 30*86400 ))
if [ -d assets ]; then for f in assets/*; do
  [ -e "$SRC/$f" ] && continue
grep -q "$(basename "$f")" sw.js && continue                                   # รุ่นที่ใช้อยู่ก่อนหน้านี้ = เก็บเสมอ
  T=$(git log -1 --format=%ct -S"$(basename "$f")" -- sw.js)                       # วันที่ไฟล์นี้เลิกใช้ (ชื่อหายจาก sw.js)
  if [ "${T:-0}" -lt "$CUT" ]; then rm -f "$f"; fi
done; fi
rm -rf photos; cp -r "$SRC/." .   # ภาพจากไฟล์ของค่าย (photos/) ไปคู่กับ index.html เสมอ
git add -A
if git diff --cached --quiet; then echo "no change"; else
  git commit -qm "Deploy web $(date +%F)"
  if [ -n "${DRY_RUN:-}" ]; then echo "DRY_RUN: $(git rev-parse --short HEAD) — ไม่ได้ push"; git show --stat --format= HEAD | tail -25; else git push -q origin HEAD:gh-pages; echo "deployed → https://thongchaibutchat.github.io/eq-camp/"; fi
fi
