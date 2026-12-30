// The pieces that every page shares.
import Link from 'next/link';
import Search from './Search.js';

export const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** The gateway as a picture, tinted with --light. */
export const Gate = () => <div className="gate" aria-hidden="true" />;

export const Bar = ({ q }) => <header className="bar"><Link className="brand" href="/">Model Library</Link><Link className="all" href="/plans">Study plans</Link><Search q={q} /></header>;

export function Card({ m, bare }) {
  return (
    <Link className="card" href={`/models/${m.slug}`} style={{ '--own': m.color }} {...(bare ? { tabIndex: -1, 'aria-hidden': true } : {})}>
      <span className="pic">{m.thumb && <img src={m.thumb} alt="" width="400" height="314" loading="lazy" />}</span>
      {!bare && <><b>{m.title}</b>{m.lessons > 0 && <small>{count(m.lessons, 'lesson')}</small>}</>}
    </Link>
  );
}

/** One door for each subject, lit in its own colour. */
export function Doors({ doors, onPeek, onEnter }) {
  return (
    <ul className="doors">
      {doors.map((d) => (
        <li key={d.slug}>
          <Link href={`/subjects/${d.slug}`} style={{ '--light': d.color }} onPointerEnter={onPeek && ((e) => { if (e.pointerType === 'mouse') onPeek(d); })} onPointerLeave={onPeek && (() => onPeek(null))} onFocus={onPeek && (() => onPeek(d))} onClick={onEnter && ((e) => onEnter(e, `/subjects/${d.slug}`))}>
            <Gate />
            {d.newest.thumb && <img src={d.newest.thumb} alt="" loading="lazy" />}
            <b>{d.name}</b><small>{count(d.count, 'model')}</small>
          </Link>
        </li>
      ))}
    </ul>
  );
}
