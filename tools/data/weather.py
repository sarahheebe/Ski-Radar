"""Past weather for testing: forecasts as they were issued, and sunshine measured by the GOES-19 satellite (Open-Meteo)."""
import json, urllib.parse
from common import fetch, save_json

PTS = {"base": (40.6379, -111.4789, 2195), "mid": (40.6205, -111.4895, 2469), "summit": (40.6128, -111.4790, 2865), "east": (40.6190, -111.4400, 2015),
       "empire": (40.6135, -111.5150, 2900), "thaynes": (40.6235, -111.5332, 2822)}
START, END = "2025-11-01", "2026-12-28"
HOURLY = ["temperature_2m", "relative_humidity_2m", "dew_point_2m", "precipitation", "rain", "snowfall", "weather_code", "surface_pressure", "cloud_cover",
          "cloud_cover_low", "cloud_cover_mid", "cloud_cover_high", "shortwave_radiation", "direct_radiation", "diffuse_radiation",
          "wind_speed_10m", "wind_gusts_10m", "wind_direction_10m", "freezing_level_height", "snow_depth"]


def om(host, path, **p):
    q = urllib.parse.urlencode({**p, "timezone": "UTC", "wind_speed_unit": "ms"}, safe=",")
    return json.loads(fetch(f"https://{host}{path}?{q}", tries=3, timeout=240))


LL = dict(latitude=",".join(str(v[0]) for v in PTS.values()), longitude=",".join(str(v[1]) for v in PTS.values()), elevation=",".join(str(v[2]) for v in PTS.values()))
out = {"points": PTS}
for m in ["best_match", "gfs_hrrr", "ncep_nbm_conus", "ecmwf_ifs", "gfs_seamless"]:
    try:
        d = om("historical-forecast-api.open-meteo.com", "/v1/forecast", **LL, start_date=START, end_date=END, hourly=",".join(HOURLY), models=m)
        out[m] = d
        h = d[0]["hourly"]
        print(m, "ok", {k: sum(x is not None for x in v) for k, v in h.items() if k != "time"}, flush=True)
    except Exception as e:
        print(m, "failed", e, flush=True)
save_json("om_hist.json", out)

sat = {}
for m in [None, "satellite_radiation_seamless", "noaa_goes19", "noaa_goes_east", "goes19"]:
    try:
        p = dict(latitude=LL["latitude"], longitude=LL["longitude"], start_date=START, end_date=END, hourly="shortwave_radiation,direct_radiation,diffuse_radiation,direct_normal_irradiance,terrestrial_radiation")
        if m: p["models"] = m
        d = om("satellite-api.open-meteo.com", "/v1/archive", **p)
        sat[str(m)] = d
        print("satellite", m, {k: sum(x is not None for x in v) for k, v in d[0]["hourly"].items() if k != "time"}, flush=True)
        if m is None: break
    except Exception as e:
        print("satellite", m, "failed", e, flush=True)
save_json("om_sat.json", sat)

for name, host, path, p in [
    ("om_prev.json", "previous-runs-api.open-meteo.com", "/v1/forecast", dict(start_date="2026-01-01", end_date="2026-04-05", hourly="temperature_2m,temperature_2m_previous_day1,temperature_2m_previous_day2,cloud_cover,cloud_cover_previous_day1,shortwave_radiation,shortwave_radiation_previous_day1", models="best_match")),
    ("om_now.json", "api.open-meteo.com", "/v1/forecast", dict(past_days=14, forecast_days=3, hourly=",".join(HOURLY), minutely_15="temperature_2m,shortwave_radiation,snowfall,precipitation,wind_speed_10m", models="best_match")),
    ("om_now_hrrr.json", "api.open-meteo.com", "/v1/forecast", dict(past_days=7, forecast_days=3, hourly=",".join(HOURLY), models="gfs_hrrr")),
]:
    try:
        d = om(host, path, **LL, **p)
        save_json(name, d)
    except Exception as e:
        print(name, "failed", e, flush=True)
