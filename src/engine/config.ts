/**
 * Every tunable number in the recommendation engine lives here.
 * Factor scores are roughly in [-1, 1]; weights scale how much each one matters.
 */
export const WEIGHTS = {
  temperature: 3.0,     // feels-like (window average) vs the combo's temp range
  warmthFit: 2.2,       // warm/rich in the cold, fresh in the heat
  humidity: 1.5,        // dew-point mugginess vs the combo's humidity tolerance
  sweetInHeat: 2.0,     // penalty for sweetness when hot and muggy
  substance: 0.8,       // wind and long outdoor time favor projection + longevity
  rain: 0.2,            // rain alone decides little
  startingPoint: 1.0,   // section 9 weather starting points (applies to the combo and its ratio variants)
  occasion: 1.6,
  formality: 1.0,       // interview/church/work: avoid loud or very sweet
  setting: 0.6,
  timeOfDay: 0.7,
  projection: 1.0,
  duration: 0.6,
  season: 0.4,          // the calendar matters less than the thermometer
  ratings: 1.2,         // only penalizes a low drydown rating; liking something never boosts it
  tier: 0.5,            // only the nudge down for bottles I'm considering letting go
  cohesion: 0.6,
  complexity: 1.0,      // layering mode: pairs preferred, trios neutral, quads and solos slightly lower
  recency: 2.0,
} as const;

export const ENGINE = {
  /** Degrees °F outside a combo's range before it's filtered out entirely. */
  hardTempMarginF: 16,
  /** Feels-like above which a low-humidity-tolerance combo is dropped on a muggy day. */
  hardHumidHeatF: 72,
  /** Dew point (°F) thresholds for mugginess. */
  dewMedF: 55,
  dewHighF: 65,
  windyMph: 12,
  surprisePool: 15,
  /** Spray scaling by feels-like temperature. Never raise counts in heat. */
  sprayScale: [
    { minF: 85, scale: 0.7 },
    { minF: 76, scale: 0.85 },
    { minF: 45, scale: 1 },
    { minF: -100, scale: 1.1 },
  ],
  /** Projection wanted -> target combo projection (1-5 scale). */
  projectionTarget: { 1: 1.8, 2: 2.8, 3: 3.5, 4: 4.5 } as Record<number, number>,
  /** Default recency window in days (configurable in Settings). */
  recencyDays: 2,
} as const;

/** Occasions that are close enough to share partial credit. */
export const RELATED_OCCASIONS: Record<string, string[]> = {
  class: ['work', 'travel', 'gym_errands', 'game_day'],
  work: ['class', 'interview', 'church'],
  interview: ['work', 'church'],
  gym_errands: ['class', 'home', 'game_day', 'travel'],
  game_day: ['going_out', 'gym_errands', 'class'],
  dinner: ['date_night', 'going_out', 'church'],
  date_night: ['dinner', 'going_out'],
  going_out: ['date_night', 'dinner', 'game_day'],
  church: ['work', 'dinner', 'interview'],
  home: ['gym_errands', 'class'],
  travel: ['class', 'work', 'gym_errands'],
};
