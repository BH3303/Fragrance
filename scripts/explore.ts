// Dev helper: print the engine's picks for each section 9 scenario.  npx tsx scripts/explore.ts
import seed from '../src/data/seed.json';
import { recommend, rankAll } from '../src/engine/score';
import { SCENARIOS, DEFAULT_INPUTS } from '../tests/scenarios';
import type { Seed } from '../src/data/schema';
const s = seed as unknown as Seed;
for (const sc of SCENARIOS) {
  const ctx = { fragrances: s.fragrances, combos: s.combos, wearLogs: [], conditions: sc.conditions, inputs: { ...DEFAULT_INPUTS, ...sc.inputs }, now: new Date(sc.date) };
  console.log(`\n${sc.name}  (expect ${sc.first.join('+')} / alt ${sc.alt.join('+')})`);
  for (const r of recommend(ctx)) console.log('  TOP', r.score.toFixed(2), r.combo.id, r.combo.variantLabel, '|', r.why);
  console.log('  next:', rankAll(ctx).slice(0, 8).map((r) => `${r.combo.id}(${r.score.toFixed(1)})`).join(' '));
}
