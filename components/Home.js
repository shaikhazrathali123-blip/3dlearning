'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Card, Doors, Gate } from './parts.js';
import Search, { loadIndex } from './Search.js';
import { recent } from './Player.js';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function Home({ first, doors, newest, total }) {
  const [m, setM] = useState(first), [state, setState] = useState({ open: false, canOpen: false }), [drawn, setDrawn] = useState(false), [leaving, setLeaving] = useState(false), [before, setBefore] = useState([]);
  const canvas = useRef(null), stage = useRef(null), latest = useRef(m), wait = useRef(0), router = useRouter();
  latest.current = m;

  useEffect(() => {
    let off = false;
    import('./stage.js').then(({ createStage }) => {
      if (off) return;
      stage.current = createStage(canvas.current, { calm: still(), onState: setState });
      stage.current.show(latest.current); setDrawn(true);
    }).catch((e) => console.error(e)); // no 3D on this device: the picture behind it stays
    return () => { off = true; clearTimeout(wait.current); stage.current?.dispose(); stage.current = null; };
  }, []);
  useEffect(() => { stage.current?.show(m); }, [m]);
  useEffect(() => { // only models that are still in the library
    const slugs = recent(); if (!slugs.length) return;
    loadIndex().then(({ models }) => setBefore(slugs.map((s) => models.find((x) => x.slug === s)).filter(Boolean).map((x) => ({ ...x, lessons: x.topics.length })))).catch(() => {});
  }, []);

  // Resting on a door shows its newest model in the gateway.
  const peek = (d) => { clearTimeout(wait.current); if (d) wait.current = setTimeout(() => setM(d.newest), 220); };
  const enter = (e, href) => {
    if (!stage.current || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || still()) return;
    e.preventDefault(); clearTimeout(wait.current); setLeaving(true); stage.current.dive();
    setTimeout(() => router.push(href), 480);
  };

  return (
    <div className={`home${leaving ? ' leaving' : ''}`} style={{ '--light': m.color }}>
      <div className="hero">
        <Gate />
        <canvas ref={canvas} className={drawn ? 'on' : ''} aria-hidden="true" />
        <header className="bar"><span className="brand">Model Library</span></header>
        <div className="ask">
          <h1>Take things apart to see how they work</h1>
          <Search big />
        </div>
        <section className="now" aria-label="In the gateway">
          <h2>{m.title}</h2>
          <Link className="enter" href={`/models/${m.slug}`} onClick={(e) => enter(e, `/models/${m.slug}`)}>Open model</Link>
          {state.canOpen && <button className="apart" onClick={() => stage.current?.toggle()}>{state.open ? 'Put it together' : 'Take it apart'}</button>}
        </section>
      </div>
      <main>
        <section aria-label="Subjects"><Doors doors={doors} onPeek={peek} onEnter={enter} /></section>
        {before.length > 0 && <Row name="Carry on" models={before} />}
        {total > 4 && <Row name="Newest models" models={newest} />}
      </main>
    </div>
  );
}

const Row = ({ name, models }) => <section className="shelf"><h2>{name}</h2><ul className="cards">{models.map((x) => <li key={x.slug}><Card m={x} /></li>)}</ul></section>;
