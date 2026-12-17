import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { setSetting, useSettings } from '../db/settings';
import { OCCASIONS, OCCASION_LABELS, OUTFITS, OUTFIT_LABELS, type Combo, type Fragrance, type WearLog, type WeatherSnapshot } from '../data/schema';
import { sprayString } from '../data/derive';
import { groupId, mugginess, recommend, seasonFor } from '../engine/score';
import type { Conditions, Inputs, Recommendation } from '../engine/types';
import { defaultTimeOfDay, describeCode, fetchForecast, locationNow, snapshot, windowConditions, type Forecast } from '../lib/weather';
import { comboTitle, nameMap, useCombos, useFragrances, useLocations, useWearLogs } from '../lib/useData';
import { Chips, ComboBadges, MultiChips, Segmented, Sheet, TopBar } from '../ui/components';
import { IconGear } from '../ui/icons';
import { LogForm } from './WearLog';

const DEFAULT_INPUTS: Omit<Inputs, 'time'> = { occasion: 'class', setting: 'mixed', duration: 'unknown', outfit: 'any', mode: 'layering' };

export function Today() {
  const settings = useSettings();
  const locations = useLocations();
  const fragrances = useFragrances();
  const combos = useCombos();
  const logs = useWearLogs();
  const loc = locations?.find((l) => l.id === settings?.selectedLocationId) ?? locations?.[0];
  const cached = useLiveQuery(() => (loc ? db.weather.get(loc.id) : undefined), [loc?.id]);
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [inputs, setInputs] = useState<Inputs | null>(null);

  // Load last-used inputs once; time of day always follows the clock on open.
  useEffect(() => {
    if (!settings || inputs) return;
    // Older versions saved a projection dial; projection now comes from the occasion and setting.
    const { projection: _p, ...saved } = (settings.lastInputs ?? {}) as Partial<Inputs> & { projection?: unknown };
    void _p;
    setInputs({ ...DEFAULT_INPUTS, ...saved, time: defaultTimeOfDay(new Date().getHours()) } as Inputs);
  }, [settings, inputs]);
  const update = (patch: Partial<Inputs>) => {
    const next = { ...inputs!, ...patch };
    setInputs(next);
    const { time: _t, ...persist } = next;
    void _t;
    setSetting('lastInputs', persist);
  };

  const refresh = async () => {
    if (!loc) return;
    setStatus('loading');
    try {
      const forecast = await fetchForecast(loc);
      await db.weather.put({ locationId: loc.id, forecast });
      setStatus('idle');
    } catch { setStatus('error'); }
  };
  useEffect(() => {
    if (!loc) return;
    db.weather.get(loc.id).then((row) => {
      const age = row ? Date.now() - new Date(row.forecast.fetchedAt).getTime() : Infinity;
      if (age > 20 * 60_000) refresh();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc?.id]);

  const forecast: Forecast | undefined = cached?.forecast;
  const win = forecast && inputs ? windowConditions(forecast, inputs.time, inputs.duration) : null;
  const names = nameMap(fragrances);

  return (
    <>
      <TopBar title="Today" right={<a className="iconbtn" href="#/settings" aria-label="Settings"><IconGear /></a>} />
      {locations && locations.length > 0 && (
        <div style={{ marginBottom: 10 }}>
          <Chips value={loc?.id ?? ''} options={locations.map((l) => ({ value: l.id, label: l.name }))} onChange={(id) => setSetting('selectedLocationId', id)} />
        </div>
      )}
      <WeatherCard forecast={forecast} win={win} status={status} onRefresh={refresh} locationName={loc?.name ?? ''} />
      {inputs && <InputsCard inputs={inputs} update={update} />}
      {inputs && fragrances && combos && logs && (
        win
          ? <Recommendations inputs={inputs} win={win.conditions} fragrances={fragrances} combos={combos} logs={logs} names={names}
              recencyDays={settings?.recencyDays ?? 2} weatherSnap={forecast ? snapshot(forecast, loc?.name ?? '') : null} />
          : <div className="card empty">{status === 'loading' ? 'Getting the weather…' : 'Weather is needed for recommendations. Connect once to fetch it; the last forecast is kept for offline use.'}</div>
      )}
    </>
  );
}

function WeatherCard({ forecast, win, status, onRefresh, locationName }: { forecast?: Forecast; win: ReturnType<typeof windowConditions> | null; status: string; onRefresh: () => void; locationName: string }) {
  if (!forecast) return <div className="card"><div className="row between"><span className="muted">{status === 'error' ? 'Could not load weather.' : 'Loading weather…'}</span><button className="btn small" onClick={onRefresh}>Retry</button></div></div>;
  const c = forecast.current;
  const ageMin = Math.round((Date.now() - new Date(forecast.fetchedAt).getTime()) / 60_000);
  const local = locationNow(forecast);
  const season = seasonFor(new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate())));
  return (
    <div className="card">
      <div className="row between">
        <div className="weather">
          <div className="big mono">{Math.round(c.tempF)}°</div>
          <div>
            <div style={{ fontWeight: 600 }}>{locationName}</div>
            <div className="small muted">{describeCode(c.code)} · feels {Math.round(c.feelsF)}° · {season}</div>
          </div>
        </div>
        <button className="btn small" onClick={onRefresh} disabled={status === 'loading'}>{status === 'loading' ? '…' : '↻'}</button>
      </div>
      <div className="stats">
        <div className="stat"><b className="mono">{Math.round(c.humidity)}%</b><span>humidity</span></div>
        <div className="stat"><b className="mono">{c.precipIn.toFixed(2)}″</b><span>precip now</span></div>
        <div className="stat"><b className="mono">{Math.round(c.windMph)}</b><span>wind mph</span></div>
        <div className="stat"><b>{win ? mugginess(win.conditions) : '–'}</b><span>mugginess</span></div>
      </div>
      {win && (
        <p className="small" style={{ marginTop: 10 }}>
          <b>{win.label}:</b> feels {Math.round(win.conditions.feelsF)}°F avg, {Math.round(win.conditions.humidity)}% humidity,
          {' '}{Math.round(win.conditions.precipProb)}% chance of rain, wind {Math.round(win.conditions.windMph)} mph.
        </p>
      )}
      <p className="tiny muted">{status === 'error' ? 'Offline: showing the last forecast, ' : 'Updated '}{ageMin < 1 ? 'just now' : `${ageMin} min ago`}.</p>
    </div>
  );
}

