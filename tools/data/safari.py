"""Opens the live page in the browser engine iPhones use and looks at the drawings on it."""
import json, os, subprocess, sys
subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', 'playwright'], check=True); subprocess.run([sys.executable, '-m', 'playwright', 'install', '--with-deps', 'webkit'], check=True, stdout=subprocess.DEVNULL)
from playwright.sync_api import sync_playwright
OUT = os.environ.get('OUT', '.'); URL = os.environ.get('SITE', 'https://ski-radar.vercel.app/')
LOOK = """(id) => { const c = document.getElementById(id) ?? document.querySelector(id); if (!c) return null; const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 0; const q = [0.1, 0.5, 0.9].map((f) => Array.from(g.getImageData(Math.floor(c.width * f), c.height >> 1, 1, 1).data)); return { size: [c.width, c.height], shown: [c.clientWidth, c.clientHeight], filled: +(n / (d.length / 4)).toFixed(3), q }; }"""
with sync_playwright() as p:
    for name, o in (('phone', p.devices['iPhone 14']), ('wide', dict(viewport=dict(width=1280, height=800), device_scale_factor=2))):
        b = p.webkit.launch(); g = b.new_context(**o).new_page(); logs = []; g.on('pageerror', lambda e: logs.append('ERROR ' + str(e)[:500])); g.on('console', lambda m: logs.append(m.type + ': ' + m.text[:300])); g.goto(URL)
        try:
            g.wait_for_function('window.__sr&&window.__sr.S.D', timeout=90000); g.wait_for_timeout(9000); print(name, 'time bar', json.dumps(g.evaluate(LOOK, 'heat')), 'dpr', g.evaluate('devicePixelRatio'), 'body', g.evaluate('document.body.className'))
            print('  shape test', json.dumps(g.evaluate("""() => { const o = {}; for (const [k, w, r] of [['a', 526, 14], ['b', 526.6, 14], ['c', 500, 14]]) { const c = document.createElement('canvas'); c.width = w; c.height = 28; const g = c.getContext('2d'), gr = g.createLinearGradient(24, 0, w - 24, 0); gr.addColorStop(0, 'rgb(100 150 200)'); gr.addColorStop(1, 'rgb(200 50 90)'); g.beginPath(); g.roundRect(0, 0, c.width, c.height, r); g.clip(); g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height); o[k] = Array.from(g.getImageData(200, 14, 1, 1).data); } return o; }""")))
            g.screenshot(path=f'{OUT}/{name}.png'); g.evaluate("window.dispatchEvent(new Event('resize'))"); g.wait_for_timeout(600); print('  after a resize', json.dumps(g.evaluate(LOOK, 'heat'))); g.screenshot(path=f'{OUT}/{name}-2.png')
            g.evaluate("__sr.select(3)"); g.wait_for_timeout(2500); print('  chart', json.dumps(g.evaluate(LOOK, '.chart canvas')), 'slope', json.dumps(g.evaluate(LOOK, '.prof canvas'))); g.screenshot(path=f'{OUT}/{name}-3.png')
        except Exception as e: print(name, 'failed', str(e)[:600]); g.screenshot(path=f'{OUT}/{name}.png')
        print('  logs', logs[:10], flush=True); b.close()
