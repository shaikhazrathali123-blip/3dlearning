// npm run new-topic -- "Maths" "Numbers, shapes and patterns" "Shapes" "Graphs"     a new topic: name, one line about it, then its shelves
// npm run new-topic -- "Space" "Telescopes"                                         more shelves for a topic that is already there
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

process.chdir(resolve(import.meta.dirname, '..'));
const { PLAN, brightness, readPlan, slugify } = await import('../lib/models.js');
const [name, ...rest] = process.argv.slice(2).map((s) => s.trim()).filter(Boolean), plan = readPlan();
const fail = (m) => { console.error(m); process.exit(1); };
const HELP = 'New topic:    npm run new-topic -- "Maths" "Numbers, shapes and patterns" "Shapes" "Graphs"\nMore shelves: npm run new-topic -- "Space" "Telescopes"';
if (!name || !rest.length) fail(HELP);

const old = plan.find((t) => slugify(t.name) === slugify(name)), shelves = old ? rest : rest.slice(1);
if (!old && !shelves.length) fail(`"${name}" is a new topic, so it needs one line about it and at least one shelf.\n${HELP}`);
const all = [...(old?.shelves ?? []), ...shelves].map(slugify), twice = shelves.find((s) => all.filter((x) => x === slugify(s)).length > 1);
if ([name, ...shelves].some((s) => !slugify(s))) fail('Names need at least one letter from a to z, or a number.');
if (twice) fail(`The shelf "${twice}" is there twice.`);

/** The brightest gap between the colours that are already used. */
function freshColor() {
  const hue = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), hi = Math.max(r, g, b), d = hi - Math.min(r, g, b) || 1; return (60 * (hi === r ? (g - b) / d : hi === g ? 2 + (b - r) / d : 4 + (r - g) / d) + 360) % 360; };
  const used = plan.map((t) => hue(t.color)), gap = (h) => Math.min(...used.map((u) => Math.min(Math.abs(u - h), 360 - Math.abs(u - h))));
  const h = Array.from({ length: 72 }, (_, i) => i * 5).reduce((a, b) => (gap(b) > gap(a) ? b : a));
  const paint = (l) => `#${[0, 8, 4].map((n) => { const k = (n + h / 30) % 12, a = 0.72 * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }).join('')}`;
  let l = [0.66, 0.76, 0.6][plan.length % 3]; while (brightness(paint(l)) < 0.26) l += 0.02; // blues and purples need more white to light a room
  return paint(l);
}

if (old) old.shelves.push(...shelves); else plan.push({ name, color: freshColor(), line: rest[0].replace(/\.$/, ''), shelves });
const list = (a) => `[${a.map((x) => JSON.stringify(x)).join(', ')}]`;
writeFileSync(PLAN, `[\n${plan.map((t) => `  { ${Object.entries(t).map(([k, v]) => `${JSON.stringify(k)}: ${Array.isArray(v) ? list(v) : JSON.stringify(v)}`).join(', ')} }`).join(',\n')}\n]\n`);
console.log(`${old ? `Added to ${old.name}: ${shelves.join(', ')}` : `Added the topic ${name} with ${shelves.length === 1 ? '1 shelf' : `${shelves.length} shelves`}. It now has its own place in the library`}.
Put a model there: npm run new-model -- my-model "My model" "${old?.name ?? name}" "${shelves[0]}"`);
