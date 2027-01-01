"""The simple way we compare with: a hole is a dark, rough spot on the road. No network, only sums on pixels.
Spots darker than the road around them are taken at three sizes. Each gets eight numbers (how dark, how rough, how big,
what shape, how far away), and a logistic regression trained on the same training photos gives it a score.
dark.py train DATA MODEL.json | dark.py find MODEL.json FOLDER OUT.json"""
import json, os, random, sys, numpy as np, cv2
from concurrent.futures import ProcessPoolExecutor
cv2.setNumThreads(1)
def spots(road):
    """Boxes in shares of the road part, and their eight numbers."""
    h0, w0 = road.shape[:2]; w = 640; h = max(1, round(h0 * w / w0)); g = cv2.GaussianBlur(cv2.cvtColor(cv2.resize(road, (w, h), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY), (0, 0), 1.2).astype(np.float32)
    rough = cv2.absdiff(g, cv2.GaussianBlur(g, (0, 0), 3)); B, F = [], []
    for k in (31, 61, 121):
        m = cv2.blur(g, (k, k)); sd = np.sqrt(np.maximum(cv2.blur(g * g, (k, k)) - m * m, 1)); z = (g - m) / sd
        t = cv2.morphologyEx((z < -.9).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 5), np.uint8)); n, lab, st, _ = cv2.connectedComponentsWithStats(t, connectivity=8)
        for i in range(1, n):
            x, y, a, b, c = st[i]
            if a < 8 or b < 5 or c < 30 or a > w * .5 or b > h * .7: continue
            q = lab[y:y + b, x:x + a] == i; big = float(c) / (a * b); low = (y + b) / h
            B.append((x / w, y / h, a / w, b / h)); F.append((-float(z[y:y + b, x:x + a][q].mean()), float(rough[y:y + b, x:x + a][q].mean()) / 10, np.log(a), np.log(b), np.log(a / b), big, low, abs((x + a / 2) / w - .5)))
    return np.array(B, np.float32).reshape(-1, 4), np.array(F, np.float32).reshape(-1, 8)
def iou(b, t):
    l = np.maximum(b[:, None, :2], t[None, :, :2]); r = np.minimum(b[:, None, :2] + b[:, None, 2:], t[None, :, :2] + t[None, :, 2:]); i = np.maximum(r - l, 0).prod(2); return i / (b[:, None, 2:].prod(2) + t[None, :, 2:].prod(2) - i)
def one(r):
    B, F = spots(cv2.imread(r['f'])); t = np.array(r['box'], np.float32).reshape(-1, 4); t[:, :2] -= t[:, 2:] / 2
    return F, (iou(B, t).max(1) if len(t) and len(B) else np.zeros(len(B)))
def grow(F): return np.c_[F, F ** 2, F[:, [0]] * F[:, [2]], F[:, [2]] * F[:, [6]], F[:, [3]] * F[:, [6]]]
def find(a):
    f, m = a; im = cv2.imread(f); H, W = im.shape[:2]; top = 1 / 3 if W >= H else .4; B, F = spots(im[round(H * top):]); out = []
    if len(B):
        s = 1 / (1 + np.exp(-(((grow(F) - m['mean']) / m['sd']) @ np.array(m['w']) + m['b'])))
        for i in s.argsort()[::-1]:
            if s[i] < .02 or len(out) > 60: break
            if not out or iou(B[[i]], np.array([o[:4] for o in out], np.float32)).max() < .5: out.append([*map(float, B[i]), float(s[i])])
    return os.path.basename(f), {'w': W, 'h': H, 'boxes': [[o[0], top + o[1] * (1 - top), o[2], o[3] * (1 - top), o[4]] for o in out]}
if __name__ == '__main__':
    if sys.argv[1] == 'train':
        D, OUT = sys.argv[2:4]; random.seed(26); rows = [r for n in ('br-train', 'iq-train') for r in json.load(open(f'{D}/cut/{n}.json'))]; rows = [r for r in rows if r['box']] + random.sample([r for r in rows if not r['box']], 1300)
        with ProcessPoolExecutor(2) as ex: got = list(ex.map(one, rows, chunksize=16))
        F = np.concatenate([g[0] for g in got]); v = np.concatenate([g[1] for g in got]); keep = (v >= .4) | (v < .1); X, y = grow(F[keep]), (v[keep] >= .4).astype(float); mu, sd = X.mean(0), X.std(0) + 1e-6; X = (X - mu) / sd; w, b = np.zeros(X.shape[1]), -3.; X1 = np.c_[X, np.ones(len(X))]; p = np.r_[w, b]; pull = np.r_[np.full(X.shape[1], 1.), 0]
        for _ in range(30):  # Newton steps
            q = 1 / (1 + np.exp(-X1 @ p)); g = X1.T @ (q - y) + pull * p; Hh = (X1 * (q * (1 - q))[:, None]).T @ X1 + np.diag(pull + 1e-6); p -= np.linalg.solve(Hh, g)
        json.dump({'mean': mu.tolist(), 'sd': sd.tolist(), 'w': p[:-1].tolist(), 'b': float(p[-1])}, open(OUT, 'w')); print('spots', len(y), 'on a hole', int(y.sum()), 'photos', len(rows))
    else:
        M, DIR, OUT = sys.argv[2:5]; m = json.load(open(M))
        with ProcessPoolExecutor(2) as ex: json.dump(dict(ex.map(find, [(f'{DIR}/{n}', m) for n in sorted(os.listdir(DIR)) if n.lower().endswith(('.jpg', '.png'))], chunksize=16)), open(OUT, 'w'))
