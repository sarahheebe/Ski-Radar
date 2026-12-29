"""Measured snow surface temperatures at research sites (ESM-SnowMIP, Menard and others 2019, doi 10.1594/PANGAEA.897575), for testing the snow model."""
import io, os, zipfile
import numpy as np, netCDF4
from common import OUT, fetch

raw = None
for u in ["https://hs.pangaea.de/Projects/ESM-SnowMIP/ESM-SnowMIP_all.zip", "https://store.pangaea.de/Projects/ESM-SnowMIP/ESM-SnowMIP_all.zip"]:
    try:
        raw = fetch(u, tries=2, timeout=900); print(u, len(raw)); break
    except Exception as e:
        print(u, "failed", e)
z = zipfile.ZipFile(io.BytesIO(raw))
for i in z.infolist(): print(i.filename, i.file_size)
for site in ["snb", "swa", "rme", "wfj", "cdp", "sap", "sod"]:
    try:
        met = [n for n in z.namelist() if f"met_insitu_{site}" in n and n.endswith(".nc")][0]
        obs = [n for n in z.namelist() if f"obs_insitu_{site}" in n and n.endswith(".nc")][0]
        m, o = netCDF4.Dataset("m", memory=z.read(met)), netCDF4.Dataset("o", memory=z.read(obs))
        out = {}
        tm = m.variables["time"]
        out["t0"] = str(netCDF4.num2date(tm[0], tm.units)); out["dt"] = str(netCDF4.num2date(tm[1], tm.units) - netCDF4.num2date(tm[0], tm.units))
        for k, v in m.variables.items():
            if v.ndim >= 1 and v.shape[0] == len(tm) and k != "time": out["m_" + k] = np.ma.filled(v[:].astype("float32"), np.nan).reshape(len(tm), -1)[:, 0]
        to = o.variables["time"]
        out["o_time0"] = str(netCDF4.num2date(to[0], to.units)); out["o_time_units"] = to.units; out["o_time"] = np.asarray(to[:], "float64")
        for k, v in o.variables.items():
            if v.ndim >= 1 and v.shape[0] == len(to) and k != "time" and v.ndim == 1: out["o_" + k] = np.ma.filled(v[:].astype("float32"), np.nan)
        print(site, met, out["t0"], out["dt"], len(tm), "|", out["o_time0"], len(to), {k: (int(np.isfinite(v).sum()) if isinstance(v, np.ndarray) else v) for k, v in out.items() if k.startswith(("m_", "o_"))}, flush=True)
        for n, d in (("met", m), ("obs", o)): print(site, n, {k: getattr(d, k) for k in d.ncattrs()} if site in ("snb", "swa") else "", flush=True)
        np.savez_compressed(os.path.join(OUT, f"{site}.npz"), **out)
    except Exception as e:
        print(site, "failed", repr(e), flush=True)
