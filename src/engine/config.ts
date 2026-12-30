/**
 * Every tunable number in the recommendation engine lives here.
 * Factor scores are roughly in [-1, 1]; weights scale how much each one matters.
 */
export const WEIGHTS = {
  // Calibrated to how I'd weigh it if you told me in chat, e.g. "dinner with my professor, business casual,
  // and include the weather": weather decides what's wearable and which direction (warm vs fresh), but once a
  // scent is comfortably warm or fresh enough, more of it doesn't help. Then the occasion's character
  // (who's there, how loud and sweet is OK), then what I'm wearing, then the time of day.
  // 1) Weather: rules things in or out and sets the direction.
  temperature: 2.6,     // feels-like (window average) vs the combo's temp range; flat inside the comfortable range
  warmthFit: 1.6,       // warm enough in the cold, fresh enough in the heat; saturates (no extra credit past "enough")
  humidity: 1.4,        // dew-point mugginess vs the combo's humidity tolerance
  sweetInHeat: 2.2,     // penalty for sweetness when hot and muggy
  substance: 0.6,       // wind and long outdoor time favor projection + longevity
  rain: 0.2,            // rain alone decides little
  // 2) The occasion: its character counts as much as the weather's direction.
  occasion: 1.0,        // the bottles' own occasion tags, weighted by how much of each is in the blend
  occasionFit: 2.0,     // how sweet, heavy, fresh or polished the occasion wants it (formality lives here)
  projection: 1.0,      // target comes from the occasion and setting, not a dial
  // 3) What I'm wearing.
  outfit: 1.6,          // dressed up / business casual -> polished; athletic -> fresh and light
  // 4) Time of day: evening allows richer scents, mornings want lighter ones.
  timeOfDay: 0.9,
  // 5) Smaller details.
  setting: 0.4,
  duration: 0.4,        // ignored when I'm not sure how long I'll be out
  season: 0.2,          // the calendar matters less than the thermometer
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
  /** Projection that suits each occasion (1-5 scale), before the setting adjustment. */
  projectionByOccasion: {
    class: 2.8, work: 2.6, interview: 2.3, church: 2.3, home: 2.0, gym_errands: 2.3, travel: 2.8,
    dinner: 3.2, date_night: 3.3, going_out: 4.2, game_day: 3.7,
  } as Record<string, number>,
  /** Outdoors needs a bit more to be noticed; indoors a bit less. */
  projectionBySetting: { indoor: -0.3, outdoor: 0.4, mixed: 0 } as Record<string, number>,
  /** Default recency window in days (configurable in Settings). */
  recencyDays: 2,
} as const;

/**
 * The character each occasion wants, the way I'd judge it in chat: how sweet and gourmand it can get before it's
 * too much, and what it rewards (0-1 each). Projection is handled separately (projectionByOccasion).
 */
export const OCCASION_STYLE: Record<string, { sweetMax: number; gourmandMax: number; polish?: number; fresh?: number; clean?: number; sensual?: number; fruity?: number }> = {
  interview: { sweetMax: 3.5, gourmandMax: 1.5, polish: 0.5, clean: 0.3 },
  work: { sweetMax: 4, gourmandMax: 2, polish: 0.4, clean: 0.3 },
  church: { sweetMax: 4, gourmandMax: 2, polish: 0.4, clean: 0.3 },
  class: { sweetMax: 4.5, gourmandMax: 3, fresh: 0.3, clean: 0.2 },
  travel: { sweetMax: 4.5, gourmandMax: 3, fresh: 0.3, clean: 0.3 },
  gym_errands: { sweetMax: 3.5, gourmandMax: 1.5, fresh: 0.6 },
  dinner: { sweetMax: 5.5, gourmandMax: 4.5, polish: 0.5 },
  date_night: { sweetMax: 7.5, gourmandMax: 6.5, sensual: 0.6 },
  going_out: { sweetMax: 7.5, gourmandMax: 6.5, sensual: 0.3, fruity: 0.2 },
  game_day: { sweetMax: 6, gourmandMax: 4, fresh: 0.3, fruity: 0.3 },
  home: { sweetMax: 9, gourmandMax: 9 },
};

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
