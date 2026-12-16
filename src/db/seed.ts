import { db } from './db';
import { getSettings, setSetting } from './settings';
import { SeedSchema, type Combo, type Fragrance, type Seed, type WishlistItem } from '../data/schema';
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
    if (SEED_VERSION > s.seedVersion) {
      const seed = await loadSeed();
      // Every seed update re-applies the corrected data while keeping my own state.
      await applySeedCorrections(seed);
      await mergeNewSeed(seed);
    }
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

const RANK = { prediction: 0, partial: 1, tested: 2 } as const;
const setKey = (ids: string[]) => [...ids].sort().join('+');

/**
 * Seed v3 corrected the note pyramids and re-scored every combo. Bring an existing install in line:
 * seeded bottles, wishlist items and combos take the corrected data, while my own state is kept
 * (bottle status unless the seed marks it gone, tier and my notes; combo test status, ratings, overrides and notes;
 * wishlist status and notes). Combos whose id changed (a new lead) carry that state over, and wear logs follow them.
 */
export async function applySeedCorrections(seed: Seed): Promise<void> {
  await db.transaction('rw', [db.fragrances, db.combos, db.wishlist, db.wearLogs], async () => {
    // Bottles.
    const frags = new Map((await db.fragrances.toArray()).map((f) => [f.id, f]));
    const nextFrags: Fragrance[] = [];
    for (const sf of seed.fragrances) {
      const old = frags.get(sf.id);
      if (!old) continue;
      const gone = sf.status === 'gave_away' || sf.status === 'sold';
      nextFrags.push({
        ...sf, status: gone ? sf.status : old.status, tier: old.tier,
        personalNotes: [old.personalNotes, gone && !old.personalNotes.includes(sf.personalNotes) ? sf.personalNotes : ''].filter(Boolean).join(' ') || sf.personalNotes,
      });
    }
    await db.fragrances.bulkPut(nextFrags);

    // Wishlist.
    const wish = new Map((await db.wishlist.toArray()).map((w) => [w.id, w]));
    const nextWish: WishlistItem[] = [];
    for (const sw of seed.wishlist) {
      const old = wish.get(sw.id);
      if (old) nextWish.push({ ...sw, status: old.status, userNotes: old.userNotes || sw.userNotes });
    }
    await db.wishlist.bulkPut(nextWish);

    // Combos: replace seeded/generated ones, carrying my state over by fragrance set (+ variant label).
    const oldCombos = await db.combos.filter((c) => c.source === 'seed' || c.source === 'generated').toArray();
    const seedByKey = new Map<string, Combo>();
    for (const c of seed.combos) seedByKey.set(`${setKey(c.fragranceIds)}|${c.parentId ? c.variantLabel : ''}`, c);
    const seedParentBySet = new Map(seed.combos.filter((c) => !c.parentId).map((c) => [setKey(c.fragranceIds), c]));
    const idMap = new Map<string, string>();
    const carried = new Map<string, Combo>();
    for (const o of oldCombos) {
      const target = seedByKey.get(`${setKey(o.fragranceIds)}|${o.parentId ? o.variantLabel : ''}`) ?? seedParentBySet.get(setKey(o.fragranceIds));
      if (!target) continue;
      idMap.set(o.id, target.id);
      const base = carried.get(target.id) ?? { ...target };
      carried.set(target.id, {
        ...base,
        testStatus: RANK[o.testStatus] > RANK[base.testStatus] ? o.testStatus : base.testStatus,
        ratings: { ...base.ratings, ...o.ratings },
        override: o.override === 'exclude' ? 'exclude' : base.override,
        notes: o.notes && o.notes !== base.notes && !base.notes.includes(o.notes) ? [base.notes, o.notes].filter(Boolean).join(' ') : base.notes,
      });
    }
    await db.combos.bulkDelete(oldCombos.map((c) => c.id));
    await db.combos.bulkPut(seed.combos.map((c) => carried.get(c.id) ?? c));

    // Wear logs follow renamed combos.
    const logs = await db.wearLogs.toArray();
    for (const l of logs) {
      if (l.comboId && idMap.has(l.comboId) && idMap.get(l.comboId) !== l.comboId) await db.wearLogs.update(l.id, { comboId: idMap.get(l.comboId)! });
    }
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
