# Dashboards-users-

## What it is
The business-owner dashboard for Gulf Coast Radar (GCR): a phone-first React/Vite single-page app (`dashboard-shell`, document title Dashboard) that a business owner signs in to and edits their own listing. The repo name is "Dashboards-users-"; it is the user side, and the operator console that lists every business is a separate app (Admin-dashboard-main).

## What it does
- Email (or business ID) and password sign in, phone and texted-code sign in (only for accounts created by phone sign-up), sign up and claim, invite acceptance, password reset, and an admin "view as business" mode (`?business=`, or a one-time `?pass=` exchange).
- Sections built from the API schema (offerings, hours, fees, photos and so on), a business profile editor with photo upload, Facts questions, an availability calendar with iCal feeds, an app Store, Tools connections, My Ghost (queues requests for a Ghost box), Automations, Platform (Paperclip sign-in), and two guest apps: Song Request and Merch Store.
- A public link page for guests (`?page=link&slug=<slug>`) with no session.

## Status
Live and changing fast. Pull requests are merged up to #37; three of them (#35, #36, #37) landed on 2026-12-10 by the owner account, with Claude sessions as commit authors. #35 and #36 added the industry picker on sign-up, hid raw iCal feed URLs, and removed a Supabase anon key and a shared password from a docs page. #37 added the Page builder screen, an Overview, empty states and an accessible confirm dialog. The Page builder depends on the page-builder routes merged into gcr-api-clean (#162). Deployed on Vercel; `main` is the only deployed line, and nothing is waiting unmerged.

## Where it fits
A front end only. Data and auth come from gcr-api-clean (hosted API); the browser never opens the database. Paperclip (:3100) is reached through a same-origin proxy for the Platform and Store screens. Ghost boxes are not contacted directly: the page queues a request at `/api/nodes` and the box pulls it over its own outbound connection. Sibling of Admin-dashboard-main (operator side) and part of the GCR product, with the A NEXT GENT (NODE) box reached only through that queue and Paperclip.

## How it works
`src/App.jsx` picks a screen from the session and query string. `src/lib/apiClient.js` sends authenticated calls to the API base, renews tokens and replays multipart bodies. `src/lib` discovery code reads `GET /api/business/schema` and `/sections` and builds tabs, so new tables appear without code changes; `tableMap.js` maps API names back to table names. Writes never send a business id in the body: the session decides which business is editable. Vercel serves `api/paperclip.js` (edge) as the Paperclip proxy.

## What's inside
See "Project layout" below: `src/pages`, `src/apps`, `src/components`, `src/sections`, `src/lib`, `scripts` (account provisioning, setup links, reconciliation, discovery check, browser checks), `sql` (ownership helpers, and an artist-module proposal that is not to be run), `docs` (screenshots, mockups, PORT_REVIEW).

## Run / deploy
`npm install`, `npm run dev` (port 5173), `npm run build`, `npm run preview` (4173), `npm run check`, `npm run lint`. Env var names: `VITE_GCR_API_BASE`, `VITE_LOGIN_DOMAIN`, `VITE_REQUEST_TIMEOUT_MS`, `PAPERCLIP_SERVER_URL`, `PAPERCLIP_DEV_SERVER`, `SUPABASE_SERVICE_KEY` (scripts only), and for browser checks `BASE_URL`, `OUT_DIR`, `PW_CHROMIUM`. Deploy target is Vercel.

## Changes on 2026-12-09 and 12-10

| PR | What it did | Files |
| --- | --- | --- |
| #35 | Sign-up: pick the specific industry under the broad type | 2 |
| #36 | Industry picker, raw iCal URL hidden, anon key removed from `docs/everything.html` | 4 |
| #37 | Page builder screen (`/api/business/layout`), Overview, empty states, confirm dialog, preview link goes to the real public page `/business/<slug>` | 31 (+1,187 / -139) |

