import type { Conditions, Inputs } from '../src/engine/types';

export interface Scenario {
  name: string;
  conditions: Conditions;
  date: string;
  inputs: Partial<Inputs>;
}
const c = (tempF: number, feelsF: number, humidity: number, precipIn: number, precipProb: number, windMph: number): Conditions =>
  ({ tempF, feelsF, humidity, precipIn, precipProb, windMph });

export const SCENARIOS: Scenario[] = [
  { name: 'Cool and rainy, 50-65°F', conditions: c(57, 55, 88, 0.3, 80, 8), date: '2026-10-20T18:00:00', inputs: { occasion: 'dinner', time: 'evening' } },
  { name: 'Cold and rainy, 35-50°F', conditions: c(42, 37, 92, 0.4, 85, 10), date: '2026-11-18T18:00:00', inputs: { occasion: 'dinner', time: 'evening' } },
  { name: 'Cold and dry, under 40°F', conditions: c(30, 22, 45, 0, 5, 9), date: '2026-01-15T18:00:00', inputs: { occasion: 'date_night', time: 'evening' } },
  { name: 'Mild and dry, 55-70°F', conditions: c(63, 63, 40, 0, 5, 6), date: '2026-04-28T10:00:00', inputs: { occasion: 'class', time: 'morning' } },
  { name: 'Warm and humid, 70-85°F', conditions: c(80, 84, 70, 0, 10, 5), date: '2026-06-25T12:00:00', inputs: { occasion: 'class', time: 'afternoon' } },
  { name: 'Hot and humid, above 85°F', conditions: c(89, 95, 60, 0, 10, 4), date: '2026-07-20T13:00:00', inputs: { occasion: 'class', time: 'afternoon' } },
  { name: 'Warm and rainy, 65-80°F', conditions: c(72, 73, 75, 0.3, 80, 7), date: '2026-09-05T18:00:00', inputs: { occasion: 'dinner', time: 'evening' } },
];

export const DEFAULT_INPUTS: Inputs = { occasion: 'class', setting: 'mixed', time: 'afternoon', duration: 'unknown', outfit: 'any', mode: 'layering' };
