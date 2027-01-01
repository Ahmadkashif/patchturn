"""Finds recordings that are in two parts of a set, by near-equal photos. Run: twins.py DATA"""
import collections, csv, json, os, sys
import numpy as np
D = sys.argv[1]; LIMIT = 30; ONES = np.array([bin(i).count('1') for i in range(256)], np.uint8)
def load(p): z = np.load(p); return [str(n) for n in z['names']], z['h'].reshape(len(z['h']), -1)
def near(a, b):
    out = []
    for i in range(len(a)):
        d = ONES[a[i] ^ b].sum(1); j = int(d.argmin()); out.append((int(d[j]), j))
    return out
if __name__ == '__main__':
    meta = {r['image_id']: r for r in csv.DictReader(open(f'{D}/dl/br-metadata.csv'))}; rec = lambda n: meta[os.path.basename(n)[:6]]['recording']
    tn, th = load(f'{D}/br-train-hash.npz')
    for part in ('val', 'test'):
        if not os.path.exists(f'{D}/br-{part}-hash.npz'): continue
        n, h = load(f'{D}/br-{part}-hash.npz'); others = [('train', tn, th)] + ([('val', *load(f'{D}/br-val-hash.npz'))] if part == 'test' else []); hit = collections.Counter(); w = {}
        for name, m, g in others:
            for i, (d, j) in enumerate(near(h, g)):
                if d <= LIMIT: hit[rec(n[i])] += 1; w.setdefault(rec(n[i]), set()).add(f'{name} {rec(m[j])}')
        size = collections.Counter(rec(x) for x in n); holes = collections.Counter()
        for x in n: holes[rec(x)] += int(meta[os.path.basename(x)[:6]]['potholes'])
        for r in sorted(hit): print(part, r, 'photos', size[r], 'near-equal', hit[r], 'potholes', holes[r], 'twin of', sorted(w[r]))
        json.dump(sorted(hit), open(f'{D}/br-{part}-twins.json', 'w'))
    s = json.load(open(f'{D}/split.json'))['iq']; n, h = load(f'{D}/iq-hash.npz'); at = {x: i for i, x in enumerate(n)}
    for a, b in (('test', 'train'), ('test', 'val'), ('val', 'train')):
        A, B = ([at[x] for x in s[k]] for k in (a, b)); d = np.array([x[0] for x in near(h[A], h[B])]); print('iraq', a, b, 'closest', int(d.min()), {t: int((d <= t).sum()) for t in (10, 20, 30, 40, 50)}, 'of', len(d))
