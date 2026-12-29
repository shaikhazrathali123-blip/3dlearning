'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

// Kept in the address, so Back returns to the same model and a subject can be shared as a link.
function setParams(changes) {
  const next = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(changes)) if (value) next.set(key, value); else next.delete(key);
  window.history.replaceState(null, '', next.size ? `?${next}` : window.location.pathname);
}

export default function Library({ models }) {
  const params = useSearchParams();
  return <Deck models={models} subject={params.get('subject') ?? ''} q={params.get('q') ?? ''} chosen={params.get('model')} live />;
}

export function Deck({ models, subject = '', q = '', chosen = null, live = false }) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean), subjects = [...new Set(models.map((m) => m.subject))].sort();
  const shown = models.filter((m) => (!subject || m.subject === subject) && words.every((w) => `${m.title} ${m.subject} ${m.summary}`.toLowerCase().includes(w)));
  const m = shown.find((x) => x.slug === chosen) ?? shown[0], many = models.length > 1;
  const [state, setState] = useState({ open: false, canOpen: false }), [failed, setFailed] = useState(false), [leaving, setLeaving] = useState(false);
  const canvas = useRef(null), stage = useRef(null), latest = useRef(m), router = useRouter();
  latest.current = m ?? latest.current;

  useEffect(() => {
    if (!live) return;
    let off = false;
    import('./stage.js').then(({ createStage }) => {
      if (off) return;
      stage.current = createStage(canvas.current, { calm: matchMedia('(prefers-reduced-motion: reduce)').matches, onState: setState });
      if (latest.current) stage.current.show(latest.current);
    }).catch((e) => { console.error(e); if (!off) setFailed(true); }); // no 3D on this device: the picture is shown instead
    return () => { off = true; stage.current?.dispose(); stage.current = null; };
  }, [live]);
  useEffect(() => { if (m) stage.current?.show(m); }, [m]);

  const row = useRef(null);
  useEffect(() => { row.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [m?.slug]);
  const step = (e) => {
    const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const next = shown[(shown.indexOf(m) + by + shown.length) % shown.length];
    setParams({ model: next.slug });
    e.currentTarget.querySelectorAll('button')[shown.indexOf(next)].focus();
  };
  const enter = (e) => {
    if (!stage.current || e.ctrlKey || e.metaKey || e.shiftKey || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault(); setLeaving(true); stage.current.dive();
    setTimeout(() => router.push(`/models/${m.slug}`), 520);
  };

  return (
    <div className={`deck${many ? ' many' : ''}${leaving ? ' leaving' : ''}`} style={{ '--light': (m ?? latest.current)?.color }}>
      {failed ? m?.cover && <img className="still" src={m.cover} alt="" /> : <canvas ref={canvas} aria-hidden="true" />}
      <header>
        <p className="brand">Model Library</p>
        {many && <div className="find">
          <div className="subjects" role="group" aria-label="Subject">
            {['', ...subjects].map((s) => <button key={s} aria-pressed={s === subject} onClick={() => setParams({ subject: s })}>{s || 'All'}</button>)}
          </div>
          <input type="search" aria-label="Search models" placeholder="Search models" value={q} onChange={(e) => setParams({ q: e.target.value })} />
        </div>}
      </header>
      <main>
        <h1>Take things apart to see how they work</h1>
        {m ? <section key={m.slug} className="words" aria-live="polite">
          <h2>{m.title}</h2>
          <p className="summary">{m.summary}</p>
          <div className="acts">
            <Link className="enter" href={`/models/${m.slug}`} onClick={enter}>Open model</Link>
            {state.canOpen && !failed && <button className="apart" onClick={() => stage.current?.toggle()}>{state.open ? 'Put it together' : 'Take it apart'}</button>}
          </div>
          {m.device && <p className="device">{m.device}</p>}
        </section> : <section className="words" role="status">
          <h2>No match</h2>
          <div className="acts"><button className="apart" onClick={() => setParams({ q: '', subject: '' })}>Show all models</button></div>
        </section>}
      </main>
      {many && shown.length > 0 && <nav aria-label="Models" onKeyDown={step}>
        {shown.map((x) => <button key={x.slug} ref={x === m ? row : null} aria-pressed={x === m} style={{ '--own': x.color }} onClick={() => setParams({ model: x.slug })}><b>{x.title}</b><span>{x.subject}</span></button>)}
      </nav>}
    </div>
  );
}
