import { PROFILE_DIMS, OCCASION_LABELS, type Fragrance, type Profile, type ProfileDim, type Reference, type WishlistItem } from '../data/schema';
import { BRIDGES, signatureDistance, TRAIT_WORDS } from '../data/derive';

type Scent = Pick<Fragrance, 'name' | 'profile' | 'notes' | 'accords' | 'projection' | 'longevity' | 'tempRange' | 'humidity' | 'occasions'>;
export type Overlap = 'substantial' | 'moderate' | 'minor';
export type Verdict = 'worthwhile' | 'sample_first' | 'redundant' | 'not_priority';
export const VERDICT_LABELS: Record<Verdict, string> = {
  worthwhile: 'Worthwhile addition', sample_first: 'Sample first', redundant: 'Redundant', not_priority: 'Not a priority',
};

export const LANES = {
  'fresh citrus': (p: Profile) => p.freshness + p.citrus - p.sweetness,
  'fresh woody': (p: Profile) => p.freshness + p.woody - p.sweetness / 2,
  fruity: (p: Profile) => p.fruity * 1.6,
  gourmand: (p: Profile) => p.gourmand + p.sweetness,
  'clean musk / soap': (p: Profile) => p.soapy + p.musky - p.woody / 2,
  'powdery iris': (p: Profile) => p.powdery * 1.7 + p.floral / 2,
  floral: (p: Profile) => p.floral * 1.5 + p.creaminess / 3,
  'warm woody': (p: Profile) => p.woody + p.warmth - p.gourmand,
  'spicy amber': (p: Profile) => p.spicy + p.warmth,
} as const;
export type Lane = keyof typeof LANES;
export function laneOf(p: Profile): Lane {
  return (Object.keys(LANES) as Lane[]).sort((a, b) => LANES[b](p) - LANES[a](p))[0];
}

/** Words that describe a note's form or origin rather than what it smells like. */
const QUALIFIERS = /\b(absolute|oil|oils|accord|essence|extract|bourbon|new caledonian|haitian|madagascar|indonesian|petals?|bean|leaf|trio of|white|blonde|pink|black|sambac|clary)\b/g;
export function coreNote(n: string): string {
  const c = n.toLowerCase().replace(QUALIFIERS, '').replace(/wood\b/, '').replace(/\s+/g, ' ').trim();
  return c.replace(/s$/, '') || n.toLowerCase();
}
type Tier = 'top' | 'heart' | 'base';
const GENERIC = /^(musk|bergamot|amber|ambergri|sandal|cedar|vanilla|patchouli|lemon|mandarin|tonka|vetiver)/;
const tiered = (s: Pick<Scent, 'notes'>) => (['top', 'heart', 'base'] as Tier[]).flatMap((t) => s.notes[t].map((n) => ({ t, n, c: coreNote(n) })));
const sameNote = (a: string, b: string) => a === b || (a.length >= 4 && b.length >= 4 && (a.includes(b) || b.includes(a)));

export function sharedNotes(a: Scent, b: Scent): string[] {
  const nb = tiered(b);
  return [...new Set(tiered(a).filter((x) => nb.some((y) => sameNote(x.c, y.c))).map((x) => x.n.toLowerCase()))];
}

/**
 * Note-level overlap: a note shared in the heart or base counts double (that's what you smell for hours),
 * a shared top note counts once, and a shared bridge family (orange blossom/neroli, lavender, vanilla, cedar, musk)
 * in both hearts/bases counts once more even when the exact notes differ.
 */
export function noteOverlap(a: Scent, b: Scent): { score: number; shared: string[] } {
  const na = tiered(a), nb = tiered(b);
  let score = 0;
  const shared: string[] = [];
  for (const x of na) {
    const hit = nb.filter((y) => sameNote(x.c, y.c));
    if (!hit.length || shared.includes(x.c)) continue;
    shared.push(x.c);
    // Generic materials (musk, bergamot, amber...) are in half of all perfumes, so they count once wherever they sit.
    score += !GENERIC.test(x.c) && x.t !== 'top' && hit.some((y) => y.t !== 'top') ? 2 : 1;
  }
  // Bridge families count when the exact notes differ (neroli vs orange blossom, cedar vs cedarwood oils).
  const hb = (s: typeof na) => s.filter((x) => x.t !== 'top').map((x) => x.n);
  for (const re of Object.values(BRIDGES)) {
    const sa = hb(na).filter((n) => re.test(n)), sb = hb(nb).filter((n) => re.test(n));
    if (sa.length && sb.length && !sa.some((n) => sb.some((m) => sameNote(coreNote(n), coreNote(m))))) score += 1;
  }
  return { score, shared };
}

