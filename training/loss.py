"""SimOTA assignment and losses, as in the YOLOX paper."""
import torch, torch.nn.functional as F
from model import flat

def iou(a, b):
    """Every box of a against every box of b, as centre and size."""
    al, ar, bl, br = a[:, None, :2] - a[:, None, 2:] / 2, a[:, None, :2] + a[:, None, 2:] / 2, b[None, :, :2] - b[None, :, 2:] / 2, b[None, :, :2] + b[None, :, 2:] / 2
    i = (torch.min(ar, br) - torch.max(al, bl)).clamp(min=0).prod(-1); return i / (a[:, None, 2:].prod(-1) + b[None, :, 2:].prod(-1) - i + 1e-9)

@torch.no_grad()
def assign(p, g, st, box, cls):
    """Which cells answer for which drawn box: near its centre, and cheapest."""
    c = (g + .5) * st; d = (c[None] - box[:, None, :2]).abs()
    inbox = (d < box[:, None, 2:] / 2).all(-1); near = (d < 1.5 * st[None]).all(-1); ok = near.any(0)
    idx = ok.nonzero()[:, 0]
    if not len(idx): return idx, idx, idx.float()
    q = p[idx]; u = iou(box, q[:, :4]); prob = (q[:, 5:].sigmoid() * q[:, 4:5].sigmoid()).sqrt().clamp(1e-6, 1 - 1e-6)
    t = F.one_hot(cls, prob.shape[1]).float(); c1 = -(t[:, None] * prob.log()[None] + (1 - t[:, None]) * (1 - prob).log()[None]).sum(-1)
    cost = c1 - 3 * (u + 1e-8).log() + 1e6 * ~(near & inbox)[:, idx] + 1e8 * ~near[:, idx]
    m = torch.zeros_like(cost, dtype=torch.bool); k = u.topk(min(10, len(idx)), 1).values.sum(1).int().clamp(min=1)
    for i in range(len(box)): m[i, cost[i].topk(int(k[i]), largest=False).indices] = True
    m &= near[:, idx]
    two = m.sum(0) > 1
    if two.any(): best = cost[:, two].argmin(0); m[:, two] = False; m[best, two.nonzero()[:, 0]] = True
    j, i = m.nonzero(as_tuple=True); return idx[i], j, u[j, i]

def loss(maps, boxes, classes, ignore):
    """`ignore` holds areas where something was seen but not surely labelled: no penalty there."""
    out, g, st = flat(maps); lb = lo = lc = 0.; n = 0; obj_t = torch.zeros(out.shape[:2]); obj_w = torch.ones(out.shape[:2])
    for b in range(len(out)):
        if len(ignore[b]):
            c = (g + .5) * st; q = ignore[b]; obj_w[b][((c[None] - q[:, None, :2]).abs() < q[:, None, 2:] / 2).all(-1).any(0)] = 0
        if not len(boxes[b]): continue
        i, j, u = assign(out[b], g, st, boxes[b], classes[b])
        if not len(i): continue
        n += len(i); obj_t[b, i] = 1; obj_w[b, i] = 1; p = out[b, i]; t = boxes[b][j]
        l = torch.max(p[:, :2] - p[:, 2:4] / 2, t[:, :2] - t[:, 2:] / 2); r = torch.min(p[:, :2] + p[:, 2:4] / 2, t[:, :2] + t[:, 2:] / 2); w = (r - l).clamp(min=0).prod(-1)
        v = w / (p[:, 2:4].prod(-1) + t[:, 2:].prod(-1) - w + 1e-9); lb = lb + (1 - v ** 2).sum()
        lc = lc + F.binary_cross_entropy_with_logits(p[:, 5:], F.one_hot(classes[b][j], p.shape[1] - 5).float() * u[:, None], reduction='sum')
    lo = (F.binary_cross_entropy_with_logits(out[..., 4], obj_t, reduction='none') * obj_w).sum(); return (5 * lb + lo + lc) / max(n, 1), n
