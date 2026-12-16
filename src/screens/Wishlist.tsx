import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { WISH_LABELS, WISH_STATUS, type WishStatus } from '../data/schema';
import { advise, VERDICT_LABELS, type Verdict } from '../engine/advisor';
import { useFragrances, useReferences, useWishlist } from '../lib/useData';
import { go } from '../lib/router';
import { Field, ProfileBars, Segmented, TopBar, toast } from '../ui/components';
import { ClaudeFlow } from './ClaudeFlow';

const VERDICT_CLASS: Record<Verdict, string> = { worthwhile: 'tested', sample_first: 'partial', redundant: 'warn', not_priority: 'prediction' };

export function Wishlist({ params }: { params: string[] }) {
  if (params[0] === 'new') return <><TopBar title="Add to wishlist" backTo="wishlist" /><ClaudeFlow target="wishlist" onDone={(id) => go(`wishlist/${id}`)} /></>;
  if (params[0]) return <Advisor id={params[0]} />;
  return <WishList />;
}

function WishList() {
  const items = useWishlist();
  const frags = useFragrances();
  const refs = useReferences();
  const [filter, setFilter] = useState<'active' | 'all'>('active');
  const shown = (items ?? []).filter((w) => filter === 'all' || w.status !== 'bought');
  const order: Record<WishStatus, number> = { candidate: 0, sample_first: 1, not_priority: 2, bought: 3 };
  return (
    <>
      <TopBar title="Wishlist" right={<a className="btn primary small" href="#/wishlist/new">+ Add</a>} />
      <div style={{ marginBottom: 10 }}><Segmented value={filter} onChange={setFilter} options={[{ value: 'active', label: 'Active' }, { value: 'all', label: 'All' }]} /></div>
      <p className="small muted" style={{ margin: '0 4px 10px' }}>Tap an item for the Purchase Advisor. Verdicts come from profiles only, never price or brand.</p>
      <div className="list">
        {shown.sort((a, b) => order[a.status] - order[b.status] || a.name.localeCompare(b.name)).map((w) => {
          const a = frags && refs ? advise(w, frags, refs) : null;
          return (
            <a key={w.id} className="listitem" href={`#/wishlist/${w.id}`}>
              <div className="row between"><b>{w.house} {w.name}</b><span className="badge">{WISH_LABELS[w.status]}</span></div>
              {w.userNotes && <div className="small muted">{w.userNotes}</div>}
              {a && <div className="row" style={{ marginTop: 4, gap: 6 }}><span className={`badge ${VERDICT_CLASS[a.verdict]}`}>{VERDICT_LABELS[a.verdict]}</span><span className="tiny muted">closest: {a.closest[0]?.fragrance.name} ({a.closest[0]?.level})</span></div>}
            </a>
          );
        })}
      </div>
    </>
  );
}

function Advisor({ id }: { id: string }) {
  const w = useLiveQuery(() => db.wishlist.get(id), [id]);
  const frags = useFragrances();
  const refs = useReferences();
  const [notes, setNotes] = useState<string | null>(null);
  if (w === undefined || !frags || !refs) return null;
  if (!w) return <TopBar title="Not found" backTo="wishlist" />;
  const a = advise(w, frags, refs);
  return (
    <>
      <TopBar title={`${w.house} ${w.name}`} backTo="wishlist" />
      <div className="card">
        <div className="row between"><span className={`badge ${VERDICT_CLASS[a.verdict]}`} style={{ fontSize: '.9rem' }}>{VERDICT_LABELS[a.verdict]}</span><span className="tiny muted">lane: {a.lane}</span></div>
        <div style={{ marginTop: 8 }}>{a.reasons.map((r) => <p key={r} className="small">{r}</p>)}</div>
      </div>
      <div className="section-title">1 · Its profile in practical terms</div>
      <div className="card">
        {a.practical.map((p) => <p key={p} className="small">{p}</p>)}
        <p className="tiny muted" style={{ marginTop: 6 }}>Notes: {[...w.notes.top, ...w.notes.heart, ...w.notes.base].join(', ')}</p>
        <details style={{ marginTop: 8 }}><summary className="small">Profile scores</summary><ProfileBars profile={w.profile} /></details>
      </div>
      <div className="section-title">2 · Closest bottles you own</div>
      <div className="list">
        {a.closest.map((c) => (
          <a key={c.fragrance.id} className="listitem" href={`#/collection/${c.fragrance.id}`}>
            <div className="row between"><b className="small">{c.fragrance.name}</b><span className={`badge ${c.level === 'substantial' ? 'warn' : c.level === 'moderate' ? 'partial' : ''}`}>{c.level} overlap</span></div>
            <div className="tiny muted">{c.shared.length ? `Shared notes: ${c.shared.join(', ')}` : 'No shared notes'}{c.fragrance.status === 'considering' ? ' · you are considering letting this go' : ''}</div>
          </a>
        ))}
        {a.cleanReference && (
          <div className="card tight small">Clean-scent reference: closest to <b>{a.cleanReference.reference.name}</b> ({a.cleanReference.level} overlap). {a.cleanReference.reference.why}</div>
        )}
      </div>
      <div className="section-title">3 · What gap it would fill</div>
      <div className="card small">{a.gaps.text}</div>
      <div className="section-title">4 · Verdict</div>
      <div className="card small"><b>{VERDICT_LABELS[a.verdict]}.</b> {a.reasons[0]}</div>
      <div className="section-title">My notes and status</div>
      <div className="card stack">
        <Segmented value={w.status} onChange={(status) => db.wishlist.update(w.id, { status })} options={WISH_STATUS.map((s) => ({ value: s, label: WISH_LABELS[s] }))} />
        <Field label="Notes"><textarea className="input" value={notes ?? w.userNotes} onChange={(e) => setNotes(e.target.value)} onBlur={() => { if (notes !== null) { db.wishlist.update(w.id, { userNotes: notes }); toast('Saved'); } }} /></Field>
        {w.status === 'bought' && <p className="tiny muted">Bought it? Add it to the Collection with "Copy prompt for Claude" so it gets its pairs, trios and variants.</p>}
        <button className="btn danger small" onClick={async () => { if (confirm('Remove from wishlist?')) { await db.wishlist.delete(w.id); go('wishlist'); } }}>Remove</button>
      </div>
    </>
  );
}
