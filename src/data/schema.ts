import { z } from 'zod';

// ---------- enums ----------
export const PROFILE_DIMS = [
  'freshness', 'citrus', 'fruity', 'sweetness', 'gourmand', 'floral', 'powdery',
  'soapy', 'musky', 'woody', 'spicy', 'warmth', 'creaminess',
] as const;
export type ProfileDim = (typeof PROFILE_DIMS)[number];

export const OCCASIONS = [
  'class', 'work', 'interview', 'gym_errands', 'game_day', 'dinner', 'date_night',
  'going_out', 'church', 'home', 'travel',
] as const;
export type Occasion = (typeof OCCASIONS)[number];
export const OCCASION_LABELS: Record<Occasion, string> = {
  class: 'Class', work: 'Work / professional', interview: 'Interview', gym_errands: 'Gym / errands',
  game_day: 'Game day', dinner: 'Dinner', date_night: 'Date night', going_out: 'Going out / party',
  church: 'Church', home: 'Relaxed at home', travel: 'Travel',
};

export const SETTINGS = ['indoor', 'outdoor', 'mixed'] as const;
export type Setting = (typeof SETTINGS)[number];
export const TIMES = ['morning', 'afternoon', 'evening', 'late_night'] as const;
export type TimeOfDay = (typeof TIMES)[number];
export const DURATIONS = ['short', 'few_hours', 'all_day', 'unknown'] as const;
export type Duration = (typeof DURATIONS)[number];
/** What I'm wearing. 'any' = not considered. */
export const OUTFITS = ['any', 'casual', 'smart', 'dressed_up', 'athletic'] as const;
export type Outfit = (typeof OUTFITS)[number];
export const OUTFIT_LABELS: Record<Outfit, string> = {
  any: 'Any', casual: 'Casual', smart: 'Smart casual', dressed_up: 'Dressed up', athletic: 'Athletic',
};
export const SEASONS = ['winter', 'spring', 'summer', 'fall'] as const;
export type Season = (typeof SEASONS)[number];
export const HUMIDITY = ['low', 'med', 'high'] as const;
export type HumidityTolerance = (typeof HUMIDITY)[number];
export const FRAGRANCE_STATUS = ['owned', 'considering', 'sold', 'gave_away'] as const;
export type FragranceStatus = (typeof FRAGRANCE_STATUS)[number];
export const STATUS_LABELS: Record<FragranceStatus, string> = {
  owned: 'Owned', considering: 'Considering letting go', sold: 'Sold', gave_away: 'Gave away',
};
export const TIERS = ['favorite', 'cold_favorite', 'near_favorite', 'regular'] as const;
export const TEST_STATUS = ['prediction', 'partial', 'tested'] as const;
export type TestStatus = (typeof TEST_STATUS)[number];
export const TEST_LABELS: Record<TestStatus, string> = {
  prediction: 'Prediction', partial: 'Skin-tested, partial', tested: 'Tested by me',
};
export const SOURCES = ['seed', 'generated', 'manual', 'imported'] as const;
export const WISH_STATUS = ['candidate', 'sample_first', 'not_priority', 'bought'] as const;
export type WishStatus = (typeof WISH_STATUS)[number];
export const WISH_LABELS: Record<WishStatus, string> = {
  candidate: 'Candidate', sample_first: 'Sample first', not_priority: 'Not a priority', bought: 'Bought',
};

const score = z.number().min(0).max(10);
const oneToFive = z.number().int().min(1).max(5);
const id = z.string().regex(/^[a-z0-9_-]+$/, 'ids are lowercase letters, digits, _ and -');

export const ProfileSchema = z.object(
  Object.fromEntries(PROFILE_DIMS.map((d) => [d, score])) as Record<ProfileDim, typeof score>,
);
export type Profile = z.infer<typeof ProfileSchema>;

export const TempRangeSchema = z
  .object({ min: z.number(), max: z.number() })
  .refine((r) => r.min < r.max, 'tempRange.min must be below tempRange.max');

