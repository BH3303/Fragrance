/**
 * Builds src/data/seed.json from the hand-authored inputs in scripts/seed/.
 * Run with: npm run seed
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { SeedSchema, type Combo, type Fragrance, type Occasion } from '../src/data/schema';
import {
  addedTraits, applicationText, autoRisks, blendProfile, composeDrydown, composeOpening, deriveTags,
  distance, effectiveBridges, hasOrangeBlossom, isHeavyBase, pairKey, sharedBridges, bridgedCohesion, spraysFor, traitPhrase, withDominance,
} from '../src/data/derive';
import { fragrances, MOOD } from './seed/fragrances';
import { pairs } from './seed/pairs';
import { curatedTrios, pairOverrides, pairVariants, parentLabels, quads, type Curated } from './seed/curated';
import { locations, references, wishlist } from './seed/wishlist';

const SEED_FILE_VERSION = 5;
const F: Record<string, Fragrance> = Object.fromEntries(fragrances.map((f) => [f.id, f]));
const name = (id: string) => F[id].name;
/** Every bottle, including ones given away: their combos stay as history; the engine filters by status. */
const all = fragrances.map((f) => f.id);

const pairEval = new Map(pairs.map((p) => [pairKey(...p.ids), p]));
const bridgesOf = (a: string, b: string) => effectiveBridges(F[a], F[b], pairEval.get(pairKey(a, b))!.hand);
const pc = (a: string, b: string) => { const p = pairEval.get(pairKey(a, b))!; return bridgedCohesion(p.hand, bridgesOf(a, b).length); };
const norm = <T>(r: Record<string, T>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [pairKey(...(k.split('+') as [string, string])), v]));
const PAIR_OVR = norm(pairOverrides);
const PAIR_VAR = norm(pairVariants);
const PAIR_LABEL = norm(parentLabels);
const LOW = 'Low cohesion: ';
const list = (xs: string[]) => xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;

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
    : spraysFor(a.ids, a.ratio, items);
  const tempRange = a.tempRange ?? tags.tempRange;
  const risks = [...new Set([...(a.risks ?? []), ...autoRisks(a.ids, a.ratio, F)])];
  return {
    id: a.id, fragranceIds: a.ids, dominantId: a.ids[0], ratio: a.ratio, sprays,
    parentId: a.parentId ?? null, variantLabel: a.variantLabel ?? '',
    application: a.application ?? applicationText(a.ids, sprays, F),
    cohesion: a.cohesion, cohesionReason: a.reason, override: null,
    opening: a.opening ?? composeOpening(a.ids, F),
    drydown: a.drydown ? withDominance(a.drydown, a.ids, a.ratio, F) : composeDrydown(a.ids, F, a.ratio),
    ...tags, tempRange, seasons: a.seasons ?? (a.tempRange ? seasonsOf(tempRange) : tags.seasons),
    occasions: a.occasions ?? tags.occasions,
    risks, testStatus: a.testStatus ?? 'prediction', ratings: a.ratings ?? {},
    source: a.source ?? 'seed', notes: a.notes ?? '',
  };
}
function seasonsOf(r: { min: number; max: number }) {
  return deriveTags([{ ...F.hero, tempRange: r }], [1]).seasons;
}

// ---------- singles ----------
for (const id of all) {
  combos.push(build({ id: `s-${id}`, ids: [id], ratio: [1], cohesion: 5, reason: 'Solo wear.' }));
}

// ---------- pairs ----------
for (const p of pairs) {
  const key = pairKey(...p.ids);
  const ovr = PAIR_OVR[key] ?? {};
  const id = `p-${p.ids[0]}-${p.ids[1]}`;
  const bridges = bridgesOf(...p.ids);
  const cohesion = bridgedCohesion(p.hand, bridges.length);
  let reason = p.reason;
  if (cohesion > p.hand) reason += p.hand <= 2
    ? ` Shared ${list(bridges)} in the heart/base softens the contrast.`
    : ` Shares ${list(bridges)} in the heart/base, which ties them together.`;
  if (cohesion < 3) reason = LOW + reason;
  const parent = build({
    id, ids: p.ids, ratio: p.ratio, cohesion, reason, risks: p.risks,
    source: 'seed', ...ovr, ...(ovr.sprays ? { sprays: ovr.sprays } : {}),
    variantLabel: cohesion >= 4 ? (PAIR_LABEL[key] ?? 'Signature') : '',
  });
  combos.push(parent);
  if (cohesion >= 4) addVariants(parent, PAIR_VAR[key]);
}

