import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { saveWearLog } from '../db/wear';
import { useSettings } from '../db/settings';
import { OCCASIONS, OCCASION_LABELS, TEST_LABELS, isRecommendable, type Occasion, type WearLog, type WeatherSnapshot } from '../data/schema';
import { sprayString } from '../data/derive';
import { snapshot } from '../lib/weather';
import { comboTitle, nameMap, uid, useCombos, useFragrances, useLocations, useWearLogs } from '../lib/useData';
import { go } from '../lib/router';
import { Field, Segmented, Sheet, Stars, TopBar, toast } from '../ui/components';

export function WearLogScreen({ params }: { params: string[] }) {
  const logs = useWearLogs();
  const frags = useFragrances();
  const combos = useCombos();
  const [adding, setAdding] = useState(false);
  const names = nameMap(frags);
  const editing = params[0] ? logs?.find((l) => l.id === params[0]) : undefined;

  if (params[0] && logs) {
    if (!editing) return <><TopBar title="Entry" backTo="log" /><div className="empty">Not found.</div></>;
    return (
      <>
        <TopBar title="Edit wear" backTo="log" />
        <LogForm initial={editing} onDone={() => go('log')} />
        <button className="btn danger block" style={{ marginTop: 12 }} onClick={async () => { if (confirm('Delete this entry?')) { await db.wearLogs.delete(editing.id); go('log'); } }}>Delete entry</button>
      </>
    );
  }
  return (
    <>
      <TopBar title="Wear log" right={<button className="btn primary small" onClick={() => setAdding(true)}>+ Log</button>} />
      {!logs?.length && <div className="empty">Nothing logged yet. Tap "Wearing this" on Today, or log a wear here.</div>}
      <div className="list">
        {logs?.map((l) => {
          const combo = combos?.find((c) => c.id === l.comboId);
          return (
            <a key={l.id} className="listitem" href={`#/log/${l.id}`}>
              <div className="row between">
                <b>{comboTitle(l, names)}</b>
                <span className="tiny muted">{new Date(l.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', weekday: 'short' })}</span>
              </div>
              <div className="small mono">{sprayString(l, names)}</div>
              <div className="tiny muted">
                {l.occasion ? OCCASION_LABELS[l.occasion] : ''}{l.weather ? ` · ${l.weather.feelsF}°F feels, ${l.weather.humidity}%` : ''}
                {l.ratings.opening ? ` · open ${l.ratings.opening}` : ''}{l.ratings.drydown ? ` · dry ${l.ratings.drydown}` : ''}
                {l.ratings.longevity ? ` · last ${l.ratings.longevity}` : ''}{l.compliments ? ' · compliment' : ''}
                {combo ? ` · ${TEST_LABELS[combo.testStatus]}` : ''}
              </div>
              {l.ratings.drydown !== undefined && l.ratings.drydown <= 2 && <div className="risk tiny">Low drydown rating</div>}
            </a>
          );
        })}
      </div>
      {adding && <Sheet title="Log a wear" onClose={() => setAdding(false)}><LogForm onDone={() => setAdding(false)} /></Sheet>}
    </>
  );
}

export interface LogInitial {
  id?: string; date?: string; comboId?: string | null; fragranceIds?: string[]; sprays?: Record<string, number>;
  occasion?: Occasion | null; weather?: WeatherSnapshot | null; ratings?: WearLog['ratings']; compliments?: boolean | null;
  notes?: string; testLevel?: WearLog['testLevel'];
}

export function LogForm({ initial = {}, onDone }: { initial?: LogInitial; onDone: () => void }) {
  const frags = useFragrances();
  const combos = useCombos();
  const settings = useSettings();
  const locations = useLocations();
  const loc = locations?.find((l) => l.id === settings?.selectedLocationId) ?? locations?.[0];
  const cachedWeather = useLiveQuery(() => (loc ? db.weather.get(loc.id) : undefined), [loc?.id]);
  const names = nameMap(frags);
  const active = (frags ?? []).filter((f) => f.status === 'owned' || f.status === 'considering');

  const [comboId, setComboId] = useState<string | null>(initial.comboId ?? null);
  const [ids, setIds] = useState<string[]>(initial.fragranceIds ?? []);
  const [sprays, setSprays] = useState<Record<string, number>>(initial.sprays ?? {});
  const [date, setDate] = useState(() => toLocalInput(initial.date ? new Date(initial.date) : new Date()));
  const [occasion, setOccasion] = useState<Occasion | null>(initial.occasion ?? null);
  const [ratings, setRatings] = useState<WearLog['ratings']>(initial.ratings ?? {});
  const [compliments, setCompliments] = useState<boolean | null>(initial.compliments ?? null);
  const [notes, setNotes] = useState(initial.notes ?? '');
  const [testLevel, setTestLevel] = useState<WearLog['testLevel']>(initial.testLevel ?? 'full');
  const combo = combos?.find((c) => c.id === comboId);

  // Pick fragrances freely; if the set matches an indexed combo, link it (preferring the parent).
  const matching = useMemo(() => {
    if (!combos || !ids.length) return [];
    const key = [...ids].sort().join('+');
    return combos.filter((c) => [...c.fragranceIds].sort().join('+') === key && isRecommendable(c));
  }, [combos, ids]);
  const toggle = (id: string) => {
    const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id].slice(0, 4);
    setIds(next);
    setSprays(Object.fromEntries(next.map((x) => [x, sprays[x] ?? 3])));
    setComboId(null);
  };
  const weather = initial.weather ?? (cachedWeather ? snapshot(cachedWeather.forecast, loc?.name ?? '') : null);
  const canUpgrade = combo && combo.testStatus !== 'tested';

  const save = async () => {
    if (!ids.length) { toast('Pick at least one fragrance'); return; }
    const linked = comboId ?? matching.find((c) => !c.parentId)?.id ?? matching[0]?.id ?? null;
    await saveWearLog({
      id: initial.id ?? uid('w'), date: new Date(date).toISOString(), comboId: linked, fragranceIds: ids,
      sprays: Object.fromEntries(ids.map((i) => [i, sprays[i] ?? 0])), weather, occasion, testLevel,
      ratings, compliments, notes,
    });
    toast('Logged');
    onDone();
  };

  return (
    <div className="stack">
      {combo && (
        <div className="card tight">
          <b>{comboTitle(combo, names)}</b>{combo.variantLabel && <span className="badge" style={{ marginLeft: 6 }}>{combo.variantLabel}</span>}
          <div className="tiny muted">{TEST_LABELS[combo.testStatus]}</div>
        </div>
      )}
      {!initial.comboId && (
        <div><span className="label">Fragrances (up to 4)</span>
          <div className="chips wrap">{active.map((f) => <button key={f.id} className={`chip ${ids.includes(f.id) ? 'on' : ''}`} onClick={() => toggle(f.id)}>{names[f.id]}</button>)}</div>
          {matching.length > 0 && !comboId && <p className="tiny muted">Matches an indexed combo; it will be linked so ratings count toward it.</p>}
        </div>
      )}
      {ids.length > 0 && (
        <div><span className="label">Sprays</span>
          <div className="grid2">{ids.map((id) => (
            <label key={id} className="row"><span className="grow small">{names[id]}</span>
              <input className="input mono" style={{ width: 70 }} type="number" min={0} max={30} inputMode="numeric" value={sprays[id] ?? 0}
                onChange={(e) => setSprays({ ...sprays, [id]: Number(e.target.value) })} /></label>))}
          </div>
        </div>
      )}
      <Field label="Date and time"><input className="input" type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Field label="Occasion">
        <select className="input" value={occasion ?? ''} onChange={(e) => setOccasion((e.target.value || null) as Occasion | null)}>
          <option value="">—</option>{OCCASIONS.map((o) => <option key={o} value={o}>{OCCASION_LABELS[o]}</option>)}
        </select>
      </Field>
      {weather && <p className="tiny muted">Weather: {weather.tempF}°F (feels {weather.feelsF}°), {weather.humidity}% humidity, wind {weather.windMph} mph{weather.location ? `, ${weather.location}` : ''}</p>}
      {(canUpgrade || initial.testLevel) && (
        <div><span className="label">How much did you wear it?</span>
          <Segmented value={testLevel} onChange={setTestLevel} options={[{ value: 'partial', label: 'Forearm / short' }, { value: 'full', label: 'Full wear' }]} />
          {canUpgrade && <p className="tiny muted">This marks the combo as {testLevel === 'full' ? '"Tested by me"' : '"Skin-tested, partial"'}.</p>}
        </div>
      )}
      <div><span className="label">Opening</span><Stars value={ratings.opening} onChange={(v) => setRatings({ ...ratings, opening: v })} /></div>
      <div><span className="label">Drydown (3+ hours)</span><Stars value={ratings.drydown} onChange={(v) => setRatings({ ...ratings, drydown: v })} /></div>
      <div><span className="label">Longevity</span><Stars value={ratings.longevity} onChange={(v) => setRatings({ ...ratings, longevity: v })} /></div>
      <div><span className="label">Compliments</span>
        <Segmented value={compliments === null ? 'na' : compliments ? 'yes' : 'no'} onChange={(v) => setCompliments(v === 'na' ? null : v === 'yes')}
          options={[{ value: 'na', label: '—' }, { value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} />
      </div>
      <Field label="Notes"><textarea className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="How did it go?" /></Field>
      <button className="btn primary block" onClick={save}>Save</button>
    </div>
  );
}

function toLocalInput(d: Date): string {
  const off = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
}
