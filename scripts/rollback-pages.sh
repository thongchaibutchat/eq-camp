#!/usr/bin/env bash
# ย้อนเว็บ GitHub Pages กลับไปรุ่นก่อน — ใช้เมื่อรุ่นใหม่มีปัญหาเท่านั้น (ขึ้นระบบจริง = ต้องให้แพนด้าเคาะ)
# Usage: bash scripts/rollback-pages.sh <commit ของ gh-pages ที่ต้องการกลับไป>          = ลองก่อน ไม่ส่งจริง
#        PUSH=1 bash scripts/rollback-pages.sh <commit>                                = ส่งจริง
# เป็น commit ใหม่ทับ (ไม่ force-push ประวัติไม่หาย) · เก็บ assets/ ไว้: เครื่องที่ยังถือหน้ารุ่นใหม่ในแคชต้องหาไฟล์สร้าง Word/PDF เจอ
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd); TMP=$(mktemp -d)
[ -n "${1:-}" ] || { echo "ระบุ commit ของ gh-pages ที่ต้องการกลับไป"; git -C "$ROOT" log --oneline -5 origin/gh-pages; exit 1; }
git -C "$ROOT" fetch -q origin gh-pages
TO=$(git -C "$ROOT" rev-parse --verify "$1^{commit}")
git -C "$ROOT" merge-base --is-ancestor "$TO" origin/gh-pages || { echo "$1 ไม่อยู่ในประวัติของ gh-pages"; exit 1; }
git -C "$ROOT" worktree add -q --detach "$TMP" origin/gh-pages
trap 'cd "$ROOT"; git worktree remove --force "$TMP"' EXIT
cd "$TMP"
git rm -rq --ignore-unmatch -- . ':!assets'
git checkout -q "$TO" -- .
git add -A
if git diff --cached --quiet; then echo "no change"; exit 0; fi
git commit -qm "Roll back web to $(git rev-parse --short "$TO")"
DIFF=$(git diff --name-only "$TO" HEAD | grep -v '^assets/' || true)
[ -z "$DIFF" ] || { echo "ไฟล์ไม่ตรงกับรุ่นที่ต้องการ: $DIFF"; exit 1; }
if [ -n "${PUSH:-}" ]; then git push -q origin HEAD:gh-pages; echo "ย้อนแล้ว → $(git rev-parse --short HEAD)"; else echo "ลองแล้วผ่าน: $(git rev-parse --short HEAD) — ไม่ได้ส่งจริง (ส่งจริงใช้ PUSH=1)"; fi
