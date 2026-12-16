import { describe, expect, it } from 'vitest';
import seedJson from '../src/data/seed.json';
import { SeedSchema } from '../src/data/schema';
import { buildPrompt, parseImport } from '../src/lib/claudePrompt';

const seed = SeedSchema.parse(seedJson);
const existing = new Set(seed.combos.map((c) => c.id));
const icarus = { ...seed.fragrances.find((f) => f.id === 'polo67')!, id: 'icarus', name: 'Icarus', house: 'Velixir', status: 'owned' as const };
const pair = { ...seed.combos.find((c) => c.id === 'p-polo67-taif')!, id: 'p-icarus-taif', fragranceIds: ['icarus', 'taif'], dominantId: 'icarus', sprays: { icarus: 7, taif: 3 }, testStatus: 'tested' };
const variant = { ...pair, id: 'p-icarus-taif--v1', parentId: 'p-icarus-taif', variantLabel: 'Spiced', ratio: [1, 1], sprays: { icarus: 5, taif: 5 } };

describe('Add with Claude', () => {
  it('builds a prompt with the collection, schemas and coverage rules', () => {
    const p = buildPrompt('collection', 'Velixir Icarus', seed.fragrances);
    expect(p).toContain('Velixir Icarus');
    expect(p).toContain('Expect 15 pairs and 105 trios');
    expect(p).not.toContain('"id":"liquidbrun"');
    expect(p).toContain('"id":"bdc"');
    expect(p).toMatch(/NOTHING IS EXCLUDED/);
    expect(p).toMatch(/Bridges/);
    expect(p).toMatch(/notesSource/);
    expect(p).toMatch(/RATIO VARIANTS/);
    expect(p).toMatch(/QUADS/);
    expect(p).toContain('"id":"hero"');
    expect(p).toContain('cohesionReason');
  });

  it('validates a reply, expands compact low-cohesion entries, forces Prediction and reports coverage', () => {
    const reply = JSON.stringify({ fragrance: icarus, combos: [pair, variant], lowCohesion: [{ fragranceIds: ['icarus', 'naxos'], cohesion: 1, cohesionReason: 'Pear and honey tobacco clash.' }] });
    const r = parseImport(reply, seed.fragrances, existing);
    expect(r.counts.pair).toEqual({ strong: 1, low: 1, variants: 1 });
    expect(r.combos.every((c) => c.testStatus === 'prediction' && c.source === 'imported')).toBe(true);
    const ex = r.combos.find((c) => c.id === 'p-icarus-naxos')!;
    expect(ex.cohesionReason).toMatch(/^Low cohesion: /);
    expect(ex.override).toBeNull();
    expect(r.combos.some((c) => c.id === 's-icarus')).toBe(true);
    expect(r.warnings.join(' ')).toMatch(/Missing 13 pair/);
    expect(r.warnings.join(' ')).toMatch(/Missing 105 of 105 trios/);
  });

  it('rejects replies that reference unknown bottles or break the schema', () => {
    const bad = JSON.stringify({ fragrance: icarus, combos: [{ ...pair, fragranceIds: ['icarus', 'nope'], sprays: { icarus: 7, nope: 3 } }] });
    expect(() => parseImport(bad, seed.fragrances, existing)).toThrow(/unknown fragrance "nope"/);
    expect(() => parseImport('{"combos": []}', seed.fragrances, existing)).toThrow(/fragrance/);
    expect(() => parseImport('not json', seed.fragrances, existing)).toThrow(/not valid JSON/);
  });

  it('accepts a reply wrapped in markdown fences', () => {
    const reply = '```json\n' + JSON.stringify({ wishlistItem: { ...seed.wishlist[0], id: 'x-test' } }) + '\n```';
    expect(parseImport(reply, seed.fragrances, existing).data.wishlistItem!.id).toBe('x-test');
  });
});
