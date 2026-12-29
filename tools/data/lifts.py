"""Type, year, speed and capacity of each lift, from Lift Blog's published table for Deer Valley (credited on the site)."""
import csv, io, json, os
import requests
OUT = os.environ.get('OUT', '.'); U = 'https://docs.google.com/spreadsheets/d/12DAWFxj5kobIgAO1UTq8seWxi75MajC6p_yPRD6yZzo/pub?gid=718980962&single=true&output=csv'
r = requests.get(U, headers={'User-Agent': 'Mozilla/5.0 (Ski Radar map builder)'}, timeout=60); print(r.status_code, len(r.text)); rows = list(csv.reader(io.StringIO(r.text)))
json.dump(rows, open(f'{OUT}/lifts.json', 'w'), indent=0)
for x in rows: print(x[:15])
