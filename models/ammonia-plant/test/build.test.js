// The kit of parts, the order of work and the numbers shown while building.
import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from '../src/physics.js';
import { build } from '../src/build.js';
import { STAGES, START, UNIT, JOINT, jointOf } from '../src/assembly.js';
import { PARTS } from '../src/parts.js';
import { CARD_IDS, cards } from '../src/cards.js';
import { math } from '../src/mathml.js';
import { LESSONS } from '../src/lessons.js';
import { easy, easyLesson } from '../src/easy.js';

const designs = { normal: {}, small: { cap: 30, p: 300 }, huge: { cap: 600, p: 120 }, tall: { ld: 8 }, wide: { ld: 3 }, old: { act: 40, Tin: 370, ghsv: 25000 }, cold: { Tsep: -25, ghsv: 5000, Tq: 250 } };
for (const [name, change] of Object.entries(designs)) {
  const r = solve(change), eng = build(r), k = eng.hw, order = STAGES.flatMap((s) => s.parts);
  test(`${name}: every part is fitted exactly once`, () => {
    assert.equal(new Set(order).size, order.length);
    for (const p of eng.parts) if (p.id !== START) assert.ok(order.includes(p.id), `${p.id} is in no stage`);
    assert.ok(eng.parts.length >= 125 && eng.pieces.length > 600);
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
  test(`${name}: studs hold 1.5 times the load at half of yield`, () => {
    for (const [id, b] of Object.entries(k.bolts)) { assert.ok(b.n * b.pre >= 1.5 * b.F * 0.999, `${id} is too weak`); assert.ok(Math.abs(b.T - 0.15 * b.pre * b.d) < 1e-6 * b.T, `${id} torque`); }
    for (const id of Object.keys(JOINT)) { const p = eng.byId[id], j = jointOf(p.pieces[0], k), n = p.pieces.length / j.n; assert.equal(n, { saddleBolt: 10, headBolt: 3, lineBolt: 21 }[id] ?? 1, `${id}: ${p.pieces.length} pieces, ${j.n} calculated`); }
    assert.equal(eng.byId.stud.pieces.length, k.bolts.closure.n);
  });
  test(`${name}: the cutaway has the same parts`, () => { const c = build(r, { cut: true }); assert.deepEqual(c.parts.map((p) => p.id), eng.parts.map((p) => p.id)); for (const p of c.pieces) assert.ok(Number.isFinite(p.size)); });
  test(`${name}: every lesson has finite numbers and a solved problem`, () => {
    for (const l of LESSONS) { const o = l.build(r); assert.doesNotMatch(JSON.stringify(o), /NaN|undefined|Infinity/, l.id); assert.ok(Number.isFinite(o.ask.a) && o.note && o.lead, l.id); o.ask.how.forEach(math); for (const c of o.charts) for (const s of c.series) assert.ok(s.y.length === c.x.length && s.y.every(Number.isFinite), `${l.id}: ${c.title}`); }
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
