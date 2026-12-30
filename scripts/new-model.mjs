// npm run new-model                                              shows every topic and shelf, and what is on them
// npm run new-model -- f1-car "F1 car" "Mechanics" "Cars"        starts a new model there
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..'); process.chdir(root);
const { listModels, readPlan } = await import('../lib/models.js');
const [slug, title, subject, shelf] = process.argv.slice(2), plan = readPlan();
const fail = (m) => { console.error(m); process.exit(1); };

if (!slug) {
  const models = listModels();
  for (const s of plan) {
    console.log(`\n${s.name}`);
    for (const x of s.shelves) { const on = models.filter((m) => m.subject === s.name && m.shelf === x).map((m) => m.title); console.log(`  ${x}${on.length ? `: ${on.join(', ')}` : ''}`); }
  }
  console.log('\nStart a model: npm run new-model -- f1-car "F1 car" "Mechanics" "Cars"\nAdd a topic:   npm run new-topic -- "Maths" "Numbers, shapes and patterns" "Shapes" "Graphs"\nAdd a shelf:   npm run new-topic -- "Space" "Telescopes"\nRename, reorder or recolour: edit library.json');
  process.exit(0);
}
if (!title || !subject || !shelf) fail('Use: npm run new-model -- f1-car "F1 car" "Mechanics" "Cars"\nRun npm run new-model on its own to see every topic and shelf.');
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) fail(`"${slug}" is the web address, so use small letters, numbers and dashes, like f1-car`);
const same = (a) => (b) => a.toLowerCase() === b.toLowerCase();
const s = plan.find((x) => same(subject)(x.name)); if (!s) fail(`There is no topic "${subject}". Use one of: ${plan.map((x) => x.name).join(', ')}.\nOr add it: npm run new-topic -- "${subject}" "One line about it" "${shelf}"`);
const place = s.shelves.find(same(shelf)); if (!place) fail(`${s.name} has no shelf "${shelf}". Use one of: ${s.shelves.join(', ')}.\nOr add it: npm run new-topic -- "${s.name}" "${shelf}"`);
const dir = join(root, 'models', slug);
if (existsSync(dir)) fail(`models/${slug} already exists`);

const added = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16); // local time, so the newest shows first
cpSync(join(root, 'template'), dir, { recursive: true }); mkdirSync(join(dir, 'public'), { recursive: true });
writeFileSync(join(dir, 'model.json'), `${JSON.stringify({ title, subject: s.name, shelf: place, summary: 'Write one sentence about what people can do here.', device: '', added, topics: [], also: [] }, null, 2)}\n`);
console.log(`Made models/${slug}, on the shelf ${s.name}, ${place}. Next:
  1. Put your 3D file at models/${slug}/public/model.glb
  2. Put a picture at models/${slug}/public/cover.webp (or .png, .jpg)
  3. Write the summary in model.json and the part notes in src/parts.js
  4. If it has lessons, list their names under "topics", so that search finds them`);
