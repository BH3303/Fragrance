import type { Duration, Location, TimeOfDay, WeatherSnapshot } from '../data/schema';
import type { Conditions } from '../engine/types';

const FORECAST = 'https://api.open-meteo.com/v1/forecast';
const GEOCODE = 'https://geocoding-api.open-meteo.com/v1/search';

export interface Forecast {
  fetchedAt: string;
  utcOffsetSeconds: number;
  current: { time: string; tempF: number; feelsF: number; humidity: number; precipIn: number; windMph: number; code: number };
  hourly: { time: string[]; tempF: number[]; feelsF: number[]; humidity: number[]; precipProb: number[]; precipIn: number[]; windMph: number[] };
}

export async function fetchForecast(loc: Pick<Location, 'lat' | 'lon'>, signal?: AbortSignal): Promise<Forecast> {
  const q = new URLSearchParams({
    latitude: String(loc.lat), longitude: String(loc.lon),
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,wind_speed_10m,weather_code',
    hourly: 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,precipitation,wind_speed_10m',
    temperature_unit: 'fahrenheit', wind_speed_unit: 'mph', precipitation_unit: 'inch',
    timezone: 'auto', forecast_days: '3',
  });
  const res = await fetch(`${FORECAST}?${q}`, { signal });
  if (!res.ok) throw new Error(`Weather request failed (${res.status})`);
  const j = await res.json();
  return {
    fetchedAt: new Date().toISOString(),
    utcOffsetSeconds: j.utc_offset_seconds ?? 0,
    current: {
      time: j.current.time, tempF: j.current.temperature_2m, feelsF: j.current.apparent_temperature,
      humidity: j.current.relative_humidity_2m, precipIn: j.current.precipitation, windMph: j.current.wind_speed_10m,
      code: j.current.weather_code,
    },
    hourly: {
      time: j.hourly.time, tempF: j.hourly.temperature_2m, feelsF: j.hourly.apparent_temperature,
      humidity: j.hourly.relative_humidity_2m, precipProb: j.hourly.precipitation_probability ?? [],
      precipIn: j.hourly.precipitation, windMph: j.hourly.wind_speed_10m,
    },
  };
}

export interface GeoResult { id: number; name: string; region: string; country: string; lat: number; lon: number }
export async function searchCity(name: string, signal?: AbortSignal): Promise<GeoResult[]> {
  const q = new URLSearchParams({ name, count: '8', language: 'en', format: 'json' });
  const res = await fetch(`${GEOCODE}?${q}`, { signal });
  if (!res.ok) throw new Error(`Location search failed (${res.status})`);
  const j = await res.json();
  return (j.results ?? []).map((r: Record<string, unknown>) => ({
    id: r.id as number, name: r.name as string, region: (r.admin1 as string) ?? '', country: (r.country as string) ?? '',
    lat: r.latitude as number, lon: r.longitude as number,
  }));
}

export const START_HOUR: Record<TimeOfDay, number> = { morning: 8, afternoon: 12, evening: 17, late_night: 21 };
export const DURATION_HOURS: Record<Duration, number> = { short: 2, few_hours: 4, all_day: 10, unknown: 4 };

/** Local wall-clock time at the location, as a Date whose UTC fields hold local values. */
export function locationNow(f: Pick<Forecast, 'utcOffsetSeconds'>, now = new Date()): Date {
  return new Date(now.getTime() + f.utcOffsetSeconds * 1000);
}
const isoHour = (d: Date) => d.toISOString().slice(0, 13) + ':00';

export function defaultTimeOfDay(hour: number): TimeOfDay {
  if (hour < 11) return 'morning';
  if (hour < 16) return 'afternoon';
  if (hour < 21) return 'evening';
  return 'late_night';
}

export interface WindowResult { conditions: Conditions; label: string; hours: number }

/** Average conditions over the time I'll be out. */
export function windowConditions(f: Forecast, time: TimeOfDay, duration: Duration, now = new Date()): WindowResult {
  const local = locationNow(f, now);
  const len = DURATION_HOURS[duration];
  const start = new Date(local);
  start.setUTCMinutes(0, 0, 0);
  const curHour = local.getUTCHours();
  const blockStart = START_HOUR[time];
  let day = 'Today';
  if (time === 'late_night' && curHour < 5) {
    day = 'Tonight'; // still last night: start now
  } else if (curHour >= blockStart + len) {
    start.setUTCDate(start.getUTCDate() + 1); start.setUTCHours(blockStart); day = 'Tomorrow';
  } else if (curHour < blockStart) {
    start.setUTCHours(blockStart);
  } // else: already inside the window, start now
  const startKey = isoHour(start);
  let i0 = f.hourly.time.indexOf(startKey);
  if (i0 < 0) i0 = Math.max(0, f.hourly.time.findIndex((t) => t >= startKey));
  const idx = Array.from({ length: len }, (_, k) => i0 + k).filter((i) => i < f.hourly.time.length);
  const avg = (xs: number[]) => idx.reduce((a, i) => a + (xs[i] ?? 0), 0) / Math.max(1, idx.length);
  const conditions: Conditions = {
    tempF: avg(f.hourly.tempF), feelsF: avg(f.hourly.feelsF), humidity: avg(f.hourly.humidity),
    precipIn: idx.reduce((a, i) => a + (f.hourly.precipIn[i] ?? 0), 0),
    precipProb: Math.max(0, ...idx.map((i) => f.hourly.precipProb[i] ?? 0)),
    windMph: avg(f.hourly.windMph),
  };
  const fmt = (h: number) => { const hh = ((h % 24) + 24) % 24; return `${hh % 12 || 12} ${hh < 12 ? 'AM' : 'PM'}`; };
  const sh = Number(f.hourly.time[i0]?.slice(11, 13) ?? blockStart);
  return { conditions, label: `${day} ${fmt(sh)}–${fmt(sh + idx.length)}`, hours: idx.length };
}

export function snapshot(f: Forecast, locationName: string): WeatherSnapshot {
  return {
    tempF: Math.round(f.current.tempF), feelsF: Math.round(f.current.feelsF), humidity: Math.round(f.current.humidity),
    precipIn: f.current.precipIn, windMph: Math.round(f.current.windMph), location: locationName,
  };
}

/** WMO weather code to a short phrase. */
export function describeCode(code: number): string {
  if (code === 0) return 'Clear';
  if (code <= 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code <= 48) return 'Fog';
  if (code <= 57) return 'Drizzle';
  if (code <= 67) return 'Rain';
  if (code <= 77) return 'Snow';
  if (code <= 82) return 'Showers';
  if (code <= 86) return 'Snow showers';
  return 'Thunderstorms';
}
