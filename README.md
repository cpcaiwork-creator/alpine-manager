# Alpine Manager
A ski resort management game that runs in the browser (phone and laptop). Plain ES modules and three.js; no build step. Serve the folder over HTTP and open index.html.

Every player starts with a new company. Games are saved only in the player's own browser, on their own phone or computer; nothing is sent to anyone. Clearing the browser's data deletes them, so use Settings, Export file for a backup.

## Where things are
- `js/sim.js` rules, money, visitors, save format (v2). Fixed steps of 5 game minutes, 288 a day. The same seed and choices always give the same game.
- `js/weather.js` climate, seasons, forecasts. `js/snow.js` snow balance per cell and per run segment. `js/events.js` events, safety closures, decisions.
- `js/terrain.js` ground. `js/build.js` plans, checks and costs. `js/net.js` the network of runs and lifts. `js/editor.js` run drawing, switched off on request on 28 Dec 2026; autoRuns in build.js lays out runs instead. `js/analysis.js` map layers. `js/control.js` control center.
- Connector trails: `linkPlan` in build.js (kind `link`, two taps, the game finds the way).
- `js/zones.js` countryside: areas of natural snow. The player draws a rough circle (saved as pts) and `fit` finds the exact outline beside slopes, roads, buildings and land, again after every change. Also their closures, worth and cost. `js/minimap.js` the little map while skiing. `js/ride.js` skiing yourself (WASD, lifts, camera, falls); the resort clock stands still meanwhile, it never changes the resort, and runs or lifts closed for safety cannot be used.
- `js/render.js` + `js/models.js` 3D. `js/rope.js` fits lift cables and towers to the ground, so nothing hangs into it. `js/pages.js` + `js/main.js` panels and input. `js/map.js` world map. `js/save.js` saving. `js/live.js` recorded weather.
- `data/` relief, climate normals, places, terrain of the featured mountains, one recorded year for 31 of them.

- Shared worlds (outside Claude only): `js/online.js` clock, players and saving, `js/worldui.js` screens, `js/bring.js` moves a single-player company into a world, `js/firebase-config.js` the Firebase project, `online/rules.json` database rules, `vendor/firebase.js` the bundled SDK.

## Units
Metres, °C, m/s, mm of water, kWh, US dollars. A site is 5.12 km across: 257 x 257 heights, 64 x 64 snow cells, 8 x 8 land parcels.

## Tests
- `npm test` quick checks of the rules.
- `node --expose-gc tests/accept.mjs [1-7]` the seven acceptance tests from the brief.
- `node tests/play.mjs` plays long games and prints the balance.

## Real, estimated, simulated
Real: mountain heights, climate averages 1990-2019, place names, recorded weather year. Estimated: mountain wind, earthquake zones, terrain detail outside the featured mountains. Simulated: visitors, money, competitors, events, future weather. The game labels them.

## Known limits
- One clock for all resorts. Bought competitors only pay income; they cannot be edited.
- Live weather cannot load inside a Claude artifact, because its network is closed; the recorded year is used and labelled.
- The indoor ski hall is simplified (no drawn runs inside). Restaurants on the mountain are not separate stops for guests.
- Everything runs on the main thread. Not built with React, TypeScript or a database server.

## Data and credits
Terrain from AWS Terrain Tiles (Mapzen, SRTM, ETOPO1 and national surveys). Climate and recorded weather from ERA5 (Copernicus/ECMWF) through WeatherBench 2. Live weather from Open-Meteo. Cities and borders from Natural Earth, airports from OurAirports. 3D by three.js (MIT, `vendor/three-LICENSE.txt`). Shared worlds use the Firebase JavaScript SDK by Google (Apache-2.0, `vendor/firebase-LICENSE.txt`).

## Stock market

`js/makers.js` holds the invented companies (equipment makers, two builders and others). Their history is a pure function of the world's seed, the date and the recorded equipment orders, so saves keep only the orders (`S.ex.o`). `js/exchange.js` handles orders, trades, dividends and the player's own listing; `js/exchange-ui.js` draws the pages. In a shared world every player sends orders, holdings and listing to `worlds/$w/market/$u` (needs the rules in `online/rules.json`). An open capital increase sits in `worlds/$w/caps/$u`: friends add their shares there in a transaction, and both devices book what they have not booked yet (`setCaps`). Everything is invented and simulated. Checks: `node tests/exchange.mjs`.
