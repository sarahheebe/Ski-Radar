# Ski Radar

How icy or slushy every Deer Valley run is, on a 3D mountain. Free, no accounts. Live at https://sarahheebe.github.io/Ski-Radar/

- `src/`: the page. `main.js` is the list, cards, and clock, `go.js` the directions, `scene.js` and `shaders.js` the 3D mountain
- `src/route.js`: finds the way: only open lifts and runs, timed, for a level, around ice if asked
- `src/names.js`, `words.js`, `groups.js`: names and places on the mountain: where they sit, how they move, and which places share a badge
- `src/camera.js`, `wheel.js`: moving the view by mouse, trackpad, and touch; `src/glide.js`: how buttons move; `src/skier.js`: the skier, on the mountain and on the graphs
- `.github/workflows/site.yml` and `tools/site/now.mjs`: GitHub works out the ice 48 times a day, every 20 minutes from 6 a.m. to 6 p.m. and once an hour at night, and publishes the page with the numbers as a file, `now.json`. The grooming of the last days, the stations' readings, and the state of the snow are carried over on the branch `record`
- `src/own.js` and `lib/was.js`: GitHub's clock is sometimes late, or stops. When the numbers are older than 30 minutes (60 at night), the page works out new ones itself, in a helper beside the page, from the same sources with the same code. It picks up from `was.sr`, the state of the snow that the last run on GitHub left, so it takes a few seconds and gives the same numbers
- `api/now.js`: everything the page shows when it is served from Vercel instead, worked out at most every 20 minutes for all visitors together (the last answer is shared through the runtime cache)
- `lib/resort.js`: what the resort's public feed says is open, groomed, and running. Each refresh reads it, and so does the page itself every few minutes, so openings never wait for the next estimate
- `build.mjs`: bundles the page, and on GitHub Pages also makes a page for every run (`r/steins-way/`), so that a shared link shows which run it is about
- `lib/traffic.js`, `tools/site/busy.mjs`: how many skiers pass over every stretch, worked out from the running lifts, the open runs, and the network of the directions
- `lib/model/`: weather at any spot (`weather.js`), the snow surface layer by layer (`snow.js`), what skis and groomers do to it (`ice.js`), sun and moon (`sun.js`)
- `tools/map/`: how the run shapes were traced from aerial photos (`trace.py`, `edges2.py`), steadied and led back to the mapped line where the photo is unclear (`shape.py`), and measured (`blind.py`, `readings/`), and how places, lift facts, and connecting trails were put together. After a change to the shapes run `export1.py`, `export2.py`, `export3.py`, `liftfacts.py`, `trim.py`, `edges.mjs`, and `joins.py`, in that order. `parts.json` keeps the numbering of the stretches, which saved snow and pages opened earlier go by
- `tools/data/`: the jobs that fetched the terrain, photos, and test data. Write job names into `JOBS` and push to `data/run`; results land on `out/<job>`

`npm test` runs the checks. `npm run build` makes `dist/`. A push to `main` goes live by itself on GitHub Pages. Vercel no longer builds this project: `deploymentEnabled` is off in `vercel.json`.

## The scale

One line from slush through soft snow to ice, the same for every run and hour, with the same colors on the mountain, in the lists, and on the graphs (`src/ice.js`).

- **Ice**, 0 to 100%: 0 soft and grippy, 20 firm, 40 icy spots, 60 mostly icy, 80 very icy, 90 and up solid ice
- **Slush**, the other way: 15 some slush, 35 slushy, 60 very slushy, 80 and up deep slush. It goes by how much snow has melted since it last froze, not by how wet old snow is deep down

Both ends are kept for days that are rare and truly bad. Last winter solid ice came up in 0.5% of open-run hours and deep slush in 0.9%, nearly all of that in March's heat wave. Which snow gets which number is judgment, set against the reference days in `test/days.mjs`.

## How well it does

