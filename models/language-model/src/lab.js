// One set-up of the lab: the settings go in, and every number that the page shows comes out.
import { run, loss, softmax, choices, quantise, unpack, sizing, table, SIZE, V, D, H, L, CTX, THIS } from './model.js';
import { encode, decode, show, data, index } from './token.js';
export const BASE = { text: 'Mia has a red ball. Tom has a blue cup. The ball is', heat: 1, top: V, bits: 16, stage: data.steps.length - 1, off: [], big: { ...THIS, words: data.steps.at(-1) * data.batch * CTX } };
/** Published sizes (OpenAI papers, 2019 and 2020). */
export const PLANS = { this: ['This one', BASE.big], gpt2: ['GPT-2', { layers: 12, width: 768, heads: 12, vocab: 50257, ctx: 1024, bits: 16, words: 1e10 }], gpt3: ['GPT-3', { layers: 96, width: 12288, heads: 96, vocab: 50257, ctx: 2048, bits: 16, words: 3e11 }] };
export const EXAMPLES = ['Mia has a red ball. Tom has a blue cup. The ball is', 'The capital of France is', 'The capital of Canada is', 'Two plus three is', 'Two plus five is', 'The opposite of hot is', 'The cat sat on the', 'After Monday comes'];
const heldIds = data.held.map((t) => encode(t).slice(0, CTX));
const keep = new Map(); export const once = (k, make) => { if (!keep.has(k)) { if (keep.size > 40) keep.clear(); keep.set(k, make()); } return keep.get(k); };
/** Average surprise over the first pages that the model never saw in training, weighted by length. */
export function exam(w, off, n = 24) { let s = 0, m = 0; for (const p of heldIds.slice(0, n)) { const r = run(w, p, off); s += loss(r) * (p.length - 1); m += p.length - 1; } return s / m; }
let made = 0; const names = new WeakMap(), nameOf = (w) => { if (!names.has(w)) names.set(w, ++made); return names.get(w); };

/** `file` is the weights file; `own` replaces its numbers after teaching. */
export function solve(change, file, own = null) {
  const d = { ...BASE, ...change }, raw = own ?? once(`raw${d.stage}`, () => unpack(file, d.stage)), wk = `${nameOf(raw)}`, w = once(`w${wk}.${d.bits}`, () => quantise(raw, d.bits)), off = new Set(d.off);
  const all = encode(d.text || ' '), ids = all.length > CTX ? all.slice(-CTX) : all, lost = all.length - ids.length, m = run(w, ids, off), c = choices(m.last, d.heat, d.top);
  const p = softmax(m.last), bits = -p.reduce((s, v) => s + (v > 0 ? v * Math.log2(v) : 0), 0), test = once(`t${wk}.${d.bits}.${d.off}`, () => exam(w, off)), own2 = ids.length > 1 ? loss(m) : null;
  return { d, w, raw, file, steps: data.steps[d.stage], m, ids, lost, all, off, top: c.top, order: c.all, p, bits, guesses: 2 ** bits, test, own: own2, size: sizing(d.big), here: sizing({ ...THIS, bits: d.bits, words: BASE.big.words }), T: ids.length };
}
/** Which earlier token each token looks at most, for one head. */
export const looks = (r, l, h, t = r.T - 1) => { const a = r.m.blocks[l].att, row = Array.from({ length: t + 1 }, (_, u) => a[(h * r.T + t) * r.T + u]); return row.map((v, u) => [u, v]).sort((x, y) => y[1] - x[1]); };
/** What a head does on the unseen pages, measured: the share of its look that goes to the same token, the one before, and the start. */
export function habit(w) { return once(`h${nameOf(w)}`, () => { const s = Array.from({ length: L * H }, () => ({ self: 0, prev: 0, start: 0, n: 0 })); for (const p of heldIds.slice(0, 16)) { const m = run(w, p), T = m.T; for (let l = 0; l < L; l++) for (let h = 0; h < H; h++) for (let t = 2; t < T; t++) { const q = s[l * H + h], a = m.blocks[l].att, i = (h * T + t) * T; q.self += a[i + t]; q.prev += a[i + t - 1]; q.start += a[i]; q.n++; } } return s.map((q) => ({ self: q.self / q.n, prev: q.prev / q.n, start: q.start / q.n })); }); }
/** The tokens whose lists of numbers point most nearly the same way. */
export function neighbours(w, id, n = 6) { const E = table(w, 'tok.weight'), len = (i) => { let s = 0; for (let j = 0; j < D; j++) s += E[i * D + j] ** 2; return Math.sqrt(s); }, a = len(id), out = []; for (let i = 1; i < V; i++) { if (i === id || i < 97 && i > 0) continue; let s = 0; for (let j = 0; j < D; j++) s += E[i * D + j] * E[id * D + j]; out.push([i, s / (a * len(i))]); } return out.sort((x, y) => y[1] - x[1]).slice(0, n); }
export const cosine = (w, a, b) => { const E = table(w, 'tok.weight'); let s = 0, x = 0, y = 0; for (let j = 0; j < D; j++) { const p = E[a * D + j], q = E[b * D + j]; s += p * q; x += p * p; y += q * q; } return s / Math.sqrt(x * y); };
export const chanceOf = (w, text, word, off) => { const ids = encode(text).slice(-CTX), p = softmax(run(w, ids, off).last); return p[index.get(word)] ?? 0; };
/** The best guess if the machine stopped after each floor: the top leveller and the token table, used early. */
export function early(r, k = 3) { const g = table(r.w, 'nf.weight'), b = table(r.w, 'nf.bias'), E = table(r.w, 'tok.weight'), at = (r.T - 1) * D; return [r.m.x0, ...r.m.blocks.flatMap((q) => [q.mid, q.out])].map((x) => { let m = 0, v = 0, len = 0; for (let i = 0; i < D; i++) { m += x[at + i] / D; len += x[at + i] ** 2; } for (let i = 0; i < D; i++) v += (x[at + i] - m) ** 2 / D; const y = Array.from({ length: D }, (_, i) => ((x[at + i] - m) / Math.sqrt(v + 1e-5)) * g[i] + b[i]), z = Array.from({ length: V }, (_, i) => { let s = 0; for (let j = 0; j < D; j++) s += E[i * D + j] * y[j]; return s; }), p = softmax(z); return { len: Math.sqrt(len), best: [...p].map((v2, i) => [i, v2]).sort((q, w2) => w2[1] - q[1]).slice(0, k) }; }); }
/** The gates of one layer that are open widest for the last token, and the tokens that each one makes more likely. */
export function openGates(r, l, n = 4) { const a = r.m.blocks[l].act, FF = 4 * D, W = table(r.w, `blocks.${l}.down.weight`), E = table(r.w, 'tok.weight'); return Array.from({ length: FF }, (_, i) => [i, a[(r.T - 1) * FF + i]]).sort((x, y) => y[1] - x[1]).slice(0, n).map(([i, open]) => ({ i, open, to: Array.from({ length: V }, (_, t) => { let s = 0; for (let j = 0; j < D; j++) s += E[t * D + j] * W[j * FF + i]; return [t, s]; }).filter(([t]) => t > 96).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([t]) => t) })); }
export { show, decode, encode, data, index, SIZE };
