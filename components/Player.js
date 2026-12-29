'use client';
import { useEffect, useRef } from 'react';

// Each model runs in its own frame: its styles and 3D memory are separate, and are freed when you leave.
export default function Player({ slug, title }) {
  const frame = useRef(null);
  useEffect(() => { frame.current.focus(); }, []); // so keyboard shortcuts reach the model
  return <iframe ref={frame} src={`/play/${slug}/index.html`} title={title} allow="fullscreen; autoplay; camera; accelerometer; gyroscope; xr-spatial-tracking" onLoad={(e) => e.currentTarget.focus()} />;
}
