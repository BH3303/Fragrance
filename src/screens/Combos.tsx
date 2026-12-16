import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { comboLogStats } from '../db/wear';
import {
  HUMIDITY, OCCASIONS, OCCASION_LABELS, SEASONS, SETTINGS, TEST_LABELS, TEST_STATUS, TIMES,
  comboKind, isLowCohesion, isRecommendable, type Combo, type Fragrance,
} from '../data/schema';
import { buildCombo } from '../data/build';
import { sprayString } from '../data/derive';
import { comboTitle, nameMap, uid, useCombos, useFragrances, useWearLogs } from '../lib/useData';
import { go } from '../lib/router';
import { ComboBadges, Field, MultiChips, Segmented, Sheet, TopBar, toast } from '../ui/components';
import { LogForm } from './WearLog';

export function Combos({ params, query }: { params: string[]; query: URLSearchParams }) {
  if (params[0] === 'new') return <ComboEditor />;
  if (params[0] && params[1] === 'edit') return <ComboEditorLoader id={params[0]} />;
  if (params[0]) return <ComboDetail id={params[0]} />;
  return <ComboList initialFragrance={query.get('f') ?? ''} />;
}

type Tab = 'strong' | 'low' | 'all';
const PAGE = 40;

function ComboList({ initialFragrance }: { initialFragrance: string }) {
  const combos = useCombos();
  const frags = useFragrances();
  const logs = useWearLogs();
  const names = nameMap(frags);
  const [tab, setTab] = useState<Tab>('strong');
  const [q, setQ] = useState('');
  const [frag, setFrag] = useState(initialFragrance);
  const [kind, setKind] = useState('');
  const [status, setStatus] = useState('');
  const [season, setSeason] = useState('');
  const [occasion, setOccasion] = useState('');
  const [rating, setRating] = useState('');
  const [variants, setVariants] = useState(false);
  const [history, setHistory] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [showFilters, setShowFilters] = useState(!!initialFragrance);

  const ratedAvg = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of combos ?? []) {
      const s = comboLogStats(logs ?? [], c.id);
      const vals = [c.ratings.overall, s.opening, s.drydown].filter((x): x is number => x !== undefined);
      if (vals.length) m.set(c.id, vals.reduce((a, b) => a + b, 0) / vals.length);
    }
    return m;
  }, [combos, logs]);
  const lowDry = useMemo(() => new Set((combos ?? []).filter((c) => comboLogStats(logs ?? [], c.id).lowDrydown).map((c) => c.id)), [combos, logs]);

  /** Bottles I no longer have: their combos are history, hidden unless asked for. */
  const gone = useMemo(() => new Set((frags ?? []).filter((f) => f.status === 'sold' || f.status === 'gave_away').map((f) => f.id)), [frags]);
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (combos ?? []).filter((c) => {
      if (tab === 'strong' && isLowCohesion(c)) return false;
      if (tab === 'low' && !isLowCohesion(c)) return false;
      if (!history && !frag && c.fragranceIds.some((id) => gone.has(id))) return false;
      if (!variants && c.parentId) return false;
      if (frag && !c.fragranceIds.includes(frag)) return false;
      if (kind && comboKind(c) !== kind) return false;
      if (status && c.testStatus !== status) return false;
      if (season && !c.seasons.includes(season as never)) return false;
      if (occasion && !c.occasions.includes(occasion as never)) return false;
      if (rating === '4' && (ratedAvg.get(c.id) ?? 0) < 4) return false;
      if (rating === 'rated' && !ratedAvg.has(c.id)) return false;
      if (rating === 'low' && !lowDry.has(c.id)) return false;
      if (needle) {
        const hay = [comboTitle(c, names), c.opening, c.drydown, c.cohesionReason, c.variantLabel, c.notes].join(' ').toLowerCase();
        if (!needle.split(/\s+/).every((w) => hay.includes(w))) return false;
      }
      return true;
    }).sort((a, b) => {
      const ts = { tested: 0, partial: 1, prediction: 2 };
      return ts[a.testStatus] - ts[b.testStatus] || (tab === 'low' ? a.cohesion - b.cohesion : b.cohesion - a.cohesion)
        || a.fragranceIds.length - b.fragranceIds.length || comboTitle(a, names).localeCompare(comboTitle(b, names));
    });
  }, [combos, tab, q, frag, kind, status, season, occasion, rating, variants, history, gone, names, ratedAvg, lowDry]);

  const counts = useMemo(() => {
    const ps = (combos ?? []).filter((c) => !c.parentId && (history || !c.fragranceIds.some((id) => gone.has(id))));
    return { strong: ps.filter((c) => !isLowCohesion(c)).length, low: ps.filter(isLowCohesion).length, all: ps.length };
  }, [combos, history, gone]);
  const active = (frags ?? []).filter((f) => f.status === 'owned' || f.status === 'considering');

  return (
    <>
      <TopBar title="Combos" right={<a className="btn primary small" href="#/combos/new">+ Custom</a>} />
      <div className="stack" style={{ marginBottom: 12 }}>
        <Segmented value={tab} onChange={(t) => { setTab(t); setLimit(PAGE); }} options={[
          { value: 'strong', label: `Cohesion 3+ ${counts.strong}` }, { value: 'low', label: `Low 1–2 ${counts.low}` }, { value: 'all', label: `All ${counts.all}` }]} />
        <div className="row">
          <input className="input grow" type="search" placeholder="Search names, notes, descriptions…" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} />
          <button className={`btn small ${showFilters ? 'primary' : ''}`} onClick={() => setShowFilters(!showFilters)}>Filters</button>
        </div>
        {showFilters && (
          <div className="card tight stack">
            <div className="grid2">
              <Field label="Fragrance"><select className="input" value={frag} onChange={(e) => setFrag(e.target.value)}><option value="">Any</option>{(history ? frags ?? [] : active).map((f) => <option key={f.id} value={f.id}>{names[f.id]}</option>)}</select></Field>
              <Field label="Size"><select className="input" value={kind} onChange={(e) => setKind(e.target.value)}><option value="">Any</option><option value="single">Single</option><option value="pair">Pair</option><option value="trio">Trio</option><option value="quad">Quad</option></select></Field>
              <Field label="Tested"><select className="input" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Any</option>{TEST_STATUS.map((s) => <option key={s} value={s}>{TEST_LABELS[s]}</option>)}</select></Field>
              <Field label="Season"><select className="input" value={season} onChange={(e) => setSeason(e.target.value)}><option value="">Any</option>{SEASONS.map((s) => <option key={s} value={s}>{s}</option>)}</select></Field>
              <Field label="Occasion"><select className="input" value={occasion} onChange={(e) => setOccasion(e.target.value)}><option value="">Any</option>{OCCASIONS.map((o) => <option key={o} value={o}>{OCCASION_LABELS[o]}</option>)}</select></Field>
              <Field label="Rating"><select className="input" value={rating} onChange={(e) => setRating(e.target.value)}><option value="">Any</option><option value="rated">Rated</option><option value="4">4+ average</option><option value="low">Low drydown</option></select></Field>
            </div>
            <label className="row small"><input type="checkbox" checked={variants} onChange={(e) => setVariants(e.target.checked)} /> Show ratio variants as separate rows</label>
            <label className="row small"><input type="checkbox" checked={history} onChange={(e) => { setHistory(e.target.checked); setLimit(PAGE); }} /> Include bottles I no longer have</label>
          </div>
        )}
      </div>
      <div className="small muted" style={{ margin: '0 4px 8px' }}>{filtered.length} combos</div>
      <div className="list">
        {filtered.slice(0, limit).map((c) => <ComboRow key={c.id} c={c} names={names} />)}
      </div>
      {filtered.length > limit && <button className="btn block" style={{ marginTop: 10 }} onClick={() => setLimit(limit + PAGE)}>Show more</button>}
    </>
  );
}

