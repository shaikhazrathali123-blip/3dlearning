import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE, solve, motion, geometry, shake, sweep, preload, EVENTS } from '../src/physics.js';
import { G, slider } from '../src/motion.js';
const near = (a, b, rel, m) => assert.ok(Math.abs(a - b) <= Math.abs(b) * rel, `${m ?? ''} ${a} vs ${b}`);
const D = Math.PI / 180;
const s = solve({ rpm: 4000 });

test('the calculated geometry is the geometry of the 3D engine', () => {
  near(BASE.stroke, 2 * G.R * 0.1, 1e-9); near(BASE.rod, G.L * 0.1, 1e-9); near(geometry(BASE).total, 1.998e-3, 0.001);
  for (let d = 0; d < 360; d += 7) near(motion(BASE, d * D).x + 1e-9, (G.R + G.L - slider(0, d * D).wristY) * 0.1 + 1e-9, 1e-6);
});
test('speed and acceleration are the true derivatives of position', () => {
  const w = geometry(BASE).w, h = 1e-4;
  for (let d = 3; d < 360; d += 11) { const f = (e) => motion(BASE, d * D + e).x; near(motion(BASE, d * D).v, ((f(h) - f(-h)) / (2 * h)) * w, 2e-3); near(motion(BASE, d * D).a, ((f(h) - 2 * f(0) + f(-h)) / h ** 2) * w * w, 0.02, d); }
  near(motion(BASE, 0).a, 0.043 * w * w * (1 + 43 / 145), 1e-6); // textbook peak: rω²(1 + r/l)
});
test('energy: torque times one cycle equals the pressure-volume work', () => {
  let t = 0; for (let d = 0; d < 720; d++) t += ((s.c.torque[d] + s.c.torque[d + 1]) / 2) * D;
  near(t, s.work, 0.01);
  const mean = [...s.c.total].slice(0, 720).reduce((a, b) => a + b) / 720; near(mean, (s.imep * s.g.total) / (4 * Math.PI), 0.01);
});
test('with no fire and no wall loss compression follows pV^γ', () => {
  const a = s.c.P[600], b = s.c.P[660], n = Math.log(b / a) / Math.log(s.c.V[600] / s.c.V[660]);
  assert.ok(n > 1.25 && n < 1.36, `polytropic index ${n}`);
});
test('results are typical of a naturally aspirated 2.0 petrol engine', () => {
  const say = `peak ${(s.peak.P / 1e5).toFixed(0)} bar at ${s.peak.deg}°, T ${s.Tmax.toFixed(0)} K, imep ${(s.imep / 1e5).toFixed(1)}, bmep ${(s.bmep / 1e5).toFixed(1)}, ${s.torque.toFixed(0)} N·m, eta_i ${s.etaI.toFixed(3)}, eta_b ${s.etaB.toFixed(3)}, wall ${(s.lost / s.heat).toFixed(2)}`;
  console.log(say); console.log(sweep(BASE).map((o) => `${o.rpm}:${o.torque.toFixed(0)}/${(o.power / 1e3).toFixed(0)}`).join(' '), EVENTS);
  assert.ok(s.peak.P > 55e5 && s.peak.P < 95e5, say); assert.ok(s.peak.deg > 8 && s.peak.deg < 20, say);
  assert.ok(s.Tmax > 2000 && s.Tmax < 3000, say); assert.ok(s.torque > 160 && s.torque < 215, say);
  assert.ok(s.etaB > 0.28 && s.etaB < 0.38, say); assert.ok(s.etaI < s.etaOtto);
  assert.ok(s.bsfc > 220 && s.bsfc < 300, String(s.bsfc));
});
test('standard spark timing is close to best torque', () => {
  const at = (x) => solve({ rpm: 4000, spark: x }).torque;
  assert.ok(at(0) > at(-15) && at(0) > at(18)); assert.ok(Math.max(at(-4), at(4), at(8)) - at(0) < 3);
});
test('more compression gives more efficiency, as Otto says', () => { assert.ok(solve({ cr: 12 }).etaI > solve({ cr: 9 }).etaI); near(s.etaOtto, 0.6096, 0.001); });
test('four in line: first-order shake cancels, second order does not', () => {
  for (let d = 0; d < 360; d += 15) assert.ok(Math.abs(shake(BASE, d * D).first) < 1e-6);
  const q = shake(BASE, 0); near(q.second, 4 * q.size * geometry(BASE).ratio, 1e-9); near(q.exact, q.second, 0.03);
});
test('bolt preload', () => near(preload(75, 0.009), 41667, 0.001));
