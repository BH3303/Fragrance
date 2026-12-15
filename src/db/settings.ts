import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import type { Inputs } from '../engine/types';
import { ENGINE } from '../engine/config';

export interface AppSettings {
  selectedLocationId: string | null;
  lastBackupAt: string | null;
  firstRunAt: string | null;
  recencyDays: number;
  theme: 'system' | 'light' | 'dark';
  lastInputs: Partial<Inputs> | null;
  seedVersion: number | null;
}

export const DEFAULT_SETTINGS: AppSettings = {
  selectedLocationId: null, lastBackupAt: null, firstRunAt: null, recencyDays: ENGINE.recencyDays,
  theme: 'system', lastInputs: null, seedVersion: null,
};

export async function getSettings(): Promise<AppSettings> {
  const rows = await db.settings.toArray();
  return { ...DEFAULT_SETTINGS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) } as AppSettings;
}
export async function setSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
  await db.settings.put({ key, value });
}
export function useSettings(): AppSettings | undefined {
  return useLiveQuery(getSettings, []);
}
