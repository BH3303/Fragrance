import { db } from './db';
import { getSettings, setSetting } from './settings';
import { SeedSchema, type Seed } from '../data/schema';
import { SEED_VERSION } from '../data/seedVersion';

async function loadSeed(): Promise<Seed> {
  const mod = await import('../data/seed.json');
  return SeedSchema.parse(mod.default);
}

/** First run: load the seed. Later seed versions: add anything new without touching my edits. */
export async function ensureSeeded(): Promise<void> {
  const s = await getSettings();
  const count = await db.fragrances.count();
  if (s.seedVersion !== null && count > 0) {
    if (SEED_VERSION > s.seedVersion) await mergeNewSeed(await loadSeed());
    return;
  }
  const seed = await loadSeed();
  await db.transaction('rw', [db.fragrances, db.combos, db.wishlist, db.references, db.locations, db.settings], async () => {
    await db.fragrances.bulkPut(seed.fragrances);
    await db.combos.bulkPut(seed.combos);
    await db.wishlist.bulkPut(seed.wishlist);
    await db.references.bulkPut(seed.references);
    if ((await db.locations.count()) === 0) await db.locations.bulkPut(seed.locations);
    await setSetting('seedVersion', seed.version);
    if (!s.firstRunAt) await setSetting('firstRunAt', new Date().toISOString());
    if (!s.selectedLocationId) await setSetting('selectedLocationId', seed.locations[0].id);
  });
}

async function mergeNewSeed(seed: Seed) {
  await db.transaction('rw', [db.fragrances, db.combos, db.wishlist, db.references, db.settings], async () => {
    const have = async (table: 'fragrances' | 'combos' | 'wishlist' | 'references') => new Set((await db[table].toCollection().primaryKeys()) as string[]);
    const [f, c, w, r] = await Promise.all([have('fragrances'), have('combos'), have('wishlist'), have('references')]);
    await db.fragrances.bulkAdd(seed.fragrances.filter((x) => !f.has(x.id)));
    await db.combos.bulkAdd(seed.combos.filter((x) => !c.has(x.id)));
    await db.wishlist.bulkAdd(seed.wishlist.filter((x) => !w.has(x.id)));
    await db.references.bulkAdd(seed.references.filter((x) => !r.has(x.id)));
    await setSetting('seedVersion', seed.version);
  });
}

/** Restore every seed combo to its original values (keeps my wear log, bottles and wishlist). */
export async function resetCombosToSeed(): Promise<void> {
  const seed = await loadSeed();
  await db.transaction('rw', db.combos, async () => {
    const custom = await db.combos.filter((c) => c.source === 'manual' || c.source === 'imported').toArray();
    await db.combos.clear();
    await db.combos.bulkPut(seed.combos);
    await db.combos.bulkPut(custom);
  });
}
