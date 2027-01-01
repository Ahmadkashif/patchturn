"""Runs every pass of the training through the product's own code on all tuning photos, and names the one to use.
passes.py DATA   The rule is in docs/rules.json. Weights: DATA/w/passes/0.pt, 1.pt, ... Passes that were scored before are not run again."""
import glob, json, os, subprocess, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
from score import ap
D = os.path.abspath(sys.argv[1]); R = lambda p: json.load(open(p)); out = 'docs/passes.json'; S = R(out)['passes'] if os.path.exists(out) else {}
for w in sorted(glob.glob(f'{D}/w/passes/*.pt'), key=lambda p: int(os.path.basename(p)[:-3])):
    k = os.path.basename(w)[:-3]
    if k in S: continue
    d = f'{D}/p/{k}'; subprocess.run([sys.executable, f'{H}/export.py', D, f'{d}/models', w], check=True)
    for n in ('br-val', 'iq-val'): subprocess.run(['node', f'{H}/find.ts', f'{D}/raw/{n}', f'{d}/{n}.json'], check=True, cwd=d, env={**os.environ, 'ORT_DISABLE_TELEMETRY': '1'})
    b, i = (ap(R(f'{D}/l/{n}.json'), R(f'{d}/{n}.json')) for n in ('br-val', 'iq-val')); S[k] = {'brazil': round(b, 4), 'iraq': round(i, 4), 'mean': round((b + i) / 2, 4)}
    best = max(S, key=lambda x: (S[x]['mean'], -int(x))); json.dump({'what': 'Average precision at half overlap, on all 881 Brazilian and 600 Iraqi tuning photos', 'passes': S, 'use': best}, open(out, 'w'), indent=1); print(k, S[k], 'best so far', best, flush=True)