function InputsCard({ inputs, update }: { inputs: Inputs; update: (p: Partial<Inputs>) => void }) {
  return (
    <div className="card stack">
      <div><span className="label">What I'm wearing</span>
        <Chips value={inputs.outfit} options={OUTFITS.map((o) => ({ value: o, label: OUTFIT_LABELS[o] }))} onChange={(outfit) => update({ outfit })} />
      </div>
      <div><span className="label">Occasion</span>
        <Chips value={inputs.occasion} options={[{ value: 'any' as const, label: 'Any' }, ...OCCASIONS.map((o) => ({ value: o, label: OCCASION_LABELS[o] }))]} onChange={(occasion) => update({ occasion })} />
      </div>
      <div><span className="label">Setting</span>
        <Segmented value={inputs.setting} onChange={(setting) => update({ setting })} options={[{ value: 'indoor', label: 'Mostly indoors' }, { value: 'outdoor', label: 'Mostly outdoors' }, { value: 'mixed', label: 'Mixed' }]} />
      </div>
      <div><span className="label">Time</span>
        <Segmented value={inputs.time} onChange={(time) => update({ time })} options={[{ value: 'morning', label: 'Morning' }, { value: 'afternoon', label: 'Afternoon' }, { value: 'evening', label: 'Evening' }, { value: 'late_night', label: 'Late night' }]} />
      </div>
      <div><span className="label">How long I'll be out</span>
        <Segmented value={inputs.duration} onChange={(duration) => update({ duration })} options={[{ value: 'short', label: 'Short' }, { value: 'few_hours', label: 'A few hours' }, { value: 'all_day', label: 'All day' }, { value: 'unknown', label: 'Not sure' }]} />
      </div>
      <div><span className="label">Mode</span>
        <Segmented value={inputs.mode} onChange={(mode) => update({ mode })} options={[{ value: 'single', label: 'Single only' }, { value: 'layering', label: 'Layering OK' }, { value: 'surprise', label: 'Surprise me' }]} />
      </div>
    </div>
  );
}

