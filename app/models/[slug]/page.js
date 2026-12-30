import { Suspense } from 'react';
import Link from 'next/link';
import { getModel, listModels, slugify } from '../../../lib/models.js';
import Player from '../../../components/Player.js';

export const dynamicParams = false;
export const generateStaticParams = () => listModels().map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }) {
  const m = getModel((await params).slug);
  return { title: m.title, description: m.summary };
}

export default async function ModelPage({ params }) {
  const m = getModel((await params).slug);
  return (
    <div className="player">
      <header><nav aria-label="Where you are"><Link href="/">Library</Link><Link href={`/subjects/${slugify(m.subject)}#${slugify(m.shelf)}`}>{m.subject}</Link></nav><h1>{m.title}</h1></header>
      <Suspense fallback={null}><Player slug={m.slug} title={m.title} /></Suspense>
    </div>
  );
}
