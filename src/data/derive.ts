import {
  PROFILE_DIMS, OCCASIONS, TIMES,
  type Combo, type Fragrance, type HumidityTolerance, type Occasion, type Profile, type ProfileDim,
  type Season, type Setting, type TimeOfDay,
} from './schema';

type ScentLike = Pick<Fragrance, 'profile' | 'tempRange' | 'humidity' | 'occasions' | 'times' | 'projection' | 'longevity'>;

/** Fragrances that tend to outlast and steer a layer's drydown when used as support. */
export const DRYDOWN_DOMINATORS = new Set(['myslf', 'liquidbrun', 'naxos']);
/** Heavy sweet fragrances that should stay supporting notes in warmth. */
export const HEAVY_SWEET = new Set(['liquidbrun', 'naxos']);

export function normalize(ratio: number[]): number[] {
  const s = ratio.reduce((a, b) => a + b, 0);
  return ratio.map((r) => r / s);
}

export function blendProfile(items: Pick<Fragrance, 'profile'>[], ratio: number[]): Profile {
  const w = normalize(ratio);
  const out = {} as Profile;
  for (const d of PROFILE_DIMS) out[d] = items.reduce((acc, f, i) => acc + f.profile[d] * w[i], 0);
  return out;
}

export function profileVector(p: Profile): number[] {
  return PROFILE_DIMS.map((d) => p[d]);
}
export function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] ** 2; nb += b[i] ** 2; }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}
export function distance(a: Profile, b: Profile): number {
  return Math.sqrt(PROFILE_DIMS.reduce((s, d) => s + (a[d] - b[d]) ** 2, 0));
}

const HUM_NUM: Record<HumidityTolerance, number> = { low: 0, med: 1, high: 2 };

export function seasonsFromRange(r: { min: number; max: number }): Season[] {
  const s: Season[] = [];
  if (r.min <= 42) s.push('winter');
  if (r.min <= 62 && r.max >= 55) s.push('spring');
  if (r.max >= 80) s.push('summer');
  if (r.min <= 62 && r.max >= 55) s.push('fall');
  return s.length ? s : ['spring', 'fall'];
}

/** Total sprays for a generous application; lower for loud/warm blends, higher for skin scents. */
export function totalSprays(items: ScentLike[], ratio: number[]): number {
  const w = normalize(ratio);
  const proj = items.reduce((a, f, i) => a + f.projection * w[i], 0);
  const p = blendProfile(items, ratio);
  if (proj >= 3.8 || p.warmth >= 7) return 8;
  if (proj <= 2.3) return 12;
  return 10;
}

export function spraysFromRatio(ids: string[], ratio: number[], total: number): Record<string, number> {
  const sum = ratio.reduce((a, b) => a + b, 0);
  const out: Record<string, number> = {};
  ids.forEach((id, i) => { out[id] = Math.max(1, Math.round((ratio[i] / sum) * total)); });
  return out;
}

export function sprayString(c: Pick<Combo, 'fragranceIds' | 'sprays'>, names: Record<string, string>): string {
  return c.fragranceIds.map((id) => `${c.sprays[id]} ${names[id] ?? id}`).join(', ');
}

function placementFor(id: string, roleIndex: number, f: ScentLike): string {
  if (roleIndex === 0) return 'neck and chest';
  if (DRYDOWN_DOMINATORS.has(id)) return 'lower on the body (stomach or lower chest) so it doesn\'t take over';
  if (roleIndex === 1) return 'sides of the neck and wrists';
  if (f.projection <= 2 || f.profile.freshness >= 6) return 'on the shirt collar or clothing, for lift';
  return 'back of the neck';
}

export function applicationText(ids: string[], sprays: Record<string, number>, frags: Record<string, Fragrance>): string {
  if (ids.length === 1) {
    const n = sprays[ids[0]];
    return `${n} sprays: neck, chest and the back of the neck${n >= 8 ? ', plus one or two on clothing' : ''}.`;
  }
  return 'In this order: ' + ids.map((id, i) =>
    `${i + 1}) ${frags[id]?.name ?? id}, ${sprays[id]} on ${placementFor(id, i, frags[id])}`).join('; ') + '.';
}

export interface DerivedTags {
  tempRange: { min: number; max: number };
  humidity: HumidityTolerance;
  seasons: Season[];
  occasions: Occasion[];
  settings: Setting[];
  times: TimeOfDay[];
  projection: number;
  sweetness: number;
}

