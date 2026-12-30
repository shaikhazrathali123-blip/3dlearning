'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Bar, Card } from './parts.js';
import { Hit, useResults } from './Search.js';

export default function Results({ bar }) {
  const q = useSearchParams().get('q') ?? '';
  return bar ? <><Bar q={q} /><h1>{q ? `Results for “${q}”` : 'Search'}</h1></> : <Found q={q} />;
}

function Found({ q }) {
  const { found, broken } = useResults(q);
  if (broken) return <p className="none">Search could not load. Check your connection and reload the page.</p>;
  if (!found) return q ? null : <p className="none">Type a word in the box above, like rocket or battery.</p>;
  if (!found.length) return <p className="none">Nothing found. Try a shorter or simpler word, or <Link href="/#topics">look through the topics</Link>.</p>;
  const of = (...kinds) => found.filter((x) => kinds.includes(x.kind)), places = of('subject', 'shelf'), models = of('model'), lessons = of('lesson'), plans = of('plan'), steps = of('step');
  const list = (name, items) => items.length > 0 && <section className="shelf"><h2>{name}</h2><ul className="hits">{items.map((x) => <li key={x.href}><Link href={x.href} style={{ '--own': x.color }}><Hit x={x} /></Link></li>)}</ul></section>;
  return <>
    {list('Study plans', plans)}
    {list('Topics and shelves', places)}
    {models.length > 0 && <section className="shelf"><h2>Models</h2><ul className="cards">{models.map((x) => <li key={x.slug}><Card m={x} /></li>)}</ul></section>}
    {list('Lessons', lessons)}
    {list('Study steps', steps)}
  </>;
}
