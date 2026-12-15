import type { Combo, Fragrance } from './schema';
import { applicationText, autoRisks, composeDrydown, composeOpening, deriveTags, spraysFor, withDominance } from './derive';

export interface BuildInput {
  id: string;
  ids: string[];           // application order, dominant first
  ratio: number[];
  cohesion: number;
  reason: string;
  source: Combo['source'];
  sprays?: Record<string, number>;
  opening?: string;
  drydown?: string;
  risks?: string[];
  parentId?: string | null;
  variantLabel?: string;
}

/** Build a complete combo from parts, deriving tags, sprays, placement and descriptions from the profiles. */
export function buildCombo(input: BuildInput, frags: Record<string, Fragrance>): Combo {
  const items = input.ids.map((id) => {
    const f = frags[id];
    if (!f) throw new Error(`Unknown fragrance "${id}"`);
    return f;
  });
  const tags = deriveTags(items, input.ratio);
  const sprays = input.sprays ?? spraysFor(input.ids, input.ratio, items);
  return {
    id: input.id, fragranceIds: input.ids, dominantId: input.ids[0], ratio: input.ratio, sprays,
    parentId: input.parentId ?? null, variantLabel: input.variantLabel ?? '',
    application: applicationText(input.ids, sprays, frags),
    cohesion: input.cohesion, cohesionReason: input.reason, override: null,
    opening: input.opening || composeOpening(input.ids, frags),
    drydown: input.drydown ? withDominance(input.drydown, input.ids, input.ratio, frags) : composeDrydown(input.ids, frags, input.ratio),
    ...tags,
    risks: [...new Set([...(input.risks ?? []), ...autoRisks(input.ids, input.ratio, frags)])],
    testStatus: 'prediction', ratings: {}, source: input.source, notes: '',
  };
}

export function soloCombo(f: Fragrance, frags: Record<string, Fragrance>, source: Combo['source'] = 'manual'): Combo {
  return buildCombo({ id: `s-${f.id}`, ids: [f.id], ratio: [1], cohesion: 5, reason: 'Solo wear.', source }, { ...frags, [f.id]: f });
}