// ---------- trios: evaluate all C(17,3) = 680; none are excluded, low cohesion just ranks lower ----------
const BACKBONE: Record<string, number> = {
  hero: 2, bdc: 1.5, myslf: 0.5, evoke: 0.5, taif: 0.5, dynasty: 0.7, supremacy: 0.5, rochas: 0.3, hawas: 0.5,
  sculpture: 0.2, polo67: 0.2, infini: -1, puresoap: -1, bubblebath: -0.5, liquidbrun: -3, naxos: -3, mangoice: -0.3,
};
const curatedKey = (ids: string[]) => [...ids].sort().join('+');
const CURATED_TRIOS = new Map(curatedTrios.map((c) => [curatedKey(c.ids), c]));

function lowerFirst(s: string) { return s.charAt(0).toLowerCase() + s.slice(1); }
const clamp = (x: number) => Math.max(1, Math.min(4, x));

interface TrioEval { ids: string[]; ratio: number[]; cohesion: number; reason: string; risks: string[] }
export function evaluateTrio(set: string[]): TrioEval {
  const pairsIn: [string, string][] = [[set[0], set[1]], [set[0], set[2]], [set[1], set[2]]];
  const scored = pairsIn.map(([a, b]) => ({ a, b, c: pc(a, b) })).sort((x, y) => x.c - y.c);
  const worst = scored[0];
  // Backbone: best combined fit with the other two, favoring natural bases.
  const score = (id: string) => set.filter((o) => o !== id).reduce((s, o) => s + pc(id, o), 0) + (BACKBONE[id] ?? 0);
  const dom = [...set].sort((a, b) => score(b) - score(a))[0];
  const others = set.filter((x) => x !== dom).sort((a, b) => pc(dom, b) - pc(dom, a) || (BACKBONE[b] ?? 0) - (BACKBONE[a] ?? 0));
  let [sup, acc] = others;
  // Heavy bases belong in the accent slot (they dominate the drydown anyway).
  if (isHeavyBase(F[sup]) && !isHeavyBase(F[acc])) [sup, acc] = [acc, sup];
  const ids = [dom, sup, acc];
  const accentLight = F[acc].projection <= 2 && !isHeavyBase(F[acc]);
  const ratio = [2, 1, accentLight ? 1 : 0.5];

  const avg = scored.reduce((s, x) => s + x.c, 0) / 3;
  let cohesion = Math.min(Math.round(avg - 0.2), worst.c + 1);
  const issues: string[] = [];
  const risks: string[] = [];
  if (worst.c < 3) issues.push(`${name(worst.a)} and ${name(worst.b)} pull apart (${lowerFirst(pairEval.get(pairKey(worst.a, worst.b))!.reason.replace(/\.$/, ''))})`);
  // Sweetness / density.
  const heavyCount = set.filter((x) => isHeavyBase(F[x])).length;
  const blend = blendProfile(ids.map((x) => F[x]), ratio);
  if (heavyCount >= 2 || blend.sweetness >= 6.8) { cohesion -= 1; issues.push('it gets very sweet and dense, closer to three dessert perfumes than one'); }
  // Sameness: three orange-blossom scents go flat and soapy-sweet.
  if (set.filter((x) => hasOrangeBlossom(F[x])).length >= 3) { cohesion -= 1; issues.push('three orange-blossom scents together go flat and soapy-sweet'); }
  // Does the third fragrance earn its place?
  const pairBlend = blendProfile([F[dom], F[sup]], [2, 1]);
  const added = addedTraits(F[acc].profile, pairBlend);
  const supAdded = addedTraits(F[sup].profile, F[dom].profile);
  if (added.total < 8 || distance(F[acc].profile, pairBlend) < 5.5) { cohesion -= 1; issues.push(`${name(acc)} adds little that ${name(dom)} + ${name(sup)} don't already do`); }
  else if (distance(F[acc].profile, F[sup].profile) < 6) { cohesion -= 1; issues.push(`${name(sup)} and ${name(acc)} play the same role, so it reads as one idea doubled`); }
  // Too many voices: no fragrance clearly owns the blend.
  if (Math.min(pc(dom, sup), pc(dom, acc)) < 4 && avg < 3.4) { cohesion -= 1; issues.push(`no clear backbone; ${name(dom)}, ${name(sup)} and ${name(acc)} read as three stacked perfumes`); }
  // Shared bridge running through all three.
  const triBridges = sharedBridges(F[dom], F[sup]).filter((b) => sharedBridges(F[dom], F[acc]).includes(b) && sharedBridges(F[sup], F[acc]).includes(b));
  const sweetMembers = set.filter((x) => F[x].profile.sweetness >= 6).length;
  if (cohesion >= 4 && sweetMembers >= 2) cohesion = 3;
  cohesion = clamp(cohesion);
  const bridgeNote = triBridges.length ? ` All three share ${list(triBridges)} in the heart/base.` : '';
  let reason: string;
  if (cohesion >= 3) {
    reason = `${name(dom)} backbone; ${name(sup)} adds ${traitPhrase(supAdded.dims)}, ${name(acc)} adds ${traitPhrase(added.dims)}.${bridgeNote}`;
    if (issues.length) reason += ` Watch out: ${issues[0]}.`;
  } else {
    const s = issues.length ? issues.join('; ') : 'no clear backbone; it reads as three stacked perfumes';
    reason = `${LOW}${s.charAt(0).toUpperCase()}${s.slice(1)}.${bridgeNote}`;
  }
  return { ids, ratio, cohesion, reason, risks };
}

