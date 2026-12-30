// npm run new-plan                                                          shows every plan, and every study step by its id
// npm run new-plan -- "Build a robot arm" control gears motor-drive cad     a new plan that ends with these steps
// It adds everything those steps need, and puts it all into levels in the right order.
import { existsSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

process.chdir(resolve(import.meta.dirname, '..'));
const { STUDY, listPlans, listSteps } = await import('../lib/study.js'), { slugify } = await import('../lib/models.js');
const [title, ...ends] = process.argv.slice(2).map((s) => s.trim()).filter(Boolean), steps = new Map(listSteps().map((s) => [s.id, s])), plans = listPlans();
const fail = (m) => { console.error(m); process.exit(1); };
const HOW = 'Start a plan: npm run new-plan -- "Build a robot arm" control gears motor-drive cad\nAfter the title, name the steps it should end with. The steps before them are added for you.';
if (!title) {
  for (const t of new Set([...steps.values()].map((s) => s.topic))) console.log(`\n${t}\n${[...steps.values()].filter((s) => s.topic === t).map((s) => `  ${s.id.padEnd(24)}${s.name}`).join('\n')}`);
  console.log(`\nPlans: ${plans.map((p) => p.title).join(', ')}\n${HOW}`); process.exit(0);
}
if (!ends.length) fail(HOW);
const odd = ends.filter((e) => !steps.has(e)); if (odd.length) fail(`No study step has the id ${odd.map((o) => `"${o}"`).join(', ')}. Run npm run new-plan on its own to see them all.`);
const slug = slugify(title), file = join(STUDY, 'plans', `${slug}.json`); if (!slug) fail('The title needs at least one letter from a to z, or a number.'); if (existsSync(file)) fail(`study/plans/${slug}.json already exists`);

const all = new Set(), add = (id) => { if (!all.has(id)) { steps.get(id).needs.forEach(add); all.add(id); } }; ends.forEach(add);
// A step goes to the level it has in the other plans, but never before something it needs.
const usual = (id) => { const at = plans.map((p) => p.levels.findIndex((l) => l.steps.some((s) => s.id === id))).filter((i) => i >= 0); return at.length ? Math.min(...at) : 0; };
const level = new Map(); for (const id of all) level.set(id, Math.max(usual(id), ...steps.get(id).needs.map((n) => level.get(n)))); // `all` already has needs before the steps that use them
const WHO = [['Look and measure', 'Ages 10 to 13'], ['How things work', 'Ages 13 to 15'], ['The big ideas', 'Ages 15 to 18'], ['Engineering tools', 'First years of university'], ['Go deeper', 'Later years of university'], ['Put it together', 'Final years, in a team']];
const used = [...new Set(level.values())].sort((a, b) => a - b), hue = plans.length * 67 % 360, k = (n) => { const x = (n + hue / 30) % 12; return Math.round(255 * (0.78 - 0.16 * Math.max(-1, Math.min(x - 3, 9 - x, 1)))).toString(16).padStart(2, '0'); };
const plan = {
  title, order: plans.length + 1, color: `#${k(0)}${k(8)}${k(4)}`, line: 'Write one sentence: from where to where does this plan lead?', end: 'Write what a student can really build at the end, and what still needs a team.',
  levels: used.map((l) => ({ name: WHO[l]?.[0] ?? `Level ${l + 1}`, who: WHO[l]?.[1] ?? 'Final years, in a team', aim: 'Write what a student can do after this level.', build: { name: 'Name a small project', how: 'Write how to make it, and how to test that it works.' }, steps: Object.fromEntries([...all].filter((id) => level.get(id) === l).map((id) => [id, ''])) })),
};
writeFileSync(file, `${JSON.stringify(plan, null, 2)}\n`);
console.log(`Made study/plans/${slug}.json: ${used.length} levels, ${all.size} steps. Next:
  1. Write the line, the end, and the aim and project of each level
  2. Beside each step, write in a few words why this goal needs it
  3. Move steps between levels if you like. npm test tells you if one comes too early`);