export function deriveTags(items: ScentLike[], ratio: number[]): DerivedTags {
  const w = normalize(ratio);
  const p = blendProfile(items, ratio);
  let min = items.reduce((a, f, i) => a + f.tempRange.min * w[i], 0);
  let max = items.reduce((a, f, i) => a + f.tempRange.max * w[i], 0);
  if (p.sweetness >= 7.5) max = Math.min(max, 62);
  else if (p.sweetness >= 6) max = Math.min(max, 72);
  min = Math.round(min); max = Math.round(Math.max(max, min + 10));
  let h = items.reduce((a, f, i) => a + HUM_NUM[f.humidity] * w[i], 0);
  if (p.sweetness > 5.5) h -= 0.5;
  const humidity: HumidityTolerance = h >= 1.5 ? 'high' : h >= 0.75 ? 'med' : 'low';
  const share = <T extends string>(all: readonly T[], get: (f: ScentLike) => readonly T[]) =>
    all.filter((o) => items.reduce((a, f, i) => a + (get(f).includes(o) ? w[i] : 0), 0) >= 0.45);
  let occasions = share(OCCASIONS, (f) => f.occasions);
  if (!occasions.length) occasions = [...items[0].occasions];
  let times = share(TIMES, (f) => f.times);
  if (!times.length) times = [...items[0].times];
  const projection = Math.max(1, Math.min(5, Math.round(items.reduce((a, f, i) => a + f.projection * w[i], 0) + 0.25 * (items.length - 1))));
  const settings: Setting[] = ['mixed'];
  if (projection <= 4) settings.unshift('indoor');
  if (projection >= 3 || p.freshness >= 6) settings.push('outdoor');
  return {
    tempRange: { min, max }, humidity, seasons: seasonsFromRange({ min, max }),
    occasions, settings, times, projection, sweetness: Math.round(p.sweetness * 10) / 10,
  };
}

export function autoRisks(ids: string[], ratio: number[], frags: Record<string, Fragrance>): string[] {
  const items = ids.map((id) => frags[id]);
  const p = blendProfile(items, ratio);
  const w = normalize(ratio);
  const risks: string[] = [];
  if (p.sweetness >= 6) risks.push('Gets sweet in heat or humidity; best below about 70°F.');
  if (p.powdery >= 4.5) risks.push('Can turn powdery if overdone.');
  ids.forEach((id, i) => {
    if (i === 0) return;
    if (DRYDOWN_DOMINATORS.has(id) && w[i] >= 0.08) risks.push(`${frags[id].name} may take over the drydown.`);
  });
  const heavy = items.filter((f) => f.profile.warmth >= 7).length;
  if (ids.length >= 3 && heavy >= 2) risks.push('Can get muddy with heavy hands.');
  if (p.soapy >= 3 && p.gourmand >= 3) risks.push('Soap and dessert notes can feel disjointed.');
  return risks;
}

export const TRAIT_WORDS: Record<ProfileDim, string> = {
  freshness: 'freshness', citrus: 'citrus', fruity: 'fruit', sweetness: 'sweetness', gourmand: 'a gourmand edge',
  floral: 'florals', powdery: 'powder', soapy: 'soapiness', musky: 'musk', woody: 'woods', spicy: 'spice',
  warmth: 'warmth', creaminess: 'creaminess',
};

/** The dims where `add` brings the most on top of `base`. */
export function addedTraits(add: Profile, base: Profile, n = 2): { dims: ProfileDim[]; total: number } {
  const diffs = PROFILE_DIMS.map((d) => [d, add[d] - base[d]] as const).filter(([, v]) => v > 0);
  diffs.sort((a, b) => b[1] - a[1]);
  return { dims: diffs.slice(0, n).map(([d]) => d), total: diffs.reduce((a, [, v]) => a + v, 0) };
}
export function traitPhrase(dims: ProfileDim[]): string {
  const words = dims.map((d) => TRAIT_WORDS[d]);
  return words.length ? words.join(' and ') : 'depth';
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function composeOpening(ids: string[], frags: Record<string, Fragrance>): string {
  const f = ids.map((id) => frags[id]);
  if (f.length === 1) return cap(f[0].openingPhrase) + '.';
  if (f.length === 2) return `${cap(f[0].openingPhrase)} up front, with ${f[1].openingPhrase} underneath.`;
  const rest = f.slice(1, -1).map((x) => x.openingPhrase).join(', ');
  return `${cap(f[0].openingPhrase)} up front, ${rest} alongside, and a hint of ${f[f.length - 1].openingPhrase}.`;
}
export function composeDrydown(ids: string[], frags: Record<string, Fragrance>): string {
  const f = ids.map((id) => frags[id]);
  if (f.length === 1) return cap(f[0].drydownPhrase) + '.';
  if (f.length === 2) return `Settles into ${f[0].drydownPhrase}, with some ${f[1].drydownPhrase} underneath.`;
  const rest = f.slice(1).map((x) => x.drydownPhrase);
  return `Settles into ${f[0].drydownPhrase}, picking up ${rest.slice(0, -1).join(', ')} and a trace of ${rest[rest.length - 1]}.`;
}

export function pairKey(a: string, b: string): string {
  return [a, b].sort().join('+');
}

/**
 * Distance weighted toward each scent's signature traits (dims where either scores high),
 * so two scents that are both "a bit of everything" don't look identical.
 */
export function signatureDistance(a: Profile, b: Profile): number {
  let num = 0, den = 0;
  for (const d of PROFILE_DIMS) { const w = Math.max(a[d], b[d]) ** 2; num += w * (a[d] - b[d]) ** 2; den += w; }
  return den ? Math.sqrt(num / den) : 0;
}
