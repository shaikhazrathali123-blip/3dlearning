// The library is two things: library.json, the plan of subjects and shelves, and models/, one folder for each model.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.env.MODELS_DIR || join(process.cwd(), 'models'); // MODELS_DIR is for trying the site with a big made-up library
export const PLAN = process.env.LIBRARY_FILE || join(process.cwd(), 'library.json'); // LIBRARY_FILE is for the same trials
const COVERS = ['cover.webp', 'cover.png', 'cover.jpg'];
const HOLOS = ['holo.glb', 'model.glb']; // the 3D file that floats on the home page

export const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const json = (file, name) => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch (e) { throw new Error(`${name} is not valid JSON: ${e.message}`); } };

export const brightness = (hex) => [1, 3, 5].reduce((sum, i, n) => sum + (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2 * [0.2126, 0.7152, 0.0722][n], 0);

/** Colours light the scene and sit behind dark text, so they have to be bright. */
export function checkColor(color, where) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error(`${where}: "color" must look like #ffc83d`);
  if (brightness(color) < 0.2) throw new Error(`${where}: "color" is too dark, pick a brighter one`);
}

export function readPlan() {
  const plan = json(PLAN, 'library.json');
  for (const s of plan) {
    if (!s.name || !s.line || !s.shelves?.length) throw new Error(`library.json: the subject "${s.name ?? '?'}" needs "name", "line" and "shelves"`);
    checkColor(s.color ?? '', `library.json, ${s.name}`);
  }
  return plan;
}

function read(slug, plan) {
  const where = `models/${slug}/model.json`, info = json(join(ROOT, slug, 'model.json'), where);
  for (const key of ['title', 'subject', 'shelf', 'summary', 'added']) {
    if (typeof info[key] !== 'string' || !info[key].trim()) throw new Error(`${where} needs "${key}"`);
  }
  const subject = plan.find((s) => s.name === info.subject);
  if (!subject) throw new Error(`${where}: there is no subject "${info.subject}". Use one of: ${plan.map((s) => s.name).join(', ')}. Or add it to library.json`);
  if (!subject.shelves.includes(info.shelf)) throw new Error(`${where}: ${info.subject} has no shelf "${info.shelf}". Use one of: ${subject.shelves.join(', ')}. Or add it to library.json`);
  if (info.color) checkColor(info.color, where);
  for (const key of ['topics', 'also']) if (info[key] && !(Array.isArray(info[key]) && info[key].every((t) => typeof t === 'string'))) throw new Error(`${where}: "${key}" must be a list of words, like ["Thrust", "Cooling"]`);
  const first = (names) => { const n = names.find((c) => existsSync(join(ROOT, slug, 'public', c))); return n ? `/play/${slug}/${n}` : null; };
  const cover = first(COVERS);
  return { device: '', topics: [], also: [], ...info, color: info.color || subject.color, slug, cover, thumb: cover && `/thumbs/${slug}.webp`, holo: first(HOLOS) };
}

let kept = null; // a finished site never changes, so its folders are read once
/** All models, newest first. */
export function listModels() {
  if (kept) return kept;
  const plan = readPlan(), all = readdirSync(/* turbopackIgnore: true */ ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(ROOT, d.name, 'model.json')))
    .map((d) => read(d.name, plan))
    .sort((a, b) => b.added.localeCompare(a.added) || a.title.localeCompare(b.title));
  if (process.env.NODE_ENV === 'production') kept = all;
  return all;
}
export const getModel = (slug) => listModels().find((m) => m.slug === slug);

/** The newest model that has something to show. */
export const showable = (models) => models.find((m) => m.holo) ?? models.find((m) => m.cover) ?? models[0];

/** Subjects and shelves in the order of library.json, with their models from A to Z. Empty ones stay hidden until they have a model. */
export function listSubjects() {
  const models = listModels();
  return readPlan().map((s) => {
    const own = models.filter((m) => m.subject === s.name);
    const shelves = s.shelves.map((name) => ({ name, slug: slugify(name), models: own.filter((m) => m.shelf === name).sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || a.title.localeCompare(b.title, 'en', { numeric: true })) })).filter((x) => x.models.length);
    return { name: s.name, slug: slugify(s.name), color: s.color, line: s.line, shelves, count: own.length, newest: showable(own) };
  }).filter((s) => s.count);
}

/** Every topic in library.json for the 3D library, planned ones too. Each shelf brings its first three models, so the page stays small. */
export function listHall() {
  const models = listModels(), small = (m) => ({ slug: m.slug, title: m.title, color: m.color, holo: m.holo, cover: m.holo ? null : m.cover });
  const all = readPlan().map((s) => {
    const own = models.filter((m) => m.subject === s.name), first = showable(own);
    return { name: s.name, slug: slugify(s.name), color: s.color, line: s.line, count: own.length, first: first ? small(first) : null,
      shelves: s.shelves.map((name) => { const on = own.filter((m) => m.shelf === name); return { name, slug: slugify(name), count: on.length, models: on.slice(0, 3).map(small) }; }) };
  });
  return [...all.filter((t) => t.count), ...all.filter((t) => !t.count)]; // topics with models come first
}

/** What a door to a subject needs, and no more. */
export const listDoors = () => listSubjects().map(({ name, slug, color, count, newest }) => ({ name, slug, color, count, newest: brief(newest) }));
export const brief = ({ slug, title, color, thumb, cover, holo, subject, topics }) => ({ slug, title, color, thumb, cover, holo, subject, lessons: topics.length });

/** The list that search looks through. The browser loads it when someone starts to search. */
export const searchIndex = () => ({
  subjects: listSubjects().map(({ name, slug, color, line, count, shelves }) => ({ name, slug, color, line, count, shelves: shelves.map((x) => ({ name: x.name, slug: x.slug, count: x.models.length })) })),
  models: listModels().map(({ slug, title, subject, shelf, summary, color, topics, also, thumb }) => ({ slug, title, subject, shelf, summary, color, topics, also, thumb })),
});
