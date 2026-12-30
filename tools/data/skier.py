"""Opens the live page in Firefox and in Safari's engine, brings the skier out and rides a route, and keeps pictures of him."""
import json, os, subprocess, sys, time
subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', 'playwright'], check=True); subprocess.run([sys.executable, '-m', 'playwright', 'install', '--with-deps', 'webkit', 'firefox'], check=True, stdout=subprocess.DEVNULL)
from playwright.sync_api import sync_playwright
OUT = os.environ.get('OUT', '.'); URL = os.environ.get('SITE', 'https://ski-radar.vercel.app/')
# Firefox only draws in 3D here with a screen, so it gets a pretend one
subprocess.run('sudo apt-get install -y -q xvfb libgl1-mesa-dri libegl1 libglx-mesa0', shell=True, stdout=subprocess.DEVNULL); subprocess.Popen(['Xvfb', ':99', '-screen', '0', '1500x1000x24', '+extension', 'GLX'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(2)
with sync_playwright() as p:
    for name in ('firefox', 'webkit'):
        b = getattr(p, name).launch(**({'headless': False, 'env': {**os.environ, 'DISPLAY': ':99', 'LIBGL_ALWAYS_SOFTWARE': '1'}, 'firefox_user_prefs': {'webgl.force-enabled': True, 'webgl.disabled': False, 'widget.dmabuf.force-enabled': False}} if name == 'firefox' else {})); g = b.new_context(viewport=dict(width=1280, height=800), device_scale_factor=2).new_page(); logs = []; g.on('pageerror', lambda e: logs.append('ERROR ' + str(e)[:500])); g.on('console', lambda m: logs.append(m.type + ': ' + m.text[:300])); J = g.evaluate
        try:
            g.goto(URL + '?detail=3'); g.wait_for_function('window.__sr&&window.__sr.S.D', timeout=120000); g.wait_for_function("!document.getElementById('wait')", timeout=60000); g.wait_for_timeout(2500); print(name, '3D' if J('!!__sr.M.info') else 'flat map', flush=True)
            J("__sr.select(__sr.S.runs.findIndex(r => r.name === 'Success'))"); g.wait_for_timeout(4000); print('  before the click', J('__sr.M.info().skier')); q = g.locator('#card .prof'); q.scroll_into_view_if_needed(); r = g.locator('#card .prof canvas').bounding_box(); g.mouse.click(r['x'] + r['width'] * .45, r['y'] + 70); g.wait_for_timeout(2500); print('  after', json.dumps(J('__sr.M.info().skier'))); g.screenshot(path=f'{OUT}/{name}-run.png')
            g.keyboard.press('Escape'); g.locator('[data-tab=go]').click(); g.wait_for_timeout(900)
            for box, words in (('#from', 'snow park lodge'), ('#to', 'birdseye')): g.locator(box).click(); g.keyboard.type(words, delay=20); g.wait_for_timeout(300); g.keyboard.press('Enter'); g.wait_for_timeout(700)
            g.wait_for_timeout(3500); g.locator('#tplay').click(); g.wait_for_timeout(9000); print('  riding', json.dumps(J('__sr.M.info().skier'))); g.screenshot(path=f'{OUT}/{name}-ride.png')
        except Exception as e: print(name, 'failed', str(e)[:700]); g.screenshot(path=f'{OUT}/{name}.png')
        print('  logs', [l for l in logs if 'preload' not in l][:12], flush=True); b.close()
