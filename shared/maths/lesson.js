// What every maths lesson has to bring, filled in with the usual answers.
//   name, dir (where the camera stands), ctl: [[key, name, low, high, step, start, unit or function]]
//   draw(g, v, s): the picture. v holds the numbers, g.on(k) says if stage k is reached.
//   steps: [text or (v) => text]: how the picture is built up, one stage at a time
//   (in an equation, "; " starts a new line)
//   out(v): [[name, value]], eq(v): [[title, rule, with numbers, why]], lead, use, note
//   ask(r): { q, unit, a, how } with new numbers from r(low, high) every time
//   easy: { lead, bits: [[title, text]], go, words: [[word, meaning]] }
//   play: the key that moves when Play is pressed (the first one if left out), again: show "Try again" with new chance
export const lesson = (name, l) => ({ name, id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), dir: [-0.22, 0.2, 1], ...l });
export const start = (l) => ({ ...Object.fromEntries(l.ctl.map(([k, , , , , v]) => [k, v])), seed: 1 });
/** Whole numbers for a practice sum. */
export const pickers = (rnd) => (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
/** A number for an equation: brackets round it if it is below zero. */
export { sig } from './mathml.js';
import { sig } from './mathml.js';
/** A number in front of a letter: nothing for 1, only the sign for -1. */
export const co = (v, n = 3) => (v === 1 ? '' : v === -1 ? '-' : sig(v, n));
export const par = (v, n = 3) => (v < 0 ? `(${sig(v, n)})` : sig(v, n)), plus = (v, n = 3) => (v < 0 ? `- ${sig(-v, n)}` : `+ ${sig(v, n)}`);