function ComboRow({ c, names }: { c: Combo; names: Record<string, string> }) {
  return (
    <a className="listitem" href={`#/combos/${c.id}`}>
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <b className="grow">{comboTitle(c, names)}</b>
        <span className="tiny muted mono">cohesion {c.cohesion}</span>
      </div>
      <div className="small mono">{sprayString(c, names)}</div>
      <div className="tiny muted" style={{ margin: '2px 0 4px' }}>{c.cohesionReason}</div>
      <ComboBadges combo={c} />
    </a>
  );
}

function ComboDetail({ id }: { id: string }) {
  const c = useLiveQuery(() => db.combos.get(id), [id]);
  const frags = useFragrances();
  const logs = useWearLogs();
  const family = useLiveQuery(async () => {
    if (!c) return [];
    const root = c.parentId ?? c.id;
    const [parent, kids] = await Promise.all([db.combos.get(root), db.combos.where('parentId').equals(root).toArray()]);
    return [parent, ...kids].filter((x): x is Combo => !!x && x.id !== c.id);
  }, [c?.id, c?.parentId]);
  const [logging, setLogging] = useState(false);
  if (c === undefined) return null;
  if (!c) return <TopBar title="Not found" backTo="combos" />;
  const names = nameMap(frags);
  const stats = comboLogStats(logs ?? [], c.id);
  const rec = isRecommendable(c);
  const gone = c.fragranceIds.filter((id) => { const f = frags?.find((x) => x.id === id); return f && (f.status === 'sold' || f.status === 'gave_away'); }).map((id) => names[id]);
  const setOverride = async (override: Combo['override']) => { await db.combos.update(c.id, { override }); toast(override === 'exclude' ? 'Excluded from recommendations' : 'Back in recommendations'); };
  return (
    <>
      <TopBar title={comboTitle(c, names)} backTo="combos" right={<a className="btn small" href={`#/combos/${c.id}/edit`}>Edit</a>} />
      <div className="card">
        <div className="row between"><ComboBadges combo={c} /><span className="small muted">cohesion {c.cohesion}/5</span></div>
        <p className="small" style={{ marginTop: 8 }}><b>{isLowCohesion(c) ? 'Why it scores low:' : 'Why it works:'}</b> {c.cohesionReason}</p>
        {isLowCohesion(c) && rec && <p className="tiny muted">Low cohesion combos still show up in recommendations, just ranked lower.</p>}
        {gone.length > 0 && <p className="tiny muted">Uses {gone.join(', ')}, which you no longer have; kept as history and never recommended.</p>}
        <div className="sprays mono" style={{ fontSize: '1.1rem', fontWeight: 600, margin: '8px 0' }}>{sprayString(c, names)}</div>
        <div className="small muted">{c.fragranceIds.length > 1 ? `${names[c.dominantId]} leads · ratio ${c.ratio.join(' : ')}` : 'Solo'}</div>
        <p className="small"><b>How:</b> {c.application}</p>
        <p className="small"><b>Opening:</b> {c.opening}</p>
        <p className="small"><b>Drydown:</b> {c.drydown}</p>
        {c.risks.map((r) => <div key={r} className="risk">{r}</div>)}
        {stats.lowDrydown && <div className="risk">Flagged: your drydown ratings are low.</div>}
        {c.notes && <p className="small" style={{ marginTop: 6 }}>{c.notes}</p>}
      </div>
      <div className="card">
        <dl className="kv">
          <dt>Temperature</dt><dd>{c.tempRange.min}–{c.tempRange.max}°F</dd>
          <dt>Humidity</dt><dd>{c.humidity} tolerance</dd>
          <dt>Seasons</dt><dd>{c.seasons.join(', ')}</dd>
          <dt>Occasions</dt><dd>{c.occasions.map((o) => OCCASION_LABELS[o]).join(', ')}</dd>
          <dt>Settings</dt><dd>{c.settings.join(', ')}</dd>
          <dt>Times</dt><dd>{c.times.map((t) => t.replace('_', ' ')).join(', ')}</dd>
          <dt>Projection</dt><dd>{c.projection}/5</dd>
          <dt>Sweetness</dt><dd>{c.sweetness}/10</dd>
          <dt>Source</dt><dd>{c.source}</dd>
          <dt>My wears</dt><dd>{stats.count}{stats.opening ? ` · opening ${stats.opening.toFixed(1)}` : ''}{stats.drydown ? ` · drydown ${stats.drydown.toFixed(1)}` : ''}{stats.longevity ? ` · longevity ${stats.longevity.toFixed(1)}` : ''}{c.ratings.overall ? ` · overall ${c.ratings.overall}` : ''}</dd>
        </dl>
      </div>
      {family && family.length > 0 && (
        <>
          <div className="section-title">Ratio variants</div>
          <div className="list">{family.map((v) => (
            <a key={v.id} className="listitem" href={`#/combos/${v.id}`}>
              <div className="row between"><b className="small">{v.variantLabel || 'Parent'}</b><span className="tiny mono">{sprayString(v, names)}</span></div>
              <div className="tiny muted">{v.opening}</div>
            </a>))}
          </div>
        </>
      )}
      <div className="stack" style={{ marginTop: 12 }}>
        <button className="btn primary block" onClick={() => setLogging(true)}>Log a wear</button>
        {c.override !== 'exclude' && <button className="btn block" onClick={() => setOverride('exclude')}>Exclude from recommendations</button>}
        {c.override && <button className="btn block" onClick={() => setOverride(null)}>Allow in recommendations again</button>}
        {(c.source === 'manual' || c.source === 'imported') && <button className="btn danger block" onClick={async () => { if (confirm('Delete this combo?')) { await db.combos.delete(c.id); go('combos'); } }}>Delete combo</button>}
      </div>
      {logging && <Sheet title="Log this wear" onClose={() => setLogging(false)}><LogForm initial={{ comboId: c.id, fragranceIds: c.fragranceIds, sprays: c.sprays }} onDone={() => setLogging(false)} /></Sheet>}
    </>
  );
}