Other 12-10 commits on `main` (direct, not through the PRs above): phone-code and business-ID sign-in flows, editing of menu, drink, happy-hour and offering items, a weekly hours editor, review replies, FAQs that edit the table they live in, "claim a listing by a code texted to its own number", and the Paperclip proxy no longer forwards the owner's bearer token upstream (`api/paperclip.js`). No files were deleted.

## Last month
Since 2026-11-07: availability calendar and clearer invite screen; business profile section, photo upload with in-browser shrinking, guest-question answers and per-unit rates; UI audit fixes and destructive-action confirmations; browser checks (calendar, malformed response, first run); README rewrite and screenshots; pilot owner provisioning scoped by slug (2026-12-01).

## Gaps and risks
- A Supabase anon key was in `docs/everything.html` until 2026-12-10 (removed in #36, still in history). An anon key is meant to be public, but the platform's database no longer grants anon writes; rotate it if there is any doubt.
- A shared test password was committed in older history of `scripts/provision-accounts.mjs` (retired at HEAD on 2026-12-01). Treat any account that used it as needing a password change, and rewrite history if the repo is made public.
- The account scripts hardcode the Supabase project URL and need the service key in the shell (`SUPABASE_SERVICE_KEY`); keep it out of `VITE_` variables.
- Some `npm`-less test scripts (`scripts/test-*.mjs`) are run by hand (no CI workflow is tracked); browser checks need a manual preview server on port 4303.
- About 45 remote branches (codex, claude, feat and docs lines) are unmerged or stale; main is the only deployed line.
- `sql/artist_module.sql` is a proposal only.
- No `.env` or credentials CSV files are tracked (both are gitignored).

---

## Reference (from the earlier README, checked against the code on 2026-11-29)

## Where it lives

Source: https://github.com/CultureReset/Dashboards-users-

| Piece | Path |
| --- | --- |
| Browser app | `index.html` loads `src/main.jsx`, which mounts `src/App.jsx` |
| gcr-api-clean paths | `src/lib/endpoints.js`. Song Request, Merch Store, and the public link page build their own paths |
| Paperclip proxy | `api/paperclip.js` (Vercel edge). The dev proxy is in `vite.config.js` |
| Deploy config | `vercel.json` |

`vercel.json` does not name a production hostname. The only dashboard host written in this repo is the default redirect in `scripts/make-setup-links.mjs`: `https://dashboard.gulfcoastradar.com/set-password`.

## Install and start

```bash
git clone https://github.com/CultureReset/Dashboards-users-.git
cd Dashboards-users-
npm install
npm run dev
```

`npm run dev` needs no env file. Hosts and the request timeout default in `src/lib/config.js`. The Paperclip dev proxy default is in `vite.config.js`.

| Command | What it runs |
| --- | --- |
| `npm run dev` | `vite` |
| `npm run build` | `vite build`, output `dist/` |
| `npm run preview` | `vite preview` |
| `npm run check` | `node scripts/check-discovery.mjs` (no network) |
| `npm run lint` | `oxlint` |

These run with `node` and are not npm scripts: `scripts/test-setup.mjs`, `scripts/test-paperclip.mjs`, `scripts/test-paperclip-proxy.mjs`. Browser checks live in `scripts/browser-checks/` and expect a preview server. See that folder's README.

Account scripts read `SUPABASE_SERVICE_KEY` from the environment. They write `business-credentials.csv` and `setup-links.csv`, which are gitignored.

```bash
node scripts/provision-accounts.mjs --dry-run --limit=5
node scripts/make-setup-links.mjs
```

## Ports and URLs

`vite.config.js` does not set `server.port` or `preview.port`. The lockfile pins Vite 8.2.0, which uses port 5173 for the dev server and port 4173 for preview.

| URL | Role |
| --- | --- |
| `http://localhost:5173` | `npm run dev` |
| `http://localhost:4173` | `npm run preview` |
| `http://localhost:3100` | Default Paperclip dev target. Vite proxies `/api/paperclip` there and rewrites that prefix to `/api` |
| `http://localhost:4303` | Default `BASE_URL` in `scripts/browser-checks/*.cjs`. This app listens there only if you start preview with `--port 4303` |
| `https://gcr-api-clean.vercel.app` | Default API base when `VITE_GCR_API_BASE` is unset |
| `https://dashboard.gulfcoastradar.com/set-password` | Default `--redirect` for `scripts/make-setup-links.mjs` |

`.env.example` shows `http://localhost:3000` as an example override for a local gcr-api-clean. This app does not bind port 3000.

The dev server is a single page. These query strings and the recovery hash pick a screen; Vercel still serves `index.html`:

| Shape | Screen |
| --- | --- |
| `?page=link&slug=<slug>` | Public link page |
| `?token=` | Accept invite |
| `#access_token=…&type=recovery` | Reset password |
| `?business=<slug>` | Admin opens that business (`Admin view`) |
| `?pass=…&business=<slug>` | One-time admin pass, exchanged for a session (`Viewing as admin`) |

## Environment variables

Names only. Do not put a service key in a `VITE_` variable. Those are compiled into the browser bundle.

Required for the code that reads them. Neither has a default:

- `PAPERCLIP_SERVER_URL`
- `SUPABASE_SERVICE_KEY`

`api/paperclip.js` returns 503 when `PAPERCLIP_SERVER_URL` is unset. `scripts/provision-accounts.mjs`, `scripts/make-setup-links.mjs`, and `scripts/reconcile-tables.mjs --refresh` exit when `SUPABASE_SERVICE_KEY` is unset. The Vite app does not read `SUPABASE_SERVICE_KEY`.

Not required to install, start, or build:

- `VITE_GCR_API_BASE` — default `https://gcr-api-clean.vercel.app`
- `VITE_LOGIN_DOMAIN` — default `biz.gulfcoastradar.com`
- `VITE_REQUEST_TIMEOUT_MS` — default `30000`
- `PAPERCLIP_DEV_SERVER` — default `http://localhost:3100`
- `BASE_URL` — browser checks only; default `http://localhost:4303`
- `OUT_DIR` — browser checks only; default is the OS temp directory
- `PW_CHROMIUM` — browser checks only; optional path to Chromium

## What it connects to

- **gcr-api-clean.** `src/lib/apiClient.js` sends dashboard traffic to `GCR_API_BASE`. `src/lib/authStore.js` posts token refresh to the same host, and `src/lib/AuthContext.jsx` posts the admin pass exchange there. The browser does not open a database.
- **Paperclip.** `src/lib/paperclip.js` calls same-origin `/api/paperclip…`. Vite forwards that to `PAPERCLIP_DEV_SERVER` during `npm run dev`. On Vercel, `api/paperclip.js` forwards it to `PAPERCLIP_SERVER_URL`. Platform (`src/pages/Platform.jsx`) uses a Paperclip email sign-in. The rest of the dashboard does not.
- **Supabase.** Only the Node account and reconciliation scripts. They use `@supabase/supabase-js` against a Supabase project URL hardcoded in those files with `SUPABASE_SERVICE_KEY`.
- **A Ghost box.** The page does not connect to the box. It queues a request at `/api/nodes`. The box pulls that request over its own outbound connection (`src/pages/Ghost.jsx`).

Row create, update, and delete for a discovered section go through `src/lib/writeEntityData.js` and do not send a business id in the body. Profile, photos, store, tools, nodes, automations, calendar, facts, auth, and the two guest apps call the client from their own modules. When an admin or a multi-unit owner has an acting slug, `apiClient` adds `slug` on the query string for `/api/business`, `/api/owner`, `/api/store`, `/api/connections`, and `/api/nodes`. Song Request, Merch Store, the public link page, and `GET /api/gcr/entity/:slug` put the slug in the path.

`src/lib/tableMap.js` maps API names back to table names (`hours` → `entity_hours`, `fees` → `entity_offer_fee`, and the other keys in that file). A name that is not in the map is sent as a table name.

## Endpoints

Paths in the gcr-api-clean tables are relative to `GCR_API_BASE`.

### Session and account

| Method and path | Use |
| --- | --- |
| `GET /api/business/me` | Who the session is, what it owns, admin or not |
| `POST /api/business-auth/password` | Sign in |
| `POST /api/business-auth/refresh` | Refresh. `src/lib/authStore.js` calls this path directly; `endpoints.js` also defines it |
| `POST /api/business-auth/signout` | Sign out |
| `POST /api/business-auth/forgot-password` | Forgot password |
| `POST /api/business-auth/reset-password` | Reset password |
| `GET /api/business-auth/similar` | Similar listings before sign-up |
| `POST /api/auth/business-signup` | Sign up |
| `GET /api/auth/invite/:token` | Read an invite |
| `POST /api/auth/accept-invite` | Accept an invite |
| `POST /api/business-auth/exchange-impersonation` | Exchange `?pass=` |

### This business

| Method and path | Use |
| --- | --- |
| `GET /api/business/schema` | Tables and columns |
| `GET /api/business/sections` | Rows for every section |
| `GET /api/business/:table` | One table, paged |
| `POST /api/business/:table` | Create a row |
| `PATCH /api/business/:table/:id` | Update a row |
| `DELETE /api/business/:table/:id` | Delete a row |
| `GET /api/business/industries` | Industry list |
| `GET /api/business/profile` | Profile and editable columns |
| `PATCH /api/business/profile` | Changed profile fields |
| `POST /api/business/photos/upload` | Multipart field `image` |
| `POST /api/business/photos/:id/cover` | Make a photo the cover |
| `GET /api/owner/modules` | Enabled modules |
| `GET /api/business/facts/questions` | Unanswered facts |
| `POST /api/business/facts/answers` | Save fact answers |
| `GET /api/facts` | Fact registry. Called with auth off |

### Calendar and iCal

| Method and path |
| --- |
| `GET /api/business/calendar` |
| `POST /api/business/calendar/block` |
| `DELETE /api/business/calendar/block/:id` |
| `PUT /api/business/calendar/capacity` |
| `GET /api/business/ical` |
| `GET /api/business/ical/feed-url` |
| `POST /api/business/ical/regenerate` |
| `POST /api/business/ical/external` |
| `DELETE /api/business/ical/external/:id` |
| `POST /api/business/ical/external/:id/sync-now` |

### Store, tools, Ghost, automations

| Method and path |
| --- |
| `GET /api/store` |
| `POST /api/store/:id/install` |
| `POST /api/store/:id/update` |
| `POST /api/store/:id/enable` |
| `POST /api/store/:id/disable` |
| `PATCH /api/store/:id/config` |
| `DELETE /api/store/:id` |
| `GET /api/connections` |
| `POST /api/connections/:toolId/connect` |
| `POST /api/connections/:toolId/refresh` |
| `DELETE /api/connections/:toolId` |
| `GET /api/nodes` |
| `POST /api/nodes` |
| `DELETE /api/nodes/:id` |
| `POST /api/nodes/:id/requests` |
| `GET /api/nodes/:id/requests/:requestId` |
| `GET /api/business/automations` |
| `PATCH /api/business/automations/:id` |
| `POST /api/business/automations/:id/run` |
| `GET /api/business/automations/:id/runs` |
| `POST /api/business/automations/:id/update` |
| `POST /api/business/automations/:id/hook/rotate` |

### Public listings and guest apps

`GET /api/gcr/entity/:slug`, `GET /api/gcr/entities`, and `POST /api/gcr/claim` are in `endpoints.js`. The link page and the two apps are not. They still go out through `apiClient` to `GCR_API_BASE`.

| Method and path | Who |
| --- | --- |
| `GET /api/gcr/entity/:slug` | Public listing |
| `GET /api/gcr/entities` | Claim search |
| `POST /api/gcr/claim` | Submit a claim |
| `GET /api/public/link-page/:slug` | Public link page |
| `GET /api/apps/song-request/:slug/catalog` | Guest |
| `POST /api/apps/song-request/:slug/request` | Guest |
| `GET /api/apps/song-request/:slug/queue` | Owner |
| `PATCH /api/apps/song-request/:slug/queue/:id` | Owner |
| `GET /api/apps/song-request/:slug/settings` | Owner |
| `PATCH /api/apps/song-request/:slug/settings` | Owner |
| `GET /api/apps/song-request/:slug/songs` | Owner |
| `PUT /api/apps/song-request/:slug/songs` | Owner |
| `GET /api/apps/merch-store/:slug/catalog` | Guest |
| `POST /api/apps/merch-store/:slug/orders` | Guest |
| `GET /api/apps/merch-store/:slug/products` | Owner |
| `POST /api/apps/merch-store/:slug/products` | Owner |
| `PATCH /api/apps/merch-store/:slug/products/:id` | Owner |
| `DELETE /api/apps/merch-store/:slug/products/:id` | Owner |
| `GET /api/apps/merch-store/:slug/orders` | Owner |
| `PATCH /api/apps/merch-store/:slug/orders/:id` | Owner |
| `GET /api/apps/merch-store/:slug/settings` | Owner |
| `PATCH /api/apps/merch-store/:slug/settings` | Owner |

### Paperclip

The browser calls `/api/paperclip` plus the path below. The dev proxy and `api/paperclip.js` both request `{server}/api` plus the remainder. `{server}` is `PAPERCLIP_DEV_SERVER` in dev and `PAPERCLIP_SERVER_URL` on Vercel.

| Browser path |
| --- |
| `GET /api/paperclip/auth/get-session` |
| `POST /api/paperclip/auth/sign-in/email` |
| `GET /api/paperclip/companies?scope=accessible` |
| `GET /api/paperclip/companies/:id/store` |
| `GET /api/paperclip/companies/:id/menu` |
| `POST /api/paperclip/companies/:id/store/:itemId/install` |
| `POST /api/paperclip/companies/:id/store/:itemId/update` |

## Deploy

The deploy target in this repo is Vercel.

`npm run build` writes `dist/`. `vercel.json` rewrites `/api/paperclip/:path*` to `/api/paperclip?__paperclip_path=:path*`, which `api/paperclip.js` serves with `runtime: 'edge'`. Every other path that is not under `api/` or `assets/` rewrites to `index.html`. Set `PAPERCLIP_SERVER_URL` on that project or the Platform tab receives a 503 from this app. `src/lib/config.js` mentions a Netlify dashboard only as another place a `VITE_` override can be set. There is no Netlify config here, and the Paperclip handler is a Vercel edge function.

`sql/artist_module.sql` is a proposal. Its header says not to run it. `src/lib/artistModule.js` only supplies labels and icons.

## Project layout

```
api/paperclip.js
index.html
vite.config.js
vercel.json
src/App.jsx
src/pages/        Login, ResetPassword, SignUp, AcceptInvite, Claim,
                  BusinessPicker, Dashboard, Setup, BusinessProfile, Facts,
                  Calendar, Store, AppStore, Ghost, Automations, Platform,
                  PublicLinkPage
src/apps/         song-request, merch-store
src/components/   TopBar, BottomNav, MainContent, AddSection, RowEditor,
                  AvailabilityCalendar, EmptyModulePanel, AppStoreView, UnitRates
src/sections/     GenericSection, plus the named renderers in registry.jsx
src/lib/          config, endpoints, apiClient, auth, discovery, shapes
scripts/          check-discovery, paperclip and setup tests, account scripts,
                  browser-checks
sql/              ownership helpers and the artist-module proposal
```
