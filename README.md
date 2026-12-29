# Ski Radar

How icy every Deer Valley run is, on a 3D mountain. Free, no accounts. Live at https://ski-radar.vercel.app

- `src/`: the page and the 3D mountain (`scene.js`, `shaders.js`)
- `api/now.js`: everything the page shows, worked out at most every 20 minutes
- `lib/model/`: weather at any spot (`weather.js`), the snow surface layer by layer (`snow.js`), and what skis and groomers do to it (`ice.js`)
- `tools/map/`: how the run shapes were traced from aerial photos and measured
- `tools/data/`: the jobs that fetched the terrain, photos and test data

`npm test` runs the checks. `npm run build` makes `dist/`. A push to `main` goes live by itself.

## How well it does

- **Map**: on 35 random spots, the middle of a run was typically 6 ft from where the aerial photo shows it, 9 in 10 were within 19 ft, and the worst was 56 ft. Tree runs have no visible edge, so their outlines are approximate.
- **Snow surface**: on winters it had not seen, at research stations in Switzerland, France and Japan, the simulated surface temperature was typically within 1.3 to 1.8 °C. When the snow softened, it had the hour right to within two hours about 9 times in 10.
- **Ice on a given run**: never measured. Nobody publishes ice readings for ski runs, so how icy the page calls a run rests on the snow physics above and on judgment.

## Data

Open-Meteo (NOAA HRRR, NBM and GOES-19, ECMWF), USDA SNOTEL 814, the resort's public status feed, OpenStreetMap, USGS 3DEP, USDA NAIP, Copernicus Sentinel-2, Meta and WRI canopy height. Not affiliated with Deer Valley Resort.