const trioEvals: (TrioEval & { cur?: Curated })[] = [];
for (let i = 0; i < all.length; i++)
  for (let j = i + 1; j < all.length; j++)
    for (let k = j + 1; k < all.length; k++) {
      const set = [all[i], all[j], all[k]];
      const cur = CURATED_TRIOS.get(curatedKey(set));
      const e = evaluateTrio(set);
      if (cur) trioEvals.push(fromCurated(cur, e)); else trioEvals.push(e);
    }

/**
 * Trios you suggested (section 8) or tested are scored by the same rules as every other trio: the evaluator decides
 * cohesion, lead and ratio. Your test history (a tested ratio, its sprays and notes) is kept as a record, and the
 * hand-written descriptions are kept when the evaluator agrees on the lead. Hand-set temperature ranges, seasons and
 * occasions are dropped so tags come from the notes like everywhere else.
 */
function fromCurated(cur: Curated, e: TrioEval): TrioEval & { cur?: Curated } {
  const { tempRange: _t, occasions: _o, seasons: _s, cohesion: _c, reason: _re, ...text } = cur;
  void _t; void _o; void _s; void _c; void _re;
  const history = cur.testStatus && cur.testStatus !== 'prediction';
  const sameLead = e.ids[0] === cur.ids[0];
  if (history) return { ...e, ids: cur.ids, ratio: cur.ratio, reason: e.cohesion >= 3 ? cur.reason : e.reason, cur: text as Curated };
  if (!sameLead) return e;
  const { ratio: _r, sprays: _sp, ids: _i, ...desc } = text;
  void _r; void _sp; void _i;
  return { ...e, reason: e.cohesion >= 3 ? cur.reason : e.reason, cur: desc as Curated };
}

for (const t of trioEvals) {
  const parent = build({
    id: `t-${t.ids.join('-')}`, ids: t.ids, ratio: t.ratio, cohesion: t.cohesion, reason: t.reason, risks: t.risks,
    ...(t.cur ?? {}), variantLabel: t.cohesion >= 4 ? 'Signature' : '',
  } as BuildArgs);
  combos.push(parent);
  if (t.cohesion >= 4) addVariants(parent, t.cur?.variants);
}

// ---------- quads ----------
for (const q of quads) {
  for (let i = 0; i < q.ids.length; i++)
    for (let j = i + 1; j < q.ids.length; j++)
      if (pc(q.ids[i], q.ids[j]) < 3) throw new Error(`Quad ${q.ids.join('+')} contains a low-cohesion pair ${q.ids[i]}+${q.ids[j]}`);
  if (q.ids.filter((x) => hasOrangeBlossom(F[x])).length >= 3) throw new Error(`Quad ${q.ids.join('+')} has 3+ orange-blossom members`);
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
      // Tags come from the blend, not from hand-set occasions or temperatures.
      specs.push({ ...v, occasions: undefined, tempRange: undefined, ids: order.map((o) => o.id), ratio: order.map((o) => o.r), sprays: v.sprays ? order.map((o) => o.s!) : undefined });
    }
  } else {
    const [dom, second] = ids;
    // 1) Backbone-heavy.
    const heavier = parent.ratio.map((r, i) => (i === 0 ? r * 1.5 : r));
    specs.push({ label: `More ${MOOD[dom].toLowerCase()}`, ids, ratio: heavier,
      opening: `${parent.opening} This ratio leans harder on ${name(dom)}: more ${F[dom].openingPhrase}.`,
      drydown: `Mostly ${F[dom].drydownPhrase}; the others become background.` });
    // 2) Second voice turned up (flips the lead for pairs when the support can lead).
    const canLead = !isHeavyBase(F[second]);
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
      testStatus: 'prediction',
      notes: s.notes ?? (parent.testStatus !== 'prediction' ? 'The parent ratio has real test history; this ratio has not been tried.' : ''),
      parentId: parent.id, variantLabel: label, source: 'generated',
    }));
  });
}

