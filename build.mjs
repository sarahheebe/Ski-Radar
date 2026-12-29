// Bundles the page into dist/, with a fingerprint in every file name so browsers can keep them for good.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
const D = 'dist', tag = (b) => createHash('sha256').update(b).digest('hex').slice(0, 10); fs.rmSync(D, { recursive: true, force: true }); fs.cpSync('public', D, { recursive: true, filter: (f) => !f.startsWith('public/data') }); fs.mkdirSync(`${D}/a`, { recursive: true });
const data = {}; for (const [k, f] of [['runs', 'runs.json'], ['places', 'places.json'], ['terrain', 'terrain.sr']]) { const b = fs.readFileSync(`public/data/${f}`), n = `/a/${k}-${tag(b)}.${f.split('.').pop()}`; fs.writeFileSync(D + n, b); data[k] = n; }
const r = await build({ entryPoints: ['src/main.js', 'src/style.css'], bundle: true, minify: true, format: 'esm', splitting: true, outdir: `${D}/a`, entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]', target: ['es2022', 'safari16.4', 'firefox115', 'chrome110'], define: { __DATA__: JSON.stringify(data) }, external: ['/fonts/*'], metafile: true, legalComments: 'linked' });
const out = Object.keys(r.metafile.outputs), js = out.find((f) => /main-[^.]+\.js$/.test(f)).slice(D.length), css = out.find((f) => /style-[^.]+\.css$/.test(f)).slice(D.length);
fs.writeFileSync(`${D}/index.html`, fs.readFileSync('src/index.html', 'utf8').replace('<!--HEAD-->', `<link rel="stylesheet" href="${css}">\n<link rel="preload" href="${data.runs}" as="fetch" crossorigin>\n<link rel="preload" href="/api/now" as="fetch" crossorigin>`).replace('<!--FOOT-->', `<script type="module" src="${js}"></script>`));
const keep = ['/', js, css, ...Object.values(data), ...out.filter((f) => f.endsWith('.js') && !f.includes('main-')).map((f) => f.slice(D.length)), '/fonts/publicsans.woff2', '/fonts/newsreader.woff2', '/icon.svg']; fs.writeFileSync(`${D}/sw.js`, fs.readFileSync('src/sw.js', 'utf8').replace('__KEEP__', JSON.stringify(keep)).replace('__V__', tag(Buffer.from(keep.join()))));
for (const f of out.filter((f) => !f.endsWith('.txt'))) console.log((r.metafile.outputs[f].bytes / 1024).toFixed(0).padStart(5), 'KB', f);
