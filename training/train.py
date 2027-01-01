"""Fine-tunes YOLOX-tiny to find potholes. One run, on the processor. The first two stages keep their COCO weights."""
import argparse, copy, json, math, os, queue, random, sys, threading, time, numpy as np, torch, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from model import start, flat; from loss import loss
A = argparse.ArgumentParser(); A.add_argument('data'); A.add_argument('out'); A.add_argument('--epochs', type=int, default=12); A.add_argument('--threads', type=int, default=4); A.add_argument('--steps', type=int, default=0); A.add_argument('--batches', type=int, default=0, help='only for testing: this many batches in a pass'); a = A.parse_args()
torch.set_num_threads(a.threads); cv2.setNumThreads(1); random.seed(26); np.random.seed(26); torch.manual_seed(26); BS = 8
W, H = {True: 832, False: 512}, {True: 320, False: 512}  # wide photos, upright photos
def load(n): return [r for r in json.load(open(f'{a.data}/cut/{n}.json'))]
def sample(r, train):
    wide = r['full'][0] >= r['full'][1]; w, h = W[wide], H[wide]; im = cv2.imread(r['f']); ih, iw = im.shape[:2]; b = np.array(r['box'], np.float32).reshape(-1, 4) * [iw, ih, iw, ih]
    sx, sy = w / iw, h / ih; ox = oy = 0.
    if train:
        k = math.exp(random.uniform(-.35, .55)); sx, sy = sx * k * random.uniform(.9, 1.1), sy * k * random.uniform(.9, 1.1); fx, fy = w - iw * sx, h - ih * sy
        ox, oy = random.uniform(min(fx, 0), max(fx, 0)), random.uniform(min(fy, 0), max(fy, 0))
        if len(b) and k > 1:  # keep one of the holes in view
            c = b[random.randrange(len(b))]; ox = min(max(ox, w * .05 - c[0] * sx), w * .95 - c[0] * sx); oy = min(max(oy, h * .05 - c[1] * sy), h * .95 - c[1] * sy)
    im = cv2.warpAffine(im, np.float32([[sx, 0, ox], [0, sy, oy]]), (w, h), flags=cv2.INTER_AREA if sx < 1 else cv2.INTER_LINEAR, borderValue=(114, 114, 114)); b = b * [sx, sy, sx, sy] + [ox, oy, 0, 0]
    if train:
        if random.random() < .5: im = im[:, ::-1]; b[:, 0] = w - b[:, 0]
        f = im.astype(np.float32); m = f.mean(); f = (f - m) * random.uniform(.6, 1.4) + m * random.uniform(.6, 1.35)
        g = f.mean(2, keepdims=True); f = g + (f - g) * random.uniform(.3, 1.4); f *= np.float32([random.uniform(.92, 1.08) for _ in range(3)])
        if random.random() < .2: f = cv2.GaussianBlur(f, (0, 0), random.uniform(.4, 1.3))
        if random.random() < .15: f += np.random.normal(0, random.uniform(2, 9), f.shape)
        im = f.clip(0, 255).astype(np.uint8)
    full = b[:, 2] * b[:, 3]; l, r_ = np.maximum(b[:, :2] - b[:, 2:] / 2, 0), np.minimum(b[:, :2] + b[:, 2:] / 2, [w, h]); s = np.maximum(r_ - l, 0); part = s[:, 0] * s[:, 1] / np.maximum(full, 1e-6)
    nb = np.concatenate([(l + r_) / 2, s], 1).astype(np.float32); ok = (part > .4) & (s.min(1) >= 5); ig = ~ok & (part > 0)
    return torch.from_numpy(im.transpose(2, 0, 1).copy()).float(), torch.from_numpy(nb[ok]), torch.from_numpy(nb[ig])
@torch.no_grad()
def ap(m, rows, floor=.02):
    """Average precision at half overlap, over all photos together."""
    m.eval(); P, n = [], 0; rows = sorted(rows, key=lambda r: r['full'][0] >= r['full'][1]); up = sum(r['full'][0] < r['full'][1] for r in rows)
    for i in [*range(0, up, 8), *range(up, len(rows), 8)]:
        q = rows[i:min(i + 8, up) if i < up else i + 8]; xs = [sample(r, False) for r in q]; o = flat(m(torch.stack([x[0] for x in xs])))[0]
        for k, (_, t, _) in enumerate(xs):
            n += len(t); p = o[k]; s = (p[:, 4].sigmoid() * p[:, 5].sigmoid()).numpy(); j = s > floor; b = p[j, :4].numpy(); s = s[j]; keep = cv2.dnn.NMSBoxes(np.c_[b[:, :2] - b[:, 2:] / 2, b[:, 2:]].tolist(), s.tolist(), floor, .5) if len(b) else []; used = set()
            for z in sorted(keep, key=lambda z: -s[z]):
                hit = -1; best = .5
                for y, g in enumerate(t.numpy()):
                    if y in used: continue
                    c = np.maximum(np.minimum(b[z, :2] + b[z, 2:] / 2, g[:2] + g[2:] / 2) - np.maximum(b[z, :2] - b[z, 2:] / 2, g[:2] - g[2:] / 2), 0).prod(); v = c / (b[z, 2:].prod() + g[2:].prod() - c)
                    if v >= best: best, hit = v, y
                if hit >= 0: used.add(hit)
                P.append((float(s[z]), hit >= 0))
    P.sort(reverse=True); tp = np.cumsum([x[1] for x in P]); pr = tp / np.arange(1, len(P) + 1) if P else np.zeros(1); rc = tp / max(n, 1) if P else np.zeros(1); pr = np.maximum.accumulate(pr[::-1])[::-1]; return float(np.sum(np.diff(np.r_[0, rc]) * pr)), n
