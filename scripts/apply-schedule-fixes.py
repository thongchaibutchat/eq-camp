#!/usr/bin/env python3
"""แก้เวลาที่พิมพ์ผิดในแม่แบบโปรแกรมจริง ตาม data/schedule-fixes.json — แก้ทั้ง data/course-templates.raw.json และ src/course-templates-data.ts (รันซ้ำได้)"""
import json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FX = json.load(open(os.path.join(ROOT, 'data', 'schedule-fixes.json'), encoding='utf-8'))['fixes']
RAW = os.path.join(ROOT, 'data', 'course-templates.raw.json')
TS = os.path.join(ROOT, 'src', 'course-templates-data.ts')

raw = json.load(open(RAW, encoding='utf-8'))
ts = open(TS, encoding='utf-8').read()
done = 0
for f in FX:
    nth = f.get('nth', 1)
    # raw
    ents = raw[f['code']][f['dur']]
    for t in (ents if isinstance(ents, list) else [ents]):
        rows = t['days'][f['day'] - 1]['rows']
        hits = [r for r in rows if r['time'] == f['time'] and r['title'] == f['title']]
        if len(hits) >= nth:
            hits[nth - 1]['time'] = f['to_time']; done += 1
    # ts: เฉพาะช่วงของแม่แบบนั้น
    tid = '"id": "%s__%s"' % (f['code'], f['dur'])
    a = ts.find(tid)
    if a < 0: sys.exit('ไม่พบแม่แบบ ' + tid)
    b = ts.find('"id": "', a + len(tid)); b = len(ts) if b < 0 else b
    seg = ts[a:b]
    day_starts = []; i = seg.find('"days": [[') + len('"days": [')
    depth = 0; j = i
    while j < len(seg):
        ch = seg[j]
        if ch == '[':
            depth += 1
            if depth == 1: day_starts.append(j)
        elif ch == ']':
            depth -= 1
            if depth < 0: break
        j += 1
    ds = day_starts[f['day'] - 1]; de = day_starts[f['day']] if f['day'] < len(day_starts) else j
    day = seg[ds:de]
    pat = '{"t": %s, "x": %s' % (json.dumps(f['time'], ensure_ascii=False), json.dumps(f['title'], ensure_ascii=False))
    k = -1
    for _ in range(nth):
        k = day.find(pat, k + 1)
        if k < 0: break
    if k >= 0:
        new = '{"t": %s, "x": %s' % (json.dumps(f['to_time'], ensure_ascii=False), json.dumps(f['title'], ensure_ascii=False))
        day = day[:k] + new + day[k + len(pat):]
        seg = seg[:ds] + day + seg[de:]
        ts = ts[:a] + seg + ts[b:]; done += 1
open(RAW, 'w', encoding='utf-8').write(json.dumps(raw, ensure_ascii=False, indent=1))
open(TS, 'w', encoding='utf-8').write(ts)
print('applied', done, 'edits (raw+ts) from', len(FX), 'fixes')
