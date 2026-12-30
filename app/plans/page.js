import { listPlans, planCard } from '../../lib/study.js';
import { Bar } from '../../components/parts.js';
import PlanCard from '../../components/PlanCard.js';

export const metadata = { title: 'Study plans', description: 'Pick something to build, and learn what you need for it level by level.' };

export default function Plans() {
  return (
    <div className="page">
      <div className="band low"><Bar /><h1>Study plans</h1><p>Pick something you want to build. Each plan takes what you need from every topic and puts it in order.</p></div>
      <main><ul className="plans">{listPlans().map(planCard).map((p) => <li key={p.slug}><PlanCard p={p} /></li>)}</ul></main>
    </div>
  );
}
