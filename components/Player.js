'use client';
import { useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';

const KEY = 'library-recent';
/** The names of the last models opened on this device, newest first. */
export function recent() { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l.filter((s) => typeof s === 'string') : []; } catch { return []; } }

// Each model runs in its own frame: its styles and 3D memory are separate, and are freed when you leave.
export default function Player({ slug, title }) {
  const frame = useRef(null), lesson = useSearchParams().get('lesson');
  useEffect(() => { frame.current.focus(); }, []); // so keyboard shortcuts reach the model
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify([slug, ...recent().filter((x) => x !== slug)].slice(0, 4))); } catch { /* storage is off: nothing to remember */ } }, [slug]);
  return <iframe ref={frame} src={`/play/${slug}/index.html${lesson ? `#lesson=${encodeURIComponent(lesson)}` : ''}`} title={title} allow="fullscreen; autoplay; camera; accelerometer; gyroscope; xr-spatial-tracking" onLoad={(e) => e.currentTarget.focus()} />;
}
