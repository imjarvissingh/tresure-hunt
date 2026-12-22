# Kashi • Weekly treasure hunt

A treasure hunt in a walkable 3D Varanasi, from Assi to Panchganga. The organiser publishes a hunt from a dashboard; players join free, follow a trail of clues from place to place, and the first to reach the treasure wins the prize. The [project folder](https://drive.google.com/drive/folders/1QoryvAinL6Z8dYMdRLyenxx6Pgfn5_C7) holds the guides. Read [HANDOFF.md](HANDOFF.md) before changing anything.

## Run

Needs Node 24. Put `ADMIN_PASSWORD=` (12+ characters) in `.env`, then:

    npm ci
    npm run build
    npm start

Game: http://localhost:3000. Dashboard: http://localhost:3000/admin. Players, hunts and answers are stored in `data/hunt.db`; back that file up. For development run `npm start` and `npm run dev` together.

Optional settings in `.env`: `PORT`, `HOST` (default 127.0.0.1), `DB`, `COOKIE_SECURE=1` (set this when served over HTTPS), `IP_HEADER` (the client address header set by your proxy, such as `cf-connecting-ip`; only if the port is not reachable directly).

## Test

    npm test                             # rules, secrecy, results
    npm run build
    node scripts/playtest.mjs admin      # dashboard in Chrome
    node scripts/playtest.mjs player     # full hunt at phone size

## Data and reconstruction

- Microsoft [Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints), [CDLA Permissive 2.0](CDLA-Permissive-2.0.txt). The local model contains 5,938 simplified building polygons after cropping and clearing mapped roads. Roof detection can miss or merge buildings.
- Streets, shoreline and ghat locations from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) via [OpenFreeMap](https://openfreemap.org/) and [OpenMapTiles](https://openmaptiles.org/). The included vector tiles and derived city database are available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Tile source https://tiles.openfreemap.org/planet/20261220_080001_pt/14/{x}/{y}.pbf for x 11969–11970 and y 7000–7002.
- Esri World Imagery, Vantor, Earthstar Geographics and the GIS User Community provide the online aerial reference. Check imagery provider terms before public deployment.
- To regenerate city.json install Shapely 2 and run `python scripts/city.py footprints.gz > city.json` with the India quadkey 123132130 [footprint file](https://minedbuildings.z5.web.core.windows.net/global-buildings/2026-02-03/global-buildings.geojsonl/RegionName=India/quadkey=123132130/part-00154-4feead82-d499-422b-94cb-c036c212127a.c000.csv.gz). Local axes are metres east and south of 83° E, 25.3° N.
- Shops, places to eat and stay, and trees (`shops.json`) come from OpenStreetMap through the Overpass API, under ODbL 1.0. Only names in that data are used; other stalls show just what they sell. To regenerate, save an Overpass result (`out center tags`) and run `node scripts/shops.mjs result.json > shops.json`.
- The crowd, traffic, animals, stock and sound are simulated. Heights, façades, pavilions, boats, search points, steps and water level are simulated. Ghat and temple names and positions (`landmarks.json`) come from OpenStreetMap; ghat stops are offset to the walkable bank and temple shapes are simplified. Coverage is limited to the riverfront corridor. No live feeds, surveyed 3D mesh or navigation guidance.
