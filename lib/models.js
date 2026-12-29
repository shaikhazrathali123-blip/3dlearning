// The library is the models/ folder: every folder in it with a model.json is one model.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(process.cwd(), 'models');
const COVERS = ['cover.webp', 'cover.png', 'cover.jpg'];
const HOLOS = ['holo.glb', 'model.glb']; // the 3D file floating on the home page

function read(slug) {
  const file = join(ROOT, slug, 'model.json');
  let info;
  try { info = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { throw new Error(`models/${slug}/model.json is not valid JSON: ${e.message}`); }
  for (const key of ['title', 'subject', 'summary', 'added']) {
    if (typeof info[key] !== 'string' || !info[key].trim()) throw new Error(`models/${slug}/model.json needs "${key}"`);
  }
  if (info.color && !/^#[0-9a-f]{6}$/i.test(info.color)) throw new Error(`models/${slug}/model.json: "color" must look like #ffc83d`);
  // The colour lights the whole home page and sits behind dark text, so it has to be bright.
  if (info.color) {
    const [r, g, b] = [1, 3, 5].map((i) => (parseInt(info.color.slice(i, i + 2), 16) / 255) ** 2.2);
    if (0.2126 * r + 0.7152 * g + 0.0722 * b < 0.2) throw new Error(`models/${slug}/model.json: "color" is too dark, pick a brighter one`);
  }
  const first = (names) => { const n = names.find((c) => existsSync(join(ROOT, slug, 'public', c))); return n ? `/play/${slug}/${n}` : null; };
  return { color: '#a9d4f5', device: '', ...info, slug, cover: first(COVERS), holo: first(HOLOS) };
}

/** All models, newest first. */
export function listModels() {
  return readdirSync(ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(ROOT, d.name, 'model.json')))
    .map((d) => read(d.name))
    .sort((a, b) => b.added.localeCompare(a.added) || a.title.localeCompare(b.title));
}

export const getModel = (slug) => listModels().find((m) => m.slug === slug);
