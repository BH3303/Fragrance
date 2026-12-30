import { describe, expect, it } from 'vitest';
import seedJson from '../src/data/seed.json';
import { SeedSchema, type WearLog } from '../src/data/schema';
import { blendProfile } from '../src/data/derive';
import { dewPointF, groupId, projectionTarget, rankAll, recommend, seasonFor, type EngineContext } from '../src/engine/score';
import { SCENARIOS, DEFAULT_INPUTS } from './scenarios';

const seed = SeedSchema.parse(seedJson);
const F = new Map(seed.fragrances.map((f) => [f.id, f]));

function ctx(over: Partial<EngineContext> = {}): EngineContext {
  const sc = SCENARIOS[0];
  return { fragrances: seed.fragrances, combos: seed.combos, wearLogs: [], conditions: sc.conditions,
    inputs: { ...DEFAULT_INPUTS, ...sc.inputs }, now: new Date(sc.date), ...over };
}

describe('section 9 weather scenarios', () => {
  for (const sc of SCENARIOS) {
    it(`${sc.name}: every top-3 pick suits the weather on its own merits`, () => {
      const top = recommend(ctx({ conditions: sc.conditions, inputs: { ...DEFAULT_INPUTS, ...sc.inputs }, now: new Date(sc.date) }));
      expect(top).toHaveLength(3);
      const t = sc.conditions.feelsF;
      for (const r of top) {
        const { min, max } = r.combo.tempRange;
        expect(t, `${r.combo.id} ${min}-${max}`).toBeGreaterThanOrEqual(min - 6);
        expect(t, `${r.combo.id} ${min}-${max}`).toBeLessThanOrEqual(max + 6);
        const p = blendProfile(r.combo.fragranceIds.map((i) => F.get(i)!), r.combo.ratio);
        if (t >= 80) { expect(p.sweetness, r.combo.id).toBeLessThanOrEqual(5); expect(p.warmth, r.combo.id).toBeLessThanOrEqual(5); }
        if (t <= 40) expect(p.warmth, r.combo.id).toBeGreaterThanOrEqual(5);
        expect(r.combo.fragranceIds).not.toContain('liquidbrun');
      }
    });
  }

  it('favors warm scents in the cold and fresh scents in the heat', () => {
    const coldTop = recommend(ctx({ conditions: SCENARIOS[2].conditions, now: new Date(SCENARIOS[2].date) }));
    const hotTop = recommend(ctx({ conditions: SCENARIOS[5].conditions, now: new Date(SCENARIOS[5].date) }));
    const warmth = (ids: string[], r: number[]) => blendProfile(ids.map((i) => F.get(i)!), r).warmth;
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(avg(coldTop.map((r) => warmth(r.combo.fragranceIds, r.combo.ratio)))).toBeGreaterThan(6);
    expect(avg(hotTop.map((r) => warmth(r.combo.fragranceIds, r.combo.ratio)))).toBeLessThan(4);
  });

  it('never puts heavy sweet scents up front in hot humid weather', () => {
    const ranked = rankAll(ctx({ conditions: SCENARIOS[5].conditions, now: new Date(SCENARIOS[5].date) }));
    for (const r of ranked.slice(0, 15)) expect(['liquidbrun', 'naxos', 'rochas', 'hawas', 'myslf']).not.toContain(r.combo.dominantId);
  });
});

describe('filters', () => {
  it('respects single-only mode', () => {
    const top = recommend(ctx({ inputs: { ...DEFAULT_INPUTS, mode: 'single' } }));
    expect(top.every((r) => r.combo.fragranceIds.length === 1)).toBe(true);
  });

  it('excludes bottles that are sold or given away', () => {
    const frs = seed.fragrances.map((f) => (f.id === 'hero' ? { ...f, status: 'sold' as const } : f));
    const ranked = rankAll(ctx({ fragrances: frs }));
    expect(ranked.some((r) => r.combo.fragranceIds.includes('hero'))).toBe(false);
  });

  it('never recommends combos with a bottle I gave away, even ones I wore before', () => {
    for (const sc of SCENARIOS) {
      const ranked = rankAll(ctx({ conditions: sc.conditions, inputs: { ...DEFAULT_INPUTS, ...sc.inputs }, now: new Date(sc.date) }));
      expect(ranked.some((r) => r.combo.fragranceIds.includes('liquidbrun'))).toBe(false);
    }
  });

  it('keeps low cohesion combos recommendable but ranks them lower; only my own exclusion removes a combo', () => {
    const cold = SCENARIOS[1];
    const c2 = (combos = seed.combos) => ctx({ combos, conditions: cold.conditions, inputs: { ...DEFAULT_INPUTS, ...cold.inputs }, now: new Date(cold.date) });
    const ranked = rankAll(c2());
    expect(ranked.some((r) => r.combo.cohesion < 3)).toBe(true);
    const low = seed.combos.find((c) => c.id === 'p-myslf-naxos')!;
    const asLow = seed.combos.map((c) => (c.id === low.id ? { ...c, cohesion: 1 } : c));
    const asHigh = seed.combos.map((c) => (c.id === low.id ? { ...c, cohesion: 4 } : c));
    const score = (cs: typeof seed.combos) => rankAll(c2(cs)).find((r) => r.combo.id === low.id)!.score;
    expect(score(asLow)).toBeLessThan(score(asHigh) - 1);
    const excluded = seed.combos.map((c) => (c.id === low.id ? { ...c, override: 'exclude' as const } : c));
    expect(rankAll(c2(excluded)).some((r) => r.combo.id === low.id)).toBe(false);
  });

  it('drops combos far outside their temperature range', () => {
    const ranked = rankAll(ctx({ conditions: SCENARIOS[5].conditions }));
    expect(ranked.some((r) => r.combo.id === 's-liquidbrun')).toBe(false);
  });
});

