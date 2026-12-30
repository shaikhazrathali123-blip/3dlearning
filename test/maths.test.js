// Every maths lab: each picture, number, equation and text, at many settings.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import * as THREE from 'three';
import { Draw, dice } from '../shared/maths/draw.js';
import { start, pickers } from '../shared/maths/lesson.js';
import { math } from '../shared/maths/mathml.js';

const root = new URL('../models/', import.meta.url), labs = readdirSync(root).filter((s) => existsSync(new URL(`${s}/model.json`, root)) && JSON.parse(readFileSync(new URL(`${s}/model.json`, root))).shared === 'maths');
const BAD = /undefined|NaN|Infinity|\[object|null|^–|= –/, words = (t) => t.split(/(?<=[.!?:])\s+/).map((s) => s.trim().split(/\s+/).length);
const clean = (s, where) => { assert.equal(typeof s, 'string', where); assert.ok(s.trim() && !BAD.test(s), `${where}: ${s}`); };

function check(l, v, where) {
  const g = new Draw(new THREE.Group());
  for (let s = 0; s <= l.steps.length; s++) {
    const stage = s === l.steps.length ? 99 : s; g.begin(stage); l.draw(g, v, stage); assert.ok(g.root.children.length > 0, `${where}: stage ${s} is empty`); assert.ok(g.root.children.length < 2600, `${where}: ${g.root.children.length} pieces is too slow`);
    for (const m of g.root.children) { for (const n of [...m.position.toArray(), ...m.scale.toArray(), ...m.quaternion.toArray()]) assert.ok(Number.isFinite(n), `${where}: stage ${s} has a piece without a place`); const a = m.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 7) assert.ok(Number.isFinite(a[i]), `${where}: stage ${s} has a broken shape`); }
    const b = g.box.getSize(new THREE.Vector3()); assert.ok(b.length() > 0.5 && b.length() < 30, `${where}: stage ${s} has the size ${b.length()}`);
    for (const q of g.labels) { clean(q.text, `${where} label`); assert.ok(q.p.toArray().every(Number.isFinite), `${where}: label ${q.text} has no place`); }
    for (const h of g.handles) for (const [k, x] of Object.entries(h.move(h.p))) { const c = l.ctl.find((q) => q[0] === k); assert.ok(c, `${where}: handle moves unknown ${k}`); assert.ok(Math.abs(x - v[k]) <= Math.max(c[4], (c[3] - c[2]) * 1e-6) * 1.01 || (c[3] - c[2] > 359 && Math.abs(Math.abs(x - v[k]) - 360) < 1), `${where}: a still handle changes ${k} from ${v[k]} to ${x}`); }
  }
  for (const s of l.steps) clean(typeof s === 'function' ? s(v) : s, `${where} step`);
  const out = l.out(v); assert.ok(out.length >= 2 && out.length <= 5, `${where}: ${out.length} results`); for (const [a, b] of out) { clean(String(a), where); clean(String(b), `${where} result ${a}`); }
  for (const [t, rule, now, why] of l.eq(v)) { clean(t, where); for (const q of [rule, now]) if (q) { clean(q, `${where} equation`); for (const line of q.split('; ')) clean(math(line), `${where} equation`); } if (why) clean(why, where); }
}
for (const slug of labs) {
  const { LESSONS } = await import(new URL(`${slug}/src/lessons.js`, root));
  for (const l of LESSONS) test(`${slug}: ${l.name}`, () => {
    const v0 = start(l); assert.ok(l.ctl.length >= 1 && l.ctl.length <= 6); for (const [k, n, lo, hi, st, d] of l.ctl) { assert.ok(lo < hi && d >= lo && d <= hi && st > 0, `${k} has a bad range`); clean(n, k); assert.ok(Math.abs((d - lo) / st - Math.round((d - lo) / st)) < 1e-6, `${k} does not start on a step`); }
    check(l, v0, 'start'); for (const [k, , lo, hi] of l.ctl) for (const x of [lo, hi]) check(l, { ...v0, [k]: x }, `${k}=${x}`);
    const r = dice(7); for (let i = 0; i < 25; i++) { const v = { ...v0, seed: i + 1 }; for (const [k, , lo, hi, st] of l.ctl) v[k] = Number((lo + Math.round((r() * (hi - lo)) / st) * st).toFixed(8)); check(l, v, JSON.stringify(v)); }
    const seen = new Set(), pick = pickers(r); for (let i = 0; i < 200; i++) { const a = l.ask(pick); clean(a.q, 'question'); seen.add(a.q); assert.ok(Number.isFinite(a.a) && a.a !== 0, `${a.q} -> ${a.a}`); assert.ok(a.how.length); for (const h of a.how) { clean(h, a.q); clean(math(h), a.q); } } assert.ok(seen.size >= 4, 'the practice sums hardly change');
    for (const k of ['lead', 'use', 'note']) clean(l[k], k); const e = l.easy; assert.ok(e.bits.length >= 3 && e.words.length >= 2); for (const t of [e.lead, e.go, ...e.bits.map((b) => b[1]), ...e.words.map((b) => b[1])]) { clean(t, 'easy'); for (const n of words(t)) assert.ok(n <= 26, `${n} words in one sentence: ${t}`); }
    for (const t of [l.lead, l.use, l.note, e.lead, e.go, ...e.bits.flat(), ...e.words.flat(), ...l.steps.map((s) => (typeof s === 'function' ? s(v0) : s))]) assert.ok(!/—|\b(color|center|(?<!electricity )meter|gray|fiber|analyze|behavior)\b/i.test(t), `spelling: ${t}`);
    if (l.play) assert.ok(l.ctl.some((c) => c[0] === l.play)); if (l.draw.toString().includes('seed')) assert.ok(l.again);
  });
}
