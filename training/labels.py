"""Whole-photo labels, top left corner and size in shares. labels.py br|iq|it PART DATA OUT.json [RECORDINGS-LEFT-OUT.json]"""
import csv, json, os, re, sys, zipfile
which, part, D, OUT = sys.argv[1:5]; L = {}; out = set(json.load(open(sys.argv[5]))) if len(sys.argv) > 5 else set()
def boxes(lines, keep):
    b = []
    for l in lines:
        p = [float(x) for x in l.split()]
        if not p or int(p[0]) not in keep: continue
        x0, x1, y0, y1 = (min(p[1::2]), max(p[1::2]), min(p[2::2]), max(p[2::2])) if len(p) == 9 else (p[1] - p[3] / 2, p[1] + p[3] / 2, p[2] - p[4] / 2, p[2] + p[4] / 2)
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, 1), min(y1, 1)
        if x1 > x0 and y1 > y0: b.append([x0, y0, x1 - x0, y1 - y0])
    return b
if which == 'it':
    z = zipfile.ZipFile(f'{D}/dl/it.zip')
    for n in z.namelist():
        if n.startswith('data/labels-YOLO/') and n.endswith('.txt'): L[os.path.basename(n)[:-4] + '.jpg'] = boxes(z.read(n).decode().splitlines(), {0})
elif which == 'br':
    rec = {r['image_id']: r['recording'] for r in csv.DictReader(open(f'{D}/dl/br-metadata.csv'))}
    for i in json.load(open(f'{D}/split.json'))['br'][part]:
        if rec[i] not in out: L[f'{i}.jpg'] = boxes(open(f'{D}/br/labels/{part}/{i}.txt').read().splitlines(), {0})
else:
    z = zipfile.ZipFile(f'{D}/dl/iq.zip')
    for n in json.load(open(f'{D}/split.json'))['iq'][part]: L[os.path.basename(n)] = boxes(z.read(n.replace('images', 'labels').rsplit('.', 1)[0] + '.txt').decode().splitlines(), {3})
json.dump(L, open(OUT, 'w')); print(which, part, len(L), 'photos', sum(map(len, L.values())), 'potholes in', sum(bool(v) for v in L.values()))
