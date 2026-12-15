import type { Conditions, Inputs } from '../src/engine/types';

export interface Scenario {
  name: string;
  conditions: Conditions;
  date: string;
  inputs: Partial<Inputs>;
  first: string[];   // fragrance ids of the listed first choice (order-insensitive)
  alt: string[];
}
const c = (tempF: number, feelsF: number, humidity: number, precipIn: number, precipProb: number, windMph: number): Conditions =>
  ({ tempF, feelsF, humidity, precipIn, precipProb, windMph });

export const SCENARIOS: Scenario[] = [
  { name: 'Cool and rainy, 50-65°F', conditions: c(57, 55, 88, 0.3, 80, 8), date: '2026-10-20T18:00:00', inputs: { occasion: 'dinner', time: 'evening', projection: 3 }, first: ['hero', 'hawas'], alt: ['bdc', 'evoke'] },
  { name: 'Cold and rainy, 35-50°F', conditions: c(42, 37, 92, 0.4, 85, 10), date: '2026-11-18T18:00:00', inputs: { occasion: 'dinner', time: 'evening', projection: 3 }, first: ['hero', 'rochas'], alt: ['hero', 'naxos'] },
  { name: 'Cold and dry, under 40°F', conditions: c(30, 22, 45, 0, 5, 9), date: '2026-01-15T18:00:00', inputs: { occasion: 'date_night', time: 'evening', projection: 3 }, first: ['hero', 'rochas', 'naxos'], alt: ['hero', 'liquidbrun'] },
  { name: 'Mild and dry, 55-70°F', conditions: c(63, 63, 40, 0, 5, 6), date: '2026-04-28T10:00:00', inputs: { occasion: 'class', time: 'morning' }, first: ['bdc', 'evoke'], alt: ['bdc', 'sculpture'] },
  { name: 'Warm and humid, 70-85°F', conditions: c(80, 84, 70, 0, 10, 5), date: '2026-06-25T12:00:00', inputs: { occasion: 'class', time: 'afternoon' }, first: ['bdc', 'sculpture'], alt: ['bdc', 'evoke'] },
  { name: 'Hot and humid, above 85°F', conditions: c(89, 95, 60, 0, 10, 4), date: '2026-07-20T13:00:00', inputs: { occasion: 'class', time: 'afternoon' }, first: ['evoke', 'infini'], alt: ['bdc'] },
  { name: 'Warm and rainy, 65-80°F', conditions: c(72, 73, 75, 0.3, 80, 7), date: '2026-09-05T18:00:00', inputs: { occasion: 'dinner', time: 'evening', projection: 3 }, first: ['hawas', 'evoke'], alt: ['bdc', 'taif'] },
];

export const DEFAULT_INPUTS: Inputs = { occasion: 'class', setting: 'mixed', time: 'afternoon', duration: 'few_hours', projection: 2, mode: 'layering' };
