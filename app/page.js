import { brief, listHall, listModels } from '../lib/models.js';
import Home from '../components/Home.js';

export default function Page() {
  const models = listModels();
  return <Home topics={listHall()} newest={models.slice(0, 8).map(brief)} total={models.length} />;
}
