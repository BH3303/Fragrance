import { useEffect, useRef, useState } from 'react';
import { db } from '../db/db';
import { downloadBackup, parseBackup, restoreBackup } from '../db/backup';
import { resetCombosToSeed } from '../db/seed';
import { setSetting, useSettings } from '../db/settings';
import { countCombos } from '../lib/claudePrompt';
import { searchCity, type GeoResult } from '../lib/weather';
import { slug, useCombos, useLocations } from '../lib/useData';
import { Segmented, TopBar, toast } from '../ui/components';

const DAY = 86_400_000;

export function BackupBanner() {
  const s = useSettings();
  const [hidden, setHidden] = useState(false);
  if (!s || hidden) return null;
  const since = s.lastBackupAt ?? s.firstRunAt;
  if (!since || Date.now() - new Date(since).getTime() < 30 * DAY) return null;
  return (
    <div className="banner">
      <span>{s.lastBackupAt ? 'No backup in 30+ days.' : 'You haven\'t made a backup yet.'} Your data lives only on this phone.</span>
      <span className="row"><button className="btn small" onClick={() => downloadBackup()}>Back up</button><button className="iconbtn" onClick={() => setHidden(true)} aria-label="Dismiss">✕</button></span>
    </div>
  );
}

export function Settings({ params }: { params: string[] }) {
  void params;
  const s = useSettings();
  const combos = useCombos();
  const fileRef = useRef<HTMLInputElement>(null);
  if (!s) return null;
  const counts = combos ? countCombos(combos) : null;

  const onImport = async (file: File) => {
    try {
      const b = parseBackup(await file.text());
      const n = b.tables.wearLogs.length;
      if (!confirm(`Restore the backup from ${new Date(b.exportedAt).toLocaleString()}? This replaces everything on this phone (${b.tables.fragrances.length} bottles, ${b.tables.combos.length} combos, ${n} wear entries).`)) return;
      await restoreBackup(b);
      toast('Backup restored');
    } catch (e) { alert((e as Error).message); }
  };

  return (
    <>
      <TopBar title="Settings" backTo="today" />
      <div className="section-title">Locations</div>
      <Locations />

      <div className="section-title">Backup</div>
      <div className="card stack">
        <p className="small">Everything is stored only on this phone. Export a backup now and then (Files, iCloud Drive or AirDrop).</p>
        <p className="tiny muted">Last backup: {s.lastBackupAt ? new Date(s.lastBackupAt).toLocaleString() : 'never'}</p>
        <button className="btn primary block" onClick={async () => { await downloadBackup(); toast('Backup downloaded'); }}>Export backup</button>
        <button className="btn block" onClick={() => fileRef.current?.click()}>Import backup…</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onImport(f); e.target.value = ''; }} />
      </div>

      <div className="section-title">Recommendations</div>
      <div className="card stack">
        <div><span className="label">Avoid repeating what I wore in the last…</span>
          <Segmented value={s.recencyDays} onChange={(v) => setSetting('recencyDays', v)} options={[{ value: 0, label: 'Off' }, { value: 1, label: '1 day' }, { value: 2, label: '2 days' }, { value: 3, label: '3 days' }]} />
        </div>
        <p className="tiny muted">Scoring weights live in src/engine/config.ts.</p>
      </div>

      <div className="section-title">Appearance</div>
      <div className="card"><Segmented value={s.theme} onChange={(v) => setSetting('theme', v)} options={[{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} /></div>

      <div className="section-title">Index</div>
      <div className="card stack small">
        {counts && (
          <table className="mono" style={{ borderCollapse: 'collapse' }}>
            <thead><tr><th></th><th>Recommendable</th><th>Excluded</th><th>Variants</th></tr></thead>
            <tbody>{(['pair', 'trio', 'quad'] as const).map((k) => (
              <tr key={k}><td>{k}s</td><td style={{ textAlign: 'center' }}>{counts[k].recommendable}</td><td style={{ textAlign: 'center' }}>{counts[k].excluded}</td><td style={{ textAlign: 'center' }}>{counts[k].variants}</td></tr>))}
            </tbody>
          </table>
        )}
        <button className="btn block" onClick={async () => { if (confirm('Reset every seeded combo to its original values? Your custom and imported combos, wear log, bottles and wishlist are kept; edits and overrides to seeded combos are lost.')) { await resetCombosToSeed(); toast('Combos reset'); } }}>Reset seeded combos</button>
      </div>
      <p className="tiny muted" style={{ textAlign: 'center', marginTop: 16 }}>Weather by Open-Meteo. No accounts, no cloud.</p>
    </>
  );
}

function Locations() {
  const locations = useLocations();
  const s = useSettings();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<GeoResult[]>([]);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (q.trim().length < 2) { setResults([]); return; }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      searchCity(q.trim(), ctrl.signal).then((r) => { setResults(r); setErr(null); }).catch((e) => { if (e.name !== 'AbortError') setErr('Search needs a connection.'); });
    }, 300);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q]);

  if (!locations) return null;
  const move = async (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= locations.length) return;
    const a = locations[i], b = locations[j];
    await db.transaction('rw', db.locations, async () => { await db.locations.update(a.id, { order: b.order }); await db.locations.update(b.id, { order: a.order }); });
  };
  const add = async (r: GeoResult) => {
    const id = `${slug(r.name)}-${r.id}`;
    const order = Math.max(-1, ...locations.map((l) => l.order)) + 1;
    await db.locations.put({ id, name: r.name, region: r.region, country: r.country, lat: r.lat, lon: r.lon, order });
    await setSetting('selectedLocationId', id);
    setQ(''); setResults([]);
    toast(`Added ${r.name}`);
  };
  const remove = async (id: string) => {
    if (locations.length <= 1) { toast('Keep at least one location'); return; }
    await db.locations.delete(id);
    await db.weather.delete(id);
    if (s?.selectedLocationId === id) await setSetting('selectedLocationId', locations.find((l) => l.id !== id)!.id);
  };

  return (
    <div className="card stack">
      <div className="list">
        {locations.map((l, i) => (
          <div key={l.id} className="row" style={{ padding: '4px 0', borderBottom: i < locations.length - 1 ? '1px solid var(--line)' : undefined }}>
            <button className="iconbtn" style={{ color: s?.selectedLocationId === l.id ? 'var(--accent)' : 'var(--line)', fontSize: '1.1rem' }} onClick={() => setSetting('selectedLocationId', l.id)} aria-label="Select">●</button>
            <button className="grow" style={{ textAlign: 'left', background: 'none', border: 0, padding: 0, cursor: 'pointer' }} onClick={() => setSetting('selectedLocationId', l.id)}>
              <b>{l.name}</b><div className="tiny muted">{[l.region, l.country].filter(Boolean).join(', ')}</div>
            </button>
            <button className="iconbtn" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">↑</button>
            <button className="iconbtn" onClick={() => move(i, 1)} disabled={i === locations.length - 1} aria-label="Move down">↓</button>
            <button className="iconbtn" onClick={() => remove(l.id)} aria-label="Remove">✕</button>
          </div>
        ))}
      </div>
      <input className="input" type="search" placeholder="Search for a city" value={q} onChange={(e) => setQ(e.target.value)} />
      {err && <div className="tiny muted">{err}</div>}
      {results.length > 0 && (
        <div className="list">{results.map((r) => (
          <button key={r.id} className="listitem" onClick={() => add(r)}><b>{r.name}</b> <span className="small muted">{[r.region, r.country].filter(Boolean).join(', ')}</span></button>
        ))}</div>
      )}
    </div>
  );
}
