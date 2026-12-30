import {
  isRecommendable, OCCASION_LABELS,
  type Combo, type Fragrance, type Profile, type Season, type WearLog,
} from '../data/schema';
import { blendProfile, normalize } from '../data/derive';
import { ENGINE, OCCASION_STYLE, RELATED_OCCASIONS, WEIGHTS } from './config';
import type { Conditions, Factor, Inputs, Recommendation } from './types';

export interface EngineContext {
  fragrances: Fragrance[];
  combos: Combo[];
  wearLogs: WearLog[];
  conditions: Conditions;
  inputs: Inputs;
  now: Date;
  recencyDays?: number;
  random?: () => number;
  /** Combo ids (or variant groups) already shown, for "Show another". */
  exclude?: string[];
  /** Only combos that include every one of these bottles (the Today filter). */
  mustInclude?: string[];
  /** Leave out any combo that uses one of these bottles (the Today filter). */
  mustExclude?: string[];
  weights?: Partial<typeof WEIGHTS>;
}

const clamp = (x: number, lo = -1, hi = 1) => Math.max(lo, Math.min(hi, x));

/** Northern Hemisphere meteorological seasons. */
export function seasonFor(d: Date): Season {
  const m = d.getMonth();
  if (m === 11 || m <= 1) return 'winter';
  if (m <= 4) return 'spring';
  if (m <= 7) return 'summer';
  return 'fall';
}

/** Dew point in °F from temperature (°F) and relative humidity (%). */
export function dewPointF(tempF: number, rh: number): number {
  const t = ((tempF - 32) * 5) / 9;
  const a = 17.62, b = 243.12;
  const g = Math.log(Math.max(rh, 1) / 100) + (a * t) / (b + t);
  return ((b * g) / (a - g)) * 9 / 5 + 32;
}

export function mugginess(c: Conditions): 'low' | 'med' | 'high' {
  const dew = dewPointF(c.tempF, c.humidity);
  return dew >= ENGINE.dewHighF ? 'high' : dew >= ENGINE.dewMedF ? 'med' : 'low';
}

/** Root id shared by a combo and all of its ratio variants. */
export const groupId = (c: Pick<Combo, 'id' | 'parentId'>) => c.parentId ?? c.id;

interface LogStats { n: number; opening?: number; drydown?: number; longevity?: number }
function logStatsByCombo(logs: WearLog[]): Map<string, LogStats> {
  const acc = new Map<string, { n: number; o: number[]; d: number[]; l: number[] }>();
  for (const l of logs) {
    if (!l.comboId) continue;
    const s = acc.get(l.comboId) ?? { n: 0, o: [], d: [], l: [] };
    s.n++;
    if (l.ratings.opening) s.o.push(l.ratings.opening);
    if (l.ratings.drydown) s.d.push(l.ratings.drydown);
    if (l.ratings.longevity) s.l.push(l.ratings.longevity);
    acc.set(l.comboId, s);
  }
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined);
  return new Map([...acc].map(([k, s]) => [k, { n: s.n, opening: avg(s.o), drydown: avg(s.d), longevity: avg(s.l) }]));
}

/** Recent wear pressure per fragrance: 0 = not worn recently, ~1+ = worn heavily yesterday. */
export function recencyPressure(logs: WearLog[], now: Date, days: number): Map<string, number> {
  const out = new Map<string, number>();
  if (days <= 0) return out;
  for (const l of logs) {
    const ageDays = (now.getTime() - new Date(l.date).getTime()) / 86_400_000;
    if (ageDays < 0 || ageDays > days + 0.5) continue;
    const recency = 1 - Math.max(0, ageDays - 0.5) / (days + 0.5); // ~1 for today/yesterday, fades out
    const total = Object.values(l.sprays).reduce((a, b) => a + b, 0) || 1;
    for (const id of l.fragranceIds) {
      const sprays = l.sprays[id] ?? total / l.fragranceIds.length;
      const heaviness = Math.min(1.5, 0.4 + sprays / 8);
      out.set(id, (out.get(id) ?? 0) + recency * heaviness);
    }
  }
  return out;
}

export function adjustSprays(combo: Combo, c: Conditions, inputs: Inputs): Record<string, number> {
  const scale = ENGINE.sprayScale.find((s) => c.feelsF >= s.minF)!.scale;
  const outdoorsLong = inputs.setting === 'outdoor' || inputs.duration === 'all_day';
  const s = scale > 1 && !outdoorsLong ? 1 : scale;
  return Object.fromEntries(Object.entries(combo.sprays).map(([id, n]) => [id, Math.max(1, Math.round(n * s))]));
}

