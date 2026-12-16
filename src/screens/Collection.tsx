import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import {
  FRAGRANCE_STATUS, HUMIDITY, OCCASIONS, OCCASION_LABELS, PROFILE_DIMS, STATUS_LABELS, TIERS, TIMES,
  type Fragrance,
} from '../data/schema';
import { soloCombo } from '../data/build';
import { sprayString } from '../data/derive';
import { comboTitle, nameMap, slug, useCombos, useFragrances, useWearLogs } from '../lib/useData';
import { go } from '../lib/router';
import { ComboBadges, Field, MultiChips, ProfileBars, Segmented, TopBar, toast } from '../ui/components';
import { ClaudeFlow } from './ClaudeFlow';

export function Collection({ params }: { params: string[] }) {
  if (params[0] === 'new') return <AddBottle />;
  if (params[0] && params[1] === 'edit') return <EditBottle id={params[0]} />;
  if (params[0]) return <BottleDetail id={params[0]} />;
  return <CollectionList />;
}

function CollectionList() {
  const frags = useFragrances();
  const combos = useCombos();
  const order = ['owned', 'considering', 'sold', 'gave_away'] as const;
  return (
    <>
      <TopBar title="Collection" right={<a className="btn primary small" href="#/collection/new">+ Add</a>} />
      {order.map((st) => {
        const list = (frags ?? []).filter((f) => f.status === st).sort((a, b) => a.name.localeCompare(b.name));
        if (!list.length) return null;
        return (
          <div key={st}>
            <div className="section-title">{STATUS_LABELS[st]} · {list.length}</div>
            <div className="list">
              {list.map((f) => {
                const n = combos?.filter((c) => c.fragranceIds.includes(f.id) && c.cohesion >= 3 && !c.parentId).length ?? 0;
                return (
                  <a key={f.id} className="listitem" href={`#/collection/${f.id}`}>
                    <div className="row between"><b>{f.name}</b>{f.tier !== 'regular' && <span className="badge">{f.tier === 'favorite' ? 'Favorite' : f.tier === 'cold_favorite' ? 'Cold-weather favorite' : 'Near favorite'}</span>}</div>
                    <div className="small muted">{[f.house, f.version].filter(Boolean).join(' · ')}</div>
                    <div className="small">{f.role}</div>
                    <div className="tiny muted">{f.accords.slice(0, 4).join(', ')} · {f.tempRange.min}–{f.tempRange.max}°F · in {n} combos</div>
                  </a>
                );
              })}
            </div>
          </div>
        );
      })}
    </>
  );
}

function BottleDetail({ id }: { id: string }) {
  const f = useLiveQuery(() => db.fragrances.get(id), [id]);
  const frags = useFragrances();
  const combos = useCombos();
  const logs = useWearLogs();
  const [showAll, setShowAll] = useState(false);
  if (f === undefined) return null;
  if (!f) return <><TopBar title="Not found" backTo="collection" /></>;
  const names = nameMap(frags);
  const mine = (combos ?? []).filter((c) => c.fragranceIds.includes(id) && !c.parentId && c.fragranceIds.length > 1);
  const rec = [...mine].sort((a, b) => b.cohesion - a.cohesion || a.fragranceIds.length - b.fragranceIds.length);
  const strong = mine.filter((c) => c.cohesion >= 3).length;
  const myLogs = (logs ?? []).filter((l) => l.fragranceIds.includes(id));
  return (
    <>
      <TopBar title={f.name} backTo="collection" right={<a className="btn small" href={`#/collection/${id}/edit`}>Edit</a>} />
      <div className="card">
        <div className="small muted">{[f.house, f.version, STATUS_LABELS[f.status]].filter(Boolean).join(' · ')}</div>
        <p>{f.role}</p>
        <dl className="kv" style={{ marginTop: 8 }}>
          <dt>Top</dt><dd>{f.notes.top.join(', ')}</dd>
          <dt>Heart</dt><dd>{f.notes.heart.join(', ')}</dd>
          <dt>Base</dt><dd>{f.notes.base.join(', ')}</dd>
          <dt>Accords</dt><dd>{f.accords.join(', ')}</dd>
          <dt>Family</dt><dd>{f.family}</dd>
          <dt>Projection</dt><dd>{f.projection}/5 · longevity {f.longevity}/5</dd>
          <dt>Best at</dt><dd>{f.tempRange.min}–{f.tempRange.max}°F · humidity {f.humidity}</dd>
          <dt>Occasions</dt><dd>{f.occasions.map((o) => OCCASION_LABELS[o]).join(', ')}</dd>
        </dl>
        {f.notesSource && <p className="tiny muted" style={{ marginTop: 6 }}>Notes: {f.notesSource}</p>}
        {f.personalNotes && <p className="small" style={{ marginTop: 8 }}>{f.personalNotes}</p>}
      </div>
      <div className="card"><h2>Profile</h2><ProfileBars profile={f.profile} /></div>
      <div className="section-title">In {mine.length} combos ({strong} with cohesion 3+, {mine.length - strong} low)</div>
      <div className="list">
        {(showAll ? rec : rec.slice(0, 12)).map((c) => (
          <a key={c.id} className="listitem" href={`#/combos/${c.id}`}>
            <div className="row between"><b className="small">{comboTitle(c, names)}</b><span className="tiny muted">cohesion {c.cohesion}</span></div>
            <div className="tiny mono">{sprayString(c, names)}</div>
            <ComboBadges combo={c} />
          </a>
        ))}
        {rec.length > 12 && !showAll && <button className="btn" onClick={() => setShowAll(true)}>Show all {rec.length}</button>}
        <a className="btn" href={`#/combos?f=${id}`}>Browse in Combos</a>
      </div>
      <div className="section-title">My wear history · {myLogs.length}</div>
      <div className="list">
        {myLogs.map((l) => (
          <a key={l.id} className="listitem" href={`#/log/${l.id}`}>
            <div className="row between"><span className="small">{comboTitle(l, names)}</span><span className="tiny muted">{new Date(l.date).toLocaleDateString()}</span></div>
            <div className="tiny muted">{l.sprays[id] ?? 0} sprays{l.ratings.drydown ? ` · drydown ${l.ratings.drydown}/5` : ''}</div>
          </a>
        ))}
        {!myLogs.length && <div className="empty small">Not worn yet.</div>}
      </div>
    </>
  );
}

