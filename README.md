# Business dashboard

Phone-first React app (`dashboard-shell`) a business owner signs in to. The document title is Dashboard. The layout is a top bar and a bottom tab bar, with no sidebar (`src/index.css`). One session is one account. Which business that account may edit comes from gcr-api-clean (`GET /api/business/me`), not from a business id in the write body.

Data sections are built from the API. `GET /api/business/schema` and `GET /api/business/sections` supply tables and rows, and `GET /api/owner/modules` still adds a tab when an enabled module has no rows. The same build also has fixed screens: Setup, business profile, Facts, Calendar, Store, Tools, My Ghost, Automations, Platform, Song Request, and Merch Store. Guests open `?page=link&slug=<slug>` with no session. The sign-in screen names Gulf Coast Radar. This repository's UI does not mention CyberCheck.

The operator console that lists every business is a different app, Admin-dashboard-main. This process does not call it. Both are written against gcr-api-clean.

Sign-in collects an email and a password (`src/pages/Login.jsx`) and posts them to `POST /api/business-auth/password`. `toLoginIdentifier` in `src/lib/AuthContext.jsx` only trims that string. It does not turn a slug into an address. `VITE_LOGIN_DOMAIN` is used in two other places: `AcceptInvite.jsx` checks whether an invite email ends with that domain, and `scripts/provision-accounts.mjs` creates logins as `<slug>@<domain>` (`--domain`, default `biz.gulfcoastradar.com`).

![Offerings for a charter business](docs/screenshots/owner-offerings.png)

*Offerings for one business. An admin session shows a bar reading `Admin view`, or `Viewing as admin` when the session came from a one-time pass. Section tabs along the bottom come from that business's tables and enabled modules.*

| Store | My Ghost |
| --- | --- |
| ![Store](docs/images/store.png) | ![My Ghost](docs/images/my-ghost.png) |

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
- **Supabase.** Only the Node account and reconciliation scripts. They use `@supabase/supabase-js` against `https://mkepugvdlktfsossumox.supabase.co` (hardcoded in those files) with `SUPABASE_SERVICE_KEY`.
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
