import type { Occasion, Season, TestStatus } from '../../src/data/schema';

export interface Curated {
  ids: string[];          // application order, dominant first
  ratio: number[];
  sprays?: number[];      // explicit generous example, aligned with ids
  cohesion: number;
  reason: string;
  opening: string;
  drydown: string;
  risks?: string[];
  application?: string;
  occasions?: Occasion[];
  seasons?: Season[];
  tempRange?: { min: number; max: number };
  testStatus?: TestStatus;
  ratings?: { overall?: number; opening?: number; drydown?: number };
  notes?: string;
  /** Hand-written ratio variants; others get generated. */
  variants?: { label: string; ratio: number[]; sprays?: number[]; opening?: string; drydown?: string; occasions?: Occasion[]; tempRange?: { min: number; max: number }; notes?: string }[];
}

/** Section 7 real history and the hand-specified section 8 trios (texts rewritten for the verified notes). */
export const curatedTrios: Curated[] = [
  {
    ids: ['hero', 'hawas', 'myslf'], ratio: [6, 3, 1], sprays: [6, 3, 1], cohesion: 4, testStatus: 'partial',
    reason: 'Forearm-tested: Hero + Hawas with a touch of MYSLF; lovely opening, MYSLF steers the drydown.',
    opening: 'Pear, saffron and pink pepper over smoky cedar, with black pepper and orange blossom from MYSLF; really well done.',
    drydown: 'Still good hours later, but it turns mostly into MYSLF: heavy bourbon vanilla and amber with orange blossom.',
    risks: ['MYSLF dominates the drydown.'],
    application: 'Hero first on neck and chest, Hawas on the sides of the neck and wrists, MYSLF last and lower on the body (chest or stomach).',
    occasions: ['dinner', 'date_night', 'going_out'], seasons: ['fall', 'winter', 'spring'],
    tempRange: { min: 38, max: 65 },
    notes: 'Best for cool evenings, dinners and dates.',
  },
  {
    ids: ['hero', 'bdc', 'evoke'], ratio: [2, 1, 1], cohesion: 4,
    reason: 'Hero is the backbone; BDC adds citrus and ambery sandalwood, Evoke a clean iris finish. All three share cedar.',
    opening: 'Citrus and neroli with pepper over smoky cedar; crisp and clean.',
    drydown: 'Dry cedar and creamy sandalwood with soft iris powder turning slightly soapy.',
    risks: ['Too much Evoke gets powdery.'],
    occasions: ['class', 'work', 'interview', 'church', 'dinner'], seasons: ['spring', 'fall'],
  },
  {
    ids: ['hero', 'rochas', 'naxos'], ratio: [2, 1, 0.5], cohesion: 4,
    reason: 'Hero\'s dry cedar holds milky coffee and honey-tobacco together; Naxos stays an accent.',
    opening: 'Lavender and soft cappuccino with a drizzle of honey over smoky cedar.',
    drydown: 'Cedar, vanilla-amber and tobacco leaf; cozy without going pure dessert.',
    risks: ['Naxos above an accent makes it syrupy.'],
    occasions: ['dinner', 'date_night', 'going_out', 'home'], seasons: ['winter', 'fall'],
    tempRange: { min: 15, max: 48 },
  },
  {
    ids: ['bubblebath', 'infini', 'evoke'], ratio: [1, 1, 0.5], cohesion: 3,
    reason: 'Post-shower clean, but the three overlap a lot; Bubble Bath + Evoke alone may do the same job.',
    opening: 'Warm bath foam with soft watery citrus and a hint of neroli.',
    drydown: 'Creamy white musk and coconut milk with a light iris powder; close to skin.',
    risks: ['Overlapping profiles; Bubble Bath + Evoke alone may be better.', 'Low projection; fades into a skin scent.'],
    occasions: ['home', 'class', 'work', 'church'],
  },
  {
    ids: ['bdc', 'taif', 'supremacy'], ratio: [2, 1, 0.5], cohesion: 4,
    reason: 'BDC backbone with Taif\'s ginger and rose and a touch of Supremacy pineapple; sunny daytime freshness.',
    opening: 'Citrus, ginger and a little pineapple; zesty and bright.',
    drydown: 'Sandalwood and mossy musk with a soft creamy rose.',
    risks: ['Supremacy should stay an accent.'],
    occasions: ['class', 'work', 'game_day', 'travel'], seasons: ['spring', 'summer'],
  },
  {
    ids: ['rochas', 'myslf', 'infini'], ratio: [2, 1, 0.5], cohesion: 4,
    reason: 'Milky coffee and orange-blossom vanilla, kept soft by Infini\'s musk; vanilla in all three bases.',
    opening: 'Lavender and cappuccino with black pepper, orange blossom and a clean lift.',
    drydown: 'Vanilla-amber and coffee-milk on a creamy musk, with orange blossom; MYSLF\'s heavier base will dominate the drydown.',
    risks: ['MYSLF will take over the drydown.'],
    occasions: ['date_night', 'dinner'], seasons: ['fall', 'winter'], tempRange: { min: 30, max: 60 },
  },
  {
    ids: ['hero', 'dynasty', 'naxos'], ratio: [2, 1, 0.5], cohesion: 4,
    reason: 'Dry woods, spiced rooibos and a honey-tobacco accent: honeyed red tea by a wood fire.',
    opening: 'Ginger, nutmeg and rooibos with honey over smoky cedar.',
    drydown: 'Cedar, suede and tea with a faint tobacco-vanilla.',
    occasions: ['home', 'class', 'dinner', 'travel'], seasons: ['winter', 'fall'], tempRange: { min: 20, max: 52 },
  },
];

