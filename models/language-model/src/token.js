// The byte-pair tokeniser, exactly as in tools/train.py.
import data from './model-data.json' with { type: 'json' };
export const VOCAB = data.vocab, index = new Map(VOCAB.map((t, i) => [t, i]));
const rank = new Map(data.merges.map(([a, b], i) => [`${a} ${b}`, i])), first = 1 + 95; // merge number i makes token first + i
const letter = (c) => /[a-zA-Z]/.test(c);
/** A space belongs to the word after it. Marks and digits stand alone. */
export function words(t) { const out = []; let w = ''; for (const c of t) { if (w && (c === ' ' || !letter(c) || (!letter(w.at(-1)) && w.at(-1) !== ' '))) { out.push(w); w = ''; } w += c; } if (w) out.push(w); return out; }
/** Joins the pair that was learned first, again and again. `steps` records every stage. */
export function split(word, steps) {
  let p = [...word].map((c) => index.get(c)).filter((i) => i !== undefined); steps?.push([...p]);
  for (;;) { let best = Infinity, at = -1; for (let i = 0; i + 1 < p.length; i++) { const r = rank.get(`${p[i]} ${p[i + 1]}`); if (r < best) { best = r; at = i; } } if (at < 0) return p; p.splice(at, 2, first + best); steps?.push([...p]); }
}
export const encode = (t) => [0, ...words(t).flatMap((w) => split(w))];
export const decode = (ids) => ids.map((i) => (i ? VOCAB[i] : '')).join('');
export const show = (i) => (i === 0 ? 'start' : VOCAB[i] === ' ' ? 'space' : VOCAB[i].trim());
export { data };
