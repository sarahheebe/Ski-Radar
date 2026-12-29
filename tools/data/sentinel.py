"""Clear Sentinel-2 pictures of the resort (10 to 20 m), from the free archive on AWS."""
import json, os, urllib.parse
import numpy as np, rasterio
from rasterio.enums import Resampling
from rasterio.transform import from_bounds
from rasterio.vrt import WarpedVRT
from common import OUT, fetch, save_json

os.environ.update(AWS_NO_SIGN_REQUEST="YES", GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif", GDAL_HTTP_MULTIRANGE="YES")
box = [-111.532, 40.578, -111.430, 40.646]
feats, seen = [], set()
for a, b in [("2025-12-01", "2026-04-10"), ("2026-10-01", "2026-12-29")]:
    body = dict(collections=["sentinel-2-l2a"], bbox=box, datetime=f"{a}T00:00:00Z/{b}T23:59:59Z", limit=200, query={"eo:cloud_cover": {"lt": 85}})
    d = json.loads(fetch("https://earth-search.aws.element84.com/v1/search", data=json.dumps(body).encode(), headers={"Content-Type": "application/json"}))
    feats += d["features"]
B = (456500.0, 4491600.0, 465300.0, 4499400.0); W, H = 880, 780
T = from_bounds(*B, W, H)
rows = []


def read(url, res=Resampling.bilinear, w=W, h=H):
    with rasterio.open("/vsicurl/" + url) as ds, WarpedVRT(ds, crs="EPSG:32612", transform=from_bounds(*B, w, h), width=w, height=h, resampling=res) as v:
        return v.read(1)


for f in sorted(feats, key=lambda f: f["properties"]["datetime"]):
    p = f["properties"]; day = p["datetime"][:10]
    if day in seen: continue
    try:
        scl = read(f["assets"]["scl"]["href"], Resampling.nearest)
        cover = float((scl > 0).mean()); cloud = float(np.isin(scl, [3, 8, 9, 10]).mean()); snow = float((scl == 11).mean())
        rows.append(dict(day=day, time=p["datetime"], id=f["id"], cover=round(cover, 3), cloud=round(cloud, 3), snow=round(snow, 3), baseline=p.get("s2:processing_baseline"), offset=p.get("earthsearch:boa_offset_applied"), sun=(p.get("view:sun_elevation"), p.get("view:sun_azimuth"))))
        print(rows[-1], flush=True)
        if cover > .98: seen.add(day)
        rows[-1]["feat"] = f
    except Exception as e:
        print(day, "failed", e, flush=True)
good = sorted([r for r in rows if r["cover"] > .98 and r["cloud"] < .06], key=lambda r: r["day"])
pick = good if len(good) <= 14 else [good[i] for i in np.linspace(0, len(good) - 1, 14).round().astype(int)]
if good and good[-1] not in pick: pick.append(good[-1])
for r in pick:
    A = r["feat"]["assets"]
    bands = {k: read(A[k]["href"]).astype("uint16") for k in ("blue", "green", "red", "nir")}
    bands |= {k: read(A[k]["href"], Resampling.nearest, W // 2, H // 2).astype("uint16") for k in ("nir08", "swir16", "swir22")}
    bands["scl"] = read(A["scl"]["href"], Resampling.nearest, W // 2, H // 2).astype("uint8")
    np.savez_compressed(os.path.join(OUT, f"s2_{r['day']}.npz"), **bands)
    print("saved", r["day"], flush=True)
for r in rows: r.pop("feat", None)
save_json("s2_scenes.json", rows)
