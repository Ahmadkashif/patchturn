"""Decides once which photos train, which tune, and which are only for the final score. Run before any training."""
import csv, json, re, sys, zipfile, collections, numpy as np
BITS = np.array([bin(i).count('1') for i in range(256)], dtype=np.uint8)
D, OUT = sys.argv[1], sys.argv[2]
# Brazil: the authors' own split, by recording.
br = collections.defaultdict(list)
for r in csv.DictReader(open(f'{D}/dl/br-metadata.csv')): br[r['split']].append(r['image_id'])
# Iraq: the authors split at random, so near-identical neighbours sit on both sides. The numbers follow the drives, so we cut by number.
z = np.load(f'{D}/iq-hash.npz'); num = np.array([int(re.search(r'(\d+)\.', str(n))[1]) for n in z['names']]); o = num.argsort(); num, h, names = num[o], z['h'][o], z['names'][o]
part = {'test': [(1701, 2300), (5201, 5800)], 'val': [(3301, 3600), (6701, 7000)]}
where = np.array(['train'] * len(num), dtype=object)
for s, rs in part.items():
    for a, b in rs:
        where[(num >= a - 60) & (num <= b + 60) & (where == 'train')] = 'gap'; where[(num >= a) & (num <= b)] = s
held = h[np.isin(where, ['test', 'val'])]; copies = 0
for i in np.where(where == 'train')[0]:
    if BITS[h[i] ^ held].sum(1).min() < 40 or not h[i].any(): where[i] = 'gap'; copies += 1
iq = {s: [str(n) for n in names[where == s]] for s in ('train', 'val', 'test')}
json.dump({'br': br, 'iq': iq}, open(f'{D}/split.json', 'w'))
held = json.load(open(OUT))
held['brazil_test'] = {'set': 'https://zenodo.org/records/24990106', 'photos': [f'{br["test"][0]} to {br["test"][-1]}'], 'count': len(br['test'])}
held['iraq_test'] = {'set': 'https://zenodo.org/records/21167531', 'numbers': part['test'], 'left_out_around': 60, 'near_copies_left_out': copies, 'count': len(iq['test'])}
json.dump(held, open(OUT, 'w'), indent=0)
print({k: {s: len(v) for s, v in q.items()} for k, q in (('br', br), ('iq', iq))}, 'near copies left out', copies)
