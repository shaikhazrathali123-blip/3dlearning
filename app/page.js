import { brief, listDoors, listModels, showable } from '../lib/models.js';
import Home from '../components/Home.js';

export default function Page() {
  const models = listModels();
  return <Home first={brief(showable(models))} doors={listDoors()} newest={models.slice(0, 8).map(brief)} total={models.length} />;
}
