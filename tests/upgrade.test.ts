import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import seedJson from '../src/data/seed.json';
import { SeedSchema, type Combo } from '../src/data/schema';
import { db } from '../src/db/db';
import { applySeedCorrections } from '../src/db/seed';

const seed = SeedSchema.parse(seedJson);

describe('upgrading an installed app to the corrected seed', () => {
  it('takes the corrected data but keeps my own state, and wear logs follow renamed combos', async () => {
    // An install from before the corrections: Liquid Brun still kept, old Hero notes, the tested trio stored under an older id.
    const oldFrags = seed.fragrances.map((f) =>
      f.id === 'liquidbrun' ? { ...f, status: 'considering' as const, personalNotes: '' }
      : f.id === 'hero' ? { ...f, notes: { top: ['pine'], heart: ['benzoin'], base: ['cedar'] }, notesSource: '', tier: 'near_favorite' as const, personalNotes: 'My go-to.' } : f);
    const trio = seed.combos.find((c) => c.id === 't-hero-hawas-myslf')!;
    const oldTrio: Combo = { ...trio, id: 't-hero-myslf-hawas', fragranceIds: ['hero', 'myslf', 'hawas'], ratings: { overall: 4 } };
    const oldCombos = seed.combos.filter((c) => c.id !== trio.id).map((c) =>
      c.id === 'p-hero-evoke' ? { ...c, override: 'exclude' as const, testStatus: 'tested' as const, cohesionReason: 'old reason' } : c);
    await db.fragrances.bulkPut(oldFrags);
    await db.combos.bulkPut([...oldCombos, oldTrio, { ...seed.combos[0], id: 'm-mine', source: 'manual' }]);
    await db.wishlist.bulkPut(seed.wishlist.map((w) => (w.id === 'initio-musk-therapy' ? { ...w, alternativeTo: [], status: 'sample_first' as const } : w)));
    await db.wearLogs.put({ id: 'l1', date: '2026-11-01T18:00:00Z', comboId: 't-hero-myslf-hawas', fragranceIds: ['hero', 'myslf', 'hawas'], sprays: {}, weather: null, occasion: null, testLevel: 'partial', ratings: {}, compliments: null, notes: '' });

    await applySeedCorrections(seed);

    const lb = (await db.fragrances.get('liquidbrun'))!;
    expect(lb.status).toBe('gave_away');
    expect(lb.personalNotes).toMatch(/Gave away/);
    expect((await db.fragrances.get('bdc'))!.status).toBe('owned');
    const hero = (await db.fragrances.get('hero'))!;
    expect(hero.notes.top.join(' ')).toMatch(/cypriol/);
    expect(hero.notesSource).toBe('verified Dec 2026');
    expect(hero.tier).toBe('near_favorite');
    expect(hero.personalNotes).toBe('My go-to.');

    const he = (await db.combos.get('p-hero-evoke'))!;
    expect(he.override).toBe('exclude');
    expect(he.testStatus).toBe('tested');
    expect(he.cohesionReason).not.toBe('old reason');

    expect(await db.combos.get('t-hero-myslf-hawas')).toBeUndefined();
    const t = (await db.combos.get('t-hero-hawas-myslf'))!;
    expect(t.ratings.overall).toBe(4);
    expect(t.testStatus).toBe('partial');
    expect((await db.wearLogs.get('l1'))!.comboId).toBe('t-hero-hawas-myslf');
    expect(await db.combos.get('m-mine')).toBeDefined();

    const mt = (await db.wishlist.get('initio-musk-therapy'))!;
    expect(mt.alternativeTo).toEqual(['infini']);
    expect(mt.status).toBe('sample_first');
    expect(await db.combos.count()).toBe(seed.combos.length + 1);
  });
});
