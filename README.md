# Kashi • The lost seals

A first-person treasure hunt along Varanasi’s riverfront, from Assi to Panchganga. The [project folder](https://drive.google.com/drive/folders/1QoryvAinL6Z8dYMdRLyenxx6Pgfn5_C7) contains the guides.

## Play

Read the clue, choose **View ghats**, then select a landing. Drag to look. Walk with WASD or the touch joystick, turn with left/right arrows, and hold left Shift to run. Search within three metres using E or the search button. Map or Escape returns to the map. Walk 3D starts at the last landing. Browser storage saves recovered seals. Without WebGL 2 the game searches on arrival by boat.

## Build and test

Use Node 22.12+ or 24. Run `npm ci`, then `npm run dev`. Run `npm run build` for the static site at dist/ (serve from the site root) and the portable dist/Kashi.html. The portable version embeds street data. Satellite imagery requires internet access.

For the automated walkthrough, run the dev server on port 5173 after building, install Python Playwright and Chromium, then run `python scripts/playtest.py` on Linux with /usr/bin/chromium and WebGL 2. The script blocks satellite requests and tests both viewport sizes, each seal, reload and replay.

## Data and reconstruction

- Microsoft [Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints), [CDLA Permissive 2.0](CDLA-Permissive-2.0.txt). The local model contains 5,938 simplified building polygons after cropping and clearing mapped roads. Roof detection can miss or merge buildings.
- Streets, shoreline and ghat locations from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) via [OpenFreeMap](https://openfreemap.org/) and [OpenMapTiles](https://openmaptiles.org/). The included vector tiles and derived city database are available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Tile source https://tiles.openfreemap.org/planet/20261220_080001_pt/14/{x}/{y}.pbf for x 11969–11970 and y 7000–7002.
- Esri World Imagery, Vantor, Earthstar Geographics and the GIS User Community provide the online aerial reference. Check imagery provider terms before public deployment.
- To regenerate city.json install Shapely 2 and run `python scripts/city.py footprints.gz > city.json` with the India quadkey 123132130 [footprint file](https://minedbuildings.z5.web.core.windows.net/global-buildings/2026-02-03/global-buildings.geojsonl/RegionName=India/quadkey=123132130/part-00154-4feead82-d499-422b-94cb-c036c212127a.c000.csv.gz). Local axes are metres east and south of 83° E, 25.3° N.
- Heights, façades, pavilions, boats, search points, steps and water level are simulated. Ghat labels follow mapped latitudes with offsets to the walkable bank. Coverage is limited to the riverfront corridor. No live feeds, surveyed 3D mesh or navigation guidance.
