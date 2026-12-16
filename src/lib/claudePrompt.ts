import { z } from 'zod';
import {
  ClaudeImportSchema, ComboSchema, FragranceSchema, LowCohesionEntrySchema, WishlistItemSchema,
  comboKind, isLowCohesion, type ClaudeImport, type Combo, type Fragrance,
} from '../data/schema';
import { buildCombo } from '../data/build';

export type Target = 'collection' | 'wishlist';

const RULES = `AUTHORING RULES
- Profile the new fragrance from its real, verified note pyramid (top / heart / base as the house lists it). Respect the exact version/concentration named; flankers smell different. Set notesSource to where the notes came from and when (e.g. "Fragrantica, Dec 2026").
- Derive the 0-10 profile scores from those notes and accords, not from reputation.
- Profile scores are 0-10 on: freshness, citrus, fruity, sweetness, gourmand, floral, powdery, soapy (soapy/clean), musky, woody, spicy, warmth, creaminess. Projection and longevity are 1-5. Temperatures are °F.
- openingPhrase / drydownPhrase: a short plain phrase ("peppery bergamot over dry cedar") that can be dropped into a sentence.
- Write descriptions in plain, specific language about how it actually smells. No hype words.
- My clean scents are distinct and never interchangeable: CLEAN Pure Soap is literal soap, Replica Bubble Bath is creamy soapy, Infini Musk is airy watery musk, Evoke Gold is powdery iris/neroli.
- Ratios scale to generous application. I spray more than typical advice: a normal total is 8 to 12 sprays, lower in heat. Don't cap me at 2-3 total sprays.
- The ratio is each fragrance's share of the smell; sprays account for performance. Light performers (Bubble Bath, Pure Soap, Infini Musk, Sculpture, Rochas Man) need MORE sprays to hold their share; strong ones (Hero Parfum, MYSLF Le Parfum, Liquid Brun, Naxos, Dynasty) need fewer.
- Heavier, sweeter fragrances are supporting notes in heat and humidity, not the lead.

BLENDING LOGIC
- Bridges: orange blossom/neroli, lavender, vanilla, cedar/woods and musk tie fragrances together when BOTH share them in the heart or base (a shared top note alone doesn't count). A shared bridge is worth about +1 cohesion for a weak or decent pair; say so in cohesionReason. Musk is in almost everything, so it only helps a pair that already works; vanilla doesn't bridge two already-sweet scents.
- Sameness: a trio or quad with three or more orange-blossom/neroli scents goes flat and soapy-sweet: lower its cohesion and add a risk.
- Base dominance: MYSLF Le Parfum, Liquid Brun and Naxos take over lighter bases in the drydown. Give them fewer sprays, place them lower on the body, and say in the drydown which one dominates.
- Every combo you write has testStatus "prediction" and source "imported".
- ids: lowercase letters, digits, "-" and "_" only. Use the new fragrance's id in every combo.
- fragranceIds is in application order with the dominant fragrance first; dominantId = fragranceIds[0]; ratio is aligned with fragranceIds; sprays maps every fragrance id to a spray count.

COVERAGE (this is the important part)
1. PAIRS: evaluate the new fragrance with EVERY bottle in my collection (one pair per bottle). Each gets a cohesion score 1-5 and a one-line cohesionReason.
2. TRIOS: evaluate EVERY trio made of the new fragrance plus any two of my bottles. Each gets a cohesion score 1-5 and a one-line reason. Score lower (don't drop) when there's no clear dominant backbone, when a pair already does the same job, or when it stacks into a dessert.
3. QUADS: add a four-fragrance blend only if it genuinely smells like one fragrance with a clear dominant backbone, AND does something none of its trios or pairs do. Usually zero to three. Say in cohesionReason what it adds.
4. RATIO VARIANTS: for every pair, trio or quad with cohesion 4 or 5, add 2 extra ratio variants as separate combos. Each variant has parentId = the parent combo's id, its own variantLabel (a mood such as "Woody" or "Fruity date night"), its own ratio, sprays, tags and descriptions. Give the parent a variantLabel too.
5. NOTHING IS EXCLUDED. Combos with cohesion 3-5 go in "combos" with every field filled. Low-cohesion ones (1-2) go in "lowCohesion" in the compact form, with a reason that says what goes wrong; the app keeps them browsable and just ranks them lower.
6. Also include the new fragrance alone as a solo combo (id "s-<new id>", cohesion 5, cohesionReason "Solo wear.").`;

