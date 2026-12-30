# Ski Radar

How icy every Deer Valley run is, on a 3D mountain. Free, no accounts. Live at https://ski-radar.vercel.app

- `src/`: the page. `main.js` is the list, cards, and clock, `go.js` the directions, `scene.js` and `shaders.js` the 3D mountain
- `src/route.js`: finds the way: only open lifts and runs, timed, for a level, around ice if asked
- `src/names.js`, `words.js`, `groups.js`: names and places on the mountain: where they sit, how they move, and which places share a badge
- `src/camera.js`, `wheel.js`: moving the view by mouse, trackpad, and touch; `src/glide.js`: how buttons move; `src/skier.js`: the little skier, on the mountain and on the graphs
- `api/now.js`: everything the page shows, worked out at most every 20 minutes
- `lib/model/`: weather at any spot (`weather.js`), the snow surface layer by layer (`snow.js`), what skis and groomers do to it (`ice.js`), sun and moon (`sun.js`)
- `tools/map/`: how the run shapes were traced from aerial photos and measured, and how places, lift facts, and connecting trails were put together. After a change to the shapes run `trim.py`, then `edges.mjs`, so that no run is drawn over its neighbour
- `tools/data/`: the jobs that fetched the terrain, photos, and test data. Write job names into `JOBS` and push to `data/run`; results land on `out/<job>`

`npm test` runs the checks. `npm run build` makes `dist/`. A push to `main` goes live by itself.

## The ice scale

0 to 10, the same for every run and hour: 0 to 1 grippy, 2 to 3 firm, 4 to 5 some ice, 6 to 7 icy, 8 to 9 very icy, 10 solid ice. Last winter 10 came up in 0.6% of open-run hours. Which snow gets which number is judgment, set against the reference days in `test/days.mjs`.

## How well it does

- **Map**: on 35 random spots, the middle of a run was typically 6 ft from where the aerial photo shows it, 9 in 10 were within 19 ft, and the worst was 56 ft. Tree runs have no visible edge, so their outlines are approximate.
- **Snow surface**: on winters it had not seen, at research stations in Switzerland, France, and Japan, the simulated surface temperature was typically 1.3 to 1.8 °C off. It caught 75 to 88% of the hours the surface was thawing. Of the hours it called a thaw, 97% were right in Japan, 87% in Switzerland, and 64% in France. On days it thawed, the hour the surface froze again was right to within two hours 60 to 77% of the time.
- **Ice on a given run**: never measured. Nobody publishes ice readings for ski runs.
- **Sun**: position within 0.01°, sunrise and sunset within seconds of an astronomy library.
- **Directions**: speeds for each level are estimates, and lift lines are not counted. Which short connecting trails are open is not published.

## Data

Open-Meteo (NOAA's HRRR, NBM, and GOES-19; ECMWF), USDA SNOTEL 814, the resort's public status feed, OpenStreetMap, USGS 3DEP, USDA NAIP, Copernicus Sentinel-2, Meta and WRI canopy height, Lift Blog (lift facts), deervalley.com (hours of places, read on 29 December 2026; `tools/map/spots.py`). Not affiliated with Deer Valley Resort.