export function scoreCombo(combo: Combo, ctx: EngineContext, frags: Map<string, Fragrance>, stats: Map<string, LogStats>, recency: Map<string, number>): { score: number; factors: Factor[]; risks: string[]; history: string } | null {
  const W = { ...WEIGHTS, ...ctx.weights };
  const { conditions: c, inputs } = ctx;
  const members = combo.fragranceIds.map((id) => frags.get(id));
  // ---- hard filters ----
  if (members.some((f) => !f || (f.status !== 'owned' && f.status !== 'considering'))) return null;
  if (!isRecommendable(combo)) return null;
  if (inputs.mode === 'single' && combo.fragranceIds.length !== 1) return null;
  const t = c.feelsF;
  const { min, max } = combo.tempRange;
  const outside = t < min ? min - t : t > max ? t - max : 0;
  // When I've asked for specific bottles, weather never hides a combo outright; it just ranks lower with a warning.
  const forced = (ctx.mustInclude?.length ?? 0) > 0;
  const weatherRisks: string[] = [];
  if (outside > ENGINE.hardTempMarginF) {
    if (!forced) return null;
    weatherRisks.push(`Well outside its comfort range today (built for about ${min}–${max}°F).`);
  }
  const muggy = mugginess(c);
  if (muggy === 'high' && combo.humidity === 'low' && t >= ENGINE.hardHumidHeatF) {
    if (!forced) return null;
    weatherRisks.push('Not built for this much heat and humidity.');
  }

  const fs = members as Fragrance[];
  const p = blendProfile(fs, combo.ratio);
  const w = normalize(combo.ratio);
  const factors: Factor[] = [];
  const add = (key: string, raw: number, weight: number, text?: string) =>
    factors.push({ key, raw, weighted: raw * weight, text });
  const risks = [...weatherRisks, ...combo.risks];

  // ---- temperature ----
  const center = (min + max) / 2, half = (max - min) / 2;
  // Inside the comfortable range it's nearly flat: a cold-weather specialist doesn't win just because it's cold.
  const tempRaw = outside > 0 ? clamp(0.8 - outside / 12) : 0.85 + 0.15 * (1 - Math.abs(t - center) / half);
  add('temperature', tempRaw, W.temperature, `Built for about ${min}–${max}°F, and it feels like ${Math.round(t)}°F.`);

  // ---- warmth fit ----
  const cold = clamp((58 - t) / 25, 0, 1);
  const heat = clamp((t - 68) / 18, 0, 1);
  // Cold rewards warmth up to "warm enough" (about 6) and no further; heat penalizes warmth above 4 and rewards real freshness.
  const warmthRaw = cold * clamp((p.warmth - 4.5) / 1.5) + heat * (-clamp((p.warmth - 4) / 3, 0, 1) + (p.freshness >= 6 ? 0.4 : 0));
  add('warmthFit', clamp(warmthRaw), W.warmthFit,
    cold > 0.2 ? 'Its warmth suits the cold.' : heat > 0.2 ? 'Fresh enough for the heat.' : undefined);

  // ---- humidity ----
  const tol = { low: 0, med: 1, high: 2 }[combo.humidity];
  const need = { low: 0, med: 1, high: 2 }[muggy];
  const humRaw = tol >= need ? 0.4 + 0.2 * (tol - need === 0 ? 1 : 0) : need - tol === 1 ? -0.4 : -1;
  add('humidity', humRaw, W.humidity, muggy !== 'low' && tol >= need ? 'Holds up in today\'s humidity.' : undefined);
  const heatHumid = clamp((t - 64) / 20, 0, 1) * (muggy === 'high' ? 1 : muggy === 'med' ? 0.6 : 0.25);
  add('sweetInHeat', -clamp(Math.max(0, p.sweetness - 3) / 5, 0, 1) * heatHumid, W.sweetInHeat);
  if (heatHumid > 0.3 && p.sweetness >= 5) risks.push('Sweet for today\'s heat and humidity; go lighter on the sweetest one.');

  // ---- wind / outdoor exposure ----
  const exposure = (c.windMph >= ENGINE.windyMph ? 0.6 : c.windMph / ENGINE.windyMph * 0.3)
    + (inputs.setting === 'outdoor' ? 0.4 : inputs.setting === 'mixed' ? 0.15 : 0)
    + (inputs.duration === 'all_day' ? 0.2 : 0);
  const longevity = fs.reduce((a, f, i) => a + f.longevity * w[i], 0);
  const substance = ((combo.projection + longevity) / 2 - 3) / 2; // -1..1
  add('substance', clamp(substance * exposure * 1.5), W.substance,
    exposure > 0.5 && substance > 0 ? 'Substantial enough for wind and time outdoors.' : undefined);

  // ---- rain (minor) ----
  const rainy = c.precipProb >= 50 || c.precipIn >= 0.05;
  add('rain', rainy ? clamp((p.woody + p.spicy - p.sweetness) / 10) : 0, W.rain);

  // ---- occasion ('any' skips it) ----
  // Every bottle in the blend counts by its share, so a small accent can't ride in on the lead's tags.
  const occ = inputs.occasion;
  if (occ !== 'any') {
    const occRaw = fs.reduce((a, f, i) => a + w[i] * (f.occasions.includes(occ) ? 1 : f.occasions.some((o) => RELATED_OCCASIONS[occ]?.includes(o)) ? 0.3 : -0.7), 0);
    add('occasion', occRaw, W.occasion, occRaw >= 0.9 ? `A good fit for ${OCCASION_LABELS[occ].toLowerCase()}.` : undefined);
    const fit = occasionFit(occ, p);
    add('occasionFit', fit.raw, W.occasionFit, fit.text);
    if (fit.tooSweet) risks.push(`On the sweet, heavy side for ${OCCASION_LABELS[occ].toLowerCase()}.`);
  }

  // ---- setting / time ----
  add('setting', combo.settings.includes(inputs.setting) ? 0.5 : -0.5, W.setting);
  if (inputs.setting === 'indoor' && combo.projection >= 5) add('setting', -0.5, W.setting);
  add('timeOfDay', timeFit(inputs.time, fs, w, p), W.timeOfDay);

  // ---- outfit ----
  const outfit = outfitFit(inputs.outfit, p, combo.projection);
  if (outfit) add('outfit', outfit.raw, W.outfit, outfit.text);

  // ---- projection: what suits where I'll be ----
  const target = projectionTarget(inputs);
  add('projection', clamp(1 - Math.abs(combo.projection - target) / 1.5), W.projection);

  // ---- duration (skipped when I'm not sure) ----
  if (inputs.duration === 'all_day') add('duration', clamp((longevity - 3.3) / 1.5), W.duration,
    longevity >= 4 ? 'Lasts through a long day.' : undefined);
  if (inputs.duration === 'short') add('duration', clamp((3.5 - combo.projection) / 3), W.duration * 0.5);

  // ---- season (minor) ----
  const season = seasonFor(ctx.now);
  add('season', combo.seasons.includes(season) ? 0.5 : -0.5, W.season);

  // ---- my history: mentioned, never a boost ----
  // Having worn, tested or liked a combo (or a bottle being a favorite) does not raise its score, so it competes
  // on today's fit like everything else. Only a poor result counts against it: a combo whose drydown you rated low.
  const st = stats.get(combo.id);
  const overall = combo.ratings.overall ?? (st?.opening && st?.drydown ? (st.opening + st.drydown) / 2 : st?.opening ?? st?.drydown);
  const drydown = st?.drydown ?? combo.ratings.drydown;
  if (drydown !== undefined && drydown <= 2) { add('ratings', -0.8, W.ratings); risks.push('You rated its drydown low before.'); }
  const history = historyNote(combo, st?.n ?? 0, overall);

  // Bottles I'm considering letting go get a nudge down, never a filter.
  const considering = fs.reduce((a, f, i) => a + (f.status === 'considering' ? w[i] : 0), 0);
  if (considering > 0) add('tier', -considering, W.tier);

  // ---- cohesion / complexity ----
  add('cohesion', (combo.cohesion - 3.5) / 1.5, W.cohesion);
  const n = combo.fragranceIds.length;
  const layerPref = ctx.inputs.mode === 'single' ? 0 : ({ 1: -0.4, 2: 0.4, 3: 0, 4: -0.4 } as Record<number, number>)[n];
  add('complexity', layerPref, W.complexity);

  // ---- recency ----
  const rec = combo.fragranceIds.reduce((a, id, i) => a + (recency.get(id) ?? 0) * Math.max(w[i], 0.25), 0);
  if (rec > 0) add('recency', -clamp(rec, 0, 1.5), W.recency);

  const score = factors.reduce((a, f) => a + f.weighted, 0);
  return { score, factors, risks: [...new Set(risks)], history };
}