function Recommendations(props: {
  inputs: Inputs; win: Conditions; fragrances: Fragrance[]; combos: Combo[]; logs: WearLog[];
  names: Record<string, string>; recencyDays: number; weatherSnap: WeatherSnapshot | null;
}) {
  const { inputs, win, fragrances, combos, logs, names, recencyDays, weatherSnap } = props;
  const [nonce, setNonce] = useState(0);
  /** Bottles I really feel like wearing: recommendations must include all of them. Not saved between visits. */
  const [mustInclude, setMustInclude] = useState<string[]>([]);
  const [mustExclude, setMustExclude] = useState<string[]>([]);
  const filterCount = mustInclude.length + mustExclude.length;
  const clearFilter = () => { setMustInclude([]); setMustExclude([]); };
  // A bottle is either wanted or left out, never both.
  const include = (ids: string[]) => { setMustInclude(ids); setMustExclude(mustExclude.filter((x) => !ids.includes(x))); };
  const exclude = (ids: string[]) => { setMustExclude(ids); setMustInclude(mustInclude.filter((x) => !ids.includes(x))); };
  const [filtering, setFiltering] = useState(false);
  const available = useMemo(() => fragrances.filter((f) => f.status === 'owned' || f.status === 'considering')
    .sort((a, b) => names[a.id].localeCompare(names[b.id])), [fragrances, names]);
  const baseCtx = useMemo(() => ({ fragrances, combos, wearLogs: logs, conditions: win, inputs, now: new Date(), recencyDays, mustInclude, mustExclude }),
    // Recompute when inputs, data, the filter or the window's weather change.
    [fragrances, combos, logs, win.feelsF, win.humidity, win.precipProb, win.windMph, inputs, recencyDays, mustInclude, mustExclude]); // eslint-disable-line react-hooks/exhaustive-deps
  const [cards, setCards] = useState<Recommendation[]>([]);
  const [shown, setShown] = useState<Set<string>>(new Set());
  const [logging, setLogging] = useState<Recommendation | null>(null);

  useEffect(() => {
    const recs = recommend(baseCtx);
    setCards(recs);
    setShown(new Set(recs.map((r) => groupId(r.combo))));
  }, [baseCtx, nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  const another = (i: number) => {
    const others = cards.filter((_, k) => k !== i);
    const pool = recommend({ ...baseCtx, exclude: [...shown] }, 8);
    const pick = pool.find((r) => !others.some((o) => o.combo.dominantId === r.combo.dominantId)) ?? pool[0];
    if (!pick) return;
    setCards(cards.map((c, k) => (k === i ? pick : c)));
    setShown(new Set([...shown, groupId(pick.combo)]));
  };

  const header = (
    <>
      <div className="row between"><div className="section-title">Recommendations</div>
        <div className="row" style={{ gap: 6 }}>
          {inputs.mode === 'surprise' && <button className="btn small" onClick={() => setNonce(nonce + 1)}>Shuffle</button>}
          <button className={`btn small ${filterCount ? 'primary' : ''}`} onClick={() => setFiltering(true)} aria-label="Filter by fragrance">
            Filter{filterCount ? ` · ${filterCount}` : ''}
          </button>
        </div>
      </div>
      {filterCount > 0 && (
        <div className="row between small" style={{ margin: '-4px 0 8px', gap: 8 }}>
          <span>
            {mustInclude.length > 0 && <>Only combos with <b>{mustInclude.map((id) => names[id]).join(' + ')}</b></>}
            {mustInclude.length > 0 && mustExclude.length > 0 && ' · '}
            {mustExclude.length > 0 && <>{mustInclude.length ? 'without' : 'Leaving out'} <b>{mustExclude.map((id) => names[id]).join(', ')}</b></>}
          </span>
          <button className="btn small" onClick={clearFilter}>Clear</button>
        </div>
      )}
      {filtering && (
        <Sheet title="I feel like wearing…" onClose={() => setFiltering(false)}>
          <p className="small muted">Recommendations still rank for today's weather and plans.</p>
          <span className="label">Include (every bottle you pick)</span>
          <MultiChips value={mustInclude} options={available.map((f) => ({ value: f.id, label: names[f.id] }))} onChange={include} />
          <span className="label" style={{ marginTop: 14, display: 'block' }}>Leave out (none of these)</span>
          <MultiChips value={mustExclude} options={available.map((f) => ({ value: f.id, label: names[f.id] }))} onChange={exclude} />
          <div className="row" style={{ gap: 8, marginTop: 14 }}>
            <button className="btn grow" onClick={clearFilter} disabled={!filterCount}>Clear</button>
            <button className="btn primary grow" onClick={() => setFiltering(false)}>Done</button>
          </div>
        </Sheet>
      )}
    </>
  );

  if (!cards.length) return (
    <>
      {header}
      <div className="card empty">{filterCount
        ? `Nothing matches your filter${inputs.mode === 'single' && mustInclude.length > 1 ? ' in single-only mode' : ''}. Try picking fewer bottles${inputs.mode === 'single' ? ' or Layering OK' : ''}.`
        : 'Nothing fits these conditions. Try a different mode or occasion.'}</div>
    </>
  );
  return (
    <>
      {header}
      {cards.map((r, i) => <RecCard key={r.combo.id + i} rec={r} names={names} rank={i + 1} onWear={() => setLogging(r)} onAnother={() => another(i)} />)}
      {logging && (
        <Sheet title="Log this wear" onClose={() => setLogging(null)}>
          <LogForm initial={{ comboId: logging.combo.id, fragranceIds: logging.combo.fragranceIds, sprays: logging.sprays, occasion: inputs.occasion === 'any' ? null : inputs.occasion, weather: weatherSnap }}
            onDone={() => setLogging(null)} />
        </Sheet>
      )}
    </>
  );
}

function RecCard({ rec, names, rank, onWear, onAnother }: { rec: Recommendation; names: Record<string, string>; rank: number; onWear: () => void; onAnother: () => void }) {
  const c = rec.combo;
  const parts = c.ratio.map((r) => (Number.isInteger(r) ? r : r.toFixed(1))).join(' : ');
  return (
    <div className="card rec">
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <div className="grow">
          <div className="tiny muted">#{rank}{c.fragranceIds.length > 1 ? ` · ${names[c.dominantId]} leads` : ' · solo'}</div>
          <h3><a href={`#/combos/${c.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>{comboTitle(c, names)}</a></h3>
        </div>
        <ComboBadges combo={c} />
      </div>
      <div className="sprays mono">{sprayString({ fragranceIds: c.fragranceIds, sprays: rec.sprays }, names)}</div>
      {c.fragranceIds.length > 1 && <div className="small muted">Ratio {parts}</div>}
      <div className="why">{rec.why}</div>
      <p className="small"><b>Opening:</b> {c.opening}</p>
      <p className="small"><b>Drydown:</b> {c.drydown}</p>
      <p className="small muted"><b>How:</b> {c.application}</p>
      {rec.risks.length > 0 && <div style={{ marginTop: 6 }}>{rec.risks.map((r) => <div key={r} className="risk">{r}</div>)}</div>}
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn primary grow" onClick={onWear}>Wearing this</button>
        <button className="btn grow" onClick={onAnother}>Show another</button>
      </div>
    </div>
  );
}