const RULES_WISHLIST = `AUTHORING RULES
- Profile the fragrance from your best knowledge of its real notes and character. Respect the exact version named.
- Profile scores are 0-10 on: freshness, citrus, fruity, sweetness, gourmand, floral, powdery, soapy (soapy/clean), musky, woody, spicy, warmth, creaminess. Projection and longevity are 1-5. Temperatures are °F.
- Plain, specific language, no hype words. Do not let price or brand affect anything.
- status is one of candidate, sample_first, not_priority, bought (use "candidate" unless told otherwise).
- No combos are needed for a wishlist item: leave "combos" and "lowCohesion" as empty arrays.
- If it is widely described as a close alternative (dupe) of a bottle I own, list that bottle's id in alternativeTo.
- Use the real note pyramid; my app compares notes (heart and base count most), not just accords.`;

/** Strip my collection down to the profile fields Claude needs. */
export function collectionForPrompt(frags: Fragrance[]) {
  return frags.filter((f) => f.status === 'owned' || f.status === 'considering').map((f) => ({
    id: f.id, name: f.name, house: f.house, version: f.version, status: f.status, role: f.role,
    notes: f.notes, accords: f.accords, family: f.family, profile: f.profile, projection: f.projection,
    longevity: f.longevity, tempRange: f.tempRange, humidity: f.humidity,
  }));
}

export function buildPrompt(target: Target, name: string, frags: Fragrance[], exampleCombo?: Combo): string {
  const owned = collectionForPrompt(frags);
  const n = owned.length;
  const schema = (s: z.ZodType) => JSON.stringify(z.toJSONSchema(s, { io: 'input', unrepresentable: 'any' }), null, 1);
  const head = target === 'collection'
    ? `I just added a bottle to my fragrance collection: ${name}.\nBuild its profile and its layering index against the ${n} bottles I own. Expect ${n} pairs and ${(n * (n - 1)) / 2} trios to evaluate.`
    : `I'm considering a fragrance I don't own: ${name}.\nBuild its profile so my app can compare it with my collection.`;
  const shape = target === 'collection'
    ? `{ "fragrance": <Fragrance>, "combos": [<Combo>, ...], "lowCohesion": [<LowCohesion>, ...] }`
    : `{ "wishlistItem": <WishlistItem>, "combos": [], "lowCohesion": [] }`;
  return [
    head,
    '',
    'Reply with ONE JSON object and nothing else (no markdown fences, no commentary), shaped like:',
    shape,
    '',
    target === 'collection' ? RULES : RULES_WISHLIST,
    '',
    'MY CURRENT COLLECTION (profiles only)',
    JSON.stringify(owned),
    '',
    'JSON SCHEMAS',
    target === 'collection' ? `Fragrance:\n${schema(FragranceSchema)}` : `WishlistItem:\n${schema(WishlistItemSchema)}`,
    ...(target === 'collection' ? [
      `Combo:\n${schema(ComboSchema)}`,
      `LowCohesion:\n${schema(LowCohesionEntrySchema)}`,
      ...(exampleCombo ? ['', 'EXAMPLE COMBO from my index (for style and field use):', JSON.stringify(exampleCombo)] : []),
    ] : []),
  ].join('\n');
}

export interface ImportPreview {
  data: ClaudeImport;
  combos: Combo[];        // full combos to write, including expanded low-cohesion entries
  counts: Record<'pair' | 'trio' | 'quad', { strong: number; low: number; variants: number }>;
  warnings: string[];
}