export const NotesSchema = z.object({
  top: z.array(z.string()),
  heart: z.array(z.string()),
  base: z.array(z.string()),
});

/** Shared "what it smells like" fields, used by owned bottles, wishlist items and references. */
export const ScentProfileSchema = z.object({
  name: z.string().min(1),
  house: z.string().min(1),
  version: z.string().default(''),
  notes: NotesSchema,
  accords: z.array(z.string()).min(1),
  family: z.string().min(1),
  profile: ProfileSchema,
  projection: oneToFive,
  longevity: oneToFive,
  tempRange: TempRangeSchema,
  humidity: z.enum(HUMIDITY),
  occasions: z.array(z.enum(OCCASIONS)).min(1),
  times: z.array(z.enum(TIMES)).min(1),
  /** Plain-language phrases used to compose combo descriptions. */
  openingPhrase: z.string().min(1),
  drydownPhrase: z.string().min(1),
});

export const FragranceSchema = ScentProfileSchema.extend({
  id,
  status: z.enum(FRAGRANCE_STATUS),
  role: z.string().min(1),
  tier: z.enum(TIERS).default('regular'),
  personalNotes: z.string().default(''),
  /** Where the note pyramid came from, e.g. "verified Dec 2026". */
  notesSource: z.string().default(''),
});
export type Fragrance = z.infer<typeof FragranceSchema>;

export const RatingsSchema = z.object({
  overall: z.number().min(1).max(5).optional(),
  opening: z.number().min(1).max(5).optional(),
  drydown: z.number().min(1).max(5).optional(),
  longevity: z.number().min(1).max(5).optional(),
});

export const ComboSchema = z.object({
  id,
  /** Order = application order. 1 = single, 2 = pair, 3 = trio, 4 = quad. */
  fragranceIds: z.array(id).min(1).max(4),
  dominantId: id,
  /** Ratio parts aligned with fragranceIds, e.g. [2, 1, 0.5]. */
  ratio: z.array(z.number().positive()).min(1).max(4),
  /** Generous spray example: fragrance id -> sprays. */
  sprays: z.record(z.string(), z.number().min(0)),
  /** Ratio variants are separate combos that point at their parent combo. */
  parentId: id.nullable().default(null),
  /** Mood label, e.g. "Woody" or "Fruity date night". Empty for combos without variants. */
  variantLabel: z.string().default(''),
  application: z.string().min(1),
  /** 1-5. Low cohesion (1-2) ranks lower but is never filtered out. */
  cohesion: oneToFive,
  /** One line: why it works, or why it was left out. */
  cohesionReason: z.string().min(1),
  /** "exclude" = I removed it from recommendations by hand. ("include" is kept for old backups.) */
  override: z.enum(['include', 'exclude']).nullable().default(null),
  opening: z.string().min(1),
  drydown: z.string().min(1),
  tempRange: TempRangeSchema,
  humidity: z.enum(HUMIDITY),
  seasons: z.array(z.enum(SEASONS)).min(1),
  occasions: z.array(z.enum(OCCASIONS)).min(1),
  settings: z.array(z.enum(SETTINGS)).min(1),
  times: z.array(z.enum(TIMES)).min(1),
  projection: oneToFive,
  sweetness: score,
  risks: z.array(z.string()).default([]),
  testStatus: z.enum(TEST_STATUS),
  ratings: RatingsSchema.default({}),
  source: z.enum(SOURCES),
  notes: z.string().default(''),
}).superRefine((c, ctx) => {
  if (c.ratio.length !== c.fragranceIds.length)
    ctx.addIssue({ code: 'custom', message: `${c.id}: ratio length must match fragranceIds` });
  if (!c.fragranceIds.includes(c.dominantId))
    ctx.addIssue({ code: 'custom', message: `${c.id}: dominantId must be one of fragranceIds` });
  if (new Set(c.fragranceIds).size !== c.fragranceIds.length)
    ctx.addIssue({ code: 'custom', message: `${c.id}: duplicate fragrance in combo` });
  for (const f of c.fragranceIds)
    if (!(f in c.sprays)) ctx.addIssue({ code: 'custom', message: `${c.id}: sprays missing ${f}` });
});
export type Combo = z.infer<typeof ComboSchema>;