/** How well a blend's character suits the occasion: sweetness and heaviness limits plus what it rewards. */
export function occasionFit(occ: string, p: Profile): { raw: number; text?: string; tooSweet: boolean } {
  const st = OCCASION_STYLE[occ];
  if (!st) return { raw: 0, tooSweet: false };
  const over = Math.max(0, p.sweetness - st.sweetMax) / 1.5 + Math.max(0, p.gourmand - st.gourmandMax) / 2;
  // Rewards only add: a woody scent isn't wrong for class just because it isn't fresh.
  const pos = (x: number) => clamp(x, 0, 1);
  const polish = pos(((p.woody + p.powdery + p.creaminess + p.warmth) / 4 - 4.1) / 0.6);
  const fresh = pos((p.freshness - 5) / 2);
  const clean = pos(((p.soapy + p.musky) / 2 - 3.5) / 2);
  const sensual = pos(((p.warmth + p.creaminess + p.sweetness) / 3 - 5) / 1.5);
  const fruity = pos((p.fruity - 3) / 3);
  const bonus = (st.polish ?? 0) * polish + (st.fresh ?? 0) * fresh + (st.clean ?? 0) * clean + (st.sensual ?? 0) * sensual + (st.fruity ?? 0) * fruity;
  const raw = clamp(0.2 + bonus - over);
  return { raw, tooSweet: over >= 0.8, text: raw >= 0.5 ? `The right character for ${OCCASION_LABELS[occ as keyof typeof OCCASION_LABELS]?.toLowerCase() ?? occ}.` : undefined };
}

