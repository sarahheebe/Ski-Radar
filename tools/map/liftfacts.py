"""Adds to each lift on the map what kind it is, its mountain (from the resort's feed), and its speed, ride, capacity and year
(from Lift Blog's table). Run after export3.py; needs tools/data/feed.py and tools/data/lifts.py to have been run."""
import json, re
norm = lambda s: re.sub(r'[^a-z0-9]', '', s.lower()); P = '/home/claude/ski-radar/public/data/places.json'
p = json.load(open(P)); feed = {norm(l['Name']): l for l in json.load(open('/home/claude/data/feed/feed.json'))['lifts']}
rows = json.load(open('/home/claude/data/lifts/lifts.json')); H = rows[0]; B = {norm(r[1]): dict(zip(H, r)) for r in rows[1:] if r[0] == 'Operating'}
alias = {'eastvillagegondola': 'eastvillagegondolai', 'eastvillagegondolamidstation': 'eastvillagegondolaii'}
kind = {'High Speed Quad': 'High-speed quad', 'High Speed Six': 'High-speed six-pack with bubbles', 'Quad': 'Quad chair', 'Triple': 'Triple chair', 'Double': 'Double chair', 'Gondola 10': '10-person gondola', 'Gondola 4': '4-person gondola'}
for l in p['lifts']:
    b = B[alias.get(l['k'], l['k'])]; l['a'] = feed[l['k']]['area']; l['ty'] = kind[b['Type']]; l['y'] = int(b['Years of Operation'][:4]); l['v'] = round(int(b['Line Speed']) * 0.00508, 2); l['c'] = int(b['Capacity']); l['m'] = float(b['Ride Time'])
json.dump(p, open(P, 'w'), separators=(',', ':'), ensure_ascii=False)
for l in p['lifts']: print(l['n'], l['a'], l['ty'], l['y'], l['v'], l['c'], l['m'])
