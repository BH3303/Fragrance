import { describe, expect, it } from 'vitest';
import seedJson from '../src/data/seed.json';
import { SeedSchema } from '../src/data/schema';
import { advise } from '../src/engine/advisor';

const seed = SeedSchema.parse(seedJson);
const item = (id: string) => seed.wishlist.find((w) => w.id === id)!;
const run = (id: string) => advise(item(id), seed.fragrances, seed.references);

describe('purchase advisor', () => {
  it('flags Prada L\'Homme as redundant with Evoke Gold', () => {
    const a = run('prada-lhomme');
    expect(a.closest[0].fragrance.id).toBe('evoke');
    expect(a.closest[0].level).toBe('substantial');
    expect(a.verdict).toBe('redundant');
  });
  it('does not recommend another gourmand by default', () => {
    for (const id of ['bond-lafayette', 'swy-intensely', 'riiffs-seasons-rise']) expect(run(id).verdict).toBe('not_priority');
  });
  it('flags Musk Therapy (Infini Musk) and Ingenious Ginger (Taif) as likely redundant', () => {
    for (const [id, owned] of [['initio-musk-therapy', 'infini'], ['gb-ingenious-ginger', 'taif']]) {
      const a = run(id);
      expect(a.verdict, id).toBe('redundant');
      expect(a.closest[0].fragrance.id).toBe(owned);
      expect(a.reasons[0]).toMatch(/^Likely redundant: .* close alternative you already own/);
    }
  });
  it('compares notes, not just accords: shared heart/base notes pull scents together, different signature notes push them apart', () => {
    const prada = run('prada-lhomme').closest[0];
    expect(prada.shared).toEqual(expect.arrayContaining(['iris']));
    // Icarus and Supremacy have near-identical accord vectors (fresh, fruity, musky) but pear-ginger vs pineapple-birch.
    const icarus = run('velixir-icarus').closest.find((c) => c.fragrance.id === 'supremacy')!;
    expect(icarus.level).not.toBe('substantial');
  });
  it('sees Icarus overlapping Taif and Mango Ice without calling it redundant', () => {
    const a = run('velixir-icarus');
    expect(a.closest.map((c) => c.fragrance.id)).toEqual(expect.arrayContaining(['mangoice']));
    expect(a.closest.some((c) => ['taif', 'hawas'].includes(c.fragrance.id))).toBe(true);
    expect(a.verdict).not.toBe('redundant');
    expect(a.verdict).not.toBe('not_priority');
  });
  it('compares clean scents to the clean references, not LV Imagination', () => {
    const a = run('byredo-blanche');
    expect(a.cleanReference).not.toBeNull();
    expect(a.cleanReference!.reference.name).not.toMatch(/Imagination/);
  });
  it('never uses price or brand', () => {
    const a = run('velixir-icarus');
    const b = advise({ ...item('velixir-icarus'), house: 'Some Luxury House', name: 'X' }, seed.fragrances, seed.references);
    expect(b.verdict).toBe(a.verdict);
  });
});
