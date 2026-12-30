'use client';
import Link from 'next/link';
import { Gate, count } from './parts.js';
import { useLearned } from './learned.js';

export default function PlanCard({ p }) {
  const learned = useLearned(), done = p.ids.filter((id) => learned.has(id)).length;
  return (
    <Link className="plan-card" href={`/plans/${p.slug}`} style={{ '--light': p.color }}>
      <Gate />
      <b>{p.title}</b><span>{p.line}</span>
      <small>{count(p.levels, 'level')}, {done ? `${done} of ${p.ids.length} steps learned` : count(p.ids.length, 'step')}</small>
      <small className="mix">{p.topics.map((t) => t.name).join(', ')}</small>
      <progress max={p.ids.length} value={done} aria-hidden="true" />
    </Link>
  );
}