/** Time of day: each bottle's own times by its share, and heavy sweetness costs more the earlier it is. */
export function timeFit(time: Inputs['time'], fs: Fragrance[], w: number[], p: Profile): number {
  const tags = fs.reduce((a, f, i) => a + w[i] * (f.times.includes(time) ? 0.6 : -0.4), 0);
  const heavy = clamp((p.sweetness - 5) / 2, 0, 1) * 0.6 + clamp((p.gourmand - 3.5) / 3, 0, 1) * 0.4;
  const early = { morning: 1, afternoon: 0.5, evening: 0, late_night: 0 }[time];
  return clamp(tags - heavy * early);
}

/** The projection that suits the occasion and setting (1-5). */
export function projectionTarget(inputs: Pick<Inputs, 'occasion' | 'setting'>): number {
  return (ENGINE.projectionByOccasion[inputs.occasion] ?? 3) + (ENGINE.projectionBySetting[inputs.setting] ?? 0);
}

/** How well a blend suits what I'm wearing; null when the outfit isn't set. */
export function outfitFit(outfit: Inputs['outfit'], p: Profile, projection: number): { raw: number; text?: string } | null {
  // Calibrated to the spread of my blends (e.g. "polish" runs about 3.6-4.6 from the 10th to 90th percentile).
  const polish = (p.woody + p.powdery + p.creaminess + p.warmth) / 4;
  switch (outfit) {
    case 'dressed_up': {
      // Polished: woods, iris, creamy amber; not loud fruit, literal soap or sporty freshness.
      const raw = clamp((polish - 4.3) / 0.4 - Math.max(0, p.fruity - 4) / 3 - Math.max(0, p.soapy - 5) / 3 - Math.max(0, p.freshness - 6.5) / 2);
      return { raw, text: raw > 0.3 ? 'Polished enough to go with dressing up.' : undefined };
    }
    case 'smart': {
      const raw = clamp((polish - 4.1) / 0.6 - Math.max(0, p.sweetness - 4.5) / 2);
      return { raw, text: raw > 0.3 ? 'Suits a smart-casual outfit.' : undefined };
    }
    case 'casual': {
      // Casual is forgiving: easygoing scents get a little credit, only loud or very formal ones lose much.
      const easy = (p.freshness + p.fruity + p.citrus) / 3;
      const raw = clamp(0.2 + 0.4 * clamp((easy - 3.5) / 1.5) - Math.max(0, projection - 4) * 0.4 - Math.max(0, polish - 5) * 0.5);
      return { raw, text: raw > 0.3 ? 'Easygoing, like a casual outfit.' : undefined };
    }
    case 'athletic': {
      const raw = clamp((p.freshness - 5.5) / 1.2 - Math.max(0, p.warmth - 4) / 1.5 - Math.max(0, p.sweetness - 3.5) / 1.5 - Math.max(0, projection - 3) / 2);
      return { raw, text: raw > 0.3 ? 'Fresh and light enough for athletic wear.' : undefined };
    }
    default:
      return null;
  }
}