/** Hand-written ratio variants for pairs from section 7. */
export const pairVariants: Record<string, Curated['variants']> = {
  'hero+hawas': [
    { label: 'Fruity date night', ratio: [1, 2], sprays: [3, 6],
      opening: 'Hawas leads: juicy pear, saffron and pink pepper, warm and sweet, with smoky cedar underneath.',
      drydown: 'Amber woods, rose and musk over dry cedar.', occasions: ['date_night', 'going_out', 'dinner'] },
    { label: 'Balanced', ratio: [1, 1], sprays: [5, 5],
      opening: 'Pear and saffron on equal footing with smoky cedar.',
      drydown: 'Dry cedar with a noticeable amber, rose and musk glow.' },
  ],
};
export const pairOverrides: Record<string, Partial<Curated>> = {
  'hero+hawas': { sprays: [4, 2], testStatus: 'tested', ratings: { overall: 5 }, tempRange: { min: 45, max: 68 },
    opening: 'Pear, saffron and pink pepper over smoky, dry cedar; fruity but grounded.',
    drydown: 'Dry balsamic cedar with warm amber, rose and musk.',
    notes: 'Tested and loved. Great in cool, rainy weather around 50-65°F.' },
  'bdc+liquidbrun': { testStatus: 'tested', notes: 'You\'ve worn this before (rating not recorded). Liquid Brun is gone now, so it\'s kept as history.' },
};
/** The parent label for hand-variant pairs. */
export const parentLabels: Record<string, string> = { 'hero+hawas': 'Woody' };

/**
 * Curated four-fragrance blends. Each says what it does that its trios/pairs don't.
 * Removed in the verified-notes update: MYSLF + Sculpture + Evoke + Infini and Taif + Hero + Sculpture + Liquid Brun
 * (three orange-blossom scents each, which go flat and soapy-sweet).
 */
