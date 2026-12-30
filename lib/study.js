// Study plans. study/steps/<topic>.json holds the things to learn, each written once.
// study/plans/<plan>.json puts them into levels for one goal, so a step that is learned counts in every plan.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkColor, listModels, listSubjects, readPlan, searchIndex, slugify } from './models.js';

export const STUDY = process.env.STUDY_DIR || join(process.cwd(), 'study');
const files = (dir) => { const at = join(STUDY, dir); return existsSync(at) ? readdirSync(at).filter((n) => n.endsWith('.json')) : []; };
const load = (dir, name) => { try { return JSON.parse(readFileSync(join(STUDY, dir, name), 'utf8')); } catch (e) { throw new Error(`study/${dir}/${name} is not valid JSON: ${e.message}`); } };
const text = (x) => typeof x === 'string' && x.trim(), list = (x) => Array.isArray(x) && x.every(text);

let kept = null;
function read() {
  if (kept) return kept;
  const topics = readPlan().map((t) => ({ ...t, slug: slugify(t.name) })), steps = new Map(), models = new Map(listModels().map((m) => [m.slug, m]));
  for (const name of files('steps')) {
    const topic = topics.find((t) => `${t.slug}.json` === name); if (!topic) throw new Error(`study/steps/${name}: no topic in library.json has this name`);
    for (const s of load('steps', name)) {
      const where = `study/steps/${name}, "${s.id ?? s.name ?? '?'}"`;
      for (const k of ['id', 'name', 'shelf', 'easy', 'can', 'try']) if (!text(s[k])) throw new Error(`${where} needs "${k}"`);
      for (const k of ['needs', 'learn']) if (!list(s[k])) throw new Error(`${where}: "${k}" must be a list, like ["one", "two"]`);
      if (steps.has(s.id)) throw new Error(`${where}: this id is used twice`);
      if (!topic.shelves.includes(s.shelf)) throw new Error(`${where}: ${topic.name} has no shelf "${s.shelf}". Use one of: ${topic.shelves.join(', ')}`);
      const see = (s.see ?? []).map((x) => {
        const cut = x.indexOf('/'), slug = cut < 0 ? x : x.slice(0, cut), lesson = cut < 0 ? null : x.slice(cut + 1), m = models.get(slug);
        if (!m) return process.env.MODELS_DIR ? null : fail(`${where}: there is no model "${slug}"`);
        if (lesson && !m.topics.includes(lesson)) fail(`${where}: ${slug} has no lesson "${lesson}". It has: ${m.topics.join(', ')}`);
        return { title: lesson ?? m.title, note: lesson ? `Lesson in ${m.title}` : '3D model', thumb: m.thumb, color: m.color, href: `/models/${slug}${lesson ? `?lesson=${encodeURIComponent(lesson)}` : ''}` };
      }).filter(Boolean);
      steps.set(s.id, { ...s, see, topic: topic.name, topicSlug: topic.slug, color: topic.color });
    }
  }
  for (const s of steps.values()) for (const n of s.needs) if (!steps.has(n)) fail(`The step "${s.id}" needs "${n}", but no step has that id`);

  const plans = files('plans').map((name) => {
    const p = load('plans', name), where = `study/plans/${name}`, at = new Map();
    for (const k of ['title', 'line', 'end']) if (!text(p[k])) fail(`${where} needs "${k}"`);
    checkColor(p.color ?? '', where); if (!p.levels?.length) fail(`${where} needs "levels"`);
    p.levels.forEach((l, i) => {
      for (const [k, v] of [['name', l.name], ['who', l.who], ['aim', l.aim], ['build.name', l.build?.name], ['build.how', l.build?.how]]) if (!text(v)) fail(`${where}, level ${i + 1} needs "${k}"`);
      for (const id of Object.keys(l.steps ?? {})) { if (!steps.has(id)) fail(`${where}, level ${i + 1}: no step has the id "${id}"`); if (at.has(id)) fail(`${where}: "${id}" is there twice`); at.set(id, i); }
    });
    for (const [id, i] of at) for (const n of steps.get(id).needs) { if (!at.has(n)) fail(`${where}: "${id}" needs "${n}", which is not in the plan`); if (at.get(n) > i) fail(`${where}: "${id}" is in level ${i + 1}, but it needs "${n}" from level ${at.get(n) + 1}`); }
    return { ...p, slug: name.slice(0, -5), levels: p.levels.map((l) => ({ ...l, steps: Object.entries(l.steps).map(([id, why]) => ({ ...steps.get(id), why })) })) };
  }).sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || a.title.localeCompare(b.title));
  const made = { steps, plans }; if (process.env.NODE_ENV === 'production') kept = made;
  return made;
}
function fail(m) { throw new Error(m); }

export const listSteps = () => [...read().steps.values()];
export const listPlans = () => read().plans;
export const getPlan = (slug) => listPlans().find((p) => p.slug === slug);
export const planCard = (p) => { const all = p.levels.flatMap((l) => l.steps); return { slug: p.slug, title: p.title, line: p.line, color: p.color, levels: p.levels.length, ids: all.map((s) => s.id), topics: [...new Map(all.map((s) => [s.topic, { name: s.topic, color: s.color }])).values()] }; };

/** Every topic that has something to open: models, study steps or both, shelf by shelf. */
export function listTopicPages() {
  const { plans, steps: known } = read(), steps = [...known.values()], subjects = listSubjects();
  const home = (id) => plans.filter((p) => p.levels.some((l) => l.steps.some((s) => s.id === id))).map((p) => ({ slug: p.slug, title: p.title }));
  return readPlan().map((t) => {
    const shelved = subjects.find((s) => s.name === t.name), own = steps.filter((s) => s.topic === t.name);
    const shelves = t.shelves.map((name) => ({ name, slug: slugify(name), models: shelved?.shelves.find((x) => x.name === name)?.models ?? [], steps: own.filter((s) => s.shelf === name).map((s) => ({ id: s.id, name: s.name, easy: s.easy, learn: s.learn, plans: home(s.id) })) }));
    return { name: t.name, slug: slugify(t.name), color: t.color, line: t.line, count: shelved?.count ?? 0, steps: own.length, shelves: shelves.filter((x) => x.models.length || x.steps.length) };
  }).filter((t) => t.count || t.steps);
}

/** What search looks through: the library, the study plans and their steps. */
export function fullIndex() {
  const pages = listTopicPages();
  return {
    ...searchIndex(),
    subjects: pages.map(({ name, slug, color, count, steps, shelves }) => ({ name, slug, color, count, steps, shelves: shelves.map((x) => ({ name: x.name, slug: x.slug, count: x.models.length, steps: x.steps.length })) })),
    plans: listPlans().map((p) => ({ slug: p.slug, title: p.title, line: p.line, color: p.color, levels: p.levels.length })),
    steps: pages.flatMap((t) => t.shelves.flatMap((x) => x.steps.filter((s) => s.plans.length).map((s) => ({ id: s.id, name: s.name, topic: t.name, color: t.color, plan: s.plans[0].slug, learn: s.learn })))),
  };
}
