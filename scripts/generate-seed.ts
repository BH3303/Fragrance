/**
 * Builds src/data/seed.json from the hand-authored inputs in scripts/seed/.
 * Run with: npm run seed
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { SeedSchema, type Combo, type Fragrance, type Occasion } from '../src/data/schema';
import {
  addedTraits, applicationText, autoRisks, blendProfile, composeDrydown, composeOpening, deriveTags,
  distance, DRYDOWN_DOMINATORS, HEAVY_SWEET, pairKey, spraysFromRatio, totalSprays, traitPhrase,
} from '../src/data/derive';
import { fragrances, MOOD } from './seed/fragrances';
import { pairs } from './seed/pairs';
import { curatedTrios, pairOverrides, pairVariants, parentLabels, quads, type Curated } from './seed/curated';
import { locations, references, wishlist } from './seed/wishlist';

const F: Record<string, Fragrance> = Object.fromEntries(fragrances.map((f) => [f.id, f]));
const name = (id: string) => F[id].name;
const owned = fragrances.filter((f) => f.status === 'owned' || f.status === 'considering').map((f) => f.id);

const pairEval = new Map(pairs.map((p) => [pairKey(...p.ids), p]));
const pc = (a: string, b: string) => pairEval.get(pairKey(a, b))!.cohesion;
const norm = <T>(r: Record<string, T>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [pairKey(...(k.split('+') as [string, string])), v]));
const PAIR_OVR = norm(pairOverrides);
const PAIR_VAR = norm(pairVariants);
const PAIR_LABEL = norm(parentLabels);

const combos: Combo[] = [];

interface BuildArgs {
  id: string; ids: string[]; ratio: number[]; cohesion: number; reason: string;
  opening?: string; drydown?: string; risks?: string[]; sprays?: number[]; application?: string;
  occasions?: Occasion[]; seasons?: Combo['seasons']; tempRange?: { min: number; max: number };
  testStatus?: Combo['testStatus']; ratings?: Combo['ratings']; notes?: string;
  parentId?: string | null; variantLabel?: string; source?: Combo['source'];
}

function build(a: BuildArgs): Combo {
  const items = a.ids.map((id) => F[id]);
  const tags = deriveTags(items, a.ratio);
  const sprays = a.sprays
    ? Object.fromEntries(a.ids.map((id, i) => [id, a.sprays![i]]))
    : spraysFromRatio(a.ids, a.ratio, totalSprays(items, a.ratio));
  const tempRange = a.tempRange ?? tags.tempRange;
  const risks = [...new Set([...(a.risks ?? []), ...(a.cohesion >= 3 ? autoRisks(a.ids, a.ratio, F) : [])])];
  return {
    id: a.id, fragranceIds: a.ids, dominantId: a.ids[0], ratio: a.ratio, sprays,
    parentId: a.parentId ?? null, variantLabel: a.variantLabel ?? '',
    application: a.application ?? applicationText(a.ids, sprays, F),
    cohesion: a.cohesion, cohesionReason: a.reason, override: null,
    opening: a.opening ?? composeOpening(a.ids, F), drydown: a.drydown ?? composeDrydown(a.ids, F),
    ...tags, tempRange, seasons: a.seasons ?? (a.tempRange ? deriveTags(items, a.ratio).seasons && seasonsOf(tempRange) : tags.seasons),
    occasions: a.occasions ?? tags.occasions,
    risks, testStatus: a.testStatus ?? 'prediction', ratings: a.ratings ?? {},
    source: a.source ?? 'seed', notes: a.notes ?? '',
  };
}
function seasonsOf(r: { min: number; max: number }) {
  return deriveTags([{ ...F.hero, tempRange: r }], [1]).seasons;
}

// ---------- singles ----------
for (const id of owned) {
  combos.push(build({ id: `s-${id}`, ids: [id], ratio: [1], cohesion: 5, reason: 'Solo wear.' }));
}

// ---------- pairs ----------
for (const p of pairs) {
  const key = pairKey(...p.ids);
  const ovr = PAIR_OVR[key] ?? {};
  const id = `p-${p.ids[0]}-${p.ids[1]}`;
  const kept = p.cohesion >= 3;
  const parent = build({
    id, ids: p.ids, ratio: p.ratio ?? [1, 1], cohesion: p.cohesion,
    reason: kept ? p.reason : `Left out: ${p.reason}`,
    opening: p.opening, drydown: p.drydown, risks: p.risks,
    source: 'seed', ...ovr, ...(ovr.sprays ? { sprays: ovr.sprays } : {}),
    variantLabel: p.cohesion >= 4 ? (PAIR_LABEL[key] ?? 'Signature') : '',
  });
  combos.push(parent);
  if (p.cohesion >= 4) addVariants(parent, PAIR_VAR[key]);
}

// ---------- trios: evaluate all C(16,3) = 560 ----------
const BACKBONE: Record<string, number> = {
  hero: 2, bdc: 1.5, myslf: 0.5, evoke: 0.5, taif: 0.5, dynasty: 0.5, supremacy: 0.5, rochas: 0.5, hawas: 0.5,
  sculpture: 0.3, polo67: 0, infini: -1, puresoap: -1, bubblebath: -0.5, liquidbrun: -3, naxos: -3,
};
const curatedKey = (ids: string[]) => [...ids].sort().join('+');
const CURATED_TRIOS = new Map(curatedTrios.map((c) => [curatedKey(c.ids), c]));

function lowerFirst(s: string) { return s.charAt(0).toLowerCase() + s.slice(1); }

interface TrioEval { ids: string[]; ratio: number[]; cohesion: number; reason: string }
export function evaluateTrio(set: string[]): TrioEval {
  // 1. Any clashing pair sinks the trio.
  const pairsIn: [string, string][] = [[set[0], set[1]], [set[0], set[2]], [set[1], set[2]]];
  const worst = pairsIn.map(([a, b]) => ({ a, b, c: pc(a, b) })).sort((x, y) => x.c - y.c)[0];
  // 2. Pick the backbone: best combined fit with the other two, favoring natural bases.
  const score = (id: string) => set.filter((o) => o !== id).reduce((s, o) => s + pc(id, o), 0) + (BACKBONE[id] ?? 0);
  const dom = [...set].sort((a, b) => score(b) - score(a))[0];
  const others = set.filter((x) => x !== dom).sort((a, b) => pc(dom, b) - pc(dom, a) || (BACKBONE[b] ?? 0) - (BACKBONE[a] ?? 0));
  let [sup, acc] = others;
  // Heavy/drydown-dominating fragrances belong in the accent slot.
  if ((HEAVY_SWEET.has(sup) || DRYDOWN_DOMINATORS.has(sup)) && !(HEAVY_SWEET.has(acc) || DRYDOWN_DOMINATORS.has(acc))) [sup, acc] = [acc, sup];
  const ids = [dom, sup, acc];
  const accentLight = F[acc].projection <= 2 && !DRYDOWN_DOMINATORS.has(acc);
  const ratio = [2, 1, accentLight ? 1 : 0.5];
  if (worst.c < 3) {
    return { ids, ratio, cohesion: worst.c, reason: `Left out: ${name(worst.a)} and ${name(worst.b)} clash (${lowerFirst(pairEval.get(pairKey(worst.a, worst.b))!.reason.replace(/\.$/, ''))}).` };
  }
  // 3. Sweetness / density.
  const heavyCount = set.filter((x) => HEAVY_SWEET.has(x)).length;
  const blend = blendProfile(ids.map((x) => F[x]), ratio);
  if (heavyCount >= 2 || (heavyCount === 1 && blend.sweetness >= 6.3) || blend.sweetness >= 6.8) {
    return { ids, ratio, cohesion: 2, reason: 'Left out: too sweet and dense; stacks into three dessert perfumes instead of one.' };
  }
  // 4. Does the third fragrance earn its place, or does the pair already do the job?
  const pairBlend = blendProfile([F[dom], F[sup]], [2, 1]);
  const added = addedTraits(F[acc].profile, pairBlend);
  const supAdded = addedTraits(F[sup].profile, F[dom].profile);
  if (added.total < 8 || distance(F[acc].profile, pairBlend) < 5.5) {
    return { ids, ratio, cohesion: 2, reason: `Left out: ${name(acc)} adds little that ${name(dom)} + ${name(sup)} don't already do; the pair does the same job.` };
  }
  if (distance(F[acc].profile, F[sup].profile) < 6) {
    return { ids, ratio, cohesion: 2, reason: `Left out: ${name(sup)} and ${name(acc)} play the same role, so it reads as one idea doubled.` };
  }
  // 5. Too many voices: no fragrance clearly owns the blend.
  const domPairs = [pc(dom, sup), pc(dom, acc)];
  const avg = (pc(dom, sup) + pc(dom, acc) + pc(sup, acc)) / 3;
  if (Math.min(...domPairs) < 4 && avg < 3.4) {
    return { ids, ratio, cohesion: 2, reason: `Left out: no clear backbone; ${name(dom)}, ${name(sup)} and ${name(acc)} read as three stacked perfumes.` };
  }
  const sweetMembers = set.filter((x) => F[x].profile.sweetness >= 6).length;
  const cohesion = Math.min(...domPairs) >= 4 && avg >= 3.95 && sweetMembers < 2 ? 4 : 3;
  return {
    ids, ratio, cohesion,
    reason: `${name(dom)} backbone; ${name(sup)} adds ${traitPhrase(supAdded.dims)}, ${name(acc)} adds ${traitPhrase(added.dims)}.`,
  };
}

const trioEvals: TrioEval[] = [];
for (let i = 0; i < owned.length; i++)
  for (let j = i + 1; j < owned.length; j++)
    for (let k = j + 1; k < owned.length; k++) {
      const set = [owned[i], owned[j], owned[k]];
      const cur = CURATED_TRIOS.get(curatedKey(set));
      if (cur) { trioEvals.push({ ids: cur.ids, ratio: cur.ratio, cohesion: cur.cohesion, reason: cur.reason }); continue; }
      trioEvals.push(evaluateTrio(set));
    }

for (const t of trioEvals) {
  const cur = CURATED_TRIOS.get(curatedKey(t.ids));
  const parent = build({
    id: `t-${t.ids.join('-')}`, ids: t.ids, ratio: t.ratio, cohesion: t.cohesion, reason: t.reason,
    ...(cur ?? {}), variantLabel: t.cohesion >= 4 ? 'Signature' : '',
  } as BuildArgs);
  combos.push(parent);
  if (t.cohesion >= 4) addVariants(parent, cur?.variants);
}

// ---------- quads ----------
for (const q of quads) {
  for (let i = 0; i < q.ids.length; i++)
    for (let j = i + 1; j < q.ids.length; j++)
      if (pc(q.ids[i], q.ids[j]) < 3) throw new Error(`Quad ${q.ids.join('+')} contains a clashing pair ${q.ids[i]}+${q.ids[j]}`);
  const parent = build({ id: `q-${q.ids.join('-')}`, ...q, variantLabel: q.cohesion >= 4 ? 'Signature' : '' } as BuildArgs);
  combos.push(parent);
  if (q.cohesion >= 4) addVariants(parent, q.variants);
}

// ---------- ratio variants ----------
function addVariants(parent: Combo, hand?: Curated['variants']) {
  const ids = parent.fragranceIds;
  const specs: { label: string; ids: string[]; ratio: number[]; sprays?: number[]; opening?: string; drydown?: string; occasions?: Occasion[]; tempRange?: { min: number; max: number }; notes?: string }[] = [];
  if (hand?.length) {
    for (const v of hand) {
      // A hand variant may flip the lead: reorder ids so the biggest share goes first.
      const order = ids.map((id, i) => ({ id, r: v.ratio[i], s: v.sprays?.[i] })).sort((a, b) => b.r - a.r);
      specs.push({ ...v, ids: order.map((o) => o.id), ratio: order.map((o) => o.r), sprays: v.sprays ? order.map((o) => o.s!) : undefined });
    }
  } else {
    const [dom, second] = ids;
    // 1) Backbone-heavy.
    const heavier = parent.ratio.map((r, i) => (i === 0 ? r * 1.5 : r));
    specs.push({ label: `More ${MOOD[dom].toLowerCase()}`, ids, ratio: heavier,
      opening: `${parent.opening} This ratio leans harder on ${name(dom)}: more ${F[dom].openingPhrase}.`,
      drydown: `Mostly ${F[dom].drydownPhrase}; the others become background.` });
    // 2) Second voice turned up (flips the lead for pairs when the support can lead).
    const canLead = !HEAVY_SWEET.has(second) && !DRYDOWN_DOMINATORS.has(second);
    if (ids.length === 2 && canLead) {
      specs.push({ label: `${MOOD[second]}-forward`, ids: [second, dom], ratio: [2, 1],
        opening: `${name(second)} takes the lead: ${F[second].openingPhrase}, with ${F[dom].openingPhrase} underneath.`,
        drydown: `Settles into ${F[second].drydownPhrase}, held up by ${F[dom].drydownPhrase}.` });
    } else {
      const upIdx = ids.length === 2 ? 1 : canLead ? 1 : ids.length - 1;
      const up = ids[upIdx];
      const r = parent.ratio.map((x, i) => (i === upIdx ? Math.min(x * 1.75, parent.ratio[0] * 0.8) : x));
      specs.push({ label: `${MOOD[up]} up`, ids, ratio: r,
        opening: `${parent.opening} More ${name(up)} here brings out ${F[up].openingPhrase}.`,
        drydown: `${parent.drydown} ${name(up)} is more noticeable late: ${F[up].drydownPhrase}.` });
    }
  }
  specs.forEach((s, i) => {
    const warmer = blendProfile(s.ids.map((x) => F[x]), s.ratio).warmth > blendProfile(parent.fragranceIds.map((x) => F[x]), parent.ratio).warmth + 0.3;
    const label = hand?.length ? s.label : `${s.label}${warmer ? ' (evening)' : ''}`;
    combos.push(build({
      id: `${parent.id}--v${i + 1}`, ids: s.ids, ratio: s.ratio, sprays: s.sprays, cohesion: parent.cohesion,
      reason: `Ratio variant of ${parent.fragranceIds.map(name).join(' + ')}: ${label}.`,
      opening: s.opening, drydown: s.drydown, occasions: s.occasions, tempRange: s.tempRange,
      testStatus: parent.testStatus === 'tested' ? 'partial' : 'prediction',
      notes: s.notes ?? (parent.testStatus === 'tested' ? 'The parent ratio is tested; this ratio is only partly tested.' : ''),
      parentId: parent.id, variantLabel: label, source: 'generated',
    }));
  });
}

// Hero + Hawas fruity ratio was also described in testing; keep it marked tested.
for (const c of combos) if (c.parentId === 'p-hero-hawas' && c.variantLabel === 'Fruity date night') { c.testStatus = 'tested'; c.notes = 'From testing: 1 Hero : 2 Hawas for a fruitier date night.'; }

const seed = SeedSchema.parse({ version: 2, fragrances, combos, wishlist, references, locations });
const out = join(dirname(fileURLToPath(import.meta.url)), '../src/data/seed.json');
writeFileSync(out, JSON.stringify(seed));
writeFileSync(join(dirname(out), 'seedVersion.ts'), `// Generated by scripts/generate-seed.ts\nexport const SEED_VERSION = ${seed.version};\n`);

// ---------- report ----------
const kinds = ['single', 'pair', 'trio', 'quad'];
const row = (k: number, variant: boolean) => {
  const xs = seed.combos.filter((c) => c.fragranceIds.length === k && (c.parentId !== null) === variant);
  return { total: xs.length, recommendable: xs.filter((c) => c.cohesion >= 3).length, excluded: xs.filter((c) => c.cohesion < 3).length };
};
console.log('Combos written:', seed.combos.length);
for (let k = 1; k <= 4; k++) console.log(kinds[k - 1].padEnd(7), 'parents', row(k, false), 'variants', row(k, true));