function ComboEditorLoader({ id }: { id: string }) {
  const c = useLiveQuery(() => db.combos.get(id), [id]);
  return c ? <ComboEditor initial={c} /> : null;
}

const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);

function ComboEditor({ initial }: { initial?: Combo }) {
  const frags = useFragrances();
  const names = nameMap(frags);
  const fmap = useMemo(() => Object.fromEntries((frags ?? []).map((f) => [f.id, f])) as Record<string, Fragrance>, [frags]);
  const [c, setC] = useState<Combo | null>(initial ?? null);
  const [ids, setIds] = useState<string[]>(initial?.fragranceIds ?? []);
  const [ratio, setRatio] = useState<number[]>(initial?.ratio ?? []);
  const [risksText, setRisksText] = useState((initial?.risks ?? []).join('\n'));
  const active = (frags ?? []).filter((f) => f.status === 'owned' || f.status === 'considering');

  const toggle = (id: string) => {
    const i = ids.indexOf(id);
    if (i >= 0) { setIds(ids.filter((x) => x !== id)); setRatio(ratio.filter((_, k) => k !== i)); }
    else if (ids.length < 4) { setIds([...ids, id]); setRatio([...ratio, ids.length ? 1 : 2]); }
    setC(null);
  };
  const derive = () => {
    if (!ids.length) return;
    const built = buildCombo({ id: initial?.id ?? uid('m'), ids, ratio, cohesion: c?.cohesion ?? 3, reason: c?.cohesionReason || 'Custom combo.', source: initial?.source ?? 'manual' }, fmap);
    setC(initial ? { ...initial, ...built, opening: initial.opening, drydown: initial.drydown, cohesionReason: initial.cohesionReason, testStatus: initial.testStatus, ratings: initial.ratings, notes: initial.notes, override: initial.override, parentId: initial.parentId, variantLabel: initial.variantLabel, source: initial.source } : built);
    setRisksText(built.risks.join('\n'));
  };
  const set = (p: Partial<Combo>) => c && setC({ ...c, ...p });

  const save = async () => {
    if (!c) return;
    const sprays = Object.fromEntries(c.fragranceIds.map((id) => [id, c.sprays[id] ?? 1]));
    await db.combos.put({ ...c, sprays, risks: lines(risksText) });
    toast('Saved');
    go(`combos/${c.id}`);
  };

  return (
    <>
      <TopBar title={initial ? 'Edit combo' : 'Custom combo'} backTo={initial ? `combos/${initial.id}` : 'combos'} />
      <div className="stack">
        {!initial && (
          <div><span className="label">Pick 1–4 fragrances in application order (first = dominant)</span>
            <div className="chips wrap">{active.map((f) => <button key={f.id} className={`chip ${ids.includes(f.id) ? 'on' : ''}`} onClick={() => toggle(f.id)}>{ids.includes(f.id) ? `${ids.indexOf(f.id) + 1}. ` : ''}{names[f.id]}</button>)}</div>
          </div>
        )}
        {ids.length > 0 && (
          <div><span className="label">Ratio parts</span>
            <div className="grid2">{ids.map((id, i) => (
              <label key={id} className="row"><span className="grow small">{names[id]}</span>
                <input className="input mono" style={{ width: 80 }} type="number" step={0.5} min={0.5} value={ratio[i]} onChange={(e) => { const r = [...ratio]; r[i] = Number(e.target.value); setRatio(r); }} /></label>))}
            </div>
            <button className="btn block" style={{ marginTop: 8 }} onClick={derive}>{c ? 'Recalculate sprays and tags from ratio' : 'Build from profiles'}</button>
          </div>
        )}
        {c && (
          <>
            <div><span className="label">Generous spray example</span>
              <div className="grid2">{c.fragranceIds.map((id) => (
                <label key={id} className="row"><span className="grow small">{names[id]}</span>
                  <input className="input mono" style={{ width: 70 }} type="number" min={0} value={c.sprays[id] ?? 0} onChange={(e) => set({ sprays: { ...c.sprays, [id]: Number(e.target.value) } })} /></label>))}
              </div>
            </div>
            <div className="grid2">
              <Field label="Cohesion (1–5)"><input className="input" type="number" min={1} max={5} value={c.cohesion} onChange={(e) => set({ cohesion: Math.max(1, Math.min(5, Number(e.target.value))) })} /></Field>
              <Field label="Mood label"><input className="input" value={c.variantLabel} onChange={(e) => set({ variantLabel: e.target.value })} /></Field>
            </div>
            <Field label="Cohesion reason (one line)"><input className="input" value={c.cohesionReason} onChange={(e) => set({ cohesionReason: e.target.value })} /></Field>
            <Field label="Application order and placement"><textarea className="input" value={c.application} onChange={(e) => set({ application: e.target.value })} /></Field>
            <Field label="Opening"><textarea className="input" value={c.opening} onChange={(e) => set({ opening: e.target.value })} /></Field>
            <Field label="Drydown"><textarea className="input" value={c.drydown} onChange={(e) => set({ drydown: e.target.value })} /></Field>
            <Field label="Risks (one per line)"><textarea className="input" value={risksText} onChange={(e) => setRisksText(e.target.value)} /></Field>
            <div className="grid2">
              <Field label="Min °F"><input className="input" type="number" value={c.tempRange.min} onChange={(e) => set({ tempRange: { ...c.tempRange, min: Number(e.target.value) } })} /></Field>
              <Field label="Max °F"><input className="input" type="number" value={c.tempRange.max} onChange={(e) => set({ tempRange: { ...c.tempRange, max: Number(e.target.value) } })} /></Field>
              <Field label="Projection (1–5)"><input className="input" type="number" min={1} max={5} value={c.projection} onChange={(e) => set({ projection: Number(e.target.value) })} /></Field>
              <Field label="Sweetness (0–10)"><input className="input" type="number" min={0} max={10} step={0.5} value={c.sweetness} onChange={(e) => set({ sweetness: Number(e.target.value) })} /></Field>
            </div>
            <div><span className="label">Humidity tolerance</span><Segmented value={c.humidity} onChange={(humidity) => set({ humidity })} options={HUMIDITY.map((h) => ({ value: h, label: h }))} /></div>
            <div><span className="label">Seasons</span><MultiChips value={c.seasons} onChange={(seasons) => set({ seasons })} options={SEASONS.map((s) => ({ value: s, label: s }))} /></div>
            <div><span className="label">Occasions</span><MultiChips value={c.occasions} onChange={(occasions) => set({ occasions })} options={OCCASIONS.map((o) => ({ value: o, label: OCCASION_LABELS[o] }))} /></div>
            <div><span className="label">Settings</span><MultiChips value={c.settings} onChange={(settings) => set({ settings })} options={SETTINGS.map((s) => ({ value: s, label: s }))} /></div>
            <div><span className="label">Times</span><MultiChips value={c.times} onChange={(times) => set({ times })} options={TIMES.map((t) => ({ value: t, label: t.replace('_', ' ') }))} /></div>
            <Field label="Test status">
              <select className="input" value={c.testStatus} onChange={(e) => set({ testStatus: e.target.value as Combo['testStatus'] })}>{TEST_STATUS.map((s) => <option key={s} value={s}>{TEST_LABELS[s]}</option>)}</select>
            </Field>
            <Field label="Notes"><textarea className="input" value={c.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
            <button className="btn primary block" onClick={save} disabled={!c.seasons.length || !c.occasions.length || !c.settings.length || !c.times.length}>Save</button>
          </>
        )}
      </div>
    </>
  );
}
