"""Short connecting trails from OpenStreetMap that are not on the resort's list of runs: directions use them to get from one run to the next.
Run after spots.py; adds them to public/data/spots.json."""
import json
from geo import *
E0, N0 = 456500.0, 4499400.0; D = '/home/claude/ski-radar/public/data/'
R = json.load(open(D + 'runs.json')); P = json.load(open(D + 'places.json')); own = {norm(x['n']) for x in R['runs']} | {norm(base(x['n'])) for x in R['runs']}; near = []
for x in R['runs']:
    for g in x.get('g') or []:
        X = Y = w = 0; p = []; ws = []
        for k in range(1, len(g), 3): X += g[k]; Y += g[k + 1]; w += g[k + 2]; p.append((X, Y)); ws.append(w / 2)
        if len(p) > 1: near.append(LineString(p).buffer(sum(ws) / len(ws) + 40))
    if x.get('p'): near.append(Polygon([(x['p'][2 * k], x['p'][2 * k + 1]) for k in range(len(x['p']) // 2)]).buffer(40))
for l in P['lifts']:
    for i in (0, len(l['p']) - 2): near.append(Point(l['p'][i], l['p'][i + 1]).buffer(70))
cover = unary_union([a.buffer(-34) for a in near[:len(R['runs'])]]); near = unary_union(near); out = []
for w in WAYS:
    if (w['name'] and w['key'] in own) or w['L'].length > 450 or w['diff'] == 'expert': continue
    L = LineString([(a - E0, N0 - b) for a, b in w['L'].coords]); a, b = L.coords[0], L.coords[-1]
    if L.difference(cover).length < 25 or not near.contains(Point(a)) or not near.contains(Point(b)): continue
    q = L.simplify(1.5).coords; out.append([0 if w['diff'] == 'easy' or w['type'] == 'connection' else 1] + [round(v) for p in q for v in p])
s = json.load(open(D + 'spots.json')); s = s['spots'] if isinstance(s, dict) else s
json.dump(dict(spots=s, joins=out), open(D + 'spots.json', 'w'), separators=(',', ':'), ensure_ascii=False); print(len(out), 'connecting trails', sum(len(o) // 2 for o in out), 'points')
