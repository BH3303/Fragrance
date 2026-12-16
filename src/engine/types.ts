import type { Combo, Duration, Occasion, Setting, TimeOfDay } from '../data/schema';

export type Mode = 'single' | 'layering' | 'surprise';

export interface Conditions {
  tempF: number;
  /** Feels-like averaged over the time window I'll be out. */
  feelsF: number;
  humidity: number;      // %
  precipIn: number;      // total over window
  precipProb: number;    // max % over window
  windMph: number;       // average over window
}

export interface Inputs {
  occasion: Occasion;
  setting: Setting;
  time: TimeOfDay;
  duration: Duration;
  projection: 1 | 2 | 3 | 4;
  mode: Mode;
}

export interface Factor {
  key: string;
  raw: number;
  weighted: number;
  /** Plain sentence used in the "why" text when this factor is a top positive contributor. */
  text?: string;
}

export interface Recommendation {
  combo: Combo;
  score: number;
  factors: Factor[];
  why: string;
  /** Sprays adjusted for today's temperature. */
  sprays: Record<string, number>;
  risks: string[];
}
