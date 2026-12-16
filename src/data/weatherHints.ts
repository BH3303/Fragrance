/**
 * Section 9 weather starting points (Predictions). Used as a small scoring nudge
 * ("startingPoint" weight in engine/config.ts), never as a filter.
 */
export interface WeatherHint {
  label: string;
  minF: number;
  maxF: number;
  precip: 'rain' | 'dry' | 'any';
  muggy: 'humid' | 'dry' | 'any';
  first: string[];
  alt: string[];
}

export const WEATHER_HINTS: WeatherHint[] = [
  { label: 'Cool and rainy', minF: 50, maxF: 65, precip: 'rain', muggy: 'any', first: ['hero', 'hawas'], alt: ['bdc', 'evoke'] },
  { label: 'Cold and rainy', minF: 35, maxF: 50, precip: 'rain', muggy: 'any', first: ['hero', 'rochas'], alt: ['hero', 'naxos'] },
  { label: 'Cold and dry', minF: -40, maxF: 40, precip: 'dry', muggy: 'any', first: ['hero', 'rochas', 'naxos'], alt: ['hero', 'liquidbrun'] },
  { label: 'Mild and dry', minF: 55, maxF: 70, precip: 'dry', muggy: 'any', first: ['bdc', 'evoke'], alt: ['bdc', 'sculpture'] },
  { label: 'Warm and humid', minF: 70, maxF: 85, precip: 'dry', muggy: 'humid', first: ['bdc', 'sculpture'], alt: ['bdc', 'evoke'] },
  { label: 'Hot and humid', minF: 85, maxF: 130, precip: 'any', muggy: 'humid', first: ['evoke', 'infini'], alt: ['bdc'] },
  { label: 'Warm and rainy', minF: 65, maxF: 80, precip: 'rain', muggy: 'any', first: ['hawas', 'evoke'], alt: ['bdc', 'taif'] },
];

export const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/**
 * Owned stand-ins for bottles that appear in the starting points but are gone.
 * Liquid Brun's job (dense, sweet cold-weather warmth) falls to Naxos's honey-tobacco or MYSLF's vanilla.
 */
export const STAND_INS: Record<string, string[]> = { liquidbrun: ['naxos', 'myslf'] };

/**
 * How a combo matches a starting-point set: 'exact', 'standin' (a gone bottle replaced by one of its stand-ins), or null.
 */
export function hintMatch(hint: string[], combo: string[], available: (id: string) => boolean): { kind: 'exact' | 'standin'; replaced: [string, string][] } | null {
  if (sameSet(hint, combo)) return { kind: 'exact', replaced: [] };
  if (hint.length !== combo.length) return null;
  const replaced: [string, string][] = [];
  const rest = [...combo];
  for (const id of hint) {
    const i = rest.indexOf(id);
    if (i >= 0) { rest.splice(i, 1); continue; }
    if (available(id)) return null;
    const sub = (STAND_INS[id] ?? []).find((s) => rest.includes(s) && !hint.includes(s));
    if (!sub) return null;
    rest.splice(rest.indexOf(sub), 1);
    replaced.push([id, sub]);
  }
  return rest.length === 0 && replaced.length ? { kind: 'standin', replaced } : null;
}
