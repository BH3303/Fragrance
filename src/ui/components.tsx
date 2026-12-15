import { useEffect, useState, type ReactNode } from 'react';
import { PROFILE_DIMS, TEST_LABELS, isRecommendable, type Combo, type Profile, type TestStatus } from '../data/schema';
import { back } from '../lib/router';

export function Segmented<T extends string | number>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="radiogroup">
      {options.map((o) => (
        <button key={String(o.value)} role="radio" aria-checked={o.value === value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

export function Chips<T extends string>({ value, options, onChange, wrap }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; wrap?: boolean }) {
  return (
    <div className={`chips ${wrap ? 'wrap' : ''}`}>
      {options.map((o) => (
        <button key={o.value} className={`chip ${o.value === value ? 'on' : ''}`} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

export function MultiChips<T extends string>({ value, options, onChange }: { value: T[]; options: { value: T; label: string }[]; onChange: (v: T[]) => void }) {
  return (
    <div className="chips wrap">
      {options.map((o) => {
        const on = value.includes(o.value);
        return <button key={o.value} className={`chip ${on ? 'on' : ''}`} onClick={() => onChange(on ? value.filter((x) => x !== o.value) : [...value, o.value])}>{o.label}</button>;
      })}
    </div>
  );
}

export function TestBadge({ status }: { status: TestStatus }) {
  return <span className={`badge ${status}`}>{TEST_LABELS[status]}</span>;
}
export function ComboBadges({ combo }: { combo: Combo }) {
  return (
    <span className="row wrap" style={{ gap: 4 }}>
      <TestBadge status={combo.testStatus} />
      {!isRecommendable(combo) && <span className="badge excluded">Excluded</span>}
      {combo.override === 'include' && <span className="badge warn">Override: included</span>}
      {combo.variantLabel && <span className="badge">{combo.variantLabel}</span>}
    </span>
  );
}

export function Stars({ value, onChange, max = 5 }: { value?: number; onChange: (v: number | undefined) => void; max?: number }) {
  return (
    <div className="stars">
      {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
        <button key={n} className={value !== undefined && n <= value ? 'on' : ''} onClick={() => onChange(value === n ? undefined : n)} aria-label={`${n} of ${max}`}>{n}</button>
      ))}
    </div>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="sheet-head"><h2 style={{ margin: 0 }}>{title}</h2><button className="btn small" onClick={onClose}>Close</button></div>
        {children}
      </div>
    </div>
  );
}

export function TopBar({ title, backTo, right }: { title: ReactNode; backTo?: string; right?: ReactNode }) {
  return (
    <div className="topbar">
      <div className="row grow" style={{ minWidth: 0 }}>
        {backTo !== undefined && <button className="back" onClick={() => back(backTo)}>‹ Back</button>}
        {typeof title === 'string' ? <h1 style={{ fontSize: backTo !== undefined ? '1.15rem' : undefined, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</h1> : title}
      </div>
      {right}
    </div>
  );
}

export function ProfileBars({ profile }: { profile: Profile }) {
  return (
    <div className="profile">
      {PROFILE_DIMS.map((d) => (
        <div key={d} style={{ display: 'contents' }}>
          <span className="muted">{d === 'soapy' ? 'soapy/clean' : d}</span>
          <div className="bar"><i style={{ width: `${profile[d] * 10}%` }} /></div>
          <span className="mono small">{Math.round(profile[d] * 10) / 10}</span>
        </div>
      ))}
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span className="label">{label}</span>{children}</label>;
}

let toastSetter: ((s: string | null) => void) | null = null;
export function toast(msg: string) { toastSetter?.(msg); }
export function ToastHost() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { toastSetter = setMsg; return () => { toastSetter = null; }; }, []);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 2200); return () => clearTimeout(t); }, [msg]);
  return msg ? <div className="toast" role="status">{msg}</div> : null;
}

export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  }
}