export const WishlistItemSchema = ScentProfileSchema.extend({
  id,
  status: z.enum(WISH_STATUS),
  userNotes: z.string().default(''),
  /** Owned bottle ids widely described as close alternatives (dupes) of this item. */
  alternativeTo: z.array(z.string()).default([]),
});
export type WishlistItem = z.infer<typeof WishlistItemSchema>;

export const ReferenceSchema = ScentProfileSchema.extend({ id, why: z.string() });
export type Reference = z.infer<typeof ReferenceSchema>;

export const LocationSchema = z.object({
  id: z.string(),
  name: z.string(),
  region: z.string().default(''),
  country: z.string().default(''),
  lat: z.number(),
  lon: z.number(),
  order: z.number(),
});
export type Location = z.infer<typeof LocationSchema>;

export const WeatherSnapshotSchema = z.object({
  tempF: z.number(),
  feelsF: z.number(),
  humidity: z.number(),
  precipIn: z.number(),
  precipProb: z.number().optional(),
  windMph: z.number(),
  location: z.string().default(''),
});
export type WeatherSnapshot = z.infer<typeof WeatherSnapshotSchema>;

export const WearLogSchema = z.object({
  id: z.string(),
  date: z.string(), // ISO timestamp
  comboId: z.string().nullable(),
  fragranceIds: z.array(z.string()).min(1),
  sprays: z.record(z.string(), z.number().min(0)),
  weather: WeatherSnapshotSchema.nullable(),
  occasion: z.enum(OCCASIONS).nullable(),
  testLevel: z.enum(['partial', 'full']).default('full'),
  ratings: z.object({
    opening: oneToFive.optional(),
    drydown: oneToFive.optional(),
    longevity: oneToFive.optional(),
  }).default({}),
  compliments: z.boolean().nullable().default(null),
  notes: z.string().default(''),
});
export type WearLog = z.infer<typeof WearLogSchema>;

export const SeedSchema = z.object({
  version: z.number().int(),
  fragrances: z.array(FragranceSchema),
  combos: z.array(ComboSchema),
  wishlist: z.array(WishlistItemSchema),
  references: z.array(ReferenceSchema),
  locations: z.array(LocationSchema),
});
export type Seed = z.infer<typeof SeedSchema>;

/** A low-cohesion pair/trio in compact form; the app fills in the rest from the profiles. */
export const LowCohesionEntrySchema = z.object({
  fragranceIds: z.array(id).min(2).max(4),
  cohesion: z.number().int().min(1).max(2),
  cohesionReason: z.string().min(1),
});

/** What a "Copy prompt for Claude" reply must look like. */
export const ClaudeImportSchema = z.object({
  fragrance: FragranceSchema.optional(),
  wishlistItem: WishlistItemSchema.optional(),
  combos: z.array(ComboSchema).default([]),
  lowCohesion: z.array(LowCohesionEntrySchema).default([]),
}).refine((v) => v.fragrance || v.wishlistItem, 'Reply must include "fragrance" or "wishlistItem"');
export type ClaudeImport = z.infer<typeof ClaudeImportSchema>;

/**
 * Single source of truth for whether a combo may be recommended.
 * Nothing is excluded for low cohesion; only my own "exclude" override removes a combo.
 * (Bottles I no longer own are filtered separately by the engine.)
 */
export function isRecommendable(c: Pick<Combo, 'cohesion' | 'override'>): boolean {
  return c.override !== 'exclude';
}
export const isLowCohesion = (c: Pick<Combo, 'cohesion'>) => c.cohesion < 3;
export function comboKind(c: Pick<Combo, 'fragranceIds'>): 'single' | 'pair' | 'trio' | 'quad' {
  return (['single', 'pair', 'trio', 'quad'] as const)[c.fragranceIds.length - 1];
}
