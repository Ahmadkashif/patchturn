"""The YOLOX detector (Ge et al. 2021, arXiv:2107.08430), written out small so its layer names match the
Apache-2.0 weights published by Megvii at github.com/Megvii-BaseDetection/YOLOX (release 0.1.1rc0)."""
import torch, torch.nn as nn, torch.nn.functional as F

STRIDES = (8, 16, 32)

class Conv(nn.Module):
    def __init__(s, i, o, k, st=1, g=1):
        super().__init__(); s.conv = nn.Conv2d(i, o, k, st, k // 2, groups=g, bias=False); s.bn = nn.BatchNorm2d(o, eps=1e-3, momentum=.03)
    def forward(s, x): return F.silu(s.bn(s.conv(x)))
class DW(nn.Module):
    def __init__(s, i, o, k, st=1): super().__init__(); s.dconv = Conv(i, i, k, st, i); s.pconv = Conv(i, o, 1)
    def forward(s, x): return s.pconv(s.dconv(x))
class Bottleneck(nn.Module):
    def __init__(s, c, add, dw): super().__init__(); s.conv1 = Conv(c, c, 1); s.conv2 = (DW if dw else Conv)(c, c, 3); s.add = add
    def forward(s, x): y = s.conv2(s.conv1(x)); return x + y if s.add else y
class CSP(nn.Module):
    def __init__(s, i, o, n, add, dw):
        super().__init__(); h = o // 2; s.conv1 = Conv(i, h, 1); s.conv2 = Conv(i, h, 1); s.conv3 = Conv(o, o, 1); s.m = nn.Sequential(*[Bottleneck(h, add, dw) for _ in range(n)])
    def forward(s, x): return s.conv3(torch.cat((s.m(s.conv1(x)), s.conv2(x)), 1))
class Focus(nn.Module):
    def __init__(s, o): super().__init__(); s.conv = Conv(12, o, 3)
    def forward(s, x): return s.conv(torch.cat((x[..., ::2, ::2], x[..., 1::2, ::2], x[..., ::2, 1::2], x[..., 1::2, 1::2]), 1))
class SPP(nn.Module):
    def __init__(s, c): super().__init__(); s.conv1 = Conv(c, c // 2, 1); s.conv2 = Conv(c * 2, c, 1)
    def forward(s, x): x = s.conv1(x); return s.conv2(torch.cat([x] + [F.max_pool2d(x, k, 1, k // 2) for k in (5, 9, 13)], 1))
class Dark(nn.Module):
    def __init__(s, b, n, dw):
        super().__init__(); C = DW if dw else Conv; s.stem = Focus(b)
        s.dark2 = nn.Sequential(C(b, b * 2, 3, 2), CSP(b * 2, b * 2, n, True, dw)); s.dark3 = nn.Sequential(C(b * 2, b * 4, 3, 2), CSP(b * 4, b * 4, 3 * n, True, dw))
        s.dark4 = nn.Sequential(C(b * 4, b * 8, 3, 2), CSP(b * 8, b * 8, 3 * n, True, dw)); s.dark5 = nn.Sequential(C(b * 8, b * 16, 3, 2), SPP(b * 16), CSP(b * 16, b * 16, n, False, dw))
    def forward(s, x): x = s.dark2(s.stem(x)); a = s.dark3(x); b = s.dark4(a); return a, b, s.dark5(b)
class Neck(nn.Module):
    def __init__(s, w, dw):
        super().__init__(); a, b, c = (int(v * w) for v in (256, 512, 1024)); C = DW if dw else Conv; s.backbone = Dark(int(64 * w), 1, dw)
        s.lateral_conv0 = Conv(c, b, 1); s.C3_p4 = CSP(2 * b, b, 1, False, dw); s.reduce_conv1 = Conv(b, a, 1); s.C3_p3 = CSP(2 * a, a, 1, False, dw)
        s.bu_conv2 = C(a, a, 3, 2); s.C3_n3 = CSP(2 * a, b, 1, False, dw); s.bu_conv1 = C(b, b, 3, 2); s.C3_n4 = CSP(2 * b, c, 1, False, dw)
    def forward(s, x):
        up = lambda t: F.interpolate(t, scale_factor=2.0, mode='nearest'); x2, x1, x0 = s.backbone(x)
        f0 = s.lateral_conv0(x0); f1 = s.reduce_conv1(s.C3_p4(torch.cat([up(f0), x1], 1))); p2 = s.C3_p3(torch.cat([up(f1), x2], 1))
        p1 = s.C3_n3(torch.cat([s.bu_conv2(p2), f1], 1)); return p2, p1, s.C3_n4(torch.cat([s.bu_conv1(p1), f0], 1))
class Head(nn.Module):
    def __init__(s, nc, w, dw):
        super().__init__(); h = int(256 * w); C = DW if dw else Conv; two = lambda: nn.ModuleList(nn.Sequential(C(h, h, 3), C(h, h, 3)) for _ in STRIDES); one = lambda o: nn.ModuleList(nn.Conv2d(h, o, 1) for _ in STRIDES)
        s.stems = nn.ModuleList(Conv(int(c * w), h, 1) for c in (256, 512, 1024)); s.cls_convs = two(); s.reg_convs = two(); s.cls_preds = one(nc); s.reg_preds = one(4); s.obj_preds = one(1)
    def forward(s, xs):
        out = []
        for i, x in enumerate(xs):
            x = s.stems[i](x); r = s.reg_convs[i](x); out.append(torch.cat([s.reg_preds[i](r), s.obj_preds[i](r), s.cls_preds[i](s.cls_convs[i](x))], 1))
        return out
class YOLOX(nn.Module):
    """Gives raw maps. `boxes` turns them into centre, size, and logits in pixels of the input."""
    def __init__(s, nc=80, size='tiny'):
        super().__init__(); w, dw = {'tiny': (.375, False), 'nano': (.25, True)}[size]; s.backbone = Neck(w, dw); s.head = Head(nc, w, dw)
    def forward(s, x): return s.head(s.backbone(x))

def grid(shapes, device='cpu'):
    g, st = [], []
    for (h, w), k in zip(shapes, STRIDES):
        y, x = torch.meshgrid(torch.arange(h), torch.arange(w), indexing='ij'); g.append(torch.stack((x, y), -1).reshape(-1, 2)); st.append(torch.full((h * w, 1), k))
    return torch.cat(g).float().to(device), torch.cat(st).float().to(device)
def flat(maps):
    g, st = grid([m.shape[-2:] for m in maps]); o = torch.cat([m.flatten(2).permute(0, 2, 1) for m in maps], 1)
    return torch.cat([(o[..., :2] + g) * st, torch.exp(o[..., 2:4].clamp(max=8)) * st, o[..., 4:]], -1), g, st

def start(path, nc, size):
    """COCO weights for everything but the last class layer, which is new."""
    m = YOLOX(nc, size); w = torch.load(path, map_location='cpu', weights_only=True)['model']
    if nc != 80: w = {k: v for k, v in w.items() if 'cls_preds' not in k}
    miss, extra = m.load_state_dict(w, strict=False); assert not extra and all('cls_preds' in k for k in miss), (miss, extra)
    if nc != 80:
        for p in m.head.cls_preds: nn.init.normal_(p.weight, std=.01); nn.init.constant_(p.bias, -2.)
        for p in m.head.obj_preds: p.bias.data -= 2.
    return m
