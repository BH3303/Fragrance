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

/** Section 7 real history and the hand-specified section 8 trios. */
export const curatedTrios: Curated[] = [
  {
    ids: ['hero', 'hawas', 'myslf'], ratio: [6, 3, 1], sprays: [6, 3, 1], cohesion: 4, testStatus: 'partial',
    reason: 'Forearm-tested: Hero + Hawas with a touch of MYSLF; lovely opening, MYSLF steers the drydown.',
    opening: 'Juicy apple and plum over peppery cedar, with a creamy orange-blossom softness; really well done.',
    drydown: 'Still good hours later, but it turns mostly into MYSLF: creamy vanilla-floral woods.',
    risks: ['MYSLF dominates the drydown.'],
    application: 'Hero first on neck and chest, Hawas on the sides of the neck and wrists, MYSLF last and lower on the body (chest or stomach).',
    occasions: ['dinner', 'date_night', 'going_out'], seasons: ['fall', 'winter', 'spring'],
    tempRange: { min: 38, max: 65 },
    notes: 'Best for cool evenings, dinners and dates.',
  },
  {
    ids: ['hero', 'bdc', 'evoke'], ratio: [2, 1, 1], cohesion: 4,
    reason: 'Hero is the backbone; BDC adds citrus lift and Evoke a clean iris finish. Tailored and versatile.',
    opening: 'Grapefruit, neroli and pepper over dry cedar; crisp and clean.',
    drydown: 'Warm cedar and sandalwood with a soft iris powder; polished, like a good jacket.',
    risks: ['Too much Evoke gets powdery.'],
    occasions: ['class', 'work', 'interview', 'church', 'dinner'], seasons: ['spring', 'fall'],
  },
  {
    ids: ['hero', 'rochas', 'naxos'], ratio: [2, 1, 0.5], cohesion: 4,
    reason: 'Hero\'s cedar holds coffee and honey-tobacco together; Naxos stays an accent.',
    opening: 'Lavender and cappuccino with a drizzle of honey over peppery cedar.',
    drydown: 'Cedar, coffee-vanilla and tobacco; warm and cozy without going pure dessert.',
    risks: ['Naxos above an accent makes it syrupy.'],
    occasions: ['dinner', 'date_night', 'going_out', 'home'], seasons: ['winter', 'fall'],
    tempRange: { min: 15, max: 48 },
  },
  {
    ids: ['bubblebath', 'infini', 'evoke'], ratio: [1, 1, 0.5], cohesion: 3,
    reason: 'Post-shower clean, but the three overlap a lot; Bubble Bath + Evoke alone may do the same job.',
    opening: 'Warm bath foam with airy watery freshness and a hint of neroli.',
    drydown: 'Creamy white musk with a light iris powder; very close to skin.',
    risks: ['Overlapping profiles; Bubble Bath + Evoke alone may be better.', 'Low projection; fades into a skin scent.'],
    occasions: ['home', 'class', 'work', 'church'],
  },
  {
    ids: ['bdc', 'taif', 'supremacy'], ratio: [2, 1, 0.5], cohesion: 4,
    reason: 'BDC backbone with Taif\'s ginger and a touch of Supremacy fruit; sunny daytime freshness.',
    opening: 'Grapefruit, ginger and a little pineapple; zesty and bright.',
    drydown: 'Sandalwood and musky woods with a soft floral musk.',
    risks: ['Supremacy should stay an accent.'],
    occasions: ['class', 'work', 'game_day', 'travel'], seasons: ['spring', 'summer'],
  },
  {
    ids: ['rochas', 'myslf', 'infini'], ratio: [2, 1, 0.5], cohesion: 4,
    reason: 'Coffee and creamy orange blossom, kept airy by Infini; a soft date scent.',
    opening: 'Lavender and cappuccino with orange blossom and a clean airy lift.',
    drydown: 'Creamy coffee-vanilla with orange blossom on soft musk.',
    risks: ['MYSLF may take over the drydown.'],
    occasions: ['date_night', 'dinner'], seasons: ['fall', 'winter'], tempRange: { min: 30, max: 60 },
  },
  {
    ids: ['hero', 'dynasty', 'naxos'], ratio: [2, 1, 0.5], cohesion: 4,
    reason: 'Woods, tea and a honey-tobacco accent: honeyed black tea by a wood fire.',
    opening: 'Black tea and lemon with honey over peppery cedar.',
    drydown: 'Cedar, tea leaves and a faint tobacco-vanilla.',
    occasions: ['home', 'class', 'dinner', 'travel'], seasons: ['winter', 'fall'], tempRange: { min: 20, max: 52 },
  },
];

