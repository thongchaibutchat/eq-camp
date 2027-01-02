#!/usr/bin/env bash
# ซ้อมขึ้นเว็บแล้วย้อนรุ่นครบวงจรกับ repo จำลองในเครื่อง (ไม่แตะ GitHub) ด้วยสคริปต์จริงทั้งสองตัว → e2e-rollback.cjs
# Usage: npm run build && bash scripts/qa/rollback-rehearsal.sh <โฟลเดอร์ทำงานว่าง>
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd); mkdir -p "$1"; W=$(cd "$1" && pwd); [ -z "$(ls -A "$W")" ] || { echo "โฟลเดอร์ต้องว่าง"; exit 1; }
git init -q --bare "$W/remote.git"; git -C "$ROOT" push -q "$W/remote.git" refs/remotes/origin/gh-pages:refs/heads/gh-pages
git clone -q -b gh-pages "$W/remote.git" "$W/repo"; cd "$W/repo"; git config user.name rehearsal; git config user.email rehearsal@test.local; git config commit.gpgsign false
[ "$(git remote get-url origin)" = "$W/remote.git" ] || { echo "origin ไม่ใช่ repo จำลอง"; exit 1; }
mkdir -p scripts dist; cp "$ROOT"/scripts/{deploy,rollback}-pages.sh scripts/; cp -r "$ROOT/dist/web" dist/web
snap() { git fetch -q origin; mkdir "$W/$1"; git archive origin/gh-pages | tar -x -C "$W/$1"; }
OLD=$(git rev-parse HEAD); snap old
bash scripts/deploy-pages.sh; snap new
bash scripts/rollback-pages.sh "$OLD"; [ "$(git ls-remote origin gh-pages | cut -f1)" = "$(git rev-parse origin/gh-pages)" ] || { echo "โหมดลองส่งจริง"; exit 1; }
PUSH=1 bash scripts/rollback-pages.sh "$OLD"; snap back
diff -r -x assets "$W/old" "$W/back" && echo "หลังย้อน = รุ่นเดิมทุกไบต์ (เพิ่มเฉพาะ assets/)"
cd "$ROOT"; node scripts/qa/e2e-rollback.cjs "$W/old" "$W/new" "$W/back"
