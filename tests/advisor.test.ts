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
  it('sees Icarus overlapping Hawas, Taif and Polo 67 without calling it redundant', () => {
    const a = run('velixir-icarus');
    expect(a.closest.map((c) => c.fragrance.id)).toEqual(expect.arrayContaining(['polo67']));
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