// Hero + Hawas fruity ratio was also described in testing; keep it marked tested.
for (const c of combos) if (c.parentId === 'p-hero-hawas' && c.variantLabel === 'Fruity date night') { c.testStatus = 'tested'; c.notes = 'From testing: 1 Hero : 2 Hawas for a fruitier date night.'; }

const seed = SeedSchema.parse({ version: SEED_FILE_VERSION, fragrances, combos, wishlist, references, locations });
const out = join(dirname(fileURLToPath(import.meta.url)), '../src/data/seed.json');
writeFileSync(out, JSON.stringify(seed));
writeFileSync(join(dirname(out), 'seedVersion.ts'), `// Generated by scripts/generate-seed.ts\nexport const SEED_VERSION = ${seed.version};\n`);

// ---------- report ----------
const kinds = ['single', 'pair', 'trio', 'quad'];
const gone = new Set(fragrances.filter((f) => f.status === 'gave_away' || f.status === 'sold').map((f) => f.id));
const row = (k: number, variant: boolean) => {
  const xs = seed.combos.filter((c) => c.fragranceIds.length === k && (c.parentId !== null) === variant);
  const wearable = xs.filter((c) => !c.fragranceIds.some((id) => gone.has(id)));
  return {
    total: xs.length, strong: xs.filter((c) => c.cohesion >= 3).length, low: xs.filter((c) => c.cohesion < 3).length,
    wearableNow: wearable.length, wearableStrong: wearable.filter((c) => c.cohesion >= 3).length,
  };
};
console.log('Combos written:', seed.combos.length);
for (let k = 1; k <= 4; k++) console.log(kinds[k - 1].padEnd(7), 'parents', row(k, false), 'variants', row(k, true));

// Diff against a previous seed (pass its path as the first argument) for the change summary.
const prevPath = process.argv[2];
if (prevPath && existsSync(prevPath)) {
  const prev = JSON.parse(readFileSync(prevPath, 'utf8')) as { combos: Combo[] };
  const key = (c: Combo) => [...c.fragranceIds].sort().join('+');
  const parentsOf = (cs: Combo[]) => new Map(cs.filter((c) => c.parentId === null && c.fragranceIds.length > 1).map((c) => [key(c), c]));
  const before = parentsOf(prev.combos), after = parentsOf(seed.combos);
  const label = (k: string) => k.split('+').map((id) => F[id]?.name ?? id).join(' + ');
  const lines: string[] = [];
  const movedIn: string[] = [], movedOut: string[] = [], added: string[] = [], removed: string[] = [], lostBdc: string[] = [];
  for (const [k, c] of after) {
    const old = before.get(k);
    if (!old) { added.push(`${label(k)} (cohesion ${c.cohesion})`); continue; }
    if (old.cohesion < 3 && c.cohesion >= 3) movedIn.push(`${label(k)}: ${old.cohesion} -> ${c.cohesion}. ${c.cohesionReason}`);
    if (old.cohesion >= 3 && c.cohesion < 3) movedOut.push(`${label(k)}: ${old.cohesion} -> ${c.cohesion}. ${c.cohesionReason}`);
    if (old.cohesion >= 3 && c.fragranceIds.some((id) => gone.has(id))) lostBdc.push(label(k));
  }
  for (const k of before.keys()) if (!after.has(k)) removed.push(label(k));
  lines.push(`Moved INTO strong cohesion (3+) after the corrections: ${movedIn.length}`, ...movedIn.map((x) => '  + ' + x));
  lines.push(`Moved OUT of strong cohesion (now 1-2, still browsable): ${movedOut.length}`, ...movedOut.map((x) => '  - ' + x));
  lines.push(`New combos: ${added.length}`, ...added.map((x) => '  + ' + x));
  lines.push(`Removed combos: ${removed.length}`, ...removed.map((x) => '  - ' + x));
  lines.push(`Previously recommendable combos that use a bottle you no longer own: ${lostBdc.length}`);
  const out2 = process.argv[3];
  if (out2) writeFileSync(out2, lines.join('\n') + '\n');
  console.log(lines.filter((l) => !l.startsWith('  ')).join('\n'));
}
