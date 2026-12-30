import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { listHall, listModels, listSubjects, readPlan, searchIndex, slugify } from '../lib/models.js';
import { layout, wrap } from '../components/hall.js';
import { search, slips } from '../lib/search.js';

test('every model has valid details, a page and a cover', () => {
  const models = listModels();
  assert.ok(models.length);
  for (const m of models) {
    assert.ok(existsSync(`models/${m.slug}/index.html`), `${m.slug}: index.html`);
    assert.ok(m.cover, `${m.slug}: cover picture`);
    assert.ok(m.holo, `${m.slug}: 3D file for the home page`);
    assert.match(m.added, /^\d{4}-\d\d-\d\d(T\d\d:\d\d)?$/, `${m.slug}: added`);
  }
});
test('the plan has no doubled names, and every model is on exactly one shelf', () => {
  const plan = readPlan(), once = (list, where) => assert.equal(new Set(list.map(slugify)).size, list.length, where);
  once(plan.map((s) => s.name), 'subjects'); for (const s of plan) once(s.shelves, s.name);
  assert.deepEqual(listSubjects().flatMap((s) => s.shelves.flatMap((x) => x.models.map((m) => m.slug))).sort(), listModels().map((m) => m.slug).sort());
});
test('the lesson names that search links to are the lesson names in the model', async () => {
  for (const m of listModels()) {
    const file = `models/${m.slug}/src/lessons.js`;
    if (existsSync(file)) assert.deepEqual(m.topics, (await import(`../${file}`)).LESSONS.map((l) => l.name), m.slug);
  }
});

test('the 3D library has a place for every topic, and each featured model is on a shelf that shows', () => {
  const hall = listHall(); assert.deepEqual(hall.map((t) => t.name).sort(), readPlan().map((s) => s.name).sort());
  for (const t of hall) { assert.equal(t.shelves.reduce((n, s) => n + s.count, 0), t.count, t.name); if (t.first) assert.ok(layout(t).some((s) => s.models.some((m) => m.slug === t.first.slug)), t.name); }
  const many = { first: { slug: 'x' }, shelves: Array.from({ length: 9 }, (_, i) => ({ name: `S${i}`, slug: `s${i}`, count: i === 8 ? 1 : 0, models: i === 8 ? [{ slug: 'x' }] : [] })) }, shown = layout(many);
  assert.equal(shown.length, 6); assert.equal(shown[0].name, 'S8'); assert.equal(shown[5].name, '4 more shelves'); assert.equal(new Set(shown.map((s) => `${s.x} ${s.y}`)).size, 6);
  assert.deepEqual([-1, 0, 11, -12].map((k) => wrap(k, 11)), [10, 0, 0, 10]);
});
test('new-topic adds many topics in colours that work, and adds shelves to old ones', () => {
  const dir = mkdtempSync(join(tmpdir(), 'plan-')), file = join(dir, 'library.json'); copyFileSync('library.json', file);
  const run = (...a) => execFileSync(process.execPath, ['scripts/new-topic.mjs', ...a], { env: { ...process.env, LIBRARY_FILE: file }, stdio: 'pipe' });
  const before = readPlan().length, spare = `Shelf ${Date.now()}`;
  for (let i = 0; i < 12; i++) run(`Trial topic ${i}`, 'A line', 'One', 'Two'); // each run reads the plan again, so a bad colour would stop the next
  run(readPlan()[0].name, spare); assert.throws(() => run(readPlan()[0].name, spare)); assert.throws(() => run('Only a name'));
  const after = JSON.parse(readFileSync(file)); assert.equal(after.length, before + 12); assert.ok(after[0].shelves.includes(spare)); assert.equal(new Set(after.map((t) => t.color)).size, after.length);
  rmSync(dir, { recursive: true });
});

const first = (q) => search(searchIndex(), q)[0];
test('search finds models, lessons, subjects and shelves', () => {
  for (const [q, kind, title] of [['drone', 'model', 'Drone'], ['chemistry', 'subject', 'Chemistry'], ['equilibrium', 'lesson', 'Equilibrium'], ['haber', 'model', 'Ammonia plant'], ['quadcopter', 'model', 'Drone'], ['rockets', 'shelf', 'Rockets'], ['drone battery', 'lesson', 'Battery'], ['how does a rocket engine work', 'model', 'Rocket engine'], ['car eng', 'model', 'Car engine']]) {
    const x = first(q); assert.equal(`${x?.kind} ${x?.title}`, `${kind} ${title}`, q);
  }
});
test('search forgives typing mistakes, and does not invent matches', () => {
  for (const [q, title] of [['rokcet', 'Rocket'], ['amonia', 'Ammonia'], ['chemisty', 'Chemistry'], ['enginne', 'engine'], ['equlibrum', 'Equilibrium'], ['dron', 'Drone'], ['propellor', 'Propeller']]) assert.ok(first(q)?.title.includes(title), `${q}: ${first(q)?.title}`);
  for (const q of ['zzzz', 'dinosaur', '', '   ', '?!']) assert.deepEqual(search(searchIndex(), q), [], q);
  assert.deepEqual(search({ subjects: ['Heat', 'Weather'].map((name) => ({ name, shelves: [] })), models: [] }, 'heat').map((x) => x.title), ['Heat']); // a near miss never sits beside a real match
  assert.equal(slips('rokcet', 'rocket', 2), 1); assert.equal(slips('abc', 'xyz', 1), 2);
});
test('search stays quick with a thousand models', () => {
  const { subjects, models } = searchIndex(), many = Array.from({ length: 1000 }, (_, i) => ({ ...models[i % models.length], slug: `m${i}`, title: `${models[i % models.length].title} ${i}` }));
  const t = performance.now(); for (const q of ['rocket', 'propellor', 'thermal equilibrium', 'x']) search({ subjects, models: many }, q);
  assert.ok((performance.now() - t) / 4 < 150, `${((performance.now() - t) / 4).toFixed(0)} ms a search`);
});
