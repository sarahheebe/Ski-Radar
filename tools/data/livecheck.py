# The published site: does the line about the least and the most ice keep to one day, on every open run?
import os, subprocess, sys, json, urllib.request
subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', 'playwright'], check=True); subprocess.run([sys.executable, '-m', 'playwright', 'install', '--with-deps', 'chromium'], check=True, stdout=subprocess.DEVNULL)
from playwright.sync_api import sync_playwright
OUT = os.environ['OUT']; U = 'https://sarahheebe.github.io/Ski-Radar/'
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    for n, w, h, q in (('computer', 1440, 900, 'r/steins-way/'), ('phone', 390, 844, 'r/steins-way/')):
        c = b.new_context(viewport=dict(width=w, height=h), device_scale_factor=2 if w < 700 else 1, has_touch=w < 700, is_mobile=w < 700, reduced_motion='reduce'); g = c.new_page(); L = []; g.on('pageerror', lambda e: L.append(str(e)[:200])); g.goto(U + q); g.wait_for_function("window.__sr&&__sr.S.D&&document.querySelector('#card h2')", timeout=90000); g.wait_for_timeout(9000)
        print('LINE', n, g.evaluate("document.querySelector('#card .turn').textContent"), '| numbers of', g.evaluate('new Date(__sr.S.D.at).toISOString()'), L, flush=True); g.screenshot(path=f'{OUT}/{n}.png')
        if n == 'computer':
            r = g.evaluate("""()=>{const o=[];for(const r of __sr.S.runs){__sr.select(r.idx,{fly:false,push:false});const t=document.querySelector('#card .turn')?.textContent||'';if(/ice/i.test(t))o.push(r.name+': '+t)}return o}"""); print('LINE runs with it', len(r), flush=True); [print('LINE  ', x, flush=True) for x in r[:12]]
        c.close()
    b.close()
open(f'{OUT}/now.json', 'wb').write(urllib.request.urlopen(U + 'now.json').read())
