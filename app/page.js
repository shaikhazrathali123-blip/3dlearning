import { Suspense } from 'react';
import { listModels } from '../lib/models.js';
import Library, { Deck } from '../components/Library.js';

export default function Home() {
  const models = listModels();
  return <Suspense fallback={<Deck models={models} />}><Library models={models} /></Suspense>;
}
