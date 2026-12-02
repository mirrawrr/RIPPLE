# Basemap provider record (Task 11.3)

Terms and endpoints below were read and checked on **2026-12-02** (machine date of the verifying session). Source text is paraphrased. Re-read the linked pages before any commercial or high-volume reuse.

## Decision

| Item | Value |
|---|---|
| Provider | OpenFreeMap public instance, <https://openfreemap.org> (operator: Hyperknot Software Kft.) |
| Style URL | `https://tiles.openfreemap.org/styles/dark` |
| Configured in | `src/config/basemap.ts` (`BASEMAP`) |
| API key | None. Not needed, not used, not stored. |
| Status | Selected. Approved by the user subject to this verification. Deployed-origin check still open (see checklist). |
| Not selected | MapTiler Cloud (earlier candidate). Needs a key in the static client. Not evaluated further because a no-key provider passes all six criteria. |
| Fallback in the app | Plain background with the curated layers (Req 3.9), see "Failure handling". |

### Why the `dark` style

- It is dark, which matches the terminal theme (Req 13). Its background is `rgb(12,12,12)`; MapLibre paint properties can be overridden at runtime (for example the background toward Obsidian `#0B111B`, water toward Deep blue `#182B40`) in task 11.4/16.1.
- It is a fork of the OpenMapTiles "Dark Matter" style with fonts changed to Noto Sans. The provider's styles repo says it is unmodified from upstream, not offered in the Quick Start guide, and that the upstream OpenMapTiles styles (Bright, Positron, Dark, Fiord) are abandoned upstream while Liberty is maintained. Risk: the `dark` URL could change or be removed without the promotion the Quick Start styles get. Mitigation: the style URL is configuration. `https://tiles.openfreemap.org/styles/liberty` (maintained, light) and `.../positron` (light, minimal) also returned HTTP 200 with `Access-Control-Allow-Origin: *`, and either can be recoloured at runtime or by hosting a customised style JSON ourselves.
- The style fetches its vector data from `https://tiles.openfreemap.org/backup_planet` (the provider's alias for ad-blocker cases), glyphs from `https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf` (font stack "Noto Sans Regular"), a sprite from `https://tiles.openfreemap.org/sprites/ofm_f384/ofm`, and a low-zoom Natural Earth raster from `https://tiles.openfreemap.org/natural_earth/ne2sr/{z}/{x}/{y}.png` (max zoom 6). All are on one origin, `https://tiles.openfreemap.org`.

### Style licence and modification

Per the provider's licence file ([LICENSE.md](https://github.com/hyperknot/openfreemap/blob/main/LICENSE.md)) and the upstream style licence ([dark-matter-gl-style LICENSE.md](https://github.com/openmaptiles/dark-matter-gl-style/blob/master/LICENSE.md)):

- Style code: BSD 3-Clause. Style design: CC BY 4.0. Derived from CartoDB Basemaps (Stamen / Paul Norman, CC BY 3.0). Both permit modification with attribution.
- Fonts: Noto Sans, SIL Open Font Licence 1.1. Icons: Maki, CC0.
- Map data: OpenStreetMap, ODbL. Schema: OpenMapTiles (code BSD 3-Clause, design CC BY 4.0).
- The OpenMapTiles licence says design attribution need not be on the map image but should be reasonably accessible, and that products using OpenMapTiles-schema maps must visibly credit OpenMapTiles. The map attribution control covers this.
- Changing colours at runtime through MapLibre paint properties is a modification of the style design and is permitted on those terms. If a customised style JSON is ever hosted by RIPPLE, the provider says the owner must host it.

## Attribution string

Shown in the MapLibre attribution control (MapLibre adds it automatically from the TileJSON, and `BASEMAP.attributionText` / `attributionHtml` carry the same text so it can be passed explicitly and tested):

> OpenFreeMap © OpenMapTiles Data from OpenStreetMap

with links to <https://openfreemap.org>, <https://www.openmaptiles.org/> and <https://www.openstreetmap.org/copyright>. The provider says the "OpenFreeMap" part is optional but appreciated; RIPPLE keeps it. The README data-source list and footer should also state `© OpenStreetMap contributors` (`BASEMAP.dataCredit`), the credit wording the OpenMapTiles licence gives and the ODbL asks for. The attribution control must not be hidden or collapsed away (design criterion 1).

## Request restrictions and how RIPPLE stays within them

Sources: Terms of Service ([tos](https://openfreemap.org/tos/)), home page FAQ ([openfreemap.org](https://openfreemap.org/)), README ([GitHub](https://github.com/hyperknot/openfreemap)).

| Restriction (paraphrased) | RIPPLE position |
|---|---|
| Public instance is free, with no stated limit on map views or requests. No registration, API keys or cookies. | Compliant. No key is sent. |
| Commercial use is allowed (FAQ). | Compliant. RIPPLE is non-commercial, and later commercial reuse is not blocked by the terms. |
| Users must be 18 or older and able to contract to integrate the service. | Developer confirms this personally. Not verifiable by tooling. |
| Do not collect data from the service by automated means, except offline downloads within limits (3,000 tiles and 50 MB per download, at most 4 parallel requests, unique User-Agent identifying the app, each started by the user). | RIPPLE makes only normal interactive map requests from the browser. No scraping, no bulk or scheduled fetching, no offline download feature. Tests must not hit the live provider in loops; the blocked-tiles test (13.3) blocks requests rather than generating them. |
| No illegal use, no disrupting the service, no IP violations. | Compliant. |
| Attribution required. | See above. |
| Provided as-is, no warranties, no SLA. The service may be discontinued without notice. | Accepted risk. See criterion 6 and "Failure handling". |
| Terms are governed by Hungarian law, with arbitration in Budapest. | Noted. |

The ToS page shows a "Last Updated" date that is later than the machine date used here. Treat the machine date above as the reading date and re-read before submission.

## Natural Earth fallback plan (implemented in task 11.4)

Note: this section is the original plan. The file path and contents actually implemented (`public/basemap/natural-earth-hormuz-land.geojson`, land only) supersede the plan's example path and file list, as recorded in "Natural Earth fallback (as implemented in task 11.4)" below.

- Licence: Natural Earth vector and raster data are public domain. No permission needed, credit is optional, and the suggested short credit is "Made with Natural Earth." ([terms of use](https://www.naturalearthdata.com/about/terms-of-use/), read 2026-12-02). RIPPLE will still list it in the data sources.
- Purpose: when the OpenFreeMap style or tiles fail (timeout or MapLibre `error`), the map keeps working on a locally bundled land and coastline layer instead of a bare background. This is an enhancement of the plain-background fallback required by Req 3.9, which remains the minimum.
- Intended files (to be downloaded from naturalearthdata.com in 11.4, not downloaded or committed in 11.3): the 1:10m "land" polygons and the 1:10m "admin 0 countries" polygons, clipped to a Hormuz-region bounding box and simplified to a small GeoJSON, for example `public/data/basemap-fallback.geojson`. Final file names, bounding box and size are decided and verified in 11.4. The camera and bounds for 11.4 need their own verified source and are not set here.
- Because it is bundled and same-origin, it needs no extra network origin and no change to Req 16.3. Note that Natural Earth political boundaries are a modelling choice of its authors, so the map text alternative and notices must not present them as authoritative.

## Natural Earth fallback (as implemented in task 11.4)

This section records what was actually bundled. It supersedes the "Intended files" bullet above (a single land file was bundled; no country polygons).

| Item | Value |
|---|---|
| Source file | `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/<commit>/geojson/ne_10m_land.geojson` |
| Commit | `ca96624a56bd078437bca8184e78163e5039ad19` |
| Dataset | Natural Earth 1:10m land polygons |
| Licence | Public domain. No permission required and credit is optional ("Made with Natural Earth"). RIPPLE credits it anyway. |
| Transformation | Rectangle clip with the Sutherland–Hodgman algorithm to the bounding box lon 44 to 66 E, lat 20 to 34 N. Coordinates rounded to 4 decimal places. No simplification, tracing, redrawing or hand-added geometry. |
| Output | `public/basemap/natural-earth-hormuz-land.geojson` (served same-origin, so no new network origin) |
| Size | 129,294 bytes (about 126 KiB): 1 feature, 7,204 coordinate pairs |
| Date | 2026-12-03 (machine date of the verifying session) |

Checked from the committed output file on 2026-12-03: the coordinate extent is exactly lon 44 to 66, lat 20 to 34 (the clip box edges, as expected for land that crosses the box), and no coordinate has more than 4 decimal places. The file has one feature with empty properties, so it carries no names or boundaries. Nothing was traced or invented. The file is a clipped copy of the upstream geometry. The clipping script was not kept in the repository, so a reader reproduces the file by downloading the source at the commit above and clipping it with the stated method.

## Attribution switching (task 11.4)

The attribution control follows what the map renders (`attributionHtmlFor` in `src/components/map/mapConfig.ts`, applied by `MapController.ts`).

- While the hosted OpenFreeMap style is in use (`loading` and `ready`), the control shows the OpenFreeMap credit from `BASEMAP.attributionHtml`: "OpenFreeMap © OpenMapTiles Data from OpenStreetMap", with the links listed under "Attribution string".
- When the hosted basemap fails and the bundled Natural Earth land is drawn, the controller replaces the attribution control. It then shows only "Made with Natural Earth" (`NATURAL_EARTH_ATTRIBUTION_TEXT` / `NATURAL_EARTH_ATTRIBUTION_HTML` in `src/config/basemap.ts`), linking to <https://www.naturalearthdata.com/>. The OpenFreeMap, OpenMapTiles and OpenStreetMap credits are removed because that data is no longer rendered. If the land file is not drawn, no basemap credit is shown.
- Any other third-party data that is still rendered would keep its own credit.
- The control stays in the DOM, so its links remain keyboard-reachable Tab stops and have accessible names (OpenFreeMap, OpenMapTiles, OpenStreetMap, Natural Earth).
- Tests: unit tests in `src/components/map/map.test.tsx` (ready versus tile-error strings, and the control replacement on a MapLibre `error`), and Chromium cases in `tests/e2e/map.spec.ts` (ready attribution, Natural Earth attribution with link and focus, attribution links reachable by keyboard).

## Design criteria evaluation

| # | Criterion | Result | Evidence |
|---|---|---|---|
| 1 | Attribution | **Pass** | Required text is short and MapLibre inserts it automatically from the TileJSON, which was checked: the `attribution` field of `https://tiles.openfreemap.org/planet` has the three linked credits above. RIPPLE keeps the control visible. |
| 2 | Licensing | **Pass** | Public instance is free, commercial use is allowed, and nothing in the ToS limits a public non-commercial demo or later reuse. Style and font licences permit use and modification with attribution. |
| 3 | Rate limits and quotas | **Pass** | Home page states no limits on views or requests. The only quantified limits concern offline downloads, which RIPPLE does not do. Not a guarantee for abusive traffic (disruption is prohibited). |
| 4 | No key or cost surprises | **Pass** | No key, registration or cookies, and no per-request cost. Nothing to restrict by origin. |
| 5 | HTTPS and CORS | **Pass (checked from this machine)** | See the check below. Origin-specific behaviour from the deployed Cloudflare Pages origin is still to be confirmed in 20.2. |
| 6 | Availability | **Pass on track record, no SLA** | The FAQ says no SLA or personalised support is offered. The README reports two servers in round-robin DNS and says the public instance has been MapHub's production basemap since June 2024. The style URL is configuration, and Req 3.9 plus the Natural Earth fallback cover outages. Counted as a pass because the criterion accepts either an SLA or a track record, but it is the weakest criterion and should be stated in the README. |

No criterion failed.

### HTTPS and CORS check (2026-12-02, from the development machine)

Method: PowerShell `Invoke-WebRequest` with the header `Origin: https://ripple.example`, output written to a file. The origin was an arbitrary non-matching origin, so a wildcard response shows CORS does not depend on a registered origin.

| Resource | Status | Content-Type | Access-Control-Allow-Origin |
|---|---|---|---|
| `https://tiles.openfreemap.org/styles/dark` | 200 | application/json | `*` |
| `https://tiles.openfreemap.org/styles/liberty` | 200 | application/json | `*` |
| `https://tiles.openfreemap.org/styles/positron` | 200 | application/json | `*` |
| `https://tiles.openfreemap.org/styles/bright` | 200 | application/json | `*` |
| `https://tiles.openfreemap.org/styles/fiord` | 200 | application/json | `*` |
| `https://tiles.openfreemap.org/backup_planet` (TileJSON) | 200 | application/json | `*` |
| `https://tiles.openfreemap.org/planet/20261122_124456_pt/6/42/27.pbf` (vector tile near the strait) | 200 | application/vnd.mapbox-vector-tile | `*` |
| `https://tiles.openfreemap.org/planet/20261122_124456_pt/9/339/218.pbf` | 200 | application/vnd.mapbox-vector-tile | `*` |
| `https://tiles.openfreemap.org/fonts/Noto%20Sans%20Regular/0-255.pbf` (glyphs) | 200 | application/x-protobuf | `*` |
| `https://tiles.openfreemap.org/sprites/ofm_f384/ofm.json` and `ofm.png` | 200 | application/json, image/png | `*` |
| `https://tiles.openfreemap.org/natural_earth/ne2sr/3/5/3.png` (low-zoom raster used by `dark`) | 200 | image/png | `*` |

An `OPTIONS` preflight to the style URL returned 405. Plain cross-origin GET requests, which MapLibre uses without custom headers, do not trigger a preflight, so this does not block use. This was not tested in a browser.

Versioned tile paths such as `20261122_124456_pt` change on weekly releases, so they must not be hard-coded. The style and TileJSON resolve the current version.

## Key handling

No key is needed, so the original task item "API key from a build-time environment variable, restricted to the deployed origin and the local development origin" is **not applicable**. There is no key to restrict and no secret in the client bundle. `src/config/basemap.test.ts` asserts that the config has no key or token and does not read `import.meta.env`.

## Failure handling (summary, implemented in 11.4 and tested in 13.3)

A tile or style request timeout (`BASEMAP.timeoutMs`, 10 s) or MapLibre `error` event switches to a plain background, with curated layers still drawn, the "basemap tiles failed" notice, and the text alternative visible (Req 3.9). WebGL absence uses a separate notice. The Natural Earth fallback above is layered on top in 11.4.

## Map completion checklist

- [x] Provider name, style URL and the date the terms were read: OpenFreeMap, `https://tiles.openfreemap.org/styles/dark`, 2026-12-02
- [x] Usage terms permit the intended use: [ToS](https://openfreemap.org/tos/) and [FAQ](https://openfreemap.org/) (free public instance, commercial use allowed, no stated request limit, automated data collection prohibited)
- [x] Required attribution is shown in the map and in the README data source list: attribution string recorded above and in `BASEMAP`. The display itself is built in 11.4 and the README entry is written in 17.5, which must use the string above.
- [x] Access limits and quotas recorded and compatible with expected use
- [ ] Availability and CORS/HTTPS checked from the deployed origin (ticked in task 20.2). The development-machine check above is done and is not a substitute.
- [ ] Failure fallback exercised by a blocked-tiles test (ticked in task 13.3)
- [x] API key restriction: not applicable, no key is used (reason above)

## Sources (accessed 2026-12-02)

- OpenFreeMap home page and FAQ: <https://openfreemap.org/>
- OpenFreeMap Terms of Service: <https://openfreemap.org/tos/>
- OpenFreeMap Quick Start: <https://openfreemap.org/quick_start/>
- OpenFreeMap repository README and LICENSE.md: <https://github.com/hyperknot/openfreemap>
- OpenFreeMap styles repository README: <https://github.com/hyperknot/openfreemap-styles>
- Dark Matter GL style licence: <https://github.com/openmaptiles/dark-matter-gl-style/blob/master/LICENSE.md>
- Natural Earth terms of use: <https://www.naturalearthdata.com/about/terms-of-use/>
