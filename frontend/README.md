# Frontend — Institutional Performance Twin Dashboard

React + TypeScript + Vite. 6 pages, all wired to the real backend API — no
mock or hardcoded data anywhere in the UI.

## Run locally

```bash
npm install
npm run dev
```

Opens on `http://localhost:5173`. The dev server proxies `/api/*` to
`http://127.0.0.1:8000` (see `vite.config.ts`) — **the backend must already
be running** for the dashboard to show real data instead of stuck loading
skeletons.

## Pages

| Route | Purpose |
|---|---|
| `/` | Executive Dashboard — hero score card, trend, pillar breakdown, peer scatter, model confidence, recommendations |
| `/benchmarking` | Peer comparison + full sortable/searchable/exportable cohort table |
| `/simulator` | **Flagship page** — real-time what-if simulation, tabbed lever groups, live-recomputed predictions |
| `/budget` | Budget allocator — greedy marginal-ROI optimizer across fundable levers |
| `/explainability` | SHAP/coefficient breakdowns per pillar, thesis-impact analysis |
| `/scenarios` | Compare up to 3 named what-if scenarios side by side |

## Environment variables

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Backend base URL. Set in `.env.production` (already committed — it's a public URL, not a secret) for production builds. Falls back to `/api` (the dev proxy) if unset, so local dev needs no configuration. |

**Important**: Vite bakes `VITE_*` variables into the build at `npm run
build` time, not at runtime. Changing `.env.production` requires a rebuild
to take effect — a dashboard-configured environment variable on your hosting
platform is not a reliable substitute for this (verified the hard way: a
platform-dashboard-only variable silently failed to reach the build in this
project's actual deployment).

## Build for production

```bash
npm run build
```

Output goes to `dist/`. Verify the backend URL actually made it into the
bundle before deploying:

```bash
grep -o "your-backend-url" dist/assets/*.js
```

If that returns nothing, the build didn't pick up `VITE_API_URL` — check
`.env.production` exists, is committed, and has no encoding issues (a BOM
character at the start of the file, which some Windows tools add silently,
will also cause this).

## Design system

- **Palette**: purple primary (`#7367f0`), soft pastel semantic colors
  (success/warning/danger/info), light lavender-gray background
- **Typography**: Public Sans throughout
- **Components**: 20px card radius, pill-shaped buttons/chips, icon badges
  on KPI cards, shadow-based elevation (no visible borders on cards)
- All charts use Recharts; icons use `@tabler/icons-react` (compiled inline
  as SVG at build time — no external font/CDN dependency, no risk of a
  broken-glyph fallback)

## Known gaps

- No automated frontend tests yet (backend has pytest coverage in `../tests/`)
- No responsive/mobile layout pass — desktop-first