export const quads: Curated[] = [
  {
    ids: ['hero', 'hawas', 'myslf', 'infini'], ratio: [3, 1.5, 0.5, 1], cohesion: 4,
    reason: 'The tested trio with Infini\'s creamy musk added: the drydown is softer and airier than the trio\'s, though MYSLF still steers it.',
    opening: 'Pear and saffron over smoky cedar, with orange blossom and a soft watery freshness.',
    drydown: 'Dry cedar and amber on a creamy musk; expect MYSLF\'s vanilla to steer it late, as in your forearm test.',
    application: 'Hero on neck and chest, Hawas on the sides of the neck, Infini on neck and collar, MYSLF one spray low on the stomach.',
    occasions: ['dinner', 'date_night', 'going_out'], tempRange: { min: 40, max: 68 },
  },
  {
    ids: ['taif', 'hawas', 'infini', 'polo67'], ratio: [2, 1, 1, 0.5], cohesion: 4,
    reason: 'Pear (Hawas), ginger and orange blossom (Taif), musk (Infini) and bergamot (Polo): the Icarus / Blue Talisman idea from bottles you own.',
    opening: 'Ginger and lemon with juicy pear, orange blossom and a watery bergamot lift.',
    drydown: 'Creamy rose-vanilla musk over amberwood and a little vetiver.',
    occasions: ['class', 'dinner', 'date_night', 'travel', 'work'], tempRange: { min: 50, max: 82 },
  },
  {
    ids: ['polo67', 'taif', 'supremacy', 'infini'], ratio: [2, 1.5, 0.5, 1], cohesion: 4,
    reason: 'Pineapple (Polo, Supremacy), ginger and creamy musk: a fresh, sunny Aventus-ish blend no trio here gets all of.',
    opening: 'Bergamot and pineapple with ginger and a watery freshness.',
    drydown: 'Clean vetiver and mossy musk with soft creamy rose.',
    occasions: ['class', 'game_day', 'travel', 'gym_errands', 'work'],
  },
  {
    ids: ['hero', 'rochas', 'myslf', 'infini'], ratio: [2, 1, 0.5, 0.5], cohesion: 4,
    reason: 'Gives the Rochas + MYSLF + Infini date trio a dry woody spine, so it holds up outdoors in the cold.',
    opening: 'Smoky cedar with lavender, soft cappuccino and a peppery orange-blossom edge.',
    drydown: 'Woody vanilla-amber and coffee-milk on a creamy musk.',
    occasions: ['date_night', 'dinner', 'going_out'], tempRange: { min: 25, max: 58 },
  },
  {
    ids: ['hero', 'bdc', 'evoke', 'dynasty'], ratio: [2, 1, 1, 0.5], cohesion: 4,
    reason: 'Tea dries and quiets the Hero + BDC + Evoke trio; more understated than any of its trios.',
    opening: 'Citrus, neroli and ginger-rooibos over smoky cedar.',
    drydown: 'Cedar and sandalwood with suede, tea and soft iris.',
    occasions: ['work', 'interview', 'class', 'church'],
  },
  {
    ids: ['bdc', 'sculpture', 'evoke', 'infini'], ratio: [2, 1, 1, 0.5], cohesion: 4,
    reason: 'Built for hot humid all-day wear: citrus, light cream, clean iris and musk.',
    opening: 'Citrus, lemon, mandarin and neroli; very clean.',
    drydown: 'Sandalwood, iris and a soft creamy musk.',
    occasions: ['class', 'work', 'travel', 'dinner'], tempRange: { min: 62, max: 95 },
  },
  {
    ids: ['hawas', 'evoke', 'infini', 'bdc'], ratio: [2, 1, 0.5, 0.5], cohesion: 4,
    reason: 'A humid-weather Hawas: Evoke, BDC and Infini dry out the sweetness so it survives warm rain.',
    opening: 'Pear and saffron with neroli, citrus and a soft watery freshness.',
    drydown: 'Amber woods with iris and creamy musk, lighter than Hawas alone.',
    occasions: ['date_night', 'dinner', 'going_out', 'class'], tempRange: { min: 58, max: 82 },
  },
  {
    ids: ['hero', 'hawas', 'bdc', 'evoke'], ratio: [2, 1, 1, 0.5], cohesion: 4,
    reason: 'A daytime Hero + Hawas: BDC and Evoke freshen it for class or work without losing the fruit-wood core.',
    opening: 'Pear, citrus and neroli over smoky cedar.',
    drydown: 'Dry cedar and sandalwood with an amber glow and a clean iris edge.',
    occasions: ['class', 'work', 'dinner', 'game_day'], tempRange: { min: 45, max: 72 },
  },
  {
    ids: ['bdc', 'evoke', 'infini', 'puresoap'], ratio: [2, 1, 1, 0.5], cohesion: 3,
    reason: 'The cleanest office scent: woody spine, iris, musk and a hint of bar soap; no pair is this crisp.',
    opening: 'Citrus and neroli with a white-soap freshness.',
    drydown: 'Clean iris and soapy musk over sandalwood.',
    risks: ['Low on character for evenings.'],
    occasions: ['work', 'interview', 'class', 'church'],
  },
  {
    ids: ['bubblebath', 'myslf', 'evoke', 'infini'], ratio: [2, 1, 1, 1], cohesion: 3,
    reason: 'A creamy floral skin scent for close-up date nights; MYSLF makes it warmer than the clean trios.',
    opening: 'Warm bath foam with black pepper, orange blossom and neroli.',
    drydown: 'Creamy musk and coconut milk with vanilla, iris and orange blossom; intimate.',
    risks: ['Low projection by design.'],
    occasions: ['date_night', 'home', 'dinner'],
  },
  {
    ids: ['hero', 'myslf', 'dynasty', 'infini'], ratio: [2, 1, 1, 0.5], cohesion: 3,
    reason: 'Tea and musk make Hero + MYSLF quieter and more refined; good for church or a professional dinner.',
    opening: 'Smoky cedar with black pepper, orange blossom and ginger-rooibos.',
    drydown: 'Dry cedar and suede with vanilla on a creamy musk.',
    occasions: ['church', 'work', 'dinner'],
  },
  {
    ids: ['bdc', 'hero', 'taif', 'dynasty'], ratio: [2, 1, 1, 0.5], cohesion: 3,
    reason: 'Ginger and tea spice up the BDC + Hero woods for crisp fall days.',
    opening: 'Citrus and ginger with rooibos over smoky cedar.',
    drydown: 'Dry cedar and sandalwood with suede, tea and creamy rose.',
    occasions: ['class', 'work', 'travel', 'game_day'], tempRange: { min: 42, max: 70 },
  },
  {
    ids: ['hero', 'hawas', 'supremacy', 'taif'], ratio: [2, 1, 0.5, 0.5], cohesion: 3,
    reason: 'A brighter, spicier Hero + Hawas for cool outdoor days; Taif ginger and Supremacy birch smoke add bite.',
    opening: 'Pear, saffron, pineapple and ginger over smoky cedar.',
    drydown: 'Dry woods with amber, rose and mossy musk.',
    risks: ['Fruit-on-fruit can feel busy if Supremacy is overdone.'],
    occasions: ['game_day', 'going_out', 'class'], tempRange: { min: 40, max: 66 },
  },
  {
    ids: ['hero', 'taif', 'dynasty', 'infini'], ratio: [2, 1, 1, 0.5], cohesion: 3,
    reason: 'A clean spiced-tea wood that lasts all day without getting heavy; none of its trios balance warmth and softness like this.',
    opening: 'Ginger, lemon and rooibos over smoky cedar.',
    drydown: 'Cedar and suede with creamy rose musk.',
    occasions: ['class', 'work', 'travel'], tempRange: { min: 45, max: 75 },
  },
  {
    ids: ['evoke', 'bubblebath', 'sculpture', 'infini'], ratio: [2, 1, 1, 0.5], cohesion: 3,
    reason: 'Evoke-led clean with Sculpture\'s lemon and mandarin giving it a brighter start than Bubble Bath + Evoke alone.',
    opening: 'Neroli, lemon and mandarin over warm foam.',
    drydown: 'Creamy iris musk with a soft tonka-amber.',
    occasions: ['class', 'work', 'church', 'date_night'], tempRange: { min: 55, max: 88 },
  },
  {
    ids: ['dynasty', 'taif', 'evoke', 'infini'], ratio: [2, 1, 1, 0.5], cohesion: 3,
    reason: 'Tea-led, with ginger, iris and musk: a summer-friendly spiced tea none of its trios quite reach.',
    opening: 'Ginger and nutmeg over rooibos, with neroli.',
    drydown: 'Suede and tea, iris and rose musk on cedar.',
    occasions: ['class', 'work', 'travel', 'church'], tempRange: { min: 55, max: 88 },
  },
  // ---- new in the verified-notes update: lighter, BDC-free options built on the corrected notes ----
  {
    ids: ['hero', 'evoke', 'dynasty', 'infini'], ratio: [2, 1, 1, 0.5], cohesion: 4,
    reason: 'A quiet office wood: Hero, Evoke and Dynasty all sit on cedar, with iris powder, suede and a musk cushion. An alternative to the BDC office quad.',
    opening: 'Smoky cedar with neroli, pepper and ginger-rooibos.',
    drydown: 'Dry cedar with suede, soft iris turning soapy, and creamy musk.',
    occasions: ['work', 'interview', 'class', 'church'], tempRange: { min: 40, max: 75 },
  },
  {
    ids: ['hero', 'hawas', 'dynasty', 'evoke'], ratio: [2, 1, 0.5, 0.5], cohesion: 3,
    reason: 'A daytime Hero + Hawas without BDC: Dynasty\'s ginger-bergamot and Evoke\'s neroli-iris lift the fruit-wood core.',
    opening: 'Pear, saffron and ginger over smoky cedar, with a neroli edge.',
    drydown: 'Dry cedar with amber, suede and a clean iris finish.',
    occasions: ['class', 'work', 'dinner', 'game_day'], tempRange: { min: 42, max: 70 },
  },
  {
    ids: ['hawas', 'evoke', 'infini', 'polo67'], ratio: [2, 1, 0.5, 0.5], cohesion: 3,
    reason: 'A humid-weather Hawas without BDC: Polo\'s bergamot and aquatic notes replace BDC\'s citrus.',
    opening: 'Pear and saffron with neroli, bergamot and a watery freshness.',
    drydown: 'Amber woods with iris, creamy musk and a little vetiver.',
    occasions: ['date_night', 'dinner', 'class'], tempRange: { min: 58, max: 82 },
  },
  {
    ids: ['evoke', 'sculpture', 'infini', 'polo67'], ratio: [2, 1, 1, 0.5], cohesion: 3,
    reason: 'Hot, humid all-day clean without BDC: iris, citrus-floral cream, musk and an aquatic lift.',
    opening: 'Neroli, lemon and bergamot with a watery freshness.',
    drydown: 'Iris and creamy musk over cedar and vetiver.',
    occasions: ['class', 'work', 'travel', 'dinner'], tempRange: { min: 62, max: 95 },
  },
  {
    ids: ['hero', 'dynasty', 'taif', 'evoke'], ratio: [2, 1, 1, 0.5], cohesion: 3,
    reason: 'A fall class blend without BDC: ginger in both Dynasty and Taif, iris tidying the finish.',
    opening: 'Ginger, nutmeg and lemon over smoky cedar.',
    drydown: 'Cedar and suede with creamy rose and soft iris.',
    occasions: ['class', 'work', 'travel', 'game_day'], tempRange: { min: 40, max: 70 },
  },
  {
    ids: ['hero', 'rochas', 'naxos', 'infini'], ratio: [2, 1, 0.5, 1], cohesion: 3,
    reason: 'The cold-weather Hero + Rochas + Naxos trio softened by a musk cloud, for heated rooms where the trio is too much.',
    opening: 'Lavender, soft cappuccino and honey over smoky cedar.',
    drydown: 'Cedar and vanilla-tobacco on a creamy musk.',
    occasions: ['dinner', 'date_night', 'home'], tempRange: { min: 20, max: 52 },
  },
];