function AddBottle() {
  const [manual, setManual] = useState(false);
  if (manual) return <><TopBar title="Add bottle" backTo="collection" /><FragranceForm onSaved={(id) => go(`collection/${id}`)} /></>;
  return (
    <>
      <TopBar title="Add bottle" backTo="collection" />
      <ClaudeFlow target="collection" onDone={(id) => go(`collection/${id}`)} />
      <div className="section-title">Or</div>
      <button className="btn block" onClick={() => setManual(true)}>Enter the profile by hand</button>
      <p className="tiny muted">A hand-entered bottle gets a solo entry; build combos for it on the Combos screen or with the Claude prompt later.</p>
    </>
  );
}

function EditBottle({ id }: { id: string }) {
  const f = useLiveQuery(() => db.fragrances.get(id), [id]);
  if (!f) return null;
  return (
    <>
      <TopBar title={`Edit ${f.name}`} backTo={`collection/${id}`} />
      <FragranceForm initial={f} onSaved={() => go(`collection/${id}`)} />
      <button className="btn danger block" style={{ marginTop: 16 }} onClick={async () => {
        const n = await db.combos.where('fragranceIds').equals(id).count();
        if (!confirm(`Remove ${f.name} and its ${n} combos from the index? Wear history is kept. (To keep it for reference, set status to Sold or Gave away instead.)`)) return;
        await db.transaction('rw', db.fragrances, db.combos, async () => {
          await db.combos.where('fragranceIds').equals(id).delete();
          await db.fragrances.delete(id);
        });
        go('collection');
      }}>Remove bottle</button>
    </>
  );
}

const list = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

