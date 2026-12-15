import { describe, expect, it } from 'vitest';
import { windowConditions, type Forecast } from '../src/lib/weather';

// 48 hours starting 2026-12-15T00:00 local, offset -5h (Amherst in winter).
const hours = Array.from({ length: 48 }, (_, i) => {
  const d = new Date(Date.UTC(2026, 11, 15, i));
  return d.toISOString().slice(0, 13) + ':00';
});
const f: Forecast = {
  fetchedAt: '', utcOffsetSeconds: -5 * 3600,
  current: { time: hours[10], tempF: 30, feelsF: 25, humidity: 70, precipIn: 0, windMph: 5, code: 0 },
  hourly: {
    time: hours, tempF: hours.map((_, i) => i), feelsF: hours.map((_, i) => i - 5), humidity: hours.map(() => 60),
    precipProb: hours.map((_, i) => (i === 19 ? 80 : 10)), precipIn: hours.map((_, i) => (i === 19 ? 0.1 : 0)), windMph: hours.map(() => 10),
  },
};
const at = (localHour: number) => new Date(Date.UTC(2026, 11, 15, localHour + 5)); // UTC instant for a local hour

describe('weather window', () => {
  it('averages the evening window today', () => {
    const w = windowConditions(f, 'evening', 'few_hours', at(9));
    expect(w.label).toBe('Today 5 PM–9 PM');
    expect(w.conditions.tempF).toBeCloseTo(18.5); // hours 17..20
    expect(w.conditions.feelsF).toBeCloseTo(13.5);
    expect(w.conditions.precipProb).toBe(80);
    expect(w.conditions.precipIn).toBeCloseTo(0.1);
  });
  it('starts now when already inside the window', () => {
    const w = windowConditions(f, 'afternoon', 'few_hours', at(14));
    expect(w.label).toBe('Today 2 PM–6 PM');
  });
  it('rolls to tomorrow once the window has passed', () => {
    const w = windowConditions(f, 'morning', 'short', at(15));
    expect(w.label).toBe('Tomorrow 8 AM–10 AM');
    expect(w.conditions.tempF).toBeCloseTo(32.5); // hours 24+8, 24+9
  });
});
