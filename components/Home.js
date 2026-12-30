'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Card, Gate, count } from './parts.js';
import PlanCard from './PlanCard.js';
import Search, { loadIndex } from './Search.js';
import { recent } from './Player.js';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wrap = (k, n) => ((k % n) + n) % n;
const KEPT = 'library-topic'; // coming back from a model, the library faces the same way

export default function Home({ topics, plans, newest, total }) {
  const [at, setAt] = useState(0), [picked, setPicked] = useState({}), [state, setState] = useState({ open: false, canOpen: false }), [drawn, setDrawn] = useState(false), [leaving, setLeaving] = useState(false), [before, setBefore] = useState([]);
  const canvas = useRef(null), stage = useRef(null), rail = useRef(null), router = useRouter();
  const n = topics.length, index = wrap(at, n), topic = topics[index], m = picked[topic.slug] ?? topic.first, now = useRef(null); now.current = { m, at };

  const face = useCallback((k) => { setAt(k); try { sessionStorage.setItem(KEPT, topics[wrap(k, topics.length)].slug); } catch { /* private window */ } }, [topics]);
  const go = (i) => { let d = wrap(i - index, n); if (d > n / 2) d -= n; face(at + d); }; // the short way round

  useEffect(() => {
    let off = false, start = 0; try { start = Math.max(0, topics.findIndex((t) => t.slug === sessionStorage.getItem(KEPT))); } catch { /* private window */ }
    setAt(start);
    import('./stage.js').then(({ createStage }) => {
      if (off) return;
      stage.current = createStage(canvas.current, {
        topics, at: now.current.at, calm: still(), onState: setState, onTurn: face,
        onPick: (x) => setPicked((p) => ({ ...p, [topics[wrap(now.current.at, topics.length)].slug]: x })),
        onShelf: (t, shelf) => router.push(`/subjects/${t.slug}${shelf ? `#${shelf}` : ''}`),
      });
      stage.current.show(now.current.m, now.current.at); setDrawn(true);
    }).catch((e) => console.error(e)); // no 3D on this device: the picture behind it stays, and the lists below lead everywhere
    return () => { off = true; stage.current?.dispose(); stage.current = null; };
  }, [topics, face, router]);
  useEffect(() => { stage.current?.show(m, at); }, [m, at]);
  useEffect(() => { // keep the lit topic in sight
    const box = rail.current, b = box?.children[index]; if (b) box.scrollTo({ left: b.offsetLeft - (box.clientWidth - b.clientWidth) / 2, behavior: still() ? 'auto' : 'smooth' });
  }, [index]);
  useEffect(() => {
    const key = (e) => { if (scrollY < innerHeight / 2 && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); face(now.current.at + (e.key === 'ArrowRight' ? 1 : -1)); } };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [face]);
  useEffect(() => { // only models that are still in the library
    const slugs = recent(); if (!slugs.length) return;
    loadIndex().then(({ models }) => setBefore(slugs.map((s) => models.find((x) => x.slug === s)).filter(Boolean).map((x) => ({ ...x, lessons: x.topics.length })))).catch(() => {});
  }, []);

  const enter = (e, href) => {
    if (!stage.current || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || still()) return;
    e.preventDefault(); setLeaving(true); stage.current.dive(); setTimeout(() => router.push(href), 480);
  };
  const onShow = topic.shelves.flatMap((s) => s.models);

  return (
    <div className={`home${leaving ? ' leaving' : ''}`} style={{ '--light': topic.color }}>
      <div className="hero">
        {!drawn && <Gate />}
        <canvas ref={canvas} className={drawn ? 'on' : ''} aria-hidden="true" />
        <header className="bar"><h1 className="brand">Model Library</h1><Search big /><nav aria-label="Pages"><Link className="all" href="/plans">Study plans</Link><a className="all" href="#topics">All topics</a></nav></header>
        <section className="now" aria-live="polite">
          <h2>{m ? m.title : `No models in ${topic.name} yet`}</h2>
          {m && <Link className="enter" href={`/models/${m.slug}`} onClick={(e) => enter(e, `/models/${m.slug}`)}>Open model</Link>}
          {m && state.canOpen && <button className="apart" onClick={() => stage.current?.toggle()}>{state.open ? 'Put it together' : 'Take it apart'}</button>}
          {topic.count > 1 && <Link className="apart" href={`/subjects/${topic.slug}`}>See all {topic.count}</Link>}
          {!topic.count && topic.steps > 0 && <Link className="enter" href={`/subjects/${topic.slug}`}>See what to learn</Link>}
        </section>
        {onShow.length > 1 && <ul className="picks" aria-label={`Models in ${topic.name}`}>
          {onShow.map((x) => <li key={x.slug}><button aria-pressed={x.slug === m?.slug} onClick={() => setPicked((p) => ({ ...p, [topic.slug]: x }))}>{x.title}</button></li>)}
        </ul>}
        <nav className="rail" aria-label="Topics">
          <button className="turn" aria-label="Previous topic" onClick={() => face(at - 1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
          <div ref={rail}>{topics.map((t, i) => <button key={t.slug} className={t.count ? '' : 'empty'} aria-pressed={i === index} style={{ '--own': t.color }} onClick={() => go(i)}>{t.name}{t.count > 0 && <span>{t.count}</span>}</button>)}</div>
          <button className="turn" aria-label="Next topic" onClick={() => face(at + 1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>
        </nav>
      </div>
      <main>
        {plans.length > 0 && <section className="shelf"><h2>Study plans</h2><ul className="plans">{plans.map((p) => <li key={p.slug}><PlanCard p={p} /></li>)}</ul></section>}
        {before.length > 0 && <Row name="Carry on" models={before} />}
        {total > 4 && <Row name="Newest models" models={newest} />}
        <section id="topics" className="shelf">
          <h2>All topics</h2>
          <ul className="topics">{topics.map((t) => (
            <li key={t.slug} style={{ '--own': t.color }}>
              <h3>{t.count || t.steps ? <Link href={`/subjects/${t.slug}`}>{t.name}</Link> : t.name}</h3>
              <p>{[t.count ? count(t.count, 'model') : 'No models yet', t.steps > 0 && count(t.steps, 'study step')].filter(Boolean).join(', ')}</p>
              <ul>{t.shelves.map((s) => <li key={s.slug}>{s.count || s.steps ? <Link href={`/subjects/${t.slug}#${s.slug}`}>{s.name}{s.count > 0 && <span> {s.count}</span>}</Link> : s.name}</li>)}</ul>
            </li>
          ))}</ul>
        </section>
      </main>
    </div>
  );
}

const Row = ({ name, models }) => <section className="shelf"><h2>{name}</h2><ul className="cards">{models.map((x) => <li key={x.slug}><Card m={x} /></li>)}</ul></section>;
