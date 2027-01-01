"""Scores boxes against labels, in the whole photo, with no label left out.
score.py LABELS.json FOUND.json [LEAST]   LABELS: {photo: [[x, y, w, h], ...]} with the top left corner, in shares."""
import json, sys, numpy as np
def iou(b, t):
    b, t = np.asarray(b, float).reshape(-1, 4), np.asarray(t, float).reshape(-1, 4); l = np.maximum(b[:, None, :2], t[None, :, :2]); r = np.minimum(b[:, None, :2] + b[:, None, 2:], t[None, :, :2] + t[None, :, 2:]); i = np.maximum(r - l, 0).prod(2); return i / (b[:, None, 2:].prod(2) + t[None, :, 2:].prod(2) - i)
def ap(L, G):
    """Average precision at half overlap, over all photos together, each label used once."""
    P, n = [], sum(map(len, L.values()))
    for f, t in L.items():
        b = sorted(G[f]['boxes'], key=lambda x: -x[4]); used = set()
        for x, v in zip(b, iou([y[:4] for y in b], t) if b and t else [[]] * len(b)):
            free = [(q, i) for i, q in enumerate(v) if i not in used and q >= .5]; hit = max(free)[1] if free else -1
            if hit >= 0: used.add(hit)
            P.append((x[4], hit >= 0))
    P.sort(key=lambda x: -x[0]); tp = np.cumsum([x[1] for x in P] or [0]); pr = tp / np.arange(1, len(tp) + 1); rc = tp / max(n, 1); pr = np.maximum.accumulate(pr[::-1])[::-1]; return float((np.diff(np.r_[0, rc]) * pr).sum())
def crew(L, G, least):
    """What a road crew would see. A hole is found when a box shares a tenth of their joint area with it. A box that does so with no hole is a false alarm."""
    n = hit = far = shown = photos = good = 0
    for f, t in L.items():
        b = [x[:4] for x in G[f]['boxes'] if x[4] >= least]; n += len(t); shown += len(b); v = iou(b, t) >= .1; hit += int(v.any(0).sum()) if len(t) and len(b) else 0; bad = int((~v.any(1)).sum()) if len(t) and len(b) else len(b); far += bad; good += bool(t) and len(b) > bad; photos += bool(t)
    return {'photos': len(L), 'holes': n, 'photos_with_holes': photos, 'found': hit, 'found_share': round(hit / max(n, 1), 3), 'photos_right': good, 'boxes': shown, 'false_alarms': far, 'false_alarms_per_100_photos': round(100 * far / len(L), 1)}
def at_alarms(L, G, per100):
    """The least score that keeps false alarms at or under this many per 100 photos."""
    for c in sorted({round(x[4], 3) for g in G.values() for x in g['boxes']}):
        if crew(L, G, c)['false_alarms_per_100_photos'] <= per100: return c
    return 1.
if __name__ == '__main__':
    L, G = json.load(open(sys.argv[1])), json.load(open(sys.argv[2])); assert set(L) <= set(G), 'photos missing'
    print('AP50 %.3f' % ap(L, G)); [print(c, crew(L, G, c)) for c in ([float(sys.argv[3])] if len(sys.argv) > 3 else (.1, .2, .3, .4, .5))]
