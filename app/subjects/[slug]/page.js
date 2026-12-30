import Link from 'next/link';
import { brief, listDoors } from '../../../lib/models.js';
import { listTopicPages } from '../../../lib/study.js';
import { Bar, Card, Doors, Gate, count } from '../../../components/parts.js';

export const dynamicParams = false;
export const generateStaticParams = () => listTopicPages().map(({ slug }) => ({ slug }));
const find = async (params) => { const { slug } = await params; return listTopicPages().find((s) => s.slug === slug); };

export async function generateMetadata({ params }) {
  const s = await find(params);
  return { title: s.name, description: s.line };
}

export default async function SubjectPage({ params }) {
  const s = await find(params), others = listDoors().filter((d) => d.slug !== s.slug), few = s.count < 4;
  return (
    <div className="page" style={{ '--light': s.color }}>
      <div className="band">
        <Gate />
        <Bar />
        <h1>{s.name}</h1>
        <p>{s.line}. {[s.count > 0 && count(s.count, 'model'), s.steps > 0 && count(s.steps, 'study step')].filter(Boolean).join(', ')}.</p>
      </div>
      <main>
        {s.shelves.length > 1 && <nav className="shelves" aria-label="Shelves">
          {s.shelves.map((x) => <a key={x.slug} href={`#${x.slug}`}>{x.name}{x.models.length > 0 && <span> {x.models.length}</span>}</a>)}
        </nav>}
        {s.shelves.map((x) => (
          <section key={x.slug} id={x.slug} className="shelf">
            <h2>{x.name}</h2>
            {few ? x.models.map((m) => (
              <article key={m.slug} className="wide">
                <Card m={brief(m)} bare />
                <div>
                  <h3><Link href={`/models/${m.slug}`}>{m.title}</Link></h3>
                  <p>{m.summary}</p>
                  {m.topics.length > 0 && <><h4>Go straight to a lesson</h4>
                    <ul>{m.topics.map((t) => <li key={t}><Link href={`/models/${m.slug}?lesson=${encodeURIComponent(t)}`}>{t}</Link></li>)}</ul></>}
                </div>
              </article>
            )) : x.models.length > 0 && <ul className="cards">{x.models.map((m) => <li key={m.slug}><Card m={brief(m)} /></li>)}</ul>}
            {x.steps.length > 0 && <ul className="reads">{x.steps.map((t) => (
              <li key={t.id}>
                <h3>{t.plans[0] ? <Link href={`/plans/${t.plans[0].slug}#${t.id}`}>{t.name}</Link> : t.name}</h3>
                <p>{t.easy}</p>
                {t.plans.length > 0 && <small>Used in: {t.plans.map((p, i) => <span key={p.slug}>{i > 0 && ', '}<Link href={`/plans/${p.slug}#${t.id}`}>{p.title}</Link></span>)}</small>}
              </li>
            ))}</ul>}
          </section>
        ))}
        {others.length > 0 && <section className="shelf"><h2>Other topics</h2><Doors doors={others} /></section>}
      </main>
    </div>
  );
}
