import Link from 'next/link';
import { getModel, listModels } from '../../../lib/models.js';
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
      <header><Link href="/">← All models</Link><h1>{m.title}</h1></header>
      <Player slug={m.slug} title={m.title} />
    </div>
  );
}