describe('variety', () => {
  it('shows only one variant per parent combo and diversifies the dominant fragrance', () => {
    for (const sc of SCENARIOS) {
      const top = recommend(ctx({ conditions: sc.conditions, inputs: { ...DEFAULT_INPUTS, ...sc.inputs }, now: new Date(sc.date) }));
      expect(new Set(top.map((r) => groupId(r.combo))).size).toBe(3);
      expect(new Set(top.map((r) => r.combo.dominantId)).size).toBe(3);
    }
  });

  it('"Show another" skips what was already shown, including other variants of it', () => {
    const first = recommend(ctx());
    const next = recommend(ctx({ exclude: first.map((r) => groupId(r.combo)) }));
    for (const r of next) expect(first.map((x) => groupId(x.combo))).not.toContain(groupId(r.combo));
  });

  it('"Surprise me" picks from the top pool with weighted randomness', () => {
    let seedN = 1;
    const rand = () => ((seedN = (seedN * 16807) % 2147483647) / 2147483647);
    const pool = new Set(rankAll(ctx()).slice(0, 15).map((r) => r.combo.id));
    const seen = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const top = recommend(ctx({ inputs: { ...DEFAULT_INPUTS, ...SCENARIOS[0].inputs, mode: 'surprise' }, random: rand }));
      for (const r of top) { expect(pool.has(r.combo.id)).toBe(true); seen.add(r.combo.id); }
    }
    expect(seen.size).toBeGreaterThan(3);
  });
});

