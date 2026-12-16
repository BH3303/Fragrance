import Dexie, { type EntityTable } from 'dexie';
import type { Combo, Fragrance, Location, Reference, WearLog, WishlistItem } from '../data/schema';
import type { Forecast } from '../lib/weather';

export interface SettingRow { key: string; value: unknown }
export interface WeatherRow { locationId: string; forecast: Forecast }

export class AppDB extends Dexie {
  fragrances!: EntityTable<Fragrance, 'id'>;
  combos!: EntityTable<Combo, 'id'>;
  wearLogs!: EntityTable<WearLog, 'id'>;
  locations!: EntityTable<Location, 'id'>;
  wishlist!: EntityTable<WishlistItem, 'id'>;
  references!: EntityTable<Reference, 'id'>;
  settings!: EntityTable<SettingRow, 'key'>;
  weather!: EntityTable<WeatherRow, 'locationId'>;

  constructor(name = 'fragrance-advisor') {
    super(name);
    this.version(1).stores({
      fragrances: 'id, status',
      combos: 'id, parentId, dominantId, cohesion, testStatus, *fragranceIds',
      wearLogs: 'id, date, comboId',
      locations: 'id, order',
      wishlist: 'id, status',
      references: 'id',
      settings: 'key',
      weather: 'locationId',
    });
  }
}

export const db = new AppDB();

/** Tables included in backups, in restore order. */
export const BACKUP_TABLES = ['fragrances', 'combos', 'wearLogs', 'locations', 'wishlist', 'references', 'settings'] as const;