/**
 * Signature notes: the first two top notes and the first heart note, which define what a scent smells like
 * (pear vs pineapple, ginger vs birch). Counts how many of each side's signature the other lacks.
 */
export function signatureMismatch(a: Scent, b: Scent): number {
  const sig = (s: Scent) => [...s.notes.top.slice(0, 2), ...s.notes.heart.slice(0, 1)].map(coreNote);
  const has = (s: Scent, c: string) => tiered(s).some((x) => sameNote(x.c, c));
  return sig(a).filter((c) => !has(b, c)).length + sig(b).filter((c) => !has(a, c)).length;
}

export function overlapLevel(a: Scent, b: Scent): { level: Overlap; dist: number; shared: string[] } {
  const sig = signatureDistance(a.profile, b.profile);
  const notes = noteOverlap(a, b);
  // Notes pull the effective distance in (accord vectors alone miss two scents built from the same materials),
  // and different signature notes push it out (accord vectors alone call pear and pineapple the same fruit).
  const dist = sig - 0.12 * Math.min(notes.score, 8) + 0.35 * Math.max(0, signatureMismatch(a, b) - 2);
  const level: Overlap = dist <= 1.2 ? 'substantial' : dist <= 2.4 ? 'moderate' : 'minor';
  return { level, dist, shared: sharedNotes(a, b) };
}

export function practicalProfile(s: Scent): string[] {
  const top = PROFILE_DIMS.map((d) => [d, s.profile[d]] as const).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([d]) => TRAIT_WORDS[d]);
  const proj = ['skin scent', 'soft', 'moderate', 'noticeable', 'loud'][s.projection - 1];
  return [
    `Mostly ${top.join(', ')}. Main accords: ${s.accords.slice(0, 4).join(', ')}.`,
    `${proj[0].toUpperCase() + proj.slice(1)} projection (${s.projection}/5), longevity ${s.longevity}/5.`,
    `Best around ${s.tempRange.min}–${s.tempRange.max}°F; ${s.humidity === 'high' ? 'fine in humidity' : s.humidity === 'med' ? 'OK in moderate humidity' : 'best in dry, cool air'}.`,
    `Fits: ${s.occasions.slice(0, 5).map((o) => OCCASION_LABELS[o].toLowerCase()).join(', ')}.`,
  ];
}

export interface Advice {
  practical: string[];
  lane: Lane;
  closest: { fragrance: Fragrance; level: Overlap; dist: number; shared: string[] }[];
  gaps: { dims: ProfileDim[]; laneIsThin: boolean; text: string };
  cleanReference: { reference: Reference; level: Overlap } | null;
  verdict: Verdict;
  reasons: string[];
}

