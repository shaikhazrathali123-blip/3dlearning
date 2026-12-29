import test from 'node:test';
import assert from 'node:assert/strict';
import { TYPES, cards, BOLTS } from '../src/engineering.js';
import { INFO } from '../src/parts.js';
import { parse, sig } from '../src/mathml.js';
import { preload, solve, THREAD } from '../src/physics.js';
import { easy, easyLesson } from '../src/easy.js';
test('every equation draws, and no worked number is missing', () => {
  let n = 0;
  for (const t of TYPES) { assert.ok(INFO[t], t); for (const [h, eq, sub, why] of cards(t)) { n++; assert.ok(h && why && sub, t); for (const e of [eq, sub]) if (e) { assert.doesNotMatch(e, /NaN|undefined|Infinity|–/, `${t}: ${e}`); parse(e); } assert.doesNotMatch(why, /NaN|undefined|Infinity/, t); } }
  console.log(n, 'cards on', TYPES.length, 'parts');
  if (process.env.SHOW) for (const t of TYPES) for (const c of cards(t)) console.log(t.padEnd(22), c[2]);
});
test('no bolt is taken past the proof stress of class 10.9', () => { for (const [t, d] of Object.entries(BOLTS)) assert.ok(preload(INFO[t].tq, d / 1000) / THREAD[d][1] < 830, t); });
test('significant figures', () => { assert.equal(sig(1234.5), '1,230'); assert.equal(sig(0.012345), '0.0123'); assert.equal(sig(-46.62), '-46.6'); });
test('every part and topic has an easy explanation in short sentences', () => {
  const check = (id, s) => { assert.ok(s, id); assert.doesNotMatch(s, /NaN|undefined|Infinity|\$\{/, id); for (const q of s.split(/[.!?:]\s/)) assert.ok(q.split(/\s+/).length <= 26, `${id}: long sentence: ${q}`); };
  for (const id of Object.keys(INFO)) { const e = easy(id); check(id, e.like); check(id, e.how); if (cards(id).length) check(`${id} engineering`, e.more); if (process.env.SHOW && /\d/.test(e.more)) console.log(id, '|', e.more); }
  for (const d of [{ rpm: 3000 }, { rpm: 850, load: 0.1 }, { rpm: 6500, cr: 14, bore: 0.1 }]) for (const id of ['motion', 'pressure', 'forces', 'balance', 'power']) { const e = easyLesson(id, solve(d)); for (const s of [e.lead, e.go, ...e.bits.flat()]) check(id, s); assert.ok(e.bits.length >= 4 && e.words.length >= 3); if (process.env.SHOW) for (const [, p] of e.bits) if (/\d/.test(p)) console.log(id, '|', p); }
});
