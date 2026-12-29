"""Names, ratings and areas of every run and lift, from the resort's own public status feed. Used when the map is built."""
import json, os
import requests
OUT = os.environ.get('OUT', '.'); d = requests.get('https://mtnpowder.com/feed?resortId=49', headers={'User-Agent': 'Ski Radar map builder (free, non-commercial)'}, timeout=60).json()
lst = lambda v: v if isinstance(v, list) else [v] if v else []
runs, lifts = [], []
for a in lst(d.get('MountainAreas') or d.get('GroomingAreas')):
    for t in lst(a.get('Trails')): runs.append({k: t.get(k) for k in ('Name', 'Difficulty', 'TrailIcon', 'Id', 'Moguls', 'Glades') if t.get(k) not in (None, '--')} | {'area': a.get('Name')})
    for l in lst(a.get('Lifts')): lifts.append({k: l.get(k) for k in ('Name', 'LiftType', 'Capacity', 'Id', 'Hours') if l.get(k) not in (None, '--')} | {'area': a.get('Name')})
json.dump({'runs': runs, 'lifts': lifts}, open(f'{OUT}/feed.json', 'w'), indent=0); print(len(runs), 'runs', len(lifts), 'lifts'); print(runs[:3], lifts[:2])

import collections
print('statuses', collections.Counter((t.get('StatusEnglish'), t.get('Status')) for a in lst(d.get('MountainAreas')) for t in lst(a.get('Trails')))); print([(t.get('Name'), t.get('StatusEnglish'), t.get('Grooming')) for a in lst(d.get('MountainAreas')) for t in lst(a.get('Trails')) if 'ower' in str(t.get('StatusEnglish')) or 'pper' in str(t.get('StatusEnglish'))])
print('lifts', collections.Counter(l.get('StatusEnglish') for a in lst(d.get('MountainAreas')) for l in lst(a.get('Lifts'))))
