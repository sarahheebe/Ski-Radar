"""Sunshine measured by the GOES-19 weather satellite, for testing."""
import json, urllib.parse
from common import fetch, save_json
from weather_points import PTS, START, END

p = dict(latitude=",".join(str(v[0]) for v in PTS.values()), longitude=",".join(str(v[1]) for v in PTS.values()), start_date=START, end_date=END, timezone="UTC",
         hourly="shortwave_radiation,direct_radiation,diffuse_radiation,terrestrial_radiation", models="noaa_goes19")
d = json.loads(fetch("https://satellite-api.open-meteo.com/v1/archive?" + urllib.parse.urlencode(p, safe=","), timeout=240))
print({k: sum(x is not None for x in v) for k, v in d[0]["hourly"].items()})
save_json("goes.json", d)