- **Map**: on 22 random spots kept back for this check, the middle of a run was typically 5 ft from where the aerial photo shows it, 9 in 10 were within 23 ft, and the worst was 31 ft. An edge was typically 7 ft off. Tree runs have no visible edge, so their outlines are approximate, and where runs meet on open snow the line between them is a matter of taste.
- **Snow surface**: on winters it had not seen, at research stations in Switzerland, France, and Japan, the simulated surface temperature was typically 1.3 to 1.8 °C off. It caught 75 to 88% of the hours the surface was thawing. Of the hours it called a thaw, 97% were right in Japan, 87% in Switzerland, and 64% in France. On days it thawed, the hour the surface froze again was right to within two hours 60 to 77% of the time.
- **Snow temperature on this mountain**: on the four clear mornings last winter when Landsat 8 or 9 photographed the heat of dry, open snow here (about 11 AM, some 100 spots each time), the simulated differences from slope to slope were typically within 1.1 °C of what it saw. Slopes facing south were 6.1 °C warmer than those facing north, and 5.9 °C in the simulation. The satellite itself reads 1 to 2 °C too warm over melting snow, so it says little about the level.
- **Natural snow beside the resort**: on 12 days of last winter avalanche observers noted what the surface was like on the Park City ridgeline, which borders the resort (Utah Avalanche Center, observations 97695, 98214, 98612, 98782, 98851, 99161, 100017, 100326, 100774, 101674, and 103090, and the rain of February 24 and 25). The model never saw those notes. For the same heights and slopes it had the same kind of surface on 10 of the 12: the Christmas rain crust and the dense new snow that buried it, crusts facing the sun in January with loose snow in the shade, corn in February and March, powder on February 19. Both misses were crusts on shaded or west-facing slopes in the first half of December, probably from freezing drizzle, which no weather service reported. This says nothing about groomed runs.
- **What people wrote about the groomed runs**: seven dated accounts, none of them used to build the model. Around March 6 and 7, 2026, a skier found it icy in spots under a skiff of snow (the model: a third of the open runs icy at 9 AM and a seventh at 1 PM, with a little new snow); after a night of rain around the end of February, soft and slushy all over (slush nearly everywhere on February 25 and March 1); in mid-March, slush over most of the mountain by midday and better early (slush nearly everywhere by 1 PM, firm to icy at 9 AM); on March 25 and 26, groomers said it was like pushing around water (deep slush all day). On January 31 and February 1, 2025, a SnowBrains writer found Stein's Way firm and fast, with little hummocks of new snow on the second day, and on February 2 soft in a warm storm. The model had the new snow and the softening, but called the firm days soft. So packed snow now sets harder as it rests, which it does without any thaw; it still comes out a little softer than he wrote.
- **Air temperature**: over a week at the resort's own weather stations it was off by about 1.0 °C at stations left out on purpose and 0.6 °C at the others; a day ahead, by 1.1 to 1.5 °C. Rain turns to snow where the wet-bulb temperature says so (Wang and others 2019), and that height agreed with the Weather Service's on the one storm it was compared for.
- **How busy a run is**: worked out, never counted. Every running lift sends people up in proportion to what it can carry, they pick a way down that suits their level, and everyone ends at a lift again. The order of the runs barely changes with how people are taken to choose, and the ones skiers call busy (Ontario, Homeward Bound, Success) come out busy, but any one run can be wrong, so only part of each difference reaches the ice.
- **Ice and slush on a given run**: never measured. Nobody publishes such readings for ski runs.
- **Sun**: position within 0.01°, sunrise and sunset within seconds of an astronomy library.
- **Directions**: speeds for each level are estimates, and lift lines are not counted. Which short connecting trails are open is not published.

## Data

Open-Meteo (NOAA's HRRR, NBM, and GOES-19; ECMWF), the National Weather Service (the resort's own nine weather stations and two on the roads), USDA SNOTEL 814, the resort's public status feed, OpenStreetMap, USGS 3DEP, USDA NAIP, Copernicus Sentinel-2, USGS and NASA Landsat (for checking), Meta and WRI canopy height, Lift Blog (lift facts), deervalley.com (hours of places, read on 29 December 2026; `tools/map/spots.py`). Not affiliated with Deer Valley Resort.
