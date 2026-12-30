'use client';
// Which steps a student has ticked. It stays on this device, and one step counts in every plan.
import { useSyncExternalStore } from 'react';

const KEY = 'library-learned', NONE = new Set(), ears = new Set();
let now = null;
const load = () => { try { const l = JSON.parse(localStorage.getItem(KEY)); return new Set(Array.isArray(l) ? l.filter((x) => typeof x === 'string') : []); } catch { return new Set(); } };
const tell = () => ears.forEach((f) => f());
const listen = (f) => {
  const other = (e) => { if (e.key === KEY || e.key === null) { now = null; tell(); } }; // changed in another tab
  ears.add(f); addEventListener('storage', other); return () => { ears.delete(f); removeEventListener('storage', other); };
};
export const useLearned = () => useSyncExternalStore(listen, () => (now ??= load()), () => NONE);
export function mark(ids, on) {
  const next = new Set(now ?? load()); for (const id of ids) if (on) next.add(id); else next.delete(id);
  now = next; try { localStorage.setItem(KEY, JSON.stringify([...next])); } catch { /* storage is off: kept until the page closes */ } tell();
}
