import { getPlan, listPlans } from '../../../lib/study.js';
import { Bar, Gate, count } from '../../../components/parts.js';
import Plan from '../../../components/Plan.js';

export const dynamicParams = false;
export const generateStaticParams = () => listPlans().map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }) {
  const p = getPlan((await params).slug);
  return { title: p.title, description: p.line };
}

export default async function PlanPage({ params }) {
  const p = getPlan((await params).slug), steps = p.levels.flatMap((l) => l.steps);
  return (
    <div className="page" style={{ '--light': p.color }}>
      <div className="band">
        <Gate />
        <Bar />
        <h1>{p.title}</h1>
        <p>{p.line} {count(p.levels.length, 'level')}, {count(steps.length, 'step')}, {count(new Set(steps.map((s) => s.topic)).size, 'topic')}.</p>
      </div>
      <main><Plan slug={p.slug} end={p.end} levels={p.levels} /></main>
    </div>
  );
}
