"""Ground height from the U.S. Geological Survey (3DEP), and tree height from the Meta / WRI canopy map."""
import json, math, os, sys
import numpy as np, rasterio
from rasterio.enums import Resampling
from rasterio.transform import from_bounds
from rasterio.warp import reproject, transform_bounds
from common import BBOX, OUT, fetch
import urllib.parse

UTM = "EPSG:26912"
SVC = "https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage"


def dem(name, bounds, res):
    """bounds in UTM metres; asks in pieces because the service limits the size of one picture"""
    x0, y0, x1, y1 = bounds
    W, H = round((x1 - x0) / res), round((y1 - y0) / res)
    out = np.full((H, W), np.nan, "float32")
    step = 2000
    for r in range(0, H, step):
        for c in range(0, W, step):
            h, w = min(step, H - r), min(step, W - c)
            bb = (x0 + c * res, y1 - (r + h) * res, x0 + (c + w) * res, y1 - r * res)
            q = dict(bbox=",".join(f"{v:.3f}" for v in bb), bboxSR=26912, imageSR=26912, size=f"{w},{h}", format="tiff",
                     pixelType="F32", noDataInterpretation="esriNoDataMatchAny", interpolation="RSP_BilinearInterpolation", f="image")
            raw = fetch(SVC + "?" + urllib.parse.urlencode(q))
            with rasterio.MemoryFile(raw) as m, m.open() as ds:
                a = ds.read(1).astype("float32")
                a[a < -1000] = np.nan
                out[r:r + h, c:c + w] = a
            print(name, r, c, float(np.nanmin(a)), float(np.nanmax(a)), flush=True)
    t = from_bounds(x0, y0, x1, y1, W, H)
    np.savez_compressed(os.path.join(OUT, name + ".npz"), z=np.round(out * 10).astype("int32"), bounds=np.array(bounds), res=res)
    return out, t


w, s, e, n = transform_bounds("EPSG:4326", UTM, BBOX["w"], BBOX["s"], BBOX["e"], BBOX["n"])
box = (math.floor(w / 100) * 100, math.floor(s / 100) * 100, math.ceil(e / 100) * 100, math.ceil(n / 100) * 100)
print("box", box)
z, t = dem("dem4", box, 4)
cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
dem("dem_wide", (cx - 32000, cy - 32000, cx + 32000, cy + 32000), 40)

# ---- trees ----
def quadkey(lon, lat, zoom):
    x = int((lon + 180) / 360 * 2 ** zoom)
    sl = math.sin(math.radians(lat))
    y = int((0.5 - math.log((1 + sl) / (1 - sl)) / (4 * math.pi)) * 2 ** zoom)
    return "".join(str(((x >> i) & 1) + 2 * ((y >> i) & 1)) for i in range(zoom - 1, -1, -1))


keys = sorted({quadkey(lo, la, 9) for lo in (BBOX["w"], BBOX["e"]) for la in (BBOX["s"], BBOX["n"])})
print("canopy tiles", keys)
H, W = z.shape
chm = np.zeros((H, W), "float32")
os.environ.update(AWS_NO_SIGN_REQUEST="YES", GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif")
ok = False
for k in keys:
    for base in ("https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/",):
        try:
            with rasterio.open(f"/vsicurl/{base}{k}.tif") as ds:
                print(k, ds.crs, ds.shape, ds.dtypes, flush=True)
                part = np.zeros((H, W), "float32")
                reproject(rasterio.band(ds, 1), part, dst_transform=t, dst_crs=UTM, resampling=Resampling.max, src_nodata=255, dst_nodata=0)
                part[~np.isfinite(part) | (part > 60)] = 0
                chm = np.maximum(chm, part)
                ok = True
        except Exception as ex:
            print("canopy tile failed", k, ex, flush=True)
print("canopy ok", ok, "share over 3 m:", float((chm > 3).mean()), "95th pct", float(np.percentile(chm[chm > 3], 95)) if ok else None)
np.savez_compressed(os.path.join(OUT, "chm4.npz"), h=np.round(chm * 4).astype("uint8"), bounds=np.array(box), res=4)
