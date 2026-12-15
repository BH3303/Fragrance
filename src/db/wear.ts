import { db } from './db';
import type { Combo, WearLog } from '../data/schema';

/** Prediction -> partial (forearm/short) or tested (full wear). Never downgrades. */
export function upgradedStatus(current: Combo['testStatus'], level: WearLog['testLevel']): Combo['testStatus'] {
  const rank = { prediction: 0, partial: 1, tested: 2 } as const;
  const target = level === 'full' ? 'tested' : 'partial';
  return rank[target] > rank[current] ? target : current;
}

export async function saveWearLog(entry: WearLog): Promise<void> {
  await db.transaction('rw', db.wearLogs, db.combos, async () => {
    await db.wearLogs.put(entry);
    if (!entry.comboId) return;
    const combo = await db.combos.get(entry.comboId);
    if (!combo) return;
    const next = upgradedStatus(combo.testStatus, entry.testLevel);
    if (next !== combo.testStatus) await db.combos.update(combo.id, { testStatus: next });
  });
}

/** Average my log ratings per combo (opening, drydown, longevity) and count wears. */
export function comboLogStats(logs: WearLog[], comboId: string) {
  const mine = logs.filter((l) => l.comboId === comboId);
  const avg = (k: 'opening' | 'drydown' | 'longevity') => {
    const xs = mine.map((l) => l.ratings[k]).filter((x): x is number => x !== undefined);
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined;
  };
  return { count: mine.length, opening: avg('opening'), drydown: avg('drydown'), longevity: avg('longevity'), lowDrydown: (avg('drydown') ?? 5) <= 2 };
}
