'use client';
// One study plan as a map: levels from left to right, a lane for each topic, and lines from each step to the steps it opens.
// On a phone the same steps become a list, level by level.
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Hit } from './Search.js';
import { mark, useLearned } from './learned.js';

const Tick = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;

export default function Plan({ slug, end, levels }) {
  const learned = useLearned(), [open, setOpen] = useState(null), [hot, setHot] = useState(null), [lines, setLines] = useState([]);
  const map = useRef(null), sheet = useRef(null);
  const { steps, byId, lanes, opens } = useMemo(() => {
    const all = levels.flatMap((l, level) => l.steps.map((s) => ({ ...s, level }))), ids = new Map(all.map((s) => [s.id, s]));
    return { steps: all, byId: ids, lanes: [...new Map(all.map((s) => [s.topic, s])).values()].map(({ topic, topicSlug, color }) => ({ topic, topicSlug, color })), opens: Map.groupBy ? Map.groupBy(all.flatMap((s) => s.needs.map((n) => [n, s.id])), ([n]) => n) : all.reduce((m, s) => { for (const n of s.needs) m.set(n, [...(m.get(n) ?? []), [n, s.id]]); return m; }, new Map()) };
  }, [levels]);
  const after = (id) => (opens.get(id) ?? []).map(([, to]) => byId.get(to));
  const ready = (s) => s.needs.every((n) => learned.has(n)), done = steps.filter((s) => learned.has(s.id)).length;
  const next = steps.find((s) => !learned.has(s.id) && ready(s)) ?? null; // a step never comes before what it needs, so there is always one

  const show = (id) => { setOpen(id); history.replaceState(history.state, '', id ? `#${id}` : `/plans/${slug}`); };
  useEffect(() => { // a link to one step opens it
    const look = () => { const id = decodeURIComponent(location.hash.slice(1)); if (byId.has(id)) setOpen(id); };
    look(); addEventListener('hashchange', look); return () => removeEventListener('hashchange', look);
  }, [byId]);
  useEffect(() => { const d = sheet.current; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); if (open) d.scrollTop = 0; }, [open]);

  useEffect(() => { // lines follow the steps, whatever size the page has
    const box = map.current;
    const draw = () => {
      const home = box.getBoundingClientRect(), at = new Map([...box.querySelectorAll('[data-step]')].map((b) => [b.dataset.step, b.getBoundingClientRect()]));
      if (getComputedStyle(box).display !== 'grid') return setLines([]);
      setLines(steps.flatMap((s) => s.needs.map((n) => {
        const a = at.get(n), b = at.get(s.id), same = byId.get(n).level === s.level;
        const x1 = (same ? a.left + 14 : a.right) - home.left, y1 = (same ? (b.top > a.top ? a.bottom : a.top) : a.top + a.height / 2) - home.top, x2 = b.left - home.left, y2 = b.top + b.height / 2 - home.top, bend = same ? 26 : Math.max(24, (x2 - x1) * 0.5);
        return { from: n, to: s.id, color: byId.get(n).color, d: same ? `M${x1 - 14} ${a.top + a.height / 2 - home.top}C${x1 - bend} ${a.top + a.height / 2 - home.top} ${x2 - bend} ${y2} ${x2} ${y2}` : `M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}` };
      })));
    };
    const watch = new ResizeObserver(draw); watch.observe(box); document.fonts?.ready.then(draw); return () => watch.disconnect();
  }, [steps, byId]);

  const near = useMemo(() => { // everything on the way to the step under the pointer, and what it opens
    if (!hot) return null; const back = new Set(), walk = (id) => { if (!back.has(id)) { back.add(id); byId.get(id).needs.forEach(walk); } }; walk(hot);
    return { back, on: new Set((opens.get(hot) ?? []).map(([, to]) => to)) };
  }, [hot, byId, opens]);
  const lit = (l) => near && ((near.back.has(l.from) && near.back.has(l.to)) || l.from === hot);
  const s = open && byId.get(open);

  return <>
    <section className="way">
      <p>{end}</p>
      <div>
        <p aria-live="polite">{done === steps.length ? 'Every step learned.' : `${done} of ${steps.length} steps learned`}</p>
        <progress max={steps.length} value={done} aria-label="Steps learned" />
      </div>
      {next && <button className="enter" onClick={() => show(next.id)}>{done ? 'Carry on' : 'Start'}: {next.name}</button>}
    </section>

    <div className={`map${near ? ' tracing' : ''}`} ref={map} style={{ '--levels': levels.length }}>
      <svg className="lines" aria-hidden="true">{lines.map((l) => <path key={`${l.from} ${l.to}`} d={l.d} stroke={l.color} className={lit(l) ? 'lit' : ''} />)}</svg>
      {lanes.map((t, i) => <Link key={t.topic} className="lane" href={`/subjects/${t.topicSlug}`} style={{ gridRow: i + 2, '--own': t.color }}>{t.topic}</Link>)}
      <b className="lane" style={{ gridRow: lanes.length + 2 }}>Build</b>
      {levels.map((l, i) => {
        const ids = l.steps.map((x) => x.id), got = ids.filter((id) => learned.has(id)).length, all = got === ids.length;
        return (
          <section key={l.name} className="level" aria-labelledby={`level-${i}`}>
            <header style={{ gridColumn: i + 2 }}>
              <h2 id={`level-${i}`}><span>Level {i + 1}</span> {l.name}</h2>
              <small>{l.who}</small>
              <p>{l.aim}</p>
              <button onClick={() => mark(ids, !all)}>{all ? 'Untick this level' : 'I know this level'}</button>
            </header>
            {lanes.map((t, r) => { const here = l.steps.filter((x) => x.topic === t.topic); return here.length > 0 && (
              <ul key={t.topic} style={{ gridColumn: i + 2, gridRow: r + 2, '--own': t.color }}>
                {here.map((x) => (
                  <li key={x.id}><button data-step={x.id} className={`step${learned.has(x.id) ? ' done' : ready(x) ? ' ready' : ''}${near && !near.back.has(x.id) && !near.on.has(x.id) ? ' far' : ''}`} onClick={() => show(x.id)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHot(x.id); }} onPointerLeave={() => setHot(null)} onFocus={() => setHot(x.id)} onBlur={() => setHot(null)}>
                    <i>{learned.has(x.id) && <Tick />}</i><span>{x.name}<small>{t.topic}</small></span>{learned.has(x.id) && <em>, learned</em>}
                  </button></li>
                ))}
              </ul>
            ); })}
            <div className="build" style={{ gridColumn: i + 2, gridRow: lanes.length + 2 }}><h3><span>Build: </span>{l.build.name}</h3><p>{l.build.how}</p></div>
          </section>
        );
      })}
    </div>

    <dialog ref={sheet} className="sheet" aria-labelledby="step-name" onClose={() => show(null)} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
      {s && <article style={{ '--own': s.color }}>
        <button className="shut" aria-label="Close" onClick={() => sheet.current.close()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
        <small>Level {s.level + 1}, <Link href={`/subjects/${s.topicSlug}`}>{s.topic}</Link></small>
        <h2 id="step-name">{s.name}</h2>
        <p className="lead">{s.easy}</p>
        {s.why && <><h3>Why you need it here</h3><p>{s.why}</p></>}
        <h3>What to learn</h3><ul>{s.learn.map((x) => <li key={x}>{x}</li>)}</ul>
        <h3>Try it</h3><p>{s.try}</p>
        <h3>You are ready to move on when you can</h3><p>{s.can}</p>
        <h3>In the 3D library</h3>
        {s.see.length ? <ul className="hits">{s.see.map((x) => <li key={x.href}><Link href={x.href} style={{ '--own': x.color }}><Hit x={x} /></Link></li>)}</ul> : <p>No 3D lesson for this step yet. Use the list above with a book, a teacher or a free course.</p>}
        {s.needs.length > 0 && <><h3>Learn first</h3><Jump list={s.needs.map((n) => byId.get(n))} go={show} learned={learned} /></>}
        {after(s.id).length > 0 && <><h3>Then you can go on to</h3><Jump list={after(s.id)} go={show} learned={learned} /></>}
        <footer>
          <button className={learned.has(s.id) ? 'apart' : 'enter'} onClick={() => mark([s.id], !learned.has(s.id))}>{learned.has(s.id) ? 'Learned. Untick' : 'I have learned this'}</button>
          {learned.has(s.id) && next && next.id !== s.id && <button className="enter" onClick={() => show(next.id)}>Next: {next.name}</button>}
        </footer>
      </article>}
    </dialog>
  </>;
}

const Jump = ({ list, go, learned }) => <ul className="jump">{list.map((x) => <li key={x.id}><button style={{ '--own': x.color }} onClick={() => go(x.id)}><i>{learned.has(x.id) && <Tick />}</i>{x.name}</button></li>)}</ul>;
