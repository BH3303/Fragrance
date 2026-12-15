import { useEffect, useState } from 'react';

function parse() {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [path, qs = ''] = raw.split('?');
  return { parts: (path || 'today').split('/').map(decodeURIComponent), query: new URLSearchParams(qs) };
}

/** Tiny hash router: "#/combos/p-hero-hawas?x=1" -> parts ["combos", "p-hero-hawas"], query x=1. */
export function useRoute(): { parts: string[]; query: URLSearchParams } {
  const [r, setR] = useState(parse);
  useEffect(() => {
    const on = () => { setR(parse()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return r;
}
export function go(path: string) { window.location.hash = '#/' + path; }
export function back(fallback: string) {
  if (window.history.length > 1) window.history.back(); else go(fallback);
}
