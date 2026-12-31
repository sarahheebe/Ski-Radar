# The published site in the engine iPhones use: opens with the brief, then the mountain; the menu; how hard a run is.
import os, subprocess, sys, urllib.request
subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', 'playwright'], check=True); subprocess.run([sys.executable, '-m', 'playwright', 'install', '--with-deps', 'webkit'], check=True, stdout=subprocess.DEVNULL)
from playwright.sync_api import sync_playwright
OUT = os.environ['OUT']; U = 'https://sarahheebe.github.io/Ski-Radar/'
with sync_playwright() as p:
    for look in ('light', 'dark'):
        b = p.webkit.launch(); c = b.new_context(**{**p.devices['iPhone 14'], 'color_scheme': look}); g = c.new_page(); L = []; g.on('pageerror', lambda e: L.append(str(e)[:300])); g.goto(U)
        try:
            g.wait_for_function("document.getElementById('briefp').open", timeout=60000); g.wait_for_timeout(1500); g.screenshot(path=f'{OUT}/{look}1.png'); g.tap('#briefp .x'); g.wait_for_timeout(7000); g.screenshot(path=f'{OUT}/{look}2.png')
            print('LINE', look, 'loading over', not g.evaluate("document.body.classList.contains('loading')"), 'edge', g.evaluate("(()=>{const e=document.querySelector('.edge'),s=getComputedStyle(e),r=e.getBoundingClientRect(),h=document.elementsFromPoint(innerWidth/2,4)[0];return [r.width,r.height,s.backgroundColor,s.webkitBackgroundClip,h&&h.id||h&&h.className]})()"), 'y', g.evaluate("getComputedStyle(document.getElementById('side')).transform"), flush=True)
            g.evaluate("document.querySelector('#grab').dispatchEvent(new Event('x'))"); g.evaluate("__sr.select(__sr.S.runs.findIndex(r=>r.name==='Rattler'))"); g.wait_for_timeout(3500); g.tap('#card header h2'); g.wait_for_timeout(900); g.screenshot(path=f'{OUT}/{look}3.png'); print('LINE', g.evaluate("document.querySelector('.hard').innerText"), flush=True)
        except Exception as e: print('LINE failed', str(e)[:500]); g.screenshot(path=f'{OUT}/{look}x.png')
        print('LINE errors', L, flush=True); b.close()
open(f'{OUT}/now.json', 'wb').write(urllib.request.urlopen(U + 'now.json').read())
