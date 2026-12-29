"""Hotels, food, parking, lodges and ski shops for the map. Positions: the resort's own "Get directions" links and street addresses
(tools/data/spots.py) and OpenStreetMap buildings. Hours: deervalley.com/explore-the-mountain/hours-of-operation, read on 29 December 2026."""
import json, re
from pyproj import Transformer
TI = Transformer.from_crs(26912, 4326, always_xy=True); E0, N0 = 456500.0, 4499400.0
every = '0123456'; H = lambda a, b, d=every: [d, a, b]; hm = lambda h, m=0: h * 60 + m
W_S = '3456' + '0'; T_S = '456' + '0'   # Wednesday to Sunday, Thursday to Sunday
S = [
 # day lodges
 ('Snow Park Lodge', 'lodge', 3052, 787, 'Snow Park', None, 'Tickets, ski school, child care, lockers'), ('Silver Lake Lodge', 'lodge', 2215, 2488, 'Silver Lake', None, 'Tickets, lockers'), ('Empire Canyon Lodge', 'lodge', 365, 3235, 'Empire Canyon', None, None),
 # hotels
 ('The St. Regis Deer Valley', 'stay', 3390, 680, 'Snow Park', None, None), ('Montage Deer Valley', 'stay', 213, 3152, 'Empire Canyon', None, None), ('Stein Eriksen Lodge', 'stay', 1972, 2442, 'Silver Lake', None, None), ('Goldener Hirsch', 'stay', 2150, 2428, 'Silver Lake', None, None), ('The Chateaux Deer Valley', 'stay', 2040, 2345, 'Silver Lake', None, None),
 ('Grand Hyatt Deer Valley', 'stay', 6145, 2653, 'East Village', None, None), ('Canopy Deer Valley', 'stay', 5356, 1125, 'Jordanelle', None, None), ("Trail's End Lodge", 'stay', 2928, 610, 'Snow Park', None, None), ('Black Diamond Lodge', 'stay', 3106, 889, 'Snow Park', None, None), ('The Lodges at Deer Valley', 'stay', 3239, 34, 'Snow Park', None, None), ('Silver Baron Lodge', 'stay', 3145, 191, 'Snow Park', None, None),
 ('Stein Eriksen Residences', 'stay', 2226, 1342, 'Silver Lake', None, None), ('Flagstaff Lodge', 'stay', 1151, 2353, 'Empire Pass', None, None), ('Grand Lodge', 'stay', 822, 2622, 'Empire Pass', None, None), ('One Empire Pass', 'stay', 1127, 2191, 'Empire Pass', None, None),
 # food
 ('Snow Park Restaurant', 'eat', 3060, 775, 'Snow Park Lodge', [H(480, hm(17, 30))], 'Food until 2:30 PM, drinks after'), ('Carpenter Café', 'eat', 3041, 782, 'Snow Park Lodge', [H(480, hm(17))], None), ('Cast & Cut', 'eat', 3022, 836, 'Snow Park Lodge', [H(hm(17, 30), hm(21), T_S)], None), ("Edgar's Après", 'eat', 3010, 816, 'Snow Park Lodge', [H(hm(11, 30), hm(17, 30))], None),
 ('Deer Valley Café', 'eat', 2654, 149, 'Deer Valley Plaza', [H(480, hm(15, 30))], None), ('The Brass Tag', 'eat', 3227, 26, 'The Lodges at Deer Valley', [H(hm(17), hm(21))], None),
 ('Silver Lake Restaurant', 'eat', 2208, 2484, 'Silver Lake Lodge', [H(510, hm(16))], None), ('Royal Street Café', 'eat', 2233, 2514, 'Silver Lake Lodge', [H(hm(11, 30), hm(15, 30))], None), ('The Sticky Wicket', 'eat', 2228, 2520, 'Silver Lake Lodge', [H(hm(11, 30), hm(18))], None), ('Daly Lift', 'eat', 2230, 2533, 'Silver Lake Lodge', [H(510, hm(14, 30))], None),
 ("Snowshoe Tommy's", 'eat', 2718, 3857, 'Top of Bald Mountain', [H(540, hm(15, 30))], None), ("Cushing's Cabin", 'eat', 1005, 3735, 'Top of Flagstaff Mountain', [H(540, hm(15))], None), ('East Village Restaurant', 'eat', 6121, 2662, 'East Village', [H(480, hm(16, 30))], None),
 ('Empire Canyon Grill', 'eat', 381, 3252, 'Empire Canyon Lodge', [H(hm(10, 30), hm(14, 30))], None), ('Fireside Dining', 'eat', 358, 3245, 'Empire Canyon Lodge', [H(hm(17, 30), hm(22), W_S)], None), ('Chute Eleven', 'eat', 303, 3241, 'Outside Empire Canyon Lodge', [H(hm(11), hm(18), W_S)], '21 and over'),
 ('Apex', 'eat', 184, 3123, 'Montage', None, None), ('Burgers & Bourbon', 'eat', 267, 3198, 'Montage', None, None), ("Daly's Pub", 'eat', 248, 3168, 'Montage', None, None), ('Yama Sushi', 'eat', 235, 3155, 'Montage', None, None), ('Vista Lounge', 'eat', 157, 3144, 'Montage', None, None), ('Buzz Coffee', 'eat', 185, 3139, 'Montage', None, None),
 # ski shops
 ('Snow Park Rentals', 'shop', 3041, 796, 'Snow Park Lodge', [H(450, hm(18))], 'Ski and boot rental, tuning'), ('Silver Lake Rentals', 'shop', 2222, 2505, 'Silver Lake Lodge', [H(450, hm(17))], 'Ski and boot rental, tuning'), ('East Village Rentals', 'shop', 6048, 2947, 'East Village', [H(450, hm(17))], 'Ski and boot rental, tuning'),
 ('Deer Valley Store', 'shop', 3046, 770, 'Snow Park Lodge', None, 'Clothes and gear'), ('Deer Valley Chalet', 'shop', 3056, 798, 'Snow Park Lodge', None, 'Clothes and gear'), ('Signatures at Silver Lake', 'shop', 2209, 2449, 'Silver Lake Village', None, 'Clothes and gifts'), ('Deer Valley Mercantile', 'shop', 390, 3240, 'Empire Canyon Lodge', None, 'Clothes and gear'),
 # parking
 ('Snow Park parking', 'park', 3026, 444, 'Snow Park', None, 'Free. Lot 2 is for cars with 3 or more people on weekends and holidays.'), ('Snow Park lower parking', 'park', 2607, 110, 'Snow Park', None, 'Free'), ('East Village parking', 'park', 6286, 3083, 'East Village', None, 'Free'), ('East Village outer parking', 'park', 6983, 2532, 'East Village', None, 'Free'), ('Jordanelle parking', 'park', 5281, 1241, 'Jordanelle', None, 'Free with a season pass or 3 or more people in the car. Everyone else pays.'),
]
out = []; ids = set()
for n, t, x, y, a, h, note in S:
    i = re.sub(r'[^a-z0-9]+', '-', n.lower().replace('é', 'e').replace('è', 'e').replace("'", '')).strip('-'); assert i not in ids, i; ids.add(i); lo, la = TI.transform(x + E0, N0 - y)
    out.append({k: v for k, v in dict(i=i, n=n, t=t, x=x, y=y, a=a, h=h, o=note, g=[round(la, 6), round(lo, 6)]).items() if v is not None})
json.dump(dict(spots=out, joins=[]), open('/home/claude/ski-radar/public/data/spots.json', 'w'), separators=(',', ':'), ensure_ascii=False);   # joins.py fills in the rest
print(len(out), {t: sum(s['t'] == t for s in out) for t in ('lodge', 'stay', 'eat', 'shop', 'park')})
