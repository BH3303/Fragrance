// Dev helper: top 3 for a situation.  npx tsx scripts/ask.ts <feelsF> <occasion> <outfit> <time> [setting]
import seed from '../src/data/seed.json';
import { recommend } from '../src/engine/score';
import type { Seed } from '../src/data/schema';
const s = seed as unknown as Seed;
const [t, occasion, outfit, time, setting = 'mixed'] = process.argv.slice(2);
for (const r of recommend({ fragrances: s.fragrances, combos: s.combos, wearLogs: [], now: new Date('2026-12-20T12:00:00'),
  conditions: { tempF: +t, feelsF: +t, humidity: +t > 70 ? 70 : 55, precipIn: 0, precipProb: 0, windMph: 5 },
  inputs: { occasion: occasion as any, setting: setting as any, time: time as any, duration: 'unknown', outfit: outfit as any, mode: 'layering' } }))
  console.log(' ', r.score.toFixed(1), r.combo.fragranceIds.join('+'), r.combo.ratio.join(':'), '|', r.why, r.risks.length ? '| risk: ' + r.risks[0] : '');
