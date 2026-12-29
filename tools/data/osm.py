"""Runs, lifts, roads, water and places from OpenStreetMap, through the public Overpass service."""
import urllib.parse
from common import BBOX, fetch, save_json
import json

B = f"({BBOX['s']},{BBOX['w']},{BBOX['n']},{BBOX['e']})"
SKI = f"""[out:json][timeout:120];
(way["piste:type"]{B};relation["piste:type"]{B};way["aerialway"]{B};
 way["landuse"="winter_sports"]{B};relation["landuse"="winter_sports"]{B};relation["site"="piste"]{B};);
out body geom;"""
BASE = f"""[out:json][timeout:120];
(node["natural"~"peak|saddle"]{B};node["place"]{B};node["amenity"]["name"]{B};node["tourism"]["name"]{B};
 way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified)$"]{B};
 way["natural"="water"]{B};relation["natural"="water"]{B};way["building"]["name"]{B};);
out body geom;"""
HOSTS = ["https://overpass-api.de/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"]


def ask(q):
    body = urllib.parse.urlencode({"data": q}).encode()
    last = None
    for h in HOSTS:
        try:
            d = json.loads(fetch(h, data=body, tries=3, timeout=200))
            if d.get("elements"):
                print(h, len(d["elements"]), "elements", d.get("osm3s", {}).get("timestamp_osm_base"), flush=True)
                return d
            last = d.get("remark")
        except Exception as e:
            last = e
    raise SystemExit(f"OpenStreetMap could not be read: {last}")


save_json("osm_ski.json", ask(SKI))
save_json("osm_base.json", ask(BASE))
