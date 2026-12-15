# Fragrance Advisor

A personal, offline-first web app that recommends what fragrance (or layering combo) to wear, scored against live weather and the inputs you give. It installs to the iPhone Home Screen as a PWA. There is no backend and no AI at runtime; recommendations come from a precomputed index that ships with the app. All your data stays on your phone (IndexedDB).

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # scoring engine, seed validation, advisor, import, weather window
npm run build      # static site in dist/
```

## Deploy (static hosting)

The build uses relative paths, so `dist/` works at a domain root or in a sub-folder.

**Netlify**: drag the `dist/` folder onto https://app.netlify.com/drop, or connect the repo with build command `npm run build` and publish directory `dist`.

**Vercel**: import the repo; framework preset "Vite", build `npm run build`, output `dist`.

**GitHub Pages**: push the repo, then either
- run `npm run build` and publish `dist/` with `npx gh-pages -d dist`, or
- add a workflow that runs `npm ci && npm run build` and uploads `dist` with `actions/upload-pages-artifact` + `actions/deploy-pages`, and set Settings → Pages → Source to "GitHub Actions".

HTTPS is required for the service worker (all three hosts provide it).

## Add it to your iPhone Home Screen

1. Open the deployed URL in **Safari**.
2. Tap the **Share** button, then **Add to Home Screen**, then **Add**.
3. Launch it from the icon. It opens full-screen and works offline after the first load (weather needs a connection; the last forecast is kept for offline viewing).

Data saved in the Home Screen app is separate from Safari's copy of the site, so use the installed app consistently.

## Back up your data

Everything lives only on the phone. **Settings → Export backup** downloads one JSON file (bottles, combos, wear log, wishlist, locations, settings). **Import backup** restores it, replacing what's on the device. A banner reminds you if there's been no backup in 30 days.

## How it works

| Area | Where |
| --- | --- |
| Data model and validation (zod) | `src/data/schema.ts` |
| Hand-authored seed inputs | `scripts/seed/*.ts` (profiles, all 120 pair evaluations, curated trios/quads, wishlist) |
| Index generator (evaluates all 560 trios, builds variants) | `scripts/generate-seed.ts` → `src/data/seed.json` (`npm run seed`) |
| Tag/spray/description derivation | `src/data/derive.ts`, `src/data/build.ts` |
| Scoring engine | `src/engine/score.ts` |
| **Tunable weights** | `src/engine/config.ts` |
| Your section 9 weather starting points | `src/data/weatherHints.ts` |
| Purchase Advisor | `src/engine/advisor.ts` |
| "Add with Claude" prompt and import validation | `src/lib/claudePrompt.ts` |
| Weather (Open-Meteo forecast and geocoding) | `src/lib/weather.ts` |

### The index

* Every owned bottle has a solo entry.
* All 120 pairs and all 560 trios are stored with a cohesion score (1–5) and a one-line reason. Cohesion 3+ can be recommended; 1–2 are kept under **Combos → Excluded** with the reason, and you can override any of them.
* 17 curated four-fragrance blends, each saying what it does that its trios and pairs don't.
* Every pair, trio and quad with cohesion 4+ has two extra ratio variants (separate combos sharing a `parentId`, each with its own mood label, tags and description). Today shows at most one variant per parent.

Editing `scripts/seed/*` and re-running `npm run seed` regenerates the index. Bump `version` in `scripts/generate-seed.ts` to have installed apps pick up new seed entries (existing entries, and your edits, are left alone).

### Scoring

Hard filters (bottle not owned/considering, cohesion < 3 unless overridden, >16°F outside a combo's range, low humidity tolerance on a muggy hot day, single-only mode), then a weighted sum of: temperature fit (window-average feels-like), warmth vs freshness, mugginess (dew point), sweetness in heat, wind and outdoor exposure, rain (minor), your weather starting points (minor), occasion, formality, setting, time of day, projection, duration, season (minor), your ratings, test status, favorites, cohesion, layering preference, and a recency penalty for anything worn in the last 1–3 days (configurable). The top 3 are diversified by dominant fragrance and parent combo. "Surprise me" draws from the top 15 with score-weighted randomness.

### Add with Claude

Collection → **+ Add** (or Wishlist → **+ Add**): type the name, tap **Copy prompt for Claude**, paste it into a chat, paste the JSON reply back into **Import JSON**, review the preview (counts of recommendable/excluded pairs, trios, quads and variants, plus coverage warnings), then merge.