export function FragranceForm({ initial, onSaved }: { initial?: Fragrance; onSaved: (id: string) => void }) {
  const frags = useFragrances();
  const [f, setF] = useState<Fragrance>(initial ?? {
    id: '', name: '', house: '', version: '', status: 'owned', role: '', tier: 'regular', personalNotes: '', notesSource: '',
    notes: { top: [], heart: [], base: [] }, accords: [], family: '',
    profile: Object.fromEntries(PROFILE_DIMS.map((d) => [d, 3])) as Fragrance['profile'],
    projection: 3, longevity: 3, tempRange: { min: 45, max: 80 }, humidity: 'med',
    occasions: ['class'], times: ['morning', 'afternoon', 'evening'], openingPhrase: '', drydownPhrase: '',
  });
  const [text, setText] = useState({ top: f.notes.top.join(', '), heart: f.notes.heart.join(', '), base: f.notes.base.join(', '), accords: f.accords.join(', ') });
  const set = (p: Partial<Fragrance>) => setF({ ...f, ...p });

  const save = async () => {
    if (!f.name.trim()) { toast('Name is required'); return; }
    const out: Fragrance = {
      ...f, id: f.id || slug(f.name),
      notes: { top: list(text.top), heart: list(text.heart), base: list(text.base) },
      accords: list(text.accords).length ? list(text.accords) : ['unspecified'],
      family: f.family || 'Unspecified', role: f.role || f.name,
      openingPhrase: f.openingPhrase || list(text.top).slice(0, 3).join(', ') || f.name,
      drydownPhrase: f.drydownPhrase || list(text.base).slice(0, 3).join(', ') || f.name,
    };
    if (!initial && (await db.fragrances.get(out.id))) out.id = `${out.id}-${Date.now().toString(36)}`;
    await db.transaction('rw', db.fragrances, db.combos, async () => {
      await db.fragrances.put(out);
      if (!(await db.combos.get(`s-${out.id}`))) {
        await db.combos.put(soloCombo(out, Object.fromEntries((frags ?? []).map((x) => [x.id, x]))));
      }
    });
    toast('Saved');
    onSaved(out.id);
  };

  return (
    <div className="stack">
      <Field label="Name"><input className="input" value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
      <div className="grid2">
        <Field label="House"><input className="input" value={f.house} onChange={(e) => set({ house: e.target.value })} /></Field>
        <Field label="Concentration / version"><input className="input" value={f.version} onChange={(e) => set({ version: e.target.value })} /></Field>
      </div>
      <Field label="Status">
        <select className="input" value={f.status} onChange={(e) => set({ status: e.target.value as Fragrance['status'] })}>
          {FRAGRANCE_STATUS.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
        </select>
      </Field>
      <Field label="Role in collection"><input className="input" value={f.role} onChange={(e) => set({ role: e.target.value })} /></Field>
      <Field label="Tier">
        <select className="input" value={f.tier} onChange={(e) => set({ tier: e.target.value as Fragrance['tier'] })}>
          {TIERS.map((t) => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
        </select>
      </Field>
      <Field label="Top notes (comma separated)"><input className="input" value={text.top} onChange={(e) => setText({ ...text, top: e.target.value })} /></Field>
      <Field label="Heart notes"><input className="input" value={text.heart} onChange={(e) => setText({ ...text, heart: e.target.value })} /></Field>
      <Field label="Base notes"><input className="input" value={text.base} onChange={(e) => setText({ ...text, base: e.target.value })} /></Field>
      <Field label="Main accords"><input className="input" value={text.accords} onChange={(e) => setText({ ...text, accords: e.target.value })} /></Field>
      <Field label="Family"><input className="input" value={f.family} onChange={(e) => set({ family: e.target.value })} /></Field>
      <div className="card tight">
        <span className="label">Profile scores (0–10)</span>
        <div className="profile">
          {PROFILE_DIMS.map((d) => (
            <div key={d} style={{ display: 'contents' }}>
              <span className="muted">{d}</span>
              <input type="range" min={0} max={10} value={f.profile[d]} onChange={(e) => set({ profile: { ...f.profile, [d]: Number(e.target.value) } })} />
              <span className="mono small">{f.profile[d]}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="grid2">
        <Field label="Projection (1–5)"><input className="input" type="number" min={1} max={5} value={f.projection} onChange={(e) => set({ projection: Number(e.target.value) })} /></Field>
        <Field label="Longevity (1–5)"><input className="input" type="number" min={1} max={5} value={f.longevity} onChange={(e) => set({ longevity: Number(e.target.value) })} /></Field>
        <Field label="Ideal min °F"><input className="input" type="number" value={f.tempRange.min} onChange={(e) => set({ tempRange: { ...f.tempRange, min: Number(e.target.value) } })} /></Field>
        <Field label="Ideal max °F"><input className="input" type="number" value={f.tempRange.max} onChange={(e) => set({ tempRange: { ...f.tempRange, max: Number(e.target.value) } })} /></Field>
      </div>
      <div><span className="label">Humidity tolerance</span><Segmented value={f.humidity} onChange={(humidity) => set({ humidity })} options={HUMIDITY.map((h) => ({ value: h, label: h }))} /></div>
      <div><span className="label">Best occasions</span><MultiChips value={f.occasions} onChange={(occasions) => set({ occasions })} options={OCCASIONS.map((o) => ({ value: o, label: OCCASION_LABELS[o] }))} /></div>
      <div><span className="label">Best times</span><MultiChips value={f.times} onChange={(times) => set({ times })} options={TIMES.map((t) => ({ value: t, label: t.replace('_', ' ') }))} /></div>
      <Field label="How the opening smells (short phrase)"><input className="input" value={f.openingPhrase} onChange={(e) => set({ openingPhrase: e.target.value })} /></Field>
      <Field label="How the drydown smells (short phrase)"><input className="input" value={f.drydownPhrase} onChange={(e) => set({ drydownPhrase: e.target.value })} /></Field>
      <Field label="Where the notes came from"><input className="input" placeholder="e.g. Fragrantica, Dec 2026" value={f.notesSource} onChange={(e) => set({ notesSource: e.target.value })} /></Field>
      <Field label="My notes"><textarea className="input" value={f.personalNotes} onChange={(e) => set({ personalNotes: e.target.value })} /></Field>
      <button className="btn primary block" onClick={save}>Save</button>
    </div>
  );
}
