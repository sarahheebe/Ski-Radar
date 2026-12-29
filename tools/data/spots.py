"""Where hotels, restaurants, shops and lodges are: follows the resort's own "Get directions" links to their coordinates,
and asks the US Census geocoder for street addresses."""
import json, os, re, time, urllib.parse
import requests
OUT = os.environ.get('OUT', '.'); UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) Ski Radar map builder'}
G = 'https://maps.app.goo.gl/'
LINKS = {
    'Snow Park Lodge': 'VNFqE8djcvCYGxgE7', 'Silver Lake ticket and rental': 'FV9ZGDv5EeSY4ZSy9', 'Jordanelle ticket office': 'XJ4dsLyqEHvR7V1E8', 'Deer Valley Cafe': 'FBXxnnHciJRx2QeB9', 'Carpenter Cafe': 'Hx7tEB7644UebzfT8',
    'The Brass Tag': 'StigadoKvwoejmBd8', 'Cast and Cut': 'JPUUsdiGwdU8E2Mt7', "Edgar's Apres": '3KMci8dDsQB5w5nX8', 'Royal Street Cafe': 'Ekvvr9HAhpMJDheN7', 'Sticky Wicket': 'A2senPywcSzqyFLD8', 'Silver Lake Restaurant': 'EBsxCtnszXnyB3cx7',
    'Daly Lift': 'AackNMGxLhAvensY8', 'East Village Restaurant': '3cGbPeddbqEVjiMZ7', 'Fireside Dining': '9JBpE8wzHLkc1rJ96', 'Empire Canyon Grill': 'd7LMYVYkeWAT8eon7', 'Chute Eleven': 'BHHVBnenkExcPvFfA', 'Montage ski services': 'tpC2yRbQe7BZkWjk8',
    'Stein Eriksen ski services': 'jcaPSvzA9iu1r8cM8', 'St Regis ski services': '4JRHsSSFLASfRTw19', 'Grand Hyatt ski services': '313a9dD2ksiZdjdv5', 'Signatures at Silver Lake': 'FdrEPoemSyVbGQu66', 'Mercantile Empire': 'UJNDiZebUL4oN85x9',
}
ADDR = {
    'Snow Park Lodge': '2250 Deer Valley Dr S', 'Deer Valley Plaza': '1375 Deer Valley Dr S', 'Canopy Deer Valley': '2288 W Deer Hollow Rd', 'Stein Eriksen Lodge': '7700 Stein Way', 'St Regis': '2300 Deer Valley Dr E', 'Montage': '9100 Marsac Ave', 'Goldener Hirsch': '7570 Royal St',
    'The Chateaux': '7815 Royal St', 'Grand Hyatt': '1702 Glencoe Mountain Way', 'Lodges at Deer Valley': '2900 Deer Valley Dr E', 'Silver Baron Lodge': '2880 Deer Valley Dr E', 'Silver Lake Lodge': '7600 Royal St', 'Empire Canyon Lodge': '9200 Marsac Ave', 'Stag Lodge': '8200 Royal St',
}
out = {'links': {}, 'addresses': {}}
for n, c in LINKS.items():
    u = G + c; hops = []
    try:
        for _ in range(6):
            r = requests.get(u, headers=UA, allow_redirects=False, timeout=30); hops.append(u[:400]); loc = r.headers.get('Location')
            if not loc: break
            u = urllib.parse.urljoin(u, loc)
        s = urllib.parse.unquote(' '.join(hops + [u])); m = re.search(r'!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)', s); a = re.search(r'@(-?\d+\.\d+),(-?\d+\.\d+)', s); q = re.search(r'[?&](?:q|daddr|destination)=([^&]+)', s); p = re.search(r'/place/([^/@]+)', s)
        out['links'][n] = {'pin': [float(v) for v in m.groups()] if m else None, 'view': [float(v) for v in a.groups()] if a else None, 'name': (p or q).group(1).replace('+', ' ') if (p or q) else None, 'url': u[:300]}
    except Exception as e: out['links'][n] = {'error': str(e)[:200]}
    print(n, out['links'][n]); time.sleep(0.6)
for n, a in ADDR.items():
    try:
        r = requests.get('https://geocoding.geo.census.gov/geocoder/locations/onelineaddress', params={'address': f'{a}, Park City, UT 84060', 'benchmark': 'Public_AR_Current', 'format': 'json'}, headers=UA, timeout=40).json()['result']['addressMatches']
        out['addresses'][n] = [[m['matchedAddress'], m['coordinates']['y'], m['coordinates']['x']] for m in r[:2]]
    except Exception as e: out['addresses'][n] = {'error': str(e)[:200]}
    print(n, out['addresses'][n]); time.sleep(0.4)
json.dump(out, open(f'{OUT}/spots.json', 'w'), indent=1)
