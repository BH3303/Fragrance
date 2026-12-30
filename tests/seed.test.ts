import { describe, expect, it } from 'vitest';
import seedJson from '../src/data/seed.json';
import { SeedSchema, isRecommendable, isLowCohesion, comboKind, type Combo } from '../src/data/schema';
import { hasOrangeBlossom, isHeavyBase, pairKey, sharedBridges, strength } from '../src/data/derive';

const seed = SeedSchema.parse(seedJson);
const F = new Map(seed.fragrances.map((f) => [f.id, f]));
const ownedIds = seed.fragrances.filter((f) => f.status === 'owned' || f.status === 'considering').map((f) => f.id);
const parents = seed.combos.filter((c) => c.parentId === null);
const byKind = (k: string, list: Combo[] = parents) => list.filter((c) => comboKind(c) === k);
const setKey = (c: Combo) => [...c.fragranceIds].sort().join('+');

describe('seed data', () => {
  it('validates against the schema', () => {
    expect(() => SeedSchema.parse(seedJson)).not.toThrow();
  });

  it('has 15 bottles I have plus Liquid Brun and Polo 67 kept as given away, with the exact versions', () => {
    expect(seed.fragrances).toHaveLength(17);
    expect(ownedIds).toHaveLength(15);
    expect(F.get('liquidbrun')!.status).toBe('gave_away');
    expect(F.get('bdc')!.status).toBe('owned');
    expect(F.get('bdc')!.version).toBe('EDP');
    expect(F.get('hero')!.version).toBe('Parfum');
    expect(F.get('myslf')!.version).toBe('Le Parfum');
    expect(F.get('hawas')!.version).toBe('London');
    expect(F.get('supremacy')!.version).toBe("Collector's Edition");
    expect(F.get('sculpture')!.version).toMatch(/original EDT/);
    expect(F.get('rochas')!.version).toMatch(/original EDT/);
    expect(F.get('polo67')!.status).toBe('gave_away');
    expect(F.get('mangoice')!.status).toBe('owned');
    expect(F.get('mangoice')!.notes.top).toEqual(expect.arrayContaining(['mango', 'ginger']));
  });

  it('uses the verified note pyramids', () => {
    for (const f of seed.fragrances) expect(f.notesSource, f.id).toBe('verified Dec 2026');
    const hero = F.get('hero')!;
    expect(hero.notes.top.join(' ')).toMatch(/cypriol/i);
    expect([...hero.notes.top, ...hero.notes.heart, ...hero.notes.base].join(' ')).not.toMatch(/benzoin|pine/i);
    expect(F.get('hawas')!.notes.top.join(' ')).toMatch(/pear/);
    expect([...F.get('sculpture')!.notes.top, ...F.get('sculpture')!.notes.heart].join(' ')).not.toMatch(/lavender/);
    expect(F.get('dynasty')!.notes.heart.join(' ')).toMatch(/rooibos/);
  });

  it('marks the heavy bases and the light performers', () => {
    const heavy = seed.fragrances.filter(isHeavyBase).map((f) => f.id).sort();
    expect(heavy).toEqual(['liquidbrun', 'myslf', 'naxos']);
    const light = ['bubblebath', 'puresoap', 'infini', 'sculpture', 'rochas'];
    const strong = ['hero', 'myslf', 'liquidbrun', 'naxos', 'dynasty'];
    for (const l of light) for (const h of strong) expect(strength(F.get(l)!), `${l} vs ${h}`).toBeLessThan(strength(F.get(h)!));
  });

  it('excludes bottles no longer owned', () => {
    const names = seed.fragrances.map((f) => f.name.toLowerCase()).join(' ');
    expect(names).not.toMatch(/jimmy choo|born in roma/);
  });

  it('treats the four clean scents as distinct profiles', () => {
    const clean = ['puresoap', 'bubblebath', 'infini', 'evoke'].map((id) => F.get(id)!);
    expect(clean[0].profile.soapy).toBeGreaterThan(clean[1].profile.soapy);  // literal soap
    expect(clean[1].profile.creaminess).toBeGreaterThan(clean[0].profile.creaminess + 3); // creamy soapy
    expect(clean[2].profile.musky).toBeGreaterThan(clean[0].profile.musky); // airy musk
    expect(clean[3].profile.powdery).toBeGreaterThan(Math.max(...clean.slice(0, 3).map((c) => c.profile.powdery))); // powdery iris
  });

  it('has a solo entry for every bottle', () => {
    for (const f of seed.fragrances) expect(parents.some((c) => c.fragranceIds.length === 1 && c.fragranceIds[0] === f.id)).toBe(true);
  });

  it('stores all 136 pairs exactly once, each with a cohesion score and reason', () => {
    const pairs = byKind('pair');
    expect(pairs).toHaveLength(136);
    expect(new Set(pairs.map(setKey)).size).toBe(136);
    for (const p of pairs) { expect(p.cohesion).toBeGreaterThanOrEqual(1); expect(p.cohesionReason.length).toBeGreaterThan(10); }
  });

  it('stores all 680 trios exactly once, each with a cohesion score and reason', () => {
    const trios = byKind('trio');
    expect(trios).toHaveLength(680);
    expect(new Set(trios.map(setKey)).size).toBe(680);
    for (const t of trios) expect(t.cohesionReason.length).toBeGreaterThan(10);
    const strong = trios.filter((t) => !isLowCohesion(t)).length;
    expect(strong).toBeGreaterThanOrEqual(150);
    expect(strong).toBeLessThanOrEqual(320);
  });

  it('excludes nothing: low cohesion combos stay recommendable, explained with a "Low cohesion" reason', () => {
    expect(seed.combos.every(isRecommendable)).toBe(true);
    const low = parents.filter(isLowCohesion);
    expect(low.length).toBeGreaterThan(0);
    for (const c of low) expect(c.cohesionReason, c.id).toMatch(/^Low cohesion: /);
    for (const c of parents.filter((x) => !isLowCohesion(x))) expect(c.cohesionReason, c.id).not.toMatch(/^Low cohesion|Left out/);
  });

  it('lifts pairs that share a bridge note in the heart or base', () => {
    const p = parents.find((c) => setKey(c) === 'bdc+liquidbrun')!;
    expect(sharedBridges(F.get('bdc')!, F.get('liquidbrun')!)).toContain('vanilla');
    expect(p.cohesion).toBe(3);
    expect(p.cohesionReason).toMatch(/vanilla/);
    // Musk alone never rescues a clash.
    const soapPraline = parents.find((c) => setKey(c) === 'liquidbrun+puresoap')!;
    expect(soapPraline.cohesion).toBeLessThan(3);
  });

  it('penalizes three orange-blossom scents together and never curates such a quad', () => {
    const ob = parents.filter((c) => c.fragranceIds.length === 3 && c.fragranceIds.filter((id) => hasOrangeBlossom(F.get(id)!)).length >= 3);
    expect(ob.length).toBeGreaterThan(0);
    for (const c of ob) expect(c.risks.join(' '), c.id).toMatch(/orange-blossom/);
    for (const q of byKind('quad')) expect(q.fragranceIds.filter((id) => hasOrangeBlossom(F.get(id)!)).length, q.id).toBeLessThan(3);
  });

  it('says which heavy base dominates the drydown and places it low', () => {
    for (const c of seed.combos.filter((x) => x.fragranceIds.length > 1 && x.fragranceIds.slice(1).some((id) => isHeavyBase(F.get(id)!)))) {
      const heavy = c.fragranceIds.filter((id) => isHeavyBase(F.get(id)!)).map((id) => F.get(id)!.name);
      expect(heavy.some((n) => n.split(' ').some((w) => w.length >= 4 && c.drydown.includes(w))), `${c.id}: ${c.drydown}`).toBe(true);
    }
    const p = parents.find((c) => c.id === 'p-hero-myslf')!;
    expect(p.application).toMatch(/MYSLF.*low on the body/);
  });

  it('has 15-30 curated quads, each without a clashing pair and with a dominant backbone', () => {
    const quads = byKind('quad');
    expect(quads.length).toBeGreaterThanOrEqual(15);
    expect(quads.length).toBeLessThanOrEqual(30);
    const pairCoh = new Map(byKind('pair').map((p) => [pairKey(p.fragranceIds[0], p.fragranceIds[1]), p.cohesion]));
    for (const q of quads) {
      const ids = q.fragranceIds;
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) expect(pairCoh.get(pairKey(ids[i], ids[j]))).toBeGreaterThanOrEqual(3);
      const domShare = q.ratio[0] / q.ratio.reduce((a, b) => a + b, 0);
      expect(domShare).toBeGreaterThanOrEqual(Math.max(...q.ratio.slice(1)) / q.ratio.reduce((a, b) => a + b, 0));
      expect(q.testStatus).toBe('prediction');
    }
  });

  it('gives every cohesion 4+ combo 2-3 ratio variants sharing its parent id', () => {
    for (const p of parents.filter((c) => c.cohesion >= 4 && c.fragranceIds.length > 1)) {
      const vs = seed.combos.filter((c) => c.parentId === p.id);
      expect(vs.length + 1, p.id).toBeGreaterThanOrEqual(2);
      expect(vs.length).toBeLessThanOrEqual(3);
      expect(p.variantLabel).not.toBe('');
      for (const v of vs) {
        expect(v.variantLabel).not.toBe('');
        expect([...v.fragranceIds].sort()).toEqual([...p.fragranceIds].sort());
        const share = (c: Combo) => Object.fromEntries(c.fragranceIds.map((id, i) => [id, Math.round((c.ratio[i] / c.ratio.reduce((a, b) => a + b, 0)) * 100)]));
        expect(share(v), v.id).not.toEqual(share(p));
      }
    }
    // Variants only hang off real parents, never off another variant.
    const ids = new Set(parents.map((c) => c.id));
    for (const v of seed.combos.filter((c) => c.parentId)) expect(ids.has(v.parentId!)).toBe(true);
  });

  it('keeps sprays generous (7-14 total) except in hand-specified tested combos', () => {
    for (const c of seed.combos.filter((x) => x.fragranceIds.length > 1 && x.testStatus === 'prediction')) {
      const total = Object.values(c.sprays).reduce((a, b) => a + b, 0);
      expect(total, c.id).toBeGreaterThanOrEqual(7);
      expect(total, c.id).toBeLessThanOrEqual(14);
    }
  });

  it('gives light performers more sprays than strong ones at the same ratio', () => {
    const evenPair = (a: string, b: string) => parents.find((c) => setKey(c) === pairKey(a, b))!;
    const c = evenPair('hero', 'infini');
    const share = (id: string) => c.ratio[c.fragranceIds.indexOf(id)];
    expect(c.sprays.infini / share('infini')).toBeGreaterThan(c.sprays.hero / share('hero'));
    const s = parents.find((x) => x.id === 's-bubblebath')!, h = parents.find((x) => x.id === 's-hero')!;
    expect(s.sprays.bubblebath).toBeGreaterThan(h.sprays.hero);
  });

  it('records the real test history from section 7', () => {
    const hh = seed.combos.find((c) => c.id === 'p-hero-hawas')!;
    expect(hh.testStatus).toBe('tested');
    expect(hh.ratings.overall).toBe(5);
    expect(hh.dominantId).toBe('hero');
    expect(hh.sprays).toEqual({ hero: 4, hawas: 2 });
    expect(hh.variantLabel).toBe('Woody');
    const fruity = seed.combos.find((c) => c.parentId === 'p-hero-hawas' && c.variantLabel === 'Fruity date night')!;
    expect(fruity.sprays).toEqual({ hawas: 6, hero: 3 });
    expect(fruity.dominantId).toBe('hawas');

    const trio = parents.find((c) => setKey(c) === 'hawas+hero+myslf')!;
    expect(trio.testStatus).toBe('partial');
    expect(trio.sprays).toEqual({ hero: 6, hawas: 3, myslf: 1 });
    expect(trio.risks.join(' ')).toMatch(/MYSLF dominates the drydown/);
    expect(trio.application).toMatch(/MYSLF.*(chest or stomach)/);
  });

  it('marks everything else as Prediction', () => {
    const nonPred = seed.combos.filter((c) => c.testStatus !== 'prediction').map((c) => c.id).sort();
    expect(nonPred).toEqual(['p-bdc-liquidbrun', 'p-hero-hawas', 'p-hero-hawas--v1', 't-hero-hawas-myslf']);
    const bl = seed.combos.find((c) => c.id === 'p-bdc-liquidbrun')!;
    expect(bl.testStatus).toBe('tested');
    expect(bl.ratings.overall).toBeUndefined();
    expect(bl.notes).toMatch(/worn this before/);
  });

  it('keeps heavy sweet scents out of the lead in cohesive multi-fragrance combos', () => {
    for (const c of seed.combos.filter((x) => x.fragranceIds.length >= 3 && !isLowCohesion(x) && x.fragranceIds.some((id) => !isHeavyBase(F.get(id)!))))
      expect(['liquidbrun', 'naxos'], c.id).not.toContain(c.dominantId);
  });

  it('scores the trios I suggested by the same rules as every other trio, with no hand-set tags', () => {
    const find = (ids: string[]) => parents.find((c) => setKey(c) === [...ids].sort().join('+'))!;
    const suggested = [['hero', 'bdc', 'evoke'], ['hero', 'rochas', 'naxos'], ['bdc', 'taif', 'supremacy'], ['rochas', 'myslf', 'infini'], ['hero', 'dynasty', 'naxos'], ['bubblebath', 'infini', 'evoke']];
    for (const ids of suggested) {
      const c = find(ids);
      expect(c, ids.join('+')).toBeDefined();
      expect(c.cohesion, c.id).toBeLessThanOrEqual(4);
    }
    // The hand-set ranges and occasions are gone; tags come from the notes.
    expect(find(['hero', 'rochas', 'naxos']).tempRange).not.toEqual({ min: 15, max: 48 });
    expect(find(['rochas', 'myslf', 'infini']).cohesion).toBeLessThan(3);
    expect(parents.find((c) => c.id === 'p-hero-hawas')!.tempRange).not.toEqual({ min: 45, max: 68 });
    // Tested history is still recorded.
    expect(find(['hero', 'hawas', 'myslf']).testStatus).toBe('partial');
    for (const p of [['hero', 'myslf'], ['bdc', 'myslf'], ['polo67', 'bdc'], ['hero', 'supremacy'], ['hero', 'dynasty'],
      ['myslf', 'dynasty'], ['bdc', 'dynasty'], ['hero', 'infini'], ['sculpture', 'bubblebath'], ['taif', 'hero']])
      expect(find(p).cohesion, p.join('+')).toBeGreaterThanOrEqual(3);
  });

  it('has a wishlist with clean references and three seeded locations', () => {
    expect(seed.wishlist.length).toBeGreaterThanOrEqual(22);
    expect(seed.wishlist.find((w) => w.id === 'velixir-icarus')!.status).toBe('candidate');
    expect(seed.wishlist.find((w) => w.id === 'initio-musk-therapy')!.alternativeTo).toEqual(['infini']);
    expect(seed.wishlist.find((w) => w.id === 'gb-ingenious-ginger')!.alternativeTo).toEqual(['taif']);
    expect(seed.wishlist.find((w) => w.id === 'prada-lhomme')!.alternativeTo).toEqual(['evoke']);
    expect(seed.references.map((r) => r.name)).toEqual(expect.arrayContaining(['Replica Bubble Bath', 'Replica Lazy Sunday Morning']));
    expect(seed.locations.map((l) => l.name)).toEqual(['Amherst', 'Atlanta', 'New York']);
  });
});
