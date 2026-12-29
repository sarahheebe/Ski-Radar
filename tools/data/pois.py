"""Hotels, restaurants, parking, lodges and ski shops around the resort, from OpenStreetMap through the public Overpass service."""
from common import BBOX, save_json
B = f"({BBOX['s']},{BBOX['w']},{BBOX['n']},{BBOX['e']})"
Q = f"""[out:json][timeout:120];
(nwr["tourism"~"^(hotel|chalet|apartment|guest_house|alpine_hut|information|resort)$"]{B};
 nwr["amenity"~"^(restaurant|cafe|bar|pub|fast_food|food_court|parking|ski_rental|ski_school|toilets|bus_station|clinic|first_aid)$"]{B};
 nwr["shop"~"^(ski|sports|rental|outdoor|clothes|convenience|supermarket|deli|bakery|coffee)$"]{B};
 nwr["leisure"~"^(resort|sports_centre)$"]["name"]{B};
 nwr["building"]["name"]{B};nwr["emergency"="ski_patrol"]{B};nwr["highway"="bus_stop"]["name"]{B};
 nwr["office"="ski_patrol"]{B};nwr["landuse"~"^(retail|commercial|winter_sports)$"]["name"]{B};);
out tags center bb;"""
HOSTS = ["https://overpass-api.de/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"]
import json, urllib.parse
from common import fetch
for h in HOSTS:
    try:
        d = json.loads(fetch(h, data=urllib.parse.urlencode({"data": Q}).encode(), tries=3, timeout=200))
        if d.get("elements"): print(h, len(d["elements"]), "elements", d["osm3s"]["timestamp_osm_base"]); save_json("pois.json", d); break
    except Exception as e: print(h, e)
else: raise SystemExit("OpenStreetMap could not be read")
