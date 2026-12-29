"""Times how smoothly the live page moves, in the browsers people use, on a Mac with a graphics chip."""
import json, os, sys, time
from playwright.sync_api import sync_playwright
OUT = os.environ.get('OUT', '/tmp/out'); URL = os.environ.get('SITE', 'https://ski-radar.vercel.app/')
MOVE = """async (kind) => { const c = document.getElementById('map'), S = [], M = window.__sr.M, r = c.getBoundingClientRect(), X = r.left + r.width * .62, Y = r.top + r.height * .45; let on = true, last = 0; const tick = (t) => { if (last) S.push(t - last); last = t; if (on) requestAnimationFrame(tick); }; requestAnimationFrame(tick); c.setPointerCapture = () => 0; const E = (t, x, y, b = 1) => c.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: y, pointerId: 7, pointerType: 'mouse', button: kind === 'turn' ? 2 : 0, buttons: b, bubbles: true })), nap = (ms) => new Promise((q) => setTimeout(q, ms)), frame = () => new Promise((q) => requestAnimationFrame(q));
 if (kind === 'zoom') { for (let i = 0; i < 90; i++) { c.dispatchEvent(new WheelEvent('wheel', { clientX: X, clientY: Y, deltaY: i < 45 ? -34 : 34, bubbles: true, cancelable: true })); await frame(); } } else { E('pointerdown', X, Y); for (let i = 1; i <= 110; i++) { E('pointermove', X + 190 * Math.sin(i / 16), Y + 120 * Math.sin(i / 11)); await frame(); } E('pointerup', X, Y, 0); } await nap(500); on = false; delete c.setPointerCapture; S.splice(0, 3); const q = S.slice().sort((a, b) => a - b), at = (f) => +q[Math.floor(f * (q.length - 1))].toFixed(1); return { frames: S.length, median: at(.5), p90: at(.9), p99: at(.99), worst: at(1), over33: S.filter((v) => v > 33).length }; }"""
res = {}
with sync_playwright() as p:
    for name in sys.argv[1:] or ['firefox', 'webkit', 'chromium']:
        try:
            b = getattr(p, name).launch(headless=False, **({'args': ['--use-angle=metal', '--ignore-gpu-blocklist']} if name == 'chromium' else {}))
            g = b.new_context(viewport=dict(width=1440, height=860), device_scale_factor=2).new_page(); logs = []; g.on('console', lambda m: logs.append(m.type + ': ' + m.text[:300])); g.on('pageerror', lambda e: logs.append('ERROR ' + str(e)[:500])); t = time.time(); g.goto(URL); g.wait_for_function('window.__sr&&window.__sr.M&&window.__sr.S.D', timeout=60000); ready = time.time() - t; g.wait_for_timeout(3000)
            gpu = g.evaluate("(()=>{const c=document.createElement('canvas'),g=c.getContext('webgl2'),e=g.getExtension('WEBGL_debug_renderer_info');return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER)})()"); r = dict(gpu=gpu, ready=round(ready, 2), start=g.evaluate('__sr.M.info()'), marks=g.evaluate("Object.fromEntries(performance.getEntriesByType('mark').map(m=>[m.name,Math.round(m.startTime)]))"), files=g.evaluate("performance.getEntriesByType('resource').filter(r=>/terrain|now|worker|scene|main/.test(r.name)).map(r=>[r.name.split('/').pop().slice(0,14),Math.round(r.startTime),Math.round(r.responseEnd)])")); g.screenshot(path=f'{OUT}/{name}-0.png')
            for k in ('drag', 'zoom', 'turn'): r['far ' + k] = g.evaluate(MOVE, k); g.wait_for_timeout(500)
            g.evaluate("__sr.M.cam.go({x:2350,z:3300,d:1300,pol:62,az:10},0)"); g.wait_for_timeout(900)
            for k in ('drag', 'zoom', 'turn'): r['near ' + k] = g.evaluate(MOVE, k); g.wait_for_timeout(500)
            g.screenshot(path=f'{OUT}/{name}-1.png'); g.evaluate("document.getElementById('all').click()"); g.wait_for_timeout(1500); r['all drag'] = g.evaluate(MOVE, 'drag'); g.screenshot(path=f'{OUT}/{name}-2.png'); r['end'] = g.evaluate('__sr.M.info()'); r['logs'] = logs[:12]; res[name] = r; b.close()
        except Exception as e: res[name] = dict(error=str(e)[:900])
        print(name, json.dumps(res[name])[:3500], flush=True)
json.dump(res, open(f'{OUT}/speed.json', 'w'), indent=1)
