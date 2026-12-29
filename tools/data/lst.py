"""Snow surface temperature seen by satellite (MODIS, 1 km), for checking the snow model. Read from Microsoft's free Planetary Computer."""
import json, os, urllib.parse
import numpy as np, rasterio
from rasterio.warp import transform
from common import fetch, save_json, get_json

os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR")
P = {"bald": (40.6128, -111.4790), "flagstaff": (40.6155, -111.5010), "empire": (40.6130, -111.5190), "baldeagle": (40.6300, -111.4850), "park_peak": (40.6060, -111.4650), "littlebaldy": (40.6370, -111.4620), "bigdutch": (40.6190, -111.4560)}
out = []
for c in ["modis-11A1-061", "modis-21A2-061"][:1]:
    tok = get_json(f"https://planetarycomputer.microsoft.com/api/sas/v1/token/{c}")["token"]
    for a, b in [("2025-12-05", "2026-04-05"), ("2026-12-01", "2026-12-29")]:
        body = dict(collections=[c], bbox=[-111.52, 40.60, -111.45, 40.64], datetime=f"{a}T00:00:00Z/{b}T23:59:59Z", limit=500)
        d = json.loads(fetch("https://planetarycomputer.microsoft.com/api/stac/v1/search", data=json.dumps(body).encode(), headers={"Content-Type": "application/json"}))
        print(c, a, len(d["features"]), flush=True)
        for f in d["features"]:
            row = dict(id=f["id"], start=f["properties"].get("start_datetime") or f["properties"].get("datetime"))
            try:
                for k in ("LST_Day_1km", "LST_Night_1km", "Day_view_time", "Night_view_time", "QC_Day", "QC_Night"):
                    if k not in f["assets"]: continue
                    with rasterio.open("/vsicurl/" + f["assets"][k]["href"] + "?" + tok) as ds:
                        xs, ys = transform("EPSG:4326", ds.crs, [v[1] for v in P.values()], [v[0] for v in P.values()])
                        row[k] = [int(v[0]) for v in ds.sample(zip(xs, ys))]
                out.append(row)
            except Exception as e:
                print(f["id"], "failed", str(e)[:160], flush=True)
save_json("modis_lst.json", dict(points=P, rows=out)); print(len(out), out[:2])
