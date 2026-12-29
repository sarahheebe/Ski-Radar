"""Aerial photos (USDA NAIP, under 1 m per pixel) of the resort, for tracing the real edges of every run."""
import json, os
import numpy as np, rasterio
from PIL import Image
from rasterio.enums import Resampling
from rasterio.transform import from_bounds
from rasterio.vrt import WarpedVRT
import planetary_computer as pc
from common import OUT, fetch, save_json

os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_MULTIRANGE="YES", GDAL_HTTP_MERGE_CONSECUTIVE_RANGES="YES")
Image.MAX_IMAGE_PIXELS = None
box = [-111.540, 40.565, -111.415, 40.655]
d = json.loads(fetch("https://planetarycomputer.microsoft.com/api/stac/v1/search", data=json.dumps(dict(collections=["naip"], bbox=box, limit=200)).encode(), headers={"Content-Type": "application/json"}))
by = {}
for f in d["features"]:
    by.setdefault(int(f["properties"]["datetime"][:4]), []).append(f)
print({k: (len(v), v[0]["properties"].get("gsd"), sorted({x["properties"]["datetime"][:10] for x in v})) for k, v in sorted(by.items())}, flush=True)
year = max(by)
B = (454600.0, 4491200.0, 464600.0, 4500200.0)
RES = 1.0
W, H = int((B[2] - B[0]) / RES), int((B[3] - B[1]) / RES)
T = from_bounds(*B, W, H)
out = np.zeros((4, H, W), "uint8")
for f in by[year]:
    href = pc.sign(f["assets"]["image"]["href"])
    with rasterio.open(href) as ds, WarpedVRT(ds, crs="EPSG:26912", transform=T, width=W, height=H, resampling=Resampling.average) as v:
        a = v.read()
        m = a.max(0) > 0
        out[:, m] = a[:, m]
        print(f["id"], ds.crs, ds.shape, float(m.mean()), flush=True)
Image.fromarray(np.moveaxis(out[:3], 0, -1)).save(os.path.join(OUT, "naip_rgb.jpg"), quality=87)
Image.fromarray(out[3]).save(os.path.join(OUT, "naip_nir.jpg"), quality=86)
save_json("naip.json", dict(year=year, bounds=B, res=RES, dates=sorted({x["properties"]["datetime"][:10] for x in by[year]}), covered=float((out.max(0) > 0).mean())))
