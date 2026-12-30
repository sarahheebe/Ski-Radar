"""Bowls and tree areas stop short of the runs beside them and of one another, with rounded corners: nothing on the map crosses its neighbour's edge.
Run after export3.py. Reads and rewrites the areas in public/data/runs.json; the full outlines come from runs_cfg.py and OpenStreetMap."""
import json, sys
import numpy as np
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
F = '/home/claude/ski-radar/public/data/runs.json'; GAP, ROUND = 6.5, 9.0
R = json.load(open(F)); runs = R['runs']
def gauss(a, s=1.4):   # the same smoothing the page draws with
    r = int(np.ceil(2.5 * s)); k = np.exp(-(np.arange(-r, r + 1) ** 2) / (2 * s * s)); o = []
    for i in range(len(a)): q = [(i + j, k[j + r]) for j in range(-r, r + 1) if 0 <= i + j < len(a)]; o.append(sum(a[j] * w for j, w in q) / sum(w for _, w in q))
    return o
def ribbon(g):
    X = Y = W = 0; P = []
    for k in range(1, len(g), 3): X += g[k]; Y += g[k + 1]; W += g[k + 2]; P.append((X, Y, W / 2))
    w = gauss([p[2] for p in P]); return unary_union([unary_union([Point(P[i][:2]).buffer(w[i], 16), Point(P[i + 1][:2]).buffer(w[i + 1], 16)]).convex_hull for i in range(len(P) - 1) if P[i][:2] != P[i + 1][:2]])
def outline(x):
    try:
        from runs_cfg import AREAS
        if x['n'] in AREAS: return Polygon(AREAS[x['n']]).buffer(0)
    except Exception as e: print('no source outlines:', e)
    return Polygon([(x['p'][2 * k], x['p'][2 * k + 1]) for k in range(len(x['p']) // 2)]).buffer(0)
lines = unary_union([ribbon(g) for x in runs for g in x.get('g') or []]); taken = []
for x in sorted((x for x in runs if x.get('p')), key=lambda x: -outline(x).area):
    full = outline(x); P = full.difference(lines.buffer(GAP))
    for q in taken: P = P.difference(q.buffer(GAP))
    P = P.buffer(-ROUND).buffer(ROUND); parts = sorted(getattr(P, 'geoms', [P]), key=lambda g: -g.area); P = parts[0].buffer(4).buffer(-4); P = Polygon(P.exterior).simplify(0.45); taken.append(P)
    c = np.array(P.exterior.coords)[:-1]; x['p'] = [round(float(v), 1) for v in c.ravel()]; A = x['ax']; ax = []
    for k in range(3): q = Point(A[2 * k], A[2 * k + 1]); inside = P.buffer(-6); q = q if inside.contains(q) else inside.exterior.interpolate(inside.exterior.project(q)); ax += [round(q.x), round(q.y)]
    x['ax'] = ax; print(x['n'], 'from %.0f to %.0f m2' % (full.area, P.area), len(c), 'points; other parts', [round(g.area) for g in parts[1:]], 'closest neighbour %.1f m' % P.distance(lines), 'overlap', round(P.intersection(lines).area, 1), 'ax', A, '>', ax)
if '--dry' not in sys.argv: json.dump(R, open(F, 'w'), separators=(',', ':'), ensure_ascii=False)