describe('recency, ratings and test status', () => {
  const log = (ids: string[], daysAgo: number, sprays: number, extra: Partial<WearLog> = {}): WearLog => ({
    id: `l${Math.random()}`, date: new Date(new Date(SCENARIOS[0].date).getTime() - daysAgo * 86_400_000).toISOString(),
    comboId: null, fragranceIds: ids, sprays: Object.fromEntries(ids.map((i) => [i, sprays])), weather: null,
    occasion: null, testLevel: 'full', ratings: {}, compliments: null, notes: '', ...extra,
  });
  const scoreOf = (c: EngineContext, id: string) => rankAll(c).find((r) => r.combo.id === id)?.score ?? -Infinity;

  it('penalizes fragrances worn in the last few days, more for recent and heavy wear', () => {
    const base = scoreOf(ctx(), 'p-hero-hawas');
    const yesterdayHeavy = scoreOf(ctx({ wearLogs: [log(['hero'], 1, 8)] }), 'p-hero-hawas');
    const twoDaysLight = scoreOf(ctx({ wearLogs: [log(['hero'], 2, 2)] }), 'p-hero-hawas');
    const longAgo = scoreOf(ctx({ wearLogs: [log(['hero'], 6, 8)] }), 'p-hero-hawas');
    expect(yesterdayHeavy).toBeLessThan(twoDaysLight);
    expect(twoDaysLight).toBeLessThan(base);
    expect(longAgo).toBeCloseTo(base);
    // configurable window
    expect(scoreOf(ctx({ wearLogs: [log(['hero'], 3, 8)], recencyDays: 3 }), 'p-hero-hawas')).toBeLessThan(base);
    expect(scoreOf(ctx({ wearLogs: [log(['hero'], 3, 8)], recencyDays: 1 }), 'p-hero-hawas')).toBeCloseTo(base);
  });

  it('does not boost combos I rated well, but mentions it; a low drydown rating still counts against', () => {
    const id = 'p-hero-evoke';
    const base = scoreOf(ctx(), id);
    const good = ctx({ wearLogs: [log(['hero', 'evoke'], 10, 6, { comboId: id, ratings: { opening: 5, drydown: 5 } })] });
    const bad = ctx({ wearLogs: [log(['hero', 'evoke'], 10, 6, { comboId: id, ratings: { opening: 4, drydown: 1 } })] });
    expect(scoreOf(good, id)).toBeCloseTo(base);
    expect(rankAll(good).find((r) => r.combo.id === id)!.why).toMatch(/You've worn this once and rated it 5\/5\./);
    expect(scoreOf(bad, id)).toBeLessThan(base);
    expect(rankAll(bad).find((r) => r.combo.id === id)!.risks.join(' ')).toMatch(/drydown low/);
  });

  it('gives tested combos and favorite bottles no edge, but says I have worn it', () => {
    const asPrediction = seed.combos.map((c) => (c.id === 'p-hero-hawas' ? { ...c, testStatus: 'prediction' as const, ratings: {} } : c));
    expect(scoreOf(ctx(), 'p-hero-hawas')).toBeCloseTo(scoreOf(ctx({ combos: asPrediction }), 'p-hero-hawas'));
    const noFavorites = seed.fragrances.map((f) => ({ ...f, tier: 'regular' as const }));
    expect(scoreOf(ctx(), 'p-hero-hawas')).toBeCloseTo(scoreOf(ctx({ fragrances: noFavorites }), 'p-hero-hawas'));
    expect(rankAll(ctx()).find((r) => r.combo.id === 'p-hero-hawas')!.why).toMatch(/You've worn this before and rated it 5\/5\./);
  });

  it('does not keep recommending a combo just because I have worn it', () => {
    let inTop = 0;
    for (const t of [40, 50, 58, 64, 70]) for (const occasion of ['class', 'dinner', 'work'] as const) {
      const top = recommend(ctx({ conditions: { tempF: t, feelsF: t, humidity: 50, precipIn: 0, precipProb: 5, windMph: 6 }, inputs: { ...DEFAULT_INPUTS, occasion } }));
      if (top.some((r) => groupId(r.combo) === 'p-hero-hawas')) inTop++;
    }
    expect(inTop).toBeLessThanOrEqual(5);
  });
});

describe('inputs', () => {
  const run = (over: Partial<typeof DEFAULT_INPUTS>, sc = SCENARIOS[3]) =>
    recommend(ctx({ conditions: sc.conditions, now: new Date(sc.date), inputs: { ...DEFAULT_INPUTS, ...over } }));
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

  it('weighs it like a chat answer: weather, then the occasion, then the outfit, then the time of day', async () => {
    const { WEIGHTS: W } = await import('../src/engine/config');
    const weather = W.temperature + W.warmthFit + W.humidity;
    const occasion = W.occasion + W.occasionFit + W.projection;
    expect(weather).toBeGreaterThan(occasion);
    expect(occasion).toBeGreaterThan(W.outfit);
    expect(W.outfit).toBeGreaterThan(W.timeOfDay);
    expect(W.timeOfDay).toBeGreaterThan(Math.max(W.setting, W.duration, W.season));
    expect('startingPoint' in W).toBe(false);
  });

  const at = (t: number, inputs: Partial<typeof DEFAULT_INPUTS>, over: Partial<EngineContext> = {}) => ctx({
    conditions: { tempF: t, feelsF: t, humidity: 55, precipIn: 0, precipProb: 0, windMph: 5 },
    now: new Date('2026-12-20T12:00:00'), inputs: { ...DEFAULT_INPUTS, ...inputs }, ...over,
  });
  const sweet = (r: { combo: { fragranceIds: string[]; ratio: number[] } }) => blendProfile(r.combo.fragranceIds.map((i) => F.get(i)!), r.combo.ratio).sweetness;

  it('"Dinner with my professor, business casual, weather included": polished and not too sweet, in any weather', () => {
    for (const t of [25, 45, 65, 80]) {
      const top = recommend(at(t, { occasion: 'dinner', outfit: 'smart', time: 'evening', setting: 'indoor' }));
      expect(top).toHaveLength(3);
      for (const r of top) {
        expect(sweet(r), `${t}°F ${r.combo.id}`).toBeLessThanOrEqual(6);
        expect(r.combo.projection, `${t}°F ${r.combo.id}`).toBeLessThanOrEqual(4);
        expect(r.factors.find((f) => f.key === 'occasionFit')!.raw, `${t}°F ${r.combo.id}`).toBeGreaterThan(0);
      }
    }
  });

  it('a honey-tobacco cold-weather bottle does not win every cold day: morning class goes lighter', () => {
    for (const t of [20, 30, 40]) {
      const top = recommend(at(t, { occasion: 'class', outfit: 'casual', time: 'morning' }));
      for (const r of top) {
        expect(r.combo.fragranceIds, `${t}°F`).not.toContain('naxos');
        expect(sweet(r), `${t}°F ${r.combo.id}`).toBeLessThanOrEqual(5);
      }
    }
    // Across many cold situations no bottle leads more than ~3 in 4, and Naxos well under half.
    const lead = new Map<string, number>();
    let n = 0;
    for (const t of [20, 30, 40]) for (const occasion of ['class', 'work', 'dinner', 'date_night', 'going_out', 'home', 'any'] as const)
      for (const outfit of ['any', 'casual', 'smart', 'dressed_up'] as const) for (const time of ['morning', 'evening'] as const) {
        n++;
        for (const id of recommend(at(t, { occasion, outfit, time }))[0].combo.fragranceIds) lead.set(id, (lead.get(id) ?? 0) + 1);
      }
    expect((lead.get('naxos') ?? 0) / n).toBeLessThan(0.45);
    for (const [id, c] of lead) expect(c / n, id).toBeLessThan(0.8);
  });

  it('still reaches for the rich, sweet bottles where they belong: cold date nights', () => {
    const top = recommend(at(28, { occasion: 'date_night', outfit: 'dressed_up', time: 'evening' }));
    expect(top.some((r) => r.combo.fragranceIds.some((id) => ['naxos', 'myslf', 'rochas'].includes(id)))).toBe(true);
  });

  it('judges every bottle in the blend for the occasion and time, not just the lead', () => {
    const r = rankAll(at(30, { occasion: 'class', outfit: 'casual', time: 'morning' }));
    const f = (id: string, key: string) => r.find((x) => x.combo.id === id)!.factors.filter((x) => x.key === key).reduce((a, x) => a + x.weighted, 0);
    expect(f('p-rochas-naxos', 'occasion')).toBeLessThan(f('s-rochas', 'occasion'));
    expect(f('p-rochas-naxos', 'timeOfDay')).toBeLessThan(f('s-rochas', 'timeOfDay'));
    expect(f('p-rochas-naxos', 'occasionFit')).toBeLessThan(0);
  });

  it('casual clothes do not rule out woods in winter', () => {
    const top = recommend(at(30, { occasion: 'class', outfit: 'casual', time: 'afternoon' }));
    expect(top.some((r) => r.combo.fragranceIds.includes('hero'))).toBe(true);
  });

  it('derives projection from where I am going instead of a dial', () => {
    expect(projectionTarget({ occasion: 'going_out', setting: 'outdoor' })).toBeGreaterThan(projectionTarget({ occasion: 'class', setting: 'indoor' }));
    expect(projectionTarget({ occasion: 'interview', setting: 'indoor' })).toBeLessThan(3);
    const proj = (occasion: typeof DEFAULT_INPUTS.occasion) => avg(rankAll(ctx({ conditions: SCENARIOS[3].conditions, inputs: { ...DEFAULT_INPUTS, occasion } })).slice(0, 15).map((r) => r.combo.projection));
    expect(proj('going_out')).toBeGreaterThan(proj('work'));
  });

  it('leaves the occasion out of the score when set to Any', () => {
    const r = rankAll(ctx({ inputs: { ...DEFAULT_INPUTS, occasion: 'any' } }));
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((x) => !x.factors.some((f) => f.key === 'occasion' || f.key === 'occasionFit'))).toBe(true);
    expect(recommend(ctx({ inputs: { ...DEFAULT_INPUTS, occasion: 'any' } }))).toHaveLength(3);
    expect(projectionTarget({ occasion: 'any', setting: 'mixed' })).toBe(3);
  });

  it('filters to combos that include every bottle I pick, still ranked for the weather', () => {
    const top = recommend(ctx({ mustInclude: ['hero'] }));
    expect(top).toHaveLength(3);
    expect(top.every((r) => r.combo.fragranceIds.includes('hero'))).toBe(true);
    const both = rankAll(ctx({ mustInclude: ['hero', 'hawas'] }));
    expect(both.length).toBeGreaterThan(0);
    expect(both.every((r) => r.combo.fragranceIds.includes('hero') && r.combo.fragranceIds.includes('hawas'))).toBe(true);
    // Same order as the unfiltered ranking, just narrowed.
    const all = rankAll(ctx()).filter((r) => r.combo.fragranceIds.includes('hero')).map((r) => r.combo.id);
    expect(rankAll(ctx({ mustInclude: ['hero'] })).map((r) => r.combo.id).filter((id) => all.includes(id))).toEqual(all);
  });

  it('leaves out every combo that uses a bottle I exclude, and combines with include', () => {
    const top = rankAll(ctx({ mustExclude: ['hero', 'bdc'] }));
    expect(top.length).toBeGreaterThan(0);
    expect(top.some((r) => r.combo.fragranceIds.includes('hero') || r.combo.fragranceIds.includes('bdc'))).toBe(false);
    expect(recommend(ctx({ mustExclude: ['hero', 'bdc'] }))).toHaveLength(3);
    const both = rankAll(ctx({ mustInclude: ['naxos'], mustExclude: ['hero'] }));
    expect(both.length).toBeGreaterThan(0);
    expect(both.every((r) => r.combo.fragranceIds.includes('naxos') && !r.combo.fragranceIds.includes('hero'))).toBe(true);
  });

  it('lets a bottle I ask for through on the wrong day, with a warning', () => {
    const hot = SCENARIOS[5];
    const c2 = (mustInclude?: string[]) => ctx({ conditions: hot.conditions, now: new Date(hot.date), mustInclude });
    expect(rankAll(c2()).some((r) => r.combo.id === 's-naxos')).toBe(false);
    const forced = rankAll(c2(['naxos']));
    const solo = forced.find((r) => r.combo.id === 's-naxos')!;
    expect(solo).toBeDefined();
    expect(solo.risks.join(' ')).toMatch(/outside its comfort range/);
    expect(recommend(c2(['naxos']))).toHaveLength(3);
  });

  it('leaves duration out of the score when I am not sure how long I will be out', () => {
    const r = rankAll(ctx({ inputs: { ...DEFAULT_INPUTS, duration: 'unknown' } }));
    expect(r.every((x) => !x.factors.some((f) => f.key === 'duration'))).toBe(true);
    const allDay = rankAll(ctx({ inputs: { ...DEFAULT_INPUTS, duration: 'all_day' } }));
    expect(allDay.some((x) => x.factors.some((f) => f.key === 'duration'))).toBe(true);
  });

  it('lets the outfit steer: athletic goes fresh and light, dressed up goes polished', () => {
    const fresh = (rs: ReturnType<typeof run>) => avg(rs.map((r) => blendProfile(r.combo.fragranceIds.map((i) => F.get(i)!), r.combo.ratio).freshness));
    const polish = (rs: ReturnType<typeof run>) => avg(rs.map((r) => { const p = blendProfile(r.combo.fragranceIds.map((i) => F.get(i)!), r.combo.ratio); return p.woody + p.powdery + p.creaminess; }));
    expect(fresh(run({ outfit: 'athletic' }))).toBeGreaterThanOrEqual(fresh(run({ outfit: 'dressed_up' })));
    expect(polish(run({ outfit: 'dressed_up', occasion: 'dinner' }))).toBeGreaterThanOrEqual(polish(run({ outfit: 'athletic', occasion: 'dinner' })));
    expect(rankAll(ctx({ inputs: { ...DEFAULT_INPUTS, outfit: 'any' } })).every((x) => !x.factors.some((f) => f.key === 'outfit'))).toBe(true);
  });
});

describe('details', () => {
  it('lowers spray counts in heat but never raises them', () => {
    const hot = rankAll(ctx({ conditions: SCENARIOS[5].conditions }));
    for (const r of hot.slice(0, 20)) for (const id of r.combo.fragranceIds) expect(r.sprays[id]).toBeLessThanOrEqual(r.combo.sprays[id]);
    const top = hot[0];
    expect(Object.values(top.sprays).reduce((a, b) => a + b, 0)).toBeLessThan(Object.values(top.combo.sprays).reduce((a, b) => a + b, 0));
  });

  it('builds a short why from the top factors', () => {
    for (const r of recommend(ctx())) { expect(r.why.length).toBeGreaterThan(10); expect(r.why.split('. ').length).toBeLessThanOrEqual(3); }
  });

  it('computes Northern Hemisphere seasons and dew point', () => {
    expect(seasonFor(new Date('2026-01-10'))).toBe('winter');
    expect(seasonFor(new Date('2026-04-10'))).toBe('spring');
    expect(seasonFor(new Date('2026-07-10'))).toBe('summer');
    expect(seasonFor(new Date('2026-10-10'))).toBe('fall');
    expect(dewPointF(86, 60)).toBeGreaterThan(68);
    expect(dewPointF(86, 60)).toBeLessThan(72);
  });
});
