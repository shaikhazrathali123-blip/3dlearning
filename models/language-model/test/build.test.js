// The kit of parts, the order of work and every text shown.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { solve, BASE, EXAMPLES, PLANS } from '../src/lab.js';
import { build } from '../src/build.js';
import { STAGES, START } from '../src/assembly.js';
import { PARTS } from '../src/parts.js';
import { CARD_IDS, cards } from '../src/cards.js';
import { math } from '../src/mathml.js';
import { LESSONS } from '../src/lessons.js';
import { easy, easyLesson } from '../src/easy.js';

const file = new Uint8Array(readFileSync(new URL('../public/weights.bin', import.meta.url))).buffer, eng = build(), bad = /NaN|undefined|Infinity|\[object/;
test('every part is fitted exactly once, and every piece has a real place', () => {
  const order = STAGES.flatMap((s) => s.parts); assert.equal(new Set(order).size, order.length); assert.equal(order.length, eng.parts.length - 1);
  for (const p of eng.parts) if (p.id !== START) assert.ok(order.includes(p.id), `${p.id} is in no stage`);
  assert.ok(eng.pieces.length > 600); for (const p of eng.pieces) for (const v of [...p.home.toArray(), ...p.quat.toArray(), ...p.dir.toArray(), p.size]) assert.ok(Number.isFinite(v), p.id);
});
const settings = { usual: {}, empty: { text: '' }, one: { text: 'a' }, odd: { text: 'Xyz £ 42 ?? <b>', heat: 3, top: 1 }, long: { text: EXAMPLES.join(' ').repeat(3) }, untrained: { stage: 0 }, rough: { bits: 2 }, allOff: { off: ['0.0', '0.1', '0.2', '0.3', '1.0', '1.1', '1.2', '1.3', '2.0', '2.1', '2.2', '2.3', 'm0', 'm1', 'm2'] }, large: { big: PLANS.gpt3[1] } };
for (const [name, change] of Object.entries(settings)) test(`${name}: texts, numbers, lessons and screens are complete`, () => {
  const r = solve(change, file), k = eng.hw, short = (id, t) => { assert.ok(t, id); assert.doesNotMatch(t, bad, id); for (const s of t.replace(/<[^>]+>/g, '').split(/[.!?:]["”]?\s/)) assert.ok(s.split(/\s+/).length <= 26, `${id}: long sentence: ${s}`); };
  eng.weights(r.w); for (const up of [0, 3, 99]) eng.signals(r.m, up);
  for (const p of eng.parts) { const t = PARTS[p.id]; assert.ok(t?.[0] && t[1] && t[2] && t[5], p.id); assert.ok(LESSONS.some((l) => l.id === t[3]), `${p.id}: lesson`); for (const [a, b] of t[4](r, k)) assert.ok(a && !bad.test(b), `${p.id}: ${a} = ${b}`); const e = easy(p.id, r, k); short(p.id, e.like); short(p.id, e.how); if (CARD_IDS.includes(p.id)) short(p.id, e.more); }
  for (const id of CARD_IDS) for (const [t, eq, sub, why] of cards(id, r, k)) { assert.ok(t && why, id); assert.doesNotMatch(why, bad, id); for (const e of [eq, sub]) if (e) { assert.doesNotMatch(e, bad, `${id}: ${e}`); assert.match(math(e), /<math/); } }
  for (const l of LESSONS) { const o = l.build(r); assert.doesNotMatch(JSON.stringify(o), /NaN|undefined|Infinity/, l.id); assert.ok(Number.isFinite(o.ask.a) && o.note && o.lead); o.ask.how.forEach(math); for (const c of o.charts) for (const s of c.series) assert.ok(s.y.length === c.x.length && s.y.every(Number.isFinite), `${l.id}: ${c.title}`); const e = easyLesson(l.id, r); short(l.id, e.lead); short(l.id, e.go); assert.ok(e.bits.length >= 4 && e.words.length >= 2); for (const [h, p] of e.bits) { short(l.id, h); short(l.id, p); } }
});
test('each head is on the screen that shows its numbers', () => { const r = solve(BASE, file); eng.weights(r.w); eng.signals(r.m); assert.equal(eng.scr.att.length, 12); const s = eng.scr.att[5].read; let sum = 0; for (let x = 0; x < 24; x++) sum += s(x, r.T - 1); assert.ok(Math.abs(sum - 1) < 1e-5); });
