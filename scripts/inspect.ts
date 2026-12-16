// Dev helper: factor breakdown for given combo ids in a scenario.  npx tsx scripts/inspect.ts <scenarioIndex> <comboId...>
import seed from '../src/data/seed.json';
import { rankAll } from '../src/engine/score';
import { SCENARIOS, DEFAULT_INPUTS } from '../tests/scenarios';
import type { Seed } from '../src/data/schema';
const s = seed as unknown as Seed;
const [idx, ...ids] = process.argv.slice(2);
const sc = SCENARIOS[Number(idx)];
const ranked = rankAll({ fragrances: s.fragrances, combos: s.combos, wearLogs: [], conditions: sc.conditions, inputs: { ...DEFAULT_INPUTS, ...sc.inputs }, now: new Date(sc.date) });
for (const id of ids) {
  const i = ranked.findIndex((r) => r.combo.id === id);
  if (i < 0) { console.log(id, 'filtered out'); continue; }
  const r = ranked[i];
  console.log(`#${i + 1} ${id} ${r.score.toFixed(2)} range ${r.combo.tempRange.min}-${r.combo.tempRange.max} hum ${r.combo.humidity}`);
  console.log('   ', r.factors.map((f) => `${f.key}:${f.weighted.toFixed(2)}`).join(' '));
}
