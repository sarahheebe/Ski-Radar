"""Hourly readings from government snow stations (USDA SNOTEL), and which National Weather Service stations are close."""
import json, urllib.parse
from common import fetch, save_json, get_json

T = "814:UT:SNTL,684:UT:SNTL,366:UT:SNTL,820:UT:SNTL,330:UT:SNTL,628:UT:SNTL,766:UT:SNTL"
B = "https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/"
meta = get_json(B + "stations?" + urllib.parse.urlencode(dict(stationTriplets=T, returnStationElements="true"), safe=":,"))
save_json("snotel_meta.json", meta)
for s in meta:
    print(s["stationTriplet"], s["name"], s["latitude"], s["longitude"], s["elevation"],
          sorted({(e["elementCode"], e["durationName"]) for e in s.get("stationElements", []) if e["durationName"] == "HOURLY" and (e.get("endDate") or "2100") > "2026"}), flush=True)
rows = {}
for a, b in [("2025-11-01", "2026-02-28"), ("2026-03-01", "2026-06-30"), ("2026-10-15", "2026-12-29")]:
    d = get_json(B + "data?" + urllib.parse.urlencode(dict(stationTriplets=T, elements="TOBS,SNWD,WTEQ,PREC,RHUM,RHUMV,SRADV,WSPDV,WSPDX,WDIRV,TAVG", duration="HOURLY", beginDate=a, endDate=b), safe=":,"))
    for st in d:
        for el in st["data"]:
            rows.setdefault(st["stationTriplet"], {}).setdefault(el["stationElement"]["elementCode"], []).extend([(v["date"], v.get("value")) for v in el["values"]])
save_json("snotel_hourly.json", rows)
print({k: {e: len(v) for e, v in r.items()} for k, r in rows.items()})
try:
    d = get_json("https://api.weather.gov/gridpoints/SLC/114,168/stations?limit=80", headers={"Accept": "application/geo+json"})
    st = [(f["properties"]["stationIdentifier"], f["properties"]["name"], f["geometry"]["coordinates"], (f["properties"].get("elevation") or {}).get("value"), f["properties"].get("provider"), f["properties"].get("subProvider")) for f in d["features"]]
    save_json("nws_stations.json", st)
    for s in st[:40]: print(s)
    got = {}
    for s in st[:30]:
        try:
            o = get_json(f"https://api.weather.gov/stations/{s[0]}/observations?limit=30", tries=1)
            fs = [f["properties"] for f in o["features"]]
            got[s[0]] = [{k: (p.get(k) or {}).get("value") if isinstance(p.get(k), dict) else p.get(k) for k in ("timestamp", "temperature", "dewpoint", "windSpeed", "windGust", "relativeHumidity", "textDescription")} for p in fs]
            print(s[0], len(fs), got[s[0]][0] if fs else None, flush=True)
        except Exception as e:
            print(s[0], "none", e, flush=True)
    save_json("nws_obs.json", got)
except Exception as e:
    print("NWS failed", e)