/** Hand-written ratio variants for pairs from section 7. */
export const pairVariants: Record<string, Curated['variants']> = {
  'hero+hawas': [
    { label: 'Fruity date night', ratio: [1, 2], sprays: [3, 6],
      opening: 'Hawas leads: juicy apple and plum, warm and sweet, with cedar underneath.',
      drydown: 'Sweet fruity amber over soft cedar.', occasions: ['date_night', 'going_out', 'dinner'] },
    { label: 'Balanced', ratio: [1, 1], sprays: [5, 5],
      opening: 'Apple and plum on equal footing with peppery cedar.',
      drydown: 'Warm woods with a noticeable sweet amber-fruit glow.' },
  ],
};
export const pairOverrides: Record<string, Partial<Curated>> = {
  'hero+hawas': { sprays: [4, 2], testStatus: 'tested', ratings: { overall: 5 }, tempRange: { min: 45, max: 68 },
    notes: 'Tested and loved. Great in cool, rainy weather around 50-65°F.' },
};
/** The parent label for hand-variant pairs. */
export const parentLabels: Record<string, string> = { 'hero+hawas': 'Woody' };

/** Curated four-fragrance blends. Each lists what it does that its trios/pairs don't. */
export const quads: Curated[] = [
  {
    ids: ['hero', 'hawas', 'myslf', 'infini'], ratio: [3, 1.5, 0.5, 1], cohesion: 4,
    reason: 'Fixes the tested trio\'s known flaw: Infini keeps MYSLF from taking over the drydown and keeps it airy.',
    opening: 'Apple and plum over peppery cedar, with a creamy floral softness and clean air around it.',
    drydown: 'Warm cedar and sweet amber on white musk; MYSLF stays a whisper instead of the headline.',
    application: 'Hero on neck and chest, Hawas on the sides of the neck, Infini on the shirt collar, MYSLF one spray low on the stomach.',
    occasions: ['dinner', 'date_night', 'going_out'], tempRange: { min: 40, max: 68 },
  },
  {
    ids: ['polo67', 'taif', 'supremacy', 'infini'], ratio: [2, 1.5, 0.5, 1], cohesion: 4,
    reason: 'Pear, ginger, fruity woods and airy musk approximate the Blue Talisman / Icarus idea with bottles you own; no trio gets all four parts.',
    opening: 'Crisp pear and ginger with grapefruit and a hint of pineapple.',
    drydown: 'Clean musky woods with a soft floral musk.',
    occasions: ['class', 'game_day', 'travel', 'gym_errands', 'work'],
  },
  {
    ids: ['hero', 'rochas', 'myslf', 'infini'], ratio: [2, 1, 0.5, 0.5], cohesion: 4,
    reason: 'Gives the Rochas + MYSLF + Infini date trio a woody spine, so it holds up outdoors in the cold.',
    opening: 'Cedar and pepper with cappuccino, lavender and a creamy floral edge.',
    drydown: 'Woody coffee-vanilla with orange blossom on a clean musk.',
    occasions: ['date_night', 'dinner', 'going_out'], tempRange: { min: 25, max: 58 },
  },
  {
    ids: ['hero', 'bdc', 'evoke', 'dynasty'], ratio: [2, 1, 1, 0.5], cohesion: 4,
    reason: 'Tea dries and quiets the Hero + BDC + Evoke trio; more understated than any of its trios.',
    opening: 'Grapefruit, neroli and black tea over cedar.',
    drydown: 'Cedar and sandalwood with tea leaves and soft iris.',
    occasions: ['work', 'interview', 'class', 'church'],
  },
  {
    ids: ['bdc', 'sculpture', 'evoke', 'infini'], ratio: [2, 1, 1, 0.5], cohesion: 4,
    reason: 'Built for hot humid all-day wear: citrus, light cream, clean iris and air; none of its trios hold freshness this long.',
    opening: 'Grapefruit, mandarin, lavender and neroli; very clean.',
    drydown: 'Sandalwood, iris and soft vanilla musk.',
    occasions: ['class', 'work', 'travel', 'dinner'], tempRange: { min: 62, max: 95 },
  },
  {
    ids: ['hawas', 'evoke', 'infini', 'bdc'], ratio: [2, 1, 0.5, 0.5], cohesion: 4,
    reason: 'A humid-weather Hawas: Evoke, BDC and Infini dry out the fruit so it survives warm rain.',
    opening: 'Juicy apple with neroli, grapefruit and clean air.',
    drydown: 'Sweet amber with iris and woody musk, lighter than Hawas alone.',
    occasions: ['date_night', 'dinner', 'going_out', 'class'], tempRange: { min: 58, max: 82 },
  },
  {
    ids: ['hero', 'hawas', 'bdc', 'evoke'], ratio: [2, 1, 1, 0.5], cohesion: 4,
    reason: 'A daytime Hero + Hawas: BDC and Evoke freshen it for class or work without losing the fruit-wood core.',
    opening: 'Apple, grapefruit and neroli over peppery cedar.',
    drydown: 'Cedar and sandalwood with a sweet amber glow and a clean iris edge.',
    occasions: ['class', 'work', 'dinner', 'game_day'], tempRange: { min: 45, max: 72 },
  },
  {
    ids: ['bdc', 'evoke', 'infini', 'puresoap'], ratio: [2, 1, 1, 0.5], cohesion: 3,
    reason: 'The cleanest possible office scent: woody spine, iris, air and a hint of bar soap; no pair is this crisp.',
    opening: 'Grapefruit and neroli with a white-soap freshness.',
    drydown: 'Clean iris and soapy musk over sandalwood.',
    risks: ['Low on character for evenings.'],
    occasions: ['work', 'interview', 'class', 'church'],
  },
  {
    ids: ['bubblebath', 'myslf', 'evoke', 'infini'], ratio: [2, 1, 1, 1], cohesion: 3,
    reason: 'A creamy floral skin scent for close-up date nights; the MYSLF cream makes it warmer than the clean trios.',
    opening: 'Warm bath foam with orange blossom and neroli.',
    drydown: 'Creamy musk with vanilla, iris and orange blossom; intimate.',
    risks: ['Low projection by design.', 'MYSLF may take over the drydown.'],
    occasions: ['date_night', 'home', 'dinner'],
  },
  {
    ids: ['hero', 'myslf', 'dynasty', 'infini'], ratio: [2, 1, 1, 0.5], cohesion: 3,
    reason: 'Tea and air make Hero + MYSLF quieter and more refined; good for church or a professional dinner.',
    opening: 'Peppery cedar with orange blossom and lemon tea.',
    drydown: 'Creamy woods with tea leaves on white musk.',
    occasions: ['church', 'work', 'dinner'],
  },
  {
    ids: ['bdc', 'hero', 'taif', 'dynasty'], ratio: [2, 1, 1, 0.5], cohesion: 3,
    reason: 'Ginger and tea spice up the BDC + Hero woods for crisp fall days; a fresher autumn blend than any trio here.',
    opening: 'Grapefruit and ginger with black tea and pepper.',
    drydown: 'Warm cedar and sandalwood with tea and floral musk.',
    occasions: ['class', 'work', 'travel', 'game_day'], tempRange: { min: 42, max: 70 },
  },
  {
    ids: ['taif', 'hero', 'sculpture', 'liquidbrun'], ratio: [2, 1, 1, 0.5], cohesion: 3,
    reason: 'Makes the Liquid Brun spice usable at 50-60°F: Taif and Sculpture brighten it while Hero holds structure.',
    opening: 'Ginger, mandarin and lavender with cinnamon underneath.',
    drydown: 'Creamy vanilla amberwood with cedar and a little praline.',
    risks: ['Liquid Brun must stay at one spray or it takes over.'],
    occasions: ['dinner', 'date_night', 'going_out'], tempRange: { min: 40, max: 62 },
  },
  {
    ids: ['myslf', 'sculpture', 'evoke', 'infini'], ratio: [2, 1, 1, 0.5], cohesion: 3,
    reason: 'Orange blossom, neroli and iris as one clean floral; a spring-day MYSLF lighter than its trios.',
    opening: 'Mandarin, orange blossom and neroli, airy and clean.',
    drydown: 'Creamy iris and vanilla musk.',
    occasions: ['date_night', 'dinner', 'church'], tempRange: { min: 55, max: 80 },
  },
  {
    ids: ['hero', 'hawas', 'supremacy', 'taif'], ratio: [2, 1, 0.5, 0.5], cohesion: 3,
    reason: 'A brighter, spicier Hero + Hawas for cool outdoor days; Taif ginger and Supremacy smoke add bite.',
    opening: 'Apple, pineapple and ginger over peppery cedar.',
    drydown: 'Warm woods with sweet amber and a hint of smoke.',
    risks: ['Fruit-on-fruit can feel busy if Supremacy is overdone.'],
    occasions: ['game_day', 'going_out', 'class'], tempRange: { min: 40, max: 66 },
  },
  {
    ids: ['hero', 'taif', 'dynasty', 'infini'], ratio: [2, 1, 1, 0.5], cohesion: 3,
    reason: 'A clean spiced-tea wood that lasts all day without getting heavy; none of its trios balance warmth and air like this.',
    opening: 'Ginger and lemon tea over cedar, with an airy lift.',
    drydown: 'Cedar and floral musk with tea leaves.',
    occasions: ['class', 'work', 'travel'], tempRange: { min: 45, max: 75 },
  },
  {
    ids: ['evoke', 'bubblebath', 'sculpture', 'infini'], ratio: [2, 1, 1, 0.5], cohesion: 3,
    reason: 'Evoke-led clean with Sculpture\'s citrus-lavender giving it a brighter start than Bubble Bath + Evoke alone.',
    opening: 'Neroli, mandarin and lavender over warm foam.',
    drydown: 'Creamy iris musk with a soft vanilla.',
    occasions: ['class', 'work', 'church', 'date_night'], tempRange: { min: 55, max: 88 },
  },
  {
    ids: ['dynasty', 'taif', 'evoke', 'infini'], ratio: [2, 1, 1, 0.5], cohesion: 3,
    reason: 'Tea-led, with ginger, iris and air: a summer-friendly tea scent none of its trios quite reach.',
    opening: 'Lemon tea with ginger and neroli.',
    drydown: 'Tea, iris and floral musk.',
    occasions: ['class', 'work', 'travel', 'church'], tempRange: { min: 55, max: 88 },
  },
];
