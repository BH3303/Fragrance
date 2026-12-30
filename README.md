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

**GitHub Pages** (set up): `.github/workflows/deploy.yml` runs the tests, builds and publishes `dist/` on every push to `main`. One-time step: repo Settings → Pages → Source → **GitHub Actions**. The app is then at `https://<user>.github.io/<repo>/`. If the tests fail, nothing is deployed.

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
| Purchase Advisor | `src/engine/advisor.ts` |
| "Add with Claude" prompt and import validation | `src/lib/claudePrompt.ts` |
| Weather (Open-Meteo forecast and geocoding) | `src/lib/weather.ts` |

### The index

* Note pyramids are the verified ones (Dec 2026; shown on each bottle's page). Profile scores are derived from them.
* Every bottle has a solo entry. Bottles you gave away or sold (Liquid Brun, Polo 67) keep their combos as history — tick **Include bottles I no longer have** in Combos → Filters — but are never recommended. Bleu de Chanel + Liquid Brun is marked as worn before.
* All 136 pairs and all 680 trios (17 bottles, including Gulf Orchid Mango Ice, added Dec 2026) are stored with a cohesion score (1–5) and a one-line reason. **Nothing is excluded**: low cohesion (1–2) only ranks lower and is browsable under **Combos → Low 1–2**. The only way a combo leaves recommendations is **Exclude from recommendations** on its page (undo with **Allow in recommendations again**).
* Blending logic: a shared bridge (orange blossom/neroli, lavender, vanilla, cedar, musk) in both hearts/bases lifts a pair's cohesion (musk only for pairs that already work; vanilla not between two already-sweet scents); three orange-blossom scents in one trio cost a point and carry a risk; MYSLF Le Parfum, Liquid Brun and Naxos are heavy bases — fewer sprays, applied lower, and the drydown says which one takes over; light performers (Bubble Bath, Pure Soap, Infini, Sculpture, Rochas) get more sprays for the same share.
* 22 curated four-fragrance blends, each saying what it does that its trios and pairs don't (none with three orange-blossom scents).
* Every pair, trio and quad with cohesion 4+ has two extra ratio variants (separate combos sharing a `parentId`, each with its own mood label, tags and description). Today shows at most one variant per parent.

Editing `scripts/seed/*` and re-running `npm run seed` regenerates the index. Bump `SEED_FILE_VERSION` in `scripts/generate-seed.ts` to have installed apps pick up new seed entries. Going to seed v3 also applies the verified-notes corrections to an installed app: seeded bottles, wishlist items and combos take the corrected data, while your bottle status/tier/notes, combo test status, ratings, exclusions and notes, and wishlist status/notes are kept; wear logs follow combos whose id changed. Hand edits to the *descriptions* of seeded combos are replaced. `npm run seed -- old-seed.json diff.txt` writes a list of combos whose cohesion crossed 3.

### Scoring

Hard filters (bottle not owned/considering, combos you excluded by hand, >16°F outside a combo's range, low humidity tolerance on a muggy hot day, single-only mode), then a weighted sum. The weights are set to match how Claude would weigh the same situation described in chat (e.g. "dinner with my professor, business casual, include the weather"):

1. **Weather (heaviest):** temperature fit (feels-like averaged over the time you'll be out), warmth vs freshness, mugginess (dew point), sweetness in heat, wind and outdoor exposure, rain (minor). Weather decides what's wearable and the direction (warm vs fresh), but it levels off: inside a combo's comfortable range the temperature score is nearly flat, and warmth only counts up to "warm enough" — the warmest bottle (Naxos) doesn't win every cold day just for being the warmest.
2. **The occasion's character:** how sweet, gourmand, fresh, clean, polished or sensual the occasion wants it (interview/work/church: quiet, clean, not sweet; class/travel: easy, not heavy; dinner: polished, moderately sweet at most; date night/going out: warm, sensual, sweet is fine; game day: fresh and fruity; home: anything), the bottles' own occasion tags, and projection (no dial; the target comes from the occasion and setting). Every bottle in a blend counts by its share, so a small accent can't ride in on the lead's tags.
3. **What you're wearing:** dressed up / business casual → polished woods, iris, creamy amber; athletic → fresh and light; casual → forgiving, slight credit for easygoing scents; "Any" skips it.
4. **Time of day:** each bottle's own times by its share, and heavy sweetness costs more the earlier in the day it is.
5. **Details:** setting, duration ("Not sure" leaves it out), season, a low drydown rating (penalty only), a nudge down for bottles you're considering letting go, cohesion, layering preference, and a recency penalty for anything worn in the last 1–3 days (configurable).

`npx tsx scripts/sweep.ts [maxF]` shows how often each bottle lands in the top pick across ~1000 situations; `npx tsx scripts/ask.ts 30 dinner smart evening indoor` prints the top 3 for one situation.

The recommendations are independent of picks you've suggested: your old weather starting points aren't used, and the trios you suggested are scored by the same rules as every other trio (no hand-set temperature ranges or occasions). Having worn, tested or liked a combo, or a bottle being a favorite, never raises its score; the recommendation just mentions it ("You've worn this before and rated it 5/5"). **Filter** (top right of Recommendations): pick bottles to **include** (the top 3 only shows combos with all of them; weather never hides them outright, it adds a warning instead) and bottles to **leave out** (no combo with any of them), still ranked for today. The filter clears when you leave the page. The top 3 are diversified by dominant fragrance and parent combo. "Surprise me" draws from the top 15 with score-weighted randomness.

### Purchase Advisor

Overlap compares notes, not just accord vectors: a note shared in both hearts/bases counts double (generic materials like musk, bergamot or amber count once), a shared bridge family counts once, and different signature notes (first two top notes and first heart note) push scents apart. Wishlist items can list `alternativeTo` (bottles you own that are widely called close alternatives); those are flagged "Likely redundant". Musk Therapy → Infini Musk, Ingenious Ginger → Taif and Prada L'Homme → Evoke Gold are seeded that way.

### Add with Claude

Collection → **+ Add** (or Wishlist → **+ Add**): type the name, tap **Copy prompt for Claude**, paste it into a chat, paste the JSON reply back into **Import JSON**, review the preview (counts of cohesion 3+ / low-cohesion pairs, trios, quads and variants, plus coverage warnings), then merge.
