"""The scores we publish. final.py tune [LEAST ONE] | final.py score   (run `find.ts` and `dark.py find` over the folders first)
tune:  on the tuning photos only, prints what each least score would give, and writes docs/frozen.json for the one passed as LEAST. ONE is what a hole needs that only one photo shows.
score: reads docs/frozen.json and scores the held-out sets, Italy first. Run once."""
import json, os, sys, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from score import ap, at_alarms, crew
R = lambda p: json.load(open(p)); D = 'data'
def pair(name): return R(f'{D}/l/{name}.json'), R(f'{D}/f/{name}-ours.json'), R(f'{D}/f/{name}-dark.json')
if sys.argv[1] == 'tune':
    A = {n: pair(n) for n in ('br-val', 'iq-val')}
    for n, (L, G, K) in A.items():
        print(n, 'AP50 ours %.3f dark %.3f' % (ap(L, G), ap(L, K)))
        for c in (.1, .15, .2, .25, .3, .35, .4, .45, .5, .55, .6): print('  %.2f' % c, crew(L, G, c))
    if len(sys.argv) > 2:
        c = float(sys.argv[2]); both = lambda k: ({f'{n}/{f}': v for n, x in A.items() for f, v in x[0].items()}, {f'{n}/{f}': x[k][f] for n, x in A.items() for f in x[0]})
        far = crew(*both(1), c)['false_alarms_per_100_photos']; simple = at_alarms(*both(2), far)
        json.dump({'written': datetime.datetime.now().isoformat(timespec='minutes'), 'least': c, 'false_alarms_per_100_tuning_photos': far, 'least_simple': simple, 'pass': R('docs/passes.json')['use'], 'one_photo_at_least': float(sys.argv[3]), 'two_photos_at_least': c, 'chosen_on': 'the tuning photos from Brazil and Iraq only'}, open('docs/frozen.json', 'w'), indent=1); print(open('docs/frozen.json').read())
else:
    F = R('docs/frozen.json'); out = {'frozen': F, 'sets': []}
    for n in sys.argv[2:]:
        L, G, K = pair(n); x = {'set': n, 'ours': {'ap50': round(ap(L, G), 3), **crew(L, G, F['least'])}, 'simple': {'ap50': round(ap(L, K), 3), **crew(L, K, F['least_simple'])}}; out['sets'].append(x); print(json.dumps(x, indent=1))
    p = 'docs/scores.json'; old = R(p)['sets'] if os.path.exists(p) else []; done = {x['set'] for x in old}; assert not done & {x['set'] for x in out['sets']}, 'already scored'
    out['sets'] = old + out['sets']; json.dump(out, open(p, 'w'), indent=1)
    j = lambda n: R(f'docs/{n}.json'); json.dump({'frozen': F, 'sets': out['sets'], 'order': j('order-result'), 'joining': j('joining-result'), 'blur': j('blur-audit')}, open('src/product/results.json', 'w'), indent=1)
