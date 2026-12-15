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
