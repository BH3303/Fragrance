import { z } from 'zod';
import { db, BACKUP_TABLES } from './db';
import { setSetting } from './settings';
import {
  ComboSchema, FragranceSchema, LocationSchema, ReferenceSchema, WearLogSchema, WishlistItemSchema,
} from '../data/schema';

export const BACKUP_APP = 'fragrance-advisor';

const BackupSchema = z.object({
  app: z.literal(BACKUP_APP),
  backupVersion: z.number(),
  exportedAt: z.string(),
  tables: z.object({
    fragrances: z.array(FragranceSchema),
    combos: z.array(ComboSchema),
    wearLogs: z.array(WearLogSchema),
    locations: z.array(LocationSchema),
    wishlist: z.array(WishlistItemSchema),
    references: z.array(ReferenceSchema),
    settings: z.array(z.object({ key: z.string(), value: z.unknown() })),
  }),
});
export type Backup = z.infer<typeof BackupSchema>;

export async function buildBackup(): Promise<Backup> {
  const tables = Object.fromEntries(await Promise.all(BACKUP_TABLES.map(async (t) => [t, await db.table(t).toArray()]))) as Backup['tables'];
  return { app: BACKUP_APP, backupVersion: 1, exportedAt: new Date().toISOString(), tables };
}

export async function downloadBackup(): Promise<void> {
  const backup = await buildBackup();
  const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `fragrance-advisor-backup-${backup.exportedAt.slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  await setSetting('lastBackupAt', backup.exportedAt);
}

export function parseBackup(text: string): Backup {
  let json: unknown;
  try { json = JSON.parse(text); } catch { throw new Error('That file is not valid JSON.'); }
  const r = BackupSchema.safeParse(json);
  if (!r.success) throw new Error('That file is not a Fragrance Advisor backup: ' + r.error.issues.slice(0, 3).map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
  return r.data;
}

/** Replace everything on this device with the backup's contents. */
export async function restoreBackup(b: Backup): Promise<void> {
  await db.transaction('rw', BACKUP_TABLES.map((t) => db.table(t)), async () => {
    for (const t of BACKUP_TABLES) {
      await db.table(t).clear();
      await db.table(t).bulkPut(b.tables[t] as never[]);
    }
  });
}
