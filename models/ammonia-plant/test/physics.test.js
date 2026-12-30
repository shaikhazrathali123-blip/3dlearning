// The chemistry against published figures, and the plant against its own balances.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Ka, dH, cp, mix, equilibrium, saturated, phi, fresh, effect, latent } from '../src/chem.js';
import { solve, bed } from '../src/physics.js';
const near = (a, b, tol, name) => assert.ok(Math.abs(a / b - 1) <= tol, `${name}: ${a} should be within ${tol * 100} % of ${b}`), K = 273.15;

test('equilibrium constant matches published values', () => { for (const [t, v] of [[400, 1.64e-4], [450, 4.51e-5], [500, 1.45e-5], [550, 5.38e-6], [600, 2.25e-6]]) near(Ka(t + K) ** 2, v, 0.09, `${t} °C`); near(Ka(300 + K) ** 2, 4.34e-3, 0.14, '300 °C'); });
test('heat of reaction agrees with the slope of the equilibrium constant and with tables', () => { near(dH(298.15, 1), -45900, 0.03, 'at 25 °C'); for (const T of [600, 700, 800]) near((8.314 * T * T * (Math.log(Ka(T + 1)) - Math.log(Ka(T - 1)))) / 2, dH(T, 1), 0.02, `${T} K`); });
test('heat capacities match tables at 700 K', () => { for (const [i, v] of [[0, 30.75], [1, 29.44], [2, 48.35], [3, 57.8]]) { const y = [0, 0, 0, 0, 0]; y[i] = 1; near(cp(y, 700), v, 0.02, `gas ${i}`); } });
/** Outlet temperature from the measured ammonia alone. */
const warm = (y0, y1, T0, P) => { const X = (y1 - y0[2]) / (1 + y1); let T = T0; for (let i = 0; i < 500; i++) { const x = (X * i) / 500; T += (-dH(T, P) * X) / 500 / ((1 - x) * cp(mix(y0, x), T)); } return T; };
test('adiabatic beds heat up as published', () => {
  assert.ok(Math.abs(warm([0.2093, 0.628, 0.0347, 0.0939, 0.0341], 0.1403, 342 + K, 220) - (494.7 + K)) < 8); // axial-radial converter, measured
  for (const [a, b, T0, T1] of [[0.035, 0.1167, 653, 784], [0.1167, 0.1684, 663, 740], [0.1684, 0.2101, 659, 712]]) { const s = 1 - a - 0.035, n = s / (1 + 0.7 / 0.23); assert.ok(Math.abs(warm([n, s - n, a, 0, 0.035], b, T0, 148) - T1) < 8, `bed from ${T0} K`); } // three-bed converter
});
test('ammonia over the cold liquid agrees with its vapour pressure', () => { // Antoine-type vapour pressure (NIST), liquid under pressure, gas not ideal: factor between 1 and 3
  for (const t of [-20, -5, 10, 25]) { const T = t + K, ps = 10 ** (4.86886 - 1113.928 / (T - 10.409)), y = saturated(T, 200 / 1.01325); const f = (y * 200) / ps; assert.ok(f > 1.1 && f < 2.6, `${t} °C: ${f}`); } });
test('the gas never passes equilibrium, and a very large bed reaches it', () => { const y = fresh(0.05, 3, 0.03), b = bed(y, 700, 0.05, 200, 1, 2000), e = b.rows.at(-1); near(e.y[2], equilibrium(e.T, 200, y), 0.01, 'long bed'); });
const cases = { normal: {}, tiny: { cap: 30, p: 300 }, huge: { cap: 600, p: 120 }, old: { act: 40, Tin: 370, ghsv: 25000 }, dirty: { inert: 2.5, purge: 1.5 }, cold: { Tsep: -25, ghsv: 5000 }, warm: { Tsep: 30, Tin: 460 } };
for (const [name, c] of Object.entries(cases)) test(`${name}: atoms and heat balance`, () => {
  const r = solve(c), n = (F, y, a, b) => F * (a * y[0] + b * y[2]);
  near(r.M * r.yM[0], r.purge * (r.yV[0] + r.yV[2] / 2) + r.liq / 2, 2e-4, 'nitrogen'); near(r.M * r.yM[1], r.purge * (r.yV[1] + 1.5 * r.yV[2]) + 1.5 * r.liq, 2e-4, 'hydrogen'); near(r.M * (r.yM[3] + r.yM[4]), r.purge * (r.yV[3] + r.yV[4]), 2e-3, 'methane and argon');
  near(n(r.F, r.y, 1, 0.5), n(r.out, r.yOut, 1, 0.5), 1e-5, 'nitrogen in the converter'); near((r.liq * 17.03 * 24) / 1000, r.d.cap, 1e-3, 'output'); near(r.q.reduce((a, b) => a + b), 1, 1e-5, 'quench shares');
  for (const v of [r.y, r.yOut, r.yV]) near(v.reduce((a, b) => a + b), 1, 1e-6, 'fractions'); for (const b of r.beds) assert.ok(b.y1 <= b.eq * 1.001, 'below equilibrium');
  // heat out of the plant = heat of reaction near room temperature + heat of condensing + cooling the fresh gas. Exchangers that would run backwards are left out.
  const h = r.heat, taken = h.Qb + h.Qw + h.Qc, given = ((r.liq + r.purge * r.yV[2]) * -dH(298.15, 1) + r.liq * latent(r.d.Tsep + K) + r.M * 29 * (40 - r.d.Tsep)) / 3.6; if (h.Tfx > h.Tm + 5) near(taken, given, 0.08, 'heat balance');
});
test('non-ideal gas factors stay sensible', () => { for (const T of [600, 800]) for (const P of [120, 300]) { for (const v of phi(T, P)) assert.ok(v > 0.7 && v < 1.3); const e = effect(T, P, 0.2); assert.ok(e >= 0.1 && e <= 1); } });