/** Parse Claude's reply, validate it against the schema and my collection, and expand low-cohesion entries. */
export function parseImport(text: string, frags: Fragrance[], existingComboIds: Set<string>): ImportPreview {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  let json: unknown;
  try { json = JSON.parse(cleaned); } catch { throw new Error('That is not valid JSON. Paste only the JSON object from the reply.'); }
  const r = ClaudeImportSchema.safeParse(json);
  if (!r.success) throw new Error(r.error.issues.slice(0, 6).map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('\n'));
  const data = r.data;
  const warnings: string[] = [];
  const owned = frags.filter((f) => f.status === 'owned' || f.status === 'considering');
  const known = new Map(frags.map((f) => [f.id, f]));

  if (data.wishlistItem) return { data, combos: [], counts: zeroCounts(), warnings };

  const nf = data.fragrance!;
  if (known.has(nf.id)) warnings.push(`A bottle with id "${nf.id}" already exists; importing will replace it.`);
  const all: Record<string, Fragrance> = Object.fromEntries([...known, [nf.id, nf]]);
  const errors: string[] = [];
  const combos: Combo[] = data.combos.map((c) => ({ ...c, source: 'imported' as const, testStatus: 'prediction' as const, override: null }));
  const ids = new Set(combos.map((c) => c.id));
  for (const c of combos) {
    for (const f of c.fragranceIds) if (!all[f]) errors.push(`${c.id}: unknown fragrance "${f}"`);
    if (!c.fragranceIds.includes(nf.id)) errors.push(`${c.id}: does not include the new fragrance "${nf.id}"`);
    if (c.parentId && !ids.has(c.parentId) && !existingComboIds.has(c.parentId)) errors.push(`${c.id}: parentId "${c.parentId}" not found`);
    if (existingComboIds.has(c.id)) warnings.push(`${c.id} already exists and will be replaced.`);
  }
  for (const e of data.lowCohesion) {
    for (const f of e.fragranceIds) if (!all[f]) errors.push(`lowCohesion ${e.fragranceIds.join('+')}: unknown fragrance "${f}"`);
  }
  if (errors.length) throw new Error(errors.slice(0, 8).join('\n'));

  const expanded = data.lowCohesion.map((e) => buildCombo({
    id: `${['p', 't', 'q'][e.fragranceIds.length - 2]}-${e.fragranceIds.join('-')}`, ids: e.fragranceIds,
    ratio: e.fragranceIds.map(() => 1), cohesion: e.cohesion,
    reason: /^low cohesion/i.test(e.cohesionReason) ? e.cohesionReason : `Low cohesion: ${e.cohesionReason}`, source: 'imported',
  }, all));
  const out = [...combos, ...expanded];

  // Coverage: every pair and trio with the new fragrance should be evaluated once.
  const key = (xs: string[]) => [...xs].sort().join('+');
  const seen = new Set(out.filter((c) => !c.parentId).map((c) => key(c.fragranceIds)));
  const others = owned.map((f) => f.id).filter((id) => id !== nf.id);
  const missingPairs = others.filter((o) => !seen.has(key([nf.id, o])));
  let missingTrios = 0;
  for (let i = 0; i < others.length; i++) for (let j = i + 1; j < others.length; j++) if (!seen.has(key([nf.id, others[i], others[j]]))) missingTrios++;
  if (missingPairs.length) warnings.push(`Missing ${missingPairs.length} pair(s): ${missingPairs.join(', ')}.`);
  if (missingTrios) warnings.push(`Missing ${missingTrios} of ${(others.length * (others.length - 1)) / 2} trios. They can be imported later.`);
  for (const c of out.filter((x) => !x.parentId && x.cohesion >= 4 && x.fragranceIds.length > 1)) {
    const v = out.filter((x) => x.parentId === c.id).length;
    if (v < 1) warnings.push(`${c.id} has cohesion ${c.cohesion} but no ratio variants.`);
  }
  if (!out.some((c) => c.fragranceIds.length === 1)) {
    out.push(buildCombo({ id: `s-${nf.id}`, ids: [nf.id], ratio: [1], cohesion: 5, reason: 'Solo wear.', source: 'imported' }, all));
  }
  return { data, combos: out, counts: countCombos(out), warnings };
}

function zeroCounts(): ImportPreview['counts'] {
  return { pair: { strong: 0, low: 0, variants: 0 }, trio: { strong: 0, low: 0, variants: 0 }, quad: { strong: 0, low: 0, variants: 0 } };
}
export function countCombos(combos: Combo[]): ImportPreview['counts'] {
  const counts = zeroCounts();
  for (const c of combos) {
    const k = comboKind(c);
    if (k === 'single') continue;
    if (c.parentId) counts[k].variants++;
    else if (isLowCohesion(c)) counts[k].low++;
    else counts[k].strong++;
  }
  return counts;
}
