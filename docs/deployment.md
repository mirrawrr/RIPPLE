# Deployment

Primary host: **Cloudflare Pages** (static site, no server runtime, no backend).

## Build settings

| Setting | Value |
|---|---|
| Framework preset | None (or Vite; the commands below are set explicitly) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | `/` (repository root) |
| Production branch | `main` |
| Node version | `24`, from `.nvmrc` at the repository root |

`npm run build` runs `prebuild` first (`node scripts/refresh-release-metadata.ts && node scripts/validate-dataset.ts`), then `tsc -b && vite build`. The `prebuild` scripts are TypeScript files run directly by Node (native type stripping), which needs Node 22.18 or later. `.nvmrc` pins the major version 24, which matches local development. A dataset that fails validation fails the build.

### Node version

- `.nvmrc` (value `24`) is the source of truth.
- Alternative: set an environment variable `NODE_VERSION` to `24` in the Pages project settings. Cloudflare ignores `NODE_VERSION` when a `.nvmrc` file is present, so keep both at the same value.

### Environment variables and secrets

None are required. No basemap key is used yet (the map task 11.3 is not done). When a basemap is added, record its key handling here.

## SPA routing

- The build output contains **no top-level `404.html`**. Cloudflare Pages then applies its default SPA fallback, serving `index.html` for unknown paths, so `/explore`, `/scenario-lab` and `/intelligence-brief` work on direct load and reload.
- There is **no `_redirects` file**. Add a catch-all only if the deployed check below shows it is needed. If so, use only `/* /index.html 200` in `public/_redirects` and record the reason under "Deployment record".
- Unknown paths render the Overview with a not-found notice.
- Base path: Vite `base` is the default `/`. React Router `basename` and dataset URLs read `import.meta.env.BASE_URL`, so everything resolves from the site root.

## Data files served from `/data/`

- `/data/schema-version.json` (`{ schemaVersion, buildDate }`, written by `prebuild`)
- `/data/demo/demo-dataset.json` (synthetic demo data, ships in production)

The curated collection files (`datasets.json`, `chokepoints.json`, and so on) are not packaged yet, so Historical figures show as unavailable.

## Modes

Historical is the default mode. Demo mode is selected only by the URL: `?mode=demo`, for example `/scenario-lab?mode=demo&m=50&d=10&c=oil`.

## Connect the repository (manual, requires your Cloudflare login)

1. Sign in to the Cloudflare dashboard.
2. Go to **Workers & Pages** → **Create** → **Pages** tab → **Connect to Git**.
3. Authorise GitHub and select the repository `mirrawrr/RIPPLE`.
4. Choose the `main` branch as the production branch.
5. Set: framework preset **None**, build command `npm run build`, output directory `dist`, root directory `/` (blank).
6. Leave environment variables empty (optionally add `NODE_VERSION` = `24`).
7. Click **Save and Deploy**, then open the `*.pages.dev` URL when the build finishes.

## Post-deploy smoke checks

Run these on the `*.pages.dev` URL (open each in a fresh tab, and reload):

- [ ] `/`, `/explore`, `/scenario-lab` and `/intelligence-brief` load directly and after reload, each with its own h1.
- [ ] An unknown path (for example `/nope`) shows the Overview with the not-found notice.
- [ ] `/data/schema-version.json` and `/data/demo/demo-dataset.json` return 200 with a JSON content type (not `index.html`).
- [ ] Historical default: loading `/scenario-lab` and visiting every view makes no request to `/data/demo/` and shows no synthetic text.
- [ ] `/scenario-lab?mode=demo&m=50&d=10&c=oil` stays in demo mode, keeps the parameters in the URL, shows the demo banner, "500 demo oil units per day", "5,000 demo oil units" and the Illustrative demo marker.
- [ ] The footer shows the dataset version and build date.
- [ ] No top-level `/404.html` is served as a real file (an unknown path returns the app, not a Cloudflare error page).

## Deployment record

| Item | Value |
|---|---|
| Public URL | |
| Deploy date | |
| Commit | |
| Node version used by build | |
| `_redirects` needed? (reason) | |
| Smoke-check results | |
