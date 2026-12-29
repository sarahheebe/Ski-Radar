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
- **Snow surface**: on winters it had not seen, at research stations in Switzerland, France and Japan, the simulated surface temperature was typically 1.3 to 1.8 °C off. On days the snow thawed, the hour it softened was right to within two hours on 66 to 81% of days, and the hour it froze again on 60 to 77%.
- **Ice on a given run**: never measured. Nobody publishes ice readings for ski runs, so the step from snow to "icy" is judgment, set against the reference days in `test/days.mjs`.

## Data

Open-Meteo (NOAA HRRR, NBM and GOES-19, ECMWF), USDA SNOTEL 814, the resort's public status feed, OpenStreetMap, USGS 3DEP, USDA NAIP, Copernicus Sentinel-2, Meta and WRI canopy height. Not affiliated with Deer Valley Resort.
