import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { Combo, Fragrance } from '../data/schema';

export function useFragrances(): Fragrance[] | undefined {
  return useLiveQuery(() => db.fragrances.toArray(), []);
}
export function useCombos(): Combo[] | undefined {
  return useLiveQuery(() => db.combos.toArray(), []);
}
export function useWearLogs() {
  return useLiveQuery(() => db.wearLogs.orderBy('date').reverse().toArray(), []);
}
export function useLocations() {
  return useLiveQuery(() => db.locations.orderBy('order').toArray(), []);
}
export function useWishlist() {
  return useLiveQuery(() => db.wishlist.toArray(), []);
}
export function useReferences() {
  return useLiveQuery(() => db.references.toArray(), []);
}

export function nameMap(frags: Fragrance[] | undefined): Record<string, string> {
  return Object.fromEntries((frags ?? []).map((f) => [f.id, shortName(f)]));
}
/** Short display names used in spray strings ("6 Hero, 3 Hawas, 1 MYSLF"). */
const SHORT: Record<string, string> = {
  bdc: 'BDC', hero: 'Hero', myslf: 'MYSLF', hawas: 'Hawas', polo67: 'Polo 67', liquidbrun: 'Liquid Brun',
  supremacy: 'Supremacy', naxos: 'Naxos', dynasty: 'Dynasty', puresoap: 'Pure Soap', bubblebath: 'Bubble Bath',
  sculpture: 'Sculpture', taif: 'Taif', infini: 'Infini', rochas: 'Rochas', evoke: 'Evoke', mangoice: 'Mango Ice',
};
export function shortName(f: Pick<Fragrance, 'id' | 'name'>): string {
  return SHORT[f.id] ?? f.name;
}
export function comboTitle(c: Pick<Combo, 'fragranceIds'>, names: Record<string, string>): string {
  return c.fragranceIds.map((id) => names[id] ?? id).join(' + ');
}
export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
export function slug(s: string): string {
  return s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'item';
}