/** A plain note about my past with this combo, shown with the recommendation (it doesn't affect the score). */
export function historyNote(combo: Pick<Combo, 'testStatus'>, wears: number, overall?: number): string {
  const rated = overall !== undefined ? ` and rated it ${Math.round(overall * 10) / 10}/5` : '';
  if (wears > 0) return `You've worn this ${wears === 1 ? 'once' : `${wears} times`}${rated}.`;
  if (combo.testStatus === 'tested') return `You've worn this before${rated}.`;
  if (combo.testStatus === 'partial') return `You've skin-tested this${rated}.`;
  return rated ? `You rated it ${Math.round(overall! * 10) / 10}/5.` : '';
}

function whyText(factors: Factor[]): string {
  const best = factors.filter((f) => f.text && f.weighted > 0.25).sort((a, b) => b.weighted - a.weighted);
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const f of best) {
    if (seen.has(f.key)) continue;
    seen.add(f.key);
    lines.push(f.text!);
    if (lines.length === 2) break;
  }
  return lines.join(' ') || 'A reasonable all-round fit for today.';
}

/** All eligible combos, best first. */
export function rankAll(ctx: EngineContext): Recommendation[] {
  const frags = new Map(ctx.fragrances.map((f) => [f.id, f]));
  const stats = logStatsByCombo(ctx.wearLogs);
  const recency = recencyPressure(ctx.wearLogs, ctx.now, ctx.recencyDays ?? ENGINE.recencyDays);
  const out: Recommendation[] = [];
  const must = ctx.mustInclude ?? [];
  for (const combo of ctx.combos) {
    if (must.length && !must.every((id) => combo.fragranceIds.includes(id))) continue;
    if (ctx.mustExclude?.some((id) => combo.fragranceIds.includes(id))) continue;
    const r = scoreCombo(combo, ctx, frags, stats, recency);
    if (!r) continue;
    out.push({ combo, score: r.score, factors: r.factors, why: [whyText(r.factors), r.history].filter(Boolean).join(' '), sprays: adjustSprays(combo, ctx.conditions, ctx.inputs), risks: r.risks });
  }
  return out.sort((a, b) => b.score - a.score);
}

/**
 * Top-n with variety: one variant per parent combo, and different dominant fragrances where possible.
 * "Surprise me" draws from the top pool with score-weighted randomness.
 */
export function recommend(ctx: EngineContext, n = 3): Recommendation[] {
  const excluded = new Set(ctx.exclude ?? []);
  let ranked = rankAll(ctx).filter((r) => !excluded.has(r.combo.id) && !excluded.has(groupId(r.combo)));
  if (ctx.inputs.mode === 'surprise') ranked = surpriseOrder(ranked, ctx.random ?? Math.random);
  const picked: Recommendation[] = [];
  const groups = new Set<string>();
  const doms = new Set<string>();
  for (const strict of [true, false]) {
    for (const r of ranked) {
      if (picked.length >= n) break;
      if (picked.includes(r) || groups.has(groupId(r.combo))) continue;
      if (strict && doms.has(r.combo.dominantId)) continue;
      picked.push(r); groups.add(groupId(r.combo)); doms.add(r.combo.dominantId);
    }
  }
  return picked;
}

function surpriseOrder(ranked: Recommendation[], random: () => number): Recommendation[] {
  const pool = ranked.slice(0, ENGINE.surprisePool);
  const minScore = Math.min(...pool.map((r) => r.score));
  const out: Recommendation[] = [];
  const left = [...pool];
  while (left.length) {
    const weights = left.map((r) => (r.score - minScore + 0.5) ** 2);
    let x = random() * weights.reduce((a, b) => a + b, 0);
    let i = 0;
    for (; i < left.length - 1; i++) { x -= weights[i]; if (x <= 0) break; }
    out.push(left.splice(i, 1)[0]);
  }
  return out;
}
