// The sums against PyTorch, against themselves, and against published sizes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run, backward, learn, loss, softmax, quantise, unpack, table, sizing, choices, SIZE, THIS, V, D, H } from '../src/model.js';
import { encode, decode, data } from '../src/token.js';
import { solve, chanceOf, exam, early, PLANS } from '../src/lab.js';
const file = new Uint8Array(readFileSync(new URL('../public/weights.bin', import.meta.url))).buffer, w = unpack(file, data.steps.length - 1), ref = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url)));
const close = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m ?? ''} ${a} against ${b}`);

test('the file holds every checkpoint, and the count of numbers is right', () => { assert.equal(file.byteLength, data.steps.length * SIZE * 2); assert.equal(sizing({ ...THIS, words: 1 }).params, SIZE); });
for (const q of ref) test(`same tokens, scores, loss and slopes as PyTorch: ${q.text}`, () => {
  const ids = encode(q.text).slice(0, 24), r = run(w, ids); assert.deepEqual(ids, q.ids); q.last.forEach((v, i) => close(r.last[i], v, 1e-3, 'score')); close(loss(r), q.loss, 1e-5, 'loss');
  const g = backward(w, r); for (const [name, norm, some] of q.grads) { const a = table(g, name), st = Math.max(1, Math.floor(a.length / 5)); let s = 0; for (const v of a) s += v * v; close(Math.sqrt(s) / norm, 1, 1e-3, name); some.forEach((v, i) => close(a[i * st], v, 1e-4 * norm + 1e-7, `${name} ${i}`)); }
});
test('slopes agree with trying a small change', () => { const ids = encode('The capital of Spain is Madrid.'), g = backward(w, run(w, ids)); let i = 0; for (let j = 0; j < SIZE; j++) if (Math.abs(g[j]) > Math.abs(g[i])) i = j; const at = (e) => { const x = w.slice(); x[i] += e; return loss(run(x, ids)); }, h = 0.004; close((at(h) - at(-h)) / (2 * h) / g[i], 1, 0.03); });
test('teaching a sentence lowers its loss', () => { const ids = encode('Zoe has nine purple goats.'); let x = w, was = loss(run(w, ids)); for (let i = 0; i < 10; i++) x = learn(x, ids, 0.05).w; assert.ok(loss(run(x, ids)) < 0.8 * was); });
test('tokens join back to the text', () => { for (const t of ['Mia has a red ball.', 'Xylophones, 42! And  two spaces', ...data.held]) assert.equal(decode(encode(t)), t); });
test('attention: shares add up to 1, and nothing looks ahead', () => { const r = run(w, encode('The cat sat on the mat.')); for (const b of r.blocks) for (let h = 0; h < H; h++) for (let t = 0; t < r.T; t++) { let s = 0; for (let u = 0; u < r.T; u++) { const a = b.att[(h * r.T + t) * r.T + u]; if (u > t) assert.equal(a, 0); s += a; } close(s, 1, 1e-5); } const a = run(w, encode('The sky is blue.')), b = run(w, encode('The sky is')); for (let i = 0; i < V; i++) close(a.logits[3 * V + i], b.last[i], 1e-4, 'later words change nothing'); });
test('the rail is the start plus every addition', () => { const r = run(w, encode('Fire is hot.')); for (let i = 0; i < r.T * D; i++) close(r.blocks.reduce((s, b) => s + b.o[i] + b.down[i], r.x0[i]), r.blocks.at(-1).out[i], 1e-4); const e = early(solve({ text: 'Fire is hot' }, file)); close(e.at(-1).best[0][1], Math.max(...softmax(run(w, encode('Fire is hot')).last)), 1e-4); });
test('it finds the answer in the text', () => { const pairs = [['red', 'blue', 'ball', 'cup'], ['green', 'black', 'hat', 'kite'], ['white', 'yellow', 'box', 'bike'], ['black', 'red', 'book', 'bag']]; for (const [a, b, x, y] of pairs) { const t = `Mia has a ${a} ${x}. Tom has a ${b} ${y}. The`; assert.ok(chanceOf(w, `${t} ${x} is`, ` ${a}`) > 0.8, `${t} ${x}: ${chanceOf(w, `${t} ${x} is`, ` ${a}`)}`); assert.ok(chanceOf(w, `${t} ${y} is`, ` ${b}`) > 0.8, `${t} ${y}`); } });
test('it knows the facts it has read, and did not see the ones kept out', () => { for (const [q, a] of [['The capital of France is', ' Paris'], ['The opposite of hot is', ' cold'], ['Two plus three is', ' five'], ['After Monday comes', ' Tuesday']]) assert.ok(chanceOf(w, q, a) > 0.9, q); });
test('training: from blind guessing to a low loss, on unseen pages too', () => { const l = data.steps.map((_, i) => exam(unpack(file, i))); close(l[0], Math.log(V), 0.15); for (let i = 1; i < l.length; i++) assert.ok(l[i] < l[i - 1] + 0.02); assert.ok(l.at(-1) < 1.1); });
test('fewer bits: 8 change little, 2 a lot, and 16 nothing', () => { const l = [16, 8, 2].map((b) => exam(quantise(w, b))); close(l[1], l[0], 0.02); assert.ok(l[2] > l[0] + 0.5); assert.equal(quantise(w, 16), w); });
test('temperature and top-k', () => { const z = [2, 1, 0]; close(softmax(z)[0], 0.6652, 1e-4); assert.ok(softmax(z, 0.1)[0] > 0.999); const c = choices(z, 1, 2); assert.equal(c.top.length, 2); close(c.top[0][1] + c.top[1][1], 1, 1e-6); close(c.top[0][1] / c.top[1][1], Math.E, 1e-5); });
test('sizes match the published GPT-2 small and GPT-3', () => { close(sizing(PLANS.gpt2[1]).params / 124439808, 1, 1e-3); close(sizing(PLANS.gpt3[1]).params / 175e9, 1, 3e-3); close(sizing(PLANS.gpt3[1]).train / 3.14e23, 1, 0.01); });