export function advise(item: WishlistItem | Scent, collection: Fragrance[], references: Reference[] = []): Advice {
  const active = collection.filter((f) => f.status === 'owned' || f.status === 'considering');
  const weightOf = (f: Fragrance) => (f.status === 'considering' ? 0.5 : 1);
  const alternatives = 'alternativeTo' in item ? item.alternativeTo : [];
  const closest = active.map((f) => {
    const o = overlapLevel(item, f);
    // A widely cited close alternative (dupe) is substantial overlap regardless of what the numbers say.
    return alternatives.includes(f.id) ? { fragrance: f, ...o, level: 'substantial' as Overlap, dist: Math.min(o.dist, 1.2) } : { fragrance: f, ...o };
  }).sort((a, b) => a.dist - b.dist).slice(0, 4);
  const knownAlt = closest.filter((c) => alternatives.includes(c.fragrance.id) && c.fragrance.status === 'owned');

  // Gaps: profile dimensions and lanes my collection covers thinly.
  const coverage = (d: ProfileDim) => active.reduce((a, f) => a + (f.profile[d] >= 6 ? weightOf(f) : 0), 0);
  const thinDims = PROFILE_DIMS.filter((d) => item.profile[d] >= 6 && coverage(d) <= 1);
  const lane = laneOf(item.profile);
  const laneCount = active.reduce((a, f) => a + (laneOf(f.profile) === lane ? weightOf(f) : 0), 0);
  const laneIsThin = laneCount <= 1;
  const gapText = thinDims.length || laneIsThin
    ? `Fills a gap: ${[...thinDims.map((d) => TRAIT_WORDS[d]), ...(laneIsThin ? [`the ${lane} lane (${laneCount === 0 ? 'nothing' : 'only one bottle'} there now)`] : [])].join(', ')}.`
    : `No real gap: the ${lane} lane already has ${laneCount} bottle${laneCount === 1 ? '' : 's'}, and its strongest traits are well covered.`;

  // Clean-scent reference comparison.
  let cleanReference: Advice['cleanReference'] = null;
  if (lane === 'clean musk / soap' || item.profile.soapy + item.profile.musky >= 12) {
    const best = references.map((r) => ({ reference: r, ...overlapLevel(item, r) })).sort((a, b) => a.dist - b.dist)[0];
    if (best) cleanReference = { reference: best.reference, level: best.level };
  }

  const reasons: string[] = [];
  const substantialOwned = closest.filter((c) => c.level === 'substantial' && c.fragrance.status === 'owned');
  const substantialLeaving = closest.filter((c) => c.level === 'substantial' && c.fragrance.status === 'considering');
  const gourmandLane = lane === 'gourmand' || (item.profile.gourmand >= 6 && item.profile.sweetness >= 7);
  let verdict: Verdict;
  if (gourmandLane) {
    verdict = 'not_priority';
    reasons.push(`Your gourmand lane is already covered (${active.filter((f) => laneOf(f.profile) === 'gourmand').map((f) => f.name).join(', ')}).`);
  } else if (knownAlt.length) {
    verdict = 'redundant';
    reasons.push(`Likely redundant: ${knownAlt.map((c) => c.fragrance.name).join(' and ')} is a close alternative you already own.`);
    if (knownAlt[0].shared.length) reasons.push(`Shared notes: ${knownAlt[0].shared.slice(0, 6).join(', ')}.`);
  } else if (substantialOwned.length) {
    verdict = thinDims.length >= 2 ? 'sample_first' : 'redundant';
    reasons.push(`Substantial overlap with ${substantialOwned.map((c) => c.fragrance.name).join(' and ')}.`);
    if (verdict === 'sample_first') reasons.push('It does push into thin areas, so a sample could still prove it different enough.');
  } else if (thinDims.length || (laneIsThin && closest.filter((c) => c.level !== 'minor' && c.fragrance.status === 'owned').length <= 1)) {
    verdict = 'worthwhile';
    reasons.push(gapText);
    const mod = closest.filter((c) => c.level === 'moderate' && c.fragrance.status === 'owned' && c.dist <= 1.8);
    if (mod.length) reasons.push(`Closest you own: ${mod.map((c) => c.fragrance.name).join(', ')}${mod[0].shared.length ? ` (shares ${mod[0].shared.slice(0, 4).join(', ')})` : ''}, but the signature notes differ.`);
  } else {
    verdict = 'sample_first';
    reasons.push(closest[0].level === 'moderate'
      ? `Moderate overlap with ${closest.filter((c) => c.level === 'moderate').map((c) => c.fragrance.name).join(', ')}; worth confirming it adds something on skin.`
      : 'Different from what you own, but it doesn\'t fill an obvious gap; try it before buying.');
  }
  if (substantialLeaving.length && verdict !== 'not_priority') {
    const replace = `Could replace ${substantialLeaving.map((c) => c.fragrance.name).join(' and ')}, which you're considering letting go.`;
    if (verdict === 'sample_first' && !substantialOwned.length) {
      verdict = 'worthwhile';
      const moderate = closest.filter((c) => c.level === 'moderate' && c.fragrance.status === 'owned').map((c) => c.fragrance.name);
      reasons.splice(0, reasons.length, replace, ...(moderate.length ? [`It only moderately overlaps what you're keeping (${moderate.join(', ')}).`] : []));
    } else reasons.push(replace);
  }
  return { practical: practicalProfile(item), lane, closest, gaps: { dims: thinDims, laneIsThin, text: gapText }, cleanReference, verdict, reasons };
}
