import { useState } from 'react';
import { db } from '../db/db';
import { buildPrompt, parseImport, type ImportPreview, type Target } from '../lib/claudePrompt';
import { useCombos, useFragrances } from '../lib/useData';
import { Field, copyText, toast } from '../ui/components';

export function ClaudeFlow({ target, onDone }: { target: Target; onDone: (id: string) => void }) {
  const frags = useFragrances();
  const combos = useCombos();
  const [name, setName] = useState('');
  const [reply, setReply] = useState('');
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [error, setError] = useState<string | null>(null);

  const copy = async () => {
    if (!name.trim()) { toast('Type the fragrance name first'); return; }
    const example = combos?.find((c) => c.id === 'p-hero-bdc');
    const ok = await copyText(buildPrompt(target, name.trim(), frags ?? [], example));
    toast(ok ? 'Prompt copied. Paste it into Claude.' : 'Could not copy; try again');
  };
  const validate = () => {
    setError(null); setPreview(null);
    try { setPreview(parseImport(reply, frags ?? [], new Set((combos ?? []).map((c) => c.id)))); }
    catch (e) { setError((e as Error).message); }
  };
  const merge = async () => {
    if (!preview) return;
    const { data } = preview;
    if (data.wishlistItem) {
      await db.wishlist.put(data.wishlistItem);
      toast('Added to wishlist');
      onDone(data.wishlistItem.id);
      return;
    }
    await db.transaction('rw', db.fragrances, db.combos, async () => {
      await db.fragrances.put(data.fragrance!);
      await db.combos.bulkPut(preview.combos);
    });
    toast(`Imported ${preview.combos.length} combos`);
    onDone(data.fragrance!.id);
  };

  const item = preview?.data.fragrance ?? preview?.data.wishlistItem;
  return (
    <div className="stack">
      <div className="card stack">
        <h2>1 · Copy prompt for Claude</h2>
        <Field label="Fragrance name (include house and version)"><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Velixir Icarus" /></Field>
        <button className="btn primary block" onClick={copy}>Copy prompt for Claude</button>
        <p className="tiny muted">
          {target === 'collection'
            ? 'The prompt includes your collection profiles, the exact JSON schemas and the authoring rules. It asks for every pair and trio with a cohesion score, worthwhile quads, and ratio variants.'
            : 'The prompt includes your collection profiles, the schema and the rules. It asks for the profile only.'}
        </p>
      </div>
      <div className="card stack">
        <h2>2 · Import JSON</h2>
        <textarea className="input" style={{ minHeight: 140, fontFamily: 'ui-monospace, monospace', fontSize: '.8rem' }} value={reply}
          onChange={(e) => { setReply(e.target.value); setPreview(null); }} placeholder="Paste Claude's JSON reply here" />
        <button className="btn block" onClick={validate} disabled={!reply.trim()}>Validate and preview</button>
        {error && <pre className="code" style={{ color: 'var(--danger)' }}>{error}</pre>}
      </div>
      {preview && item && (
        <div className="card stack">
          <h2>3 · Preview</h2>
          <div><b>{item.house} {item.name}</b> {item.version && <span className="muted">{item.version}</span>}</div>
          <div className="small">{item.accords.join(', ')} · {item.tempRange.min}–{item.tempRange.max}°F · projection {item.projection}/5</div>
          <div className="small muted">Opening: {item.openingPhrase}. Drydown: {item.drydownPhrase}.</div>
          {preview.data.fragrance && (
            <table className="small mono" style={{ borderCollapse: 'collapse' }}>
              <thead><tr><th style={{ textAlign: 'left' }}></th><th>Recommendable</th><th>Excluded</th><th>Variants</th></tr></thead>
              <tbody>{(['pair', 'trio', 'quad'] as const).map((k) => (
                <tr key={k}><td>{k}s</td><td style={{ textAlign: 'center' }}>{preview.counts[k].recommendable}</td><td style={{ textAlign: 'center' }}>{preview.counts[k].excluded}</td><td style={{ textAlign: 'center' }}>{preview.counts[k].variants}</td></tr>))}
              </tbody>
            </table>
          )}
          {preview.warnings.map((w) => <div key={w} className="risk">{w}</div>)}
          <button className="btn primary block" onClick={merge}>Merge into my {preview.data.fragrance ? 'collection' : 'wishlist'}</button>
        </div>
      )}
    </div>
  );
}
