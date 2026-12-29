// The kit of parts, the order of work and the numbers shown while building.
import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from '../src/physics.js';
import { build } from '../src/build.js';
import { STAGES, UNIT, jointOf } from '../src/assembly.js';
import { PARTS } from '../src/parts.js';
import { CARD_IDS, cards } from '../src/cards.js';
import { math } from '../src/mathml.js';
import { LESSONS } from '../src/lessons.js';
import { easy, easyLesson } from '../src/easy.js';

const designs = { kerosene: {}, methane: { fuel: 'ch4' }, hydrogen: { fuel: 'lh2' }, small: { thrust: 50, pc: 20 }, large: { thrust: 8000, pc: 200 } };
for (const [name, change] of Object.entries(designs)) {
  const r = solve(change), eng = build(r), k = eng.hw, order = STAGES.flatMap((s) => s.parts);
  test(`${name}: every part is fitted exactly once`, () => {
    assert.equal(new Set(order).size, order.length);
    for (const p of eng.parts) if (p.id !== 'liner') assert.ok(order.includes(p.id), `${p.id} is in no stage`);
    assert.ok(eng.parts.length > 100 && eng.pieces.length > 400);
  });
  test(`${name}: every part has text and finite numbers`, () => {
    for (const p of eng.parts) {
      const t = PARTS[p.id]; assert.ok(t && t[0] && t[1] && t[2] && t[5], `${p.id} has no text`);
      for (const [a, b] of t[4](r, k)) assert.ok(a && !/NaN|undefined|Infinity/.test(b), `${p.id}: ${a} = ${b}`);
    }
    for (const id of Object.keys(UNIT)) assert.ok(PARTS[id]);
  });
  test(`${name}: every piece has a real place`, () => {
    for (const p of eng.pieces) for (const v of [...p.home.toArray(), ...p.quat.toArray(), ...p.dir.toArray(), p.size]) assert.ok(Number.isFinite(v), p.id);
  });
  test(`${name}: bolts hold 1.5 times the load at 65 % of yield`, () => {
    for (const [id, b] of Object.entries(k.bolts)) {
      assert.ok(b.n * b.pre >= 1.5 * b.F * 0.999, `${id} is too weak`);
      assert.ok(Math.abs(b.T - 0.15 * b.pre * b.d) < 1e-6 * b.T, `${id} torque`);
    }
    for (const p of eng.pieces) { const j = jointOf(p, k); if (j) assert.ok(j.T > 0 && j.d > 0, p.id); }
    for (const p of eng.parts) { const j = jointOf(p.pieces[0], k), name = Object.keys(k.bolts).find((b) => k.bolts[b] === j); if (name) assert.equal(p.pieces.length / j.n, { oxLine: 4, fuelLine: 4, oxInlet: 2, fuelInlet: 2 }[name] ?? 1, `${p.id}: ${p.pieces.length} pieces, ${j.n} calculated`); }
  });
  test(`${name}: every part and lesson has an easy explanation in short sentences`, () => {
    const check = (id, t) => { assert.ok(t, id); assert.doesNotMatch(t, /NaN|undefined|Infinity|\$\{/, id); for (const s of t.split(/[.!?:]\s/)) assert.ok(s.split(/\s+/).length <= 26, `${id}: long sentence: ${s}`); };
    for (const id of Object.keys(PARTS)) { const e = easy(id, r, k); check(id, e.like); check(id, e.how); if (CARD_IDS.includes(id)) check(`${id} engineering`, e.more); }
    for (const l of LESSONS) { const e = easyLesson(l.id, r); check(l.id, e.lead); check(l.id, e.go); assert.ok(e.bits.length >= 4 && e.words.length >= 3); for (const [h, p] of e.bits) { check(l.id, h); check(l.id, p); } }
  });
  test(`${name}: every engineering card reads correctly`, () => {
    for (const id of CARD_IDS) for (const [t, eq, sub, why] of cards(id, r, k)) { assert.ok(t && why, id); for (const e of [eq, sub]) if (e) { assert.doesNotMatch(e, /NaN|undefined|Infinity/, id); assert.match(math(e), /<math/); } }
  });
}
