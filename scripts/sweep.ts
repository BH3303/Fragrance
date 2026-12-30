// Dev helper: how often each bottle appears in the top pick / top 3 across many situations.  npx tsx scripts/sweep.ts [maxF]
import seed from '../src/data/seed.json';
import { recommend } from '../src/engine/score';
import { OCCASIONS, OUTFITS, type Seed } from '../src/data/schema';
const s = seed as unknown as Seed;
const maxT = Number(process.argv[2] ?? 100);
const temps = [20, 30, 40, 50, 60, 70, 80, 90].filter((t) => t <= maxT);
const top1 = new Map<string, number>(), top3 = new Map<string, number>();
let n = 0;
for (const t of temps) for (const occasion of [...OCCASIONS, 'any'] as const) for (const outfit of OUTFITS) for (const time of ['morning', 'evening'] as const) {
  const recs = recommend({ fragrances: s.fragrances, combos: s.combos, wearLogs: [], now: new Date('2026-12-20T12:00:00'),
    conditions: { tempF: t, feelsF: t, humidity: t > 70 ? 65 : 55, precipIn: 0, precipProb: 0, windMph: 5 },
    inputs: { occasion, setting: 'mixed', time, duration: 'unknown', outfit, mode: 'layering' } });
  n++;
  for (const id of recs[0]?.combo.fragranceIds ?? []) top1.set(id, (top1.get(id) ?? 0) + 1);
  for (const r of recs) for (const id of r.combo.fragranceIds) top3.set(id, (top3.get(id) ?? 0) + 1);
}
console.log('situations', n);
for (const [id, c] of [...top1].sort((a, b) => b[1] - a[1])) console.log(id.padEnd(11), 'top1', String(c).padStart(4), `${Math.round(100 * c / n)}%`.padStart(5), ' top3', top3.get(id));
