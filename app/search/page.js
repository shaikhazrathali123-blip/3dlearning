import { Suspense } from 'react';
import { Bar } from '../../components/parts.js';
import Results from '../../components/Results.js';

export const metadata = { title: 'Search' };

export default function SearchPage() {
  return (
    <div className="page">
      <div className="band low"><Suspense fallback={<Bar />}><Results bar /></Suspense></div>
      <main><Suspense fallback={null}><Results /></Suspense></main>
    </div>
  );
}
