import { brief, listHall, listModels } from '../lib/models.js';
import { listPlans, listTopicPages, planCard } from '../lib/study.js';
import Home from '../components/Home.js';

export default function Page() {
  const models = listModels(), pages = listTopicPages();
  const topics = listHall().map((t) => { const p = pages.find((x) => x.slug === t.slug); return { ...t, steps: p?.steps ?? 0, shelves: t.shelves.map((s) => ({ ...s, steps: p?.shelves.find((x) => x.slug === s.slug)?.steps.length ?? 0 })) }; });
  return <Home topics={topics} plans={listPlans().map(planCard)} newest={models.slice(0, 8).map(brief)} total={models.length} />;
}
