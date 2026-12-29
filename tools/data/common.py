"""Shared settings for the map-data jobs. The area is Deer Valley, Utah, with a margin around it."""
import json, os, time, urllib.request, urllib.parse

BBOX = dict(s=40.575, w=-111.545, n=40.670, e=-111.400)   # the resort and a little around it
OUT = os.environ.get("OUT", "out")
UA = {"User-Agent": "SkiRadar-map-builder/1.0 (https://github.com/sarahheebe/ski-radar)"}
os.makedirs(OUT, exist_ok=True)


def fetch(url, data=None, tries=4, timeout=180, headers=None):
    """Get a page, waiting longer after each failure."""
    for k in range(tries):
        try:
            req = urllib.request.Request(url, data=data, headers={**UA, **(headers or {})})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except Exception as e:
            print(f"  try {k + 1} failed: {e}", flush=True)
            if k == tries - 1:
                raise
            time.sleep(20 * (k + 1))


def get_json(url, **kw):
    return json.loads(fetch(url, **kw))


def save_json(name, obj):
    p = os.path.join(OUT, name)
    with open(p, "w") as f:
        json.dump(obj, f, separators=(",", ":"))
    print("saved", p, os.path.getsize(p), flush=True)