def ahead(batches):
    """Cuts and changes the photos in a thread of its own, so the model never waits for them."""
    line = queue.Queue(6); end = object()
    def fill():
        for q in batches: line.put([sample(r, True) for r in q])
        line.put(end)
    threading.Thread(target=fill, daemon=True).start()
    while (x := line.get()) is not end: yield x
def main():
    m = start(f'{a.data}/w/yolox_tiny.pth', 1, 'tiny').to(memory_format=torch.channels_last); D = m.backbone.backbone; still = [D.stem, D.dark2]
    for s in still:
        for p in s.parameters(): p.requires_grad = False
    br, iq, vb, vi = load('br-train'), load('iq-train'), load('br-val'), load('iq-val')
    pos = [r for r in br if r['box']]; neg = [r for r in br if not r['box']]; ip = [r for r in iq if r['box']]; ineg = [r for r in iq if not r['box']]
    def epoch():
        rows = pos * 3 + random.sample(neg, 900) + ip + random.sample(ineg, 700); out = []
        for w in (True, False):
            q = [r for r in rows if (r['full'][0] >= r['full'][1]) == w]; random.shuffle(q); out += [q[i:i + BS] for i in range(0, len(q) - BS + 1, BS)]
        random.shuffle(out); return out[:a.batches] if a.batches else out
    old = [p for n, p in m.named_parameters() if p.requires_grad and 'backbone.backbone' in n]; new = [p for n, p in m.named_parameters() if p.requires_grad and 'backbone.backbone' not in n]
    opt = torch.optim.AdamW([{'params': old, 'k': .3}, {'params': new, 'k': 1.}], lr=6e-4, weight_decay=.03); per = len(epoch()); total = per * a.epochs; ema = copy.deepcopy(m); step = 0; t0 = time.time(); best, best_at, first = -1., -1, 0
    save = f'{a.out}-resume.pt'
    if os.path.exists(save):
        z = torch.load(save, weights_only=False); m.load_state_dict(z['m']); ema.load_state_dict(z['ema']); opt.load_state_dict(z['opt']); step, best, best_at, first, per, total = z['step'], z['best'], z['best_at'], z['next'], z['per'], z['total']
        random.setstate(z['random']); np.random.set_state(z['numpy']); torch.set_rng_state(z['torch']); print('going on from pass', first, 'step', step, 'best %.3f' % best, flush=True)
    small = vb if len(vb) < 500 else [r for r in vb if r['box']] + [r for r in vb if not r['box']][::4]
    print('batches an epoch', per, 'potholes', sum(len(r['box']) for r in pos + ip), flush=True)
    ran = 0
    for e in range(first, a.epochs):
        m.train(); [s.eval() for s in still]; run = 0.
        for xs in ahead(epoch()):
            k = min(1, (step + 1) / 300) * (.03 + .97 * .5 * (1 + math.cos(math.pi * step / total)))
            for g in opt.param_groups: g['lr'] = 6e-4 * k * g['k']
            l, n = loss(m(torch.stack([x[0] for x in xs]).contiguous(memory_format=torch.channels_last)), [x[1] for x in xs], [torch.zeros(len(x[1]), dtype=torch.long) for x in xs], [x[2] for x in xs])
            opt.zero_grad(set_to_none=True); l.backward(); torch.nn.utils.clip_grad_norm_(m.parameters(), 10.); opt.step(); step += 1; ran += 1; run += float(l.detach()); d = .9995 * (1 - math.exp(-step / 400))
            with torch.no_grad():
                for x, y in zip(ema.state_dict().values(), m.state_dict().values()):
                    if x.dtype.is_floating_point: x.mul_(d).add_(y, alpha=1 - d)
                    else: x.copy_(y)
            if step % 50 == 0: print(e, step, total, 'loss %.2f' % float(l.detach()), 's a step %.2f' % ((time.time() - t0) / ran), flush=True)
            if a.steps and step >= a.steps: return
        x, y = ap(ema, small)[0], ap(ema, vi)[0]; s = (x + y) / 2; print('EPOCH', e, 'loss %.2f' % (run / per), 'Brazil %.3f Iraq %.3f' % (x, y), 'minutes %.0f' % ((time.time() - t0) / 60), flush=True)
        torch.save(ema.state_dict(), f'{a.out}-last.pt'); os.makedirs(f'{a.data}/w/passes', exist_ok=True); torch.save(ema.state_dict(), f'{a.data}/w/passes/{e}.pt')
        if s > best: best, best_at = s, e; torch.save(ema.state_dict(), f'{a.out}-best.pt')
        torch.save({'m': m.state_dict(), 'ema': ema.state_dict(), 'opt': opt.state_dict(), 'step': step, 'best': best, 'best_at': best_at, 'next': e + 1, 'per': per, 'total': total, 'random': random.getstate(), 'numpy': np.random.get_state(), 'torch': torch.get_rng_state()}, save + '.new'); os.replace(save + '.new', save)
        # The rule was written in docs/held-out.json before the run: stop after three passes without a better tuning score.
        if e - best_at >= 3: print('STOPPED: no better tuning score for three passes', flush=True); break
if __name__ == '__main__': main()
