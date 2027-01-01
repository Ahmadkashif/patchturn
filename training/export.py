"""Writes the two finders as ONNX files. export.py DATA OUT-DIRECTORY [WEIGHTS of our finder]"""
import os, sys, numpy as np, torch
os.environ['ORT_DISABLE_TELEMETRY'] = '1'
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from model import YOLOX, start
D, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True)
def write(m, name, h, w):
    m.eval(); x = torch.rand(1, 3, h, w) * 255; f = f'{OUT}/{name}.onnx'
    torch.onnx.export(m, (x,), f, input_names=['photo'], output_names=['a', 'b', 'c'], dynamic_axes={'photo': {2: 'h', 3: 'w'}, **{k: {2: k + 'h', 3: k + 'w'} for k in 'abc'}}, opset_version=17, dynamo=False)
    import onnxruntime as ort
    s = ort.InferenceSession(f, providers=['CPUExecutionProvider'])
    for h2, w2 in ((h, w), (h + 64, w - 64)):  # a second shape, so the free sizes are tested too
        y = torch.rand(1, 3, h2, w2) * 255
        with torch.no_grad(): t = m(y)
        print(name, (h2, w2), 'largest difference', max(float(np.abs(p - q.numpy()).max()) for p, q in zip(s.run(None, {'photo': y.numpy()}), t)))
    print(name, round(os.path.getsize(f) / 1e6, 1), 'MB')
W = sys.argv[3] if len(sys.argv) > 3 else f'{D}/w/passes/4.pt'  # the pass that docs/passes.json names
if os.path.exists(W):
    m = YOLOX(1, 'tiny'); m.load_state_dict(torch.load(W, map_location='cpu', weights_only=True)); write(m, 'patchturn-1', 320, 832)
write(start(f'{D}/w/yolox_tiny.pth', 80, 'tiny'), 'yolox-tiny-coco', 384, 960)
