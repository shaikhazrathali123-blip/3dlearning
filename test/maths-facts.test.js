// The mathematics behind the labs, worked out a second time in another way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gone, speed } from '../models/maths-functions/src/lessons.js';
import { riemann, rule } from '../models/maths-integrals/src/lessons.js';
import { hill, slopes } from '../models/maths-gradients/src/lessons.js';
import { spring, crowd, hunt } from '../models/maths-differential-equations/src/lessons.js';
import { fall, euler, miss } from '../models/maths-numerical-methods/src/lessons.js';
import { bestPlan, roll, slide } from '../models/maths-optimisation/src/lessons.js';
import { times, meet } from '../models/maths-matrices/src/lessons.js';
import { sd } from '../models/maths-data-spread/src/lessons.js';
import { bayes, binom, groups } from '../models/maths-probability/src/lessons.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`), slope = (f, x, h = 1e-4) => (f(x + h) - f(x - h)) / (2 * h);
test('distance is the area under the speed, and its slope is the speed', () => { let s = 0; for (let i = 0; i < 60000; i++) s += speed((i + 0.5) / 1000) / 1000; near(gone(60), s, 1e-3); for (const t of [3, 15, 22, 37, 55]) near(slope(gone, t), speed(t), 1e-4); });
test('bars close in on the exact area, and the three rules have orders 2, 2 and 4', () => { near(riemann(200000, 8), 16 + 51.2 / 3, 1e-3); for (const [k, p] of [[0, 4], [1, 4], [2, 16]]) near((rule(k, 16) - 2) / (rule(k, 32) - 2), p, p * 0.02); });
test('both slopes of the landscape', () => { for (const [x, y] of [[0.2, -0.4], [-2, 1], [1.5, 2]]) { const [a, b] = slopes(x, y); near(slope((q) => hill(q, y), x), a); near(slope((q) => hill(x, q), y), b); } });
test('the mass on a spring obeys m x\'\' = -k x - c x\' in all three cases', () => { for (const [m, k, c] of [[1, 20, 1], [2, 8, 8], [1, 5, 20], [3, 30, 0]]) { near(spring(0, m, k, c), 1); near(slope((t) => spring(t, m, k, c), 0), 0, 1e-3); for (const t of [0.3, 1.1, 2.7]) { const f = (q) => spring(q, m, k, c), h = 1e-3, a = (f(t + h) - 2 * f(t) + f(t - h)) / (h * h); near(m * a, -k * f(t) - c * slope(f, t), 1e-3); } } });
test('rabbits with a limit, and foxes with rabbits', () => { for (const t of [0, 2, 6]) { const n = crowd(t, 0.7, 80, 5); near(slope((q) => crowd(q, 0.7, 80, 5), t), 0.7 * n * (1 - n / 80), 1e-4); } const keep = ([, x, y]) => 0.2 * x - 0.8 * Math.log(x) + 0.5 * y - Math.log(y), H = hunt(6, 1.5); for (const i of [300, 700, 1200]) near(keep(H[i]), keep(H[0]), 1e-5); });
test('the falling ball, and how quickly errors shrink', () => { for (const t of [0.5, 2, 5]) near(slope((q) => fall(q, 40), t), 9.81 * (1 - (fall(t, 40) / 40) ** 2), 1e-4); near(euler(0.001, 40, 4).at(-1)[1], fall(4, 40), 0.01); for (const [k, p] of [[0, 2], [1, 4], [2, 16]]) near(miss(k, 32) / miss(k, 64), p, p * 0.06); });
test('the best plan beats every other plan that is allowed', () => { for (const v of [{ a: 40, b: 50, F: 14, P: 13 }, { a: 100, b: 10, F: 9, P: 20 }, { a: 10, b: 90, F: 20, P: 6 }]) { const [x, y] = bestPlan(v), top = v.a * x + v.b * y; assert.ok(2 * x + y <= v.F + 1e-9 && x + 2 * y <= v.P + 1e-9); for (let i = 0; i <= 80; i++) for (let j = 0; j <= 80; j++) { const p = i / 4, q = j / 4; if (2 * p + q <= v.F && p + 2 * q <= v.P) assert.ok(v.a * p + v.b * q <= top + 1e-9); } } });
test('walking downhill settles below the limit and flies out above it', () => { const h = (p) => p[0] ** 2 / 4 + (3 * p[1] ** 2) / 4; assert.ok(h(roll(0.4, 30).at(-1)) < 0.01); assert.ok(Math.abs(roll(1.4, 30).at(-1)[1]) > 2); near(slide(3.5, 0, 60).at(-1), 2.235, 0.01); near(slide(3.5, 0.85, 60).at(-1), -2.476, 0.05); });
test('matrices', () => { assert.deepEqual(times([1, 2, 3, 4], [5, 6, 7, 8]), [19, 22, 43, 50]); const [x, y, z] = meet([6, 3, 2]); near(x + y + z, 6); near(2 * x - y + z, 3); near(x + 2 * y - z, 2); assert.deepEqual([x, y, z].map((q) => +q.toFixed(9)), [1, 2, 3]); });
test('spread and chance', () => { near(sd([2, 4, 4, 4, 5, 5, 7, 9]), 2); for (const [n, p] of [[8, 0.5], [12, 0.3], [1, 0.95]]) { let s = 0, m = 0; for (let k = 0; k <= n; k++) { s += binom(n, k, p); m += k * binom(n, k, p); } near(s, 1); near(m, n * p); } near(bayes({ p: 1, h: 90, f: 5 }), 0.009 / (0.009 + 0.0495)); assert.deepEqual(groups({ p: 1, h: 90, f: 5 }), { ill: 10, hit: 9, wrong: 50 }); });
