'use client';
import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { search } from '../lib/search.js';

let index = null; // loaded once, when someone first starts to search
export const loadIndex = () => (index ??= fetch('/index.json').then((r) => { if (!r.ok) throw new Error(`index.json: ${r.status}`); return r.json(); }).catch((e) => { index = null; throw e; }));

export function useResults(q) {
  const [found, setFound] = useState(null), [broken, setBroken] = useState(false);
  useEffect(() => {
    let on = true;
    if (!q.trim()) { setFound(null); return; }
    loadIndex().then((i) => { if (on) { setBroken(false); setFound(search(i, q)); } }).catch(() => { if (on) setBroken(true); });
    return () => { on = false; };
  }, [q]);
  return { found, broken };
}

const SHOWN = 7;
export default function Search({ q = '', big = false }) {
  const [text, setText] = useState(q), [open, setOpen] = useState(false), [at, setAt] = useState(-1);
  const { found, broken } = useResults(text), id = useId(), input = useRef(null), router = useRouter();
  useEffect(() => { setText(q); }, [q]);
  useEffect(() => { // the / key jumps to the search box
    const key = (e) => { if (e.key === '/' && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) { e.preventDefault(); input.current?.focus(); } };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, []);

  const top = found?.slice(0, SHOWN) ?? [], more = (found?.length ?? 0) > SHOWN, rows = top.length + more, all = `/search?q=${encodeURIComponent(text.trim())}`;
  const show = open && text.trim() && (found || broken);
  const go = (href) => { setOpen(false); input.current?.blur(); router.push(href); };
  const key = (e) => {
    if (e.key === 'Escape') { if (open && text) { e.preventDefault(); setOpen(false); } setAt(-1); }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && rows) { e.preventDefault(); setOpen(true); setAt((at + (e.key === 'ArrowDown' ? 1 : at < 0 ? 0 : -1) + rows) % rows); }
  };
  const send = (e) => { e.preventDefault(); if (text.trim()) go(top[at]?.href ?? all); };

  return (
    <form className={`search${big ? ' big' : ''}`} role="search" action="/search" onSubmit={send} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></svg>
      <input ref={input} name="q" type="search" autoComplete="off" value={text} placeholder={big ? 'What do you want to learn?' : 'Search'} aria-label="Search models and lessons" role="combobox" aria-expanded={!!show} aria-controls={id} aria-autocomplete="list" aria-activedescendant={show && at >= 0 ? `${id}-${at}` : undefined}
        onFocus={() => { loadIndex().catch(() => {}); setOpen(true); }} onChange={(e) => { setText(e.target.value); setOpen(true); setAt(-1); }} onKeyDown={key} />
      <div id={id} className="found" role="listbox" aria-label="Results" hidden={!show}>
        {broken ? <p>Search could not load. Check your connection and try again.</p> : top.map((x, i) => (
          <Link key={x.href + x.kind} id={`${id}-${i}`} role="option" aria-selected={i === at} tabIndex={-1} href={x.href} style={{ '--own': x.color }} onClick={() => setOpen(false)} onPointerMove={() => { if (at !== i) setAt(i); }}><Hit x={x} /></Link>
        ))}
        {more && <Link id={`${id}-${SHOWN}`} role="option" aria-selected={at === SHOWN} tabIndex={-1} className="more" href={all} onClick={() => setOpen(false)} onPointerMove={() => { if (at !== SHOWN) setAt(SHOWN); }}>See all {found.length} results</Link>}
        {found && !found.length && !broken && <p>Nothing found for “{text.trim()}”. Try a shorter or simpler word.</p>}
      </div>
    </form>
  );
}

export const Hit = ({ x }) => <>{x.thumb ? <img src={x.thumb} alt="" loading="lazy" /> : <i />}<span><b>{x.title}</b><small>{x.note}</small></span></>;
