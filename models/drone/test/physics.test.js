// The calculations against wind-tunnel data, momentum theory and simple balances.
import test from 'node:test';
import assert from 'node:assert/strict';
import data from '../src/uiuc.json' with { type: 'json' };
import { rotor, shape, atmosphere } from '../src/rotor.js';
import { solve, TYPES, G0, draw, motorAt } from '../src/physics.js';
import { Flight, mix, unmix, response } from '../src/flight.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a / b - 1) <= tol, `${msg ?? ''} ${a} against ${b}`);
test('propellers: static thrust and power within 14 % of the UIUC tests, 7 % on average', () => {
  const off = []; for (const k of ['sf10x47', 'e10x5', 'sf11x38']) { const p = data[k], blade = shape(p.geom.map(([x, c, a]) => [x, c, (a * Math.PI) / 180])); for (const [n, CT, CP] of p.stat) { const q = rotor({ R: p.D * 0.0127, B: 2, blade }, (n * Math.PI) / 30); off.push(Math.abs(q.CT / CT - 1), Math.abs(q.CP / CP - 1)); } }
  assert.ok(Math.max(...off) < 0.141); assert.ok(off.reduce((a, b) => a + b, 0) / off.length < 0.07); assert.equal(off.length, 54);
});
test('propeller: thrust falls in moving air, as in the tests that were not used for the fit', () => {
  const p = data.sf10x47, blade = shape(p.geom.map(([x, c, a]) => [x, c, (a * Math.PI) / 180])); for (const [J, CT, CP] of p.adv) { const n = p.rpm / 60, q = rotor({ R: p.D * 0.0127, B: 2, blade }, 2 * Math.PI * n, J * n * p.D * 0.0254); assert.ok(Math.abs(q.CT - CT) < 0.013 && Math.abs(q.CP - CP) < 0.011, `J ${J}: ${q.CT} ${q.CP}`); }
});
test('air: standard atmosphere', () => { near(atmosphere(0).rho, 1.225, 0.001); near(atmosphere(3).rho, 0.9093, 0.002); near(atmosphere(0).a, 340.3, 0.001); });
for (const [name, d] of Object.entries(TYPES)) {
  const r = solve(d);
  test(`${name}: hover balances`, () => {
    near(4 * r.hover.T, r.M * G0, 1e-3); assert.ok(r.hover.FM > 0.5 && r.hover.FM < 0.75); assert.ok(r.hover.Pi > r.hover.Pideal, 'less than ideal power');
    near(r.hover.Pin, r.hover.Pout + r.hover.Pcu + r.hover.Pfe, 1e-9, 'motor power'); near(r.hover.I * r.motor.R + r.hover.om * r.motor.Kt, r.hover.V, 1e-9);
    near(Object.values(r.mass).reduce((a, b) => a + b), r.M, 1e-9);
  });
  test(`${name}: full throttle agrees between battery, motor and propeller`, () => { const m = motorAt(r.motor, r.full.om, r.full.Q); near(m.V + 2 * r.esc.Rds * m.I + 4 * r.Rbat * m.I, r.Vmax, 0.01); near(r.full.Q, 2 * Math.PI * r.motor.r ** 2 * r.motor.L * 22e3, 0.01, 'motor size'); });
  test(`${name}: flying time is energy over power`, () => { const t = (r.wh * 3600 * 0.8) / r.Phover; near(r.time.t, t, 0.06); assert.ok(r.time.cut || r.time.pts.at(-1).s < 0.21); });
  test(`${name}: slow flight needs less power than hover`, () => { assert.ok(r.slow.Pbat < r.Phover && r.far.V > r.slow.V && r.top > r.far.V); near(r.cruise(0).Pbat, r.Phover, 0.02); });
  test(`${name}: takes off, holds its place, lands`, () => {
    const f = new Flight(r); f.takeOff(); const run = (s) => { for (let i = 0; i < s * 1000; i++) f.step(0.001); }; run(8);
    assert.ok(Math.abs(f.p[1] - 6 * r.D) < 0.1 * r.D * 6 && Math.hypot(f.p[0], f.p[2]) < 0.05 && f.lean < 0.01); near(f.P, r.Phover, 0.03, 'power in the simulation'); f.land = true; run(14); assert.ok(!f.on && !f.crash && f.p[1] === 0);
  });
  test(`${name}: crashes on three motors, and leans as told`, () => { const f = new Flight(r); f.takeOff(); for (let i = 0; i < 5000; i++) f.step(0.001); f.dead[0] = true; for (let i = 0; i < 8000; i++) f.step(0.001); assert.ok(f.crash); const q = response(r); near(q.y.at(-1), 0.35, 0.12); assert.ok(Math.max(...q.y) < 0.35 * 1.2); });
}
test('mixer and its inverse agree', () => { const q = unmix(mix(10, 0.3, 0.02, -0.4, 0.15, 0.016), 0.15, 0.016); for (const [a, b] of [[q.T, 10], [q.Mx, 0.3], [q.My, 0.02], [q.Mz, -0.4]]) assert.ok(Math.abs(a - b) < 1e-12); });
test('battery: impossible power gives no answer', () => { assert.equal(draw(1000, 10, 0.1), null); near(draw(90, 10, 0.1), 10, 1e-9); });
test('extreme designs stay finite', () => { for (const d of [{ dia: 3, kv: 3500, cells: 12, ah: 0.4 }, { dia: 24, pitch: 14, blades: 4, cells: 12, ah: 40, kv: 100, load: 5000, km: 6 }, { dia: 3, load: 5000 }, { dia: 24, kv: 3500, cells: 12, blades: 4, pitch: 14 }]) { const r = solve(d); for (const v of [r.M, r.tw, r.Phover, r.top, r.range, r.pm, r.arm.f, r.crate]) assert.ok(Number.isFinite(v), JSON.stringify(d)); } });
