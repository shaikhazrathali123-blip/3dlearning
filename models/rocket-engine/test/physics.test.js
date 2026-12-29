import test from 'node:test';
import assert from 'node:assert/strict';
import { solve, atmosphere, contour, likeReal, REAL, BASE, DEFAULTS, G0 } from '../src/physics.js';
const near = (a, b, rel, m = '') => assert.ok(Math.abs(a - b) <= Math.abs(b) * rel, `${m} ${a} vs ${b}`);
const all = Object.entries(DEFAULTS).map(([fuel, x]) => solve({ ...BASE, fuel, ...x }));

test('standard atmosphere', () => { near(atmosphere(0).p, 101325, 1e-9); near(atmosphere(10).p, 26499.9, 1e-4); near(atmosphere(30).p, 1197, 1e-3); near(atmosphere(11).T, 216.77, 1e-3); });

test('real engines: Isp and thrust within 3.5 %, engine mixture matched', () => {
  for (const e of REAL) {
    const r = solve(likeReal(e)); near(r.mrEngine, e.mr, 1e-3, e.name); near(r.vac.isp, e.isp, 0.035, e.name);
    if (e.ispSL) near(r.sl.isp, e.ispSL, 0.035, `${e.name} sea level`);
    if (e.name === 'F-1') near(2 * r.geo.Rt, 0.889, 0.02, 'F-1 throat diameter');
  }
});

test('requested thrust, mass and force definitions agree', () => {
  for (const r of all) {
    near(r.vac.F, r.d.thrust * 1e3, 2e-3); near(r.m, r.d.pc * 1e5 * r.At / r.cstar, 1e-9);
    near(r.vac.isp * G0 * r.total, r.vac.F, 1e-9); near(r.pumps.mO + r.pumps.mF, r.total, 1e-9);
    near((r.geo.Re / r.geo.Rt) ** 2, r.d.eps, 1e-9);
  }
});

test('turbine power equals pump power', () => { for (const r of all) near(r.turb.P, r.pumps.Po + r.pumps.Pf, 2e-3); });

test('contour is smooth and holds the chosen chamber volume', () => {
  for (const [eps, bell, cr] of [[8, 0.7, 1.6], [16, 0.8, 2.2], [80, 0.9, 4]]) {
    const g = contour(0.1, eps, bell, cr, 1.1); let V = 0;
    g.pts.forEach(([x, r], i) => { if (!i) return; const [a, b] = g.pts[i - 1]; assert.ok(x > a - 1e-12, 'x goes forward'); if (x <= 0) V += Math.PI / 3 * (x - a) * (b * b + b * r + r * r); else assert.ok(r >= b); });
    near(V, g.V, 1e-9); near(g.V, 1.1 * Math.PI * 0.01, 1e-9); near(g.pts.at(-1)[1], g.Re, 1e-9);
    assert.ok(Math.min(...g.pts.map((p) => p[1])) >= 0.1 - 1e-9);
  }
});

test('heat into the coolant equals the heat through the wall, layer by layer', () => {
  for (const r of all) for (const q of r.cool.rows.filter((_, i) => i % 9 === 0)) {
    const cu = 330, t = r.d.wall / 1000;
    near(q.hc * (q.Twc - q.T), q.q, 1e-3); near(cu / t * (q.Twg - q.Twc), q.q, 2e-3); near((q.Taw - q.Twg) / (1 / q.hg + r.cool.soot), q.q, 2e-3);
  }
});

test('Bartz coefficient by hand at the throat', () => {
  const r = all[0], c = r.flow.c, q = r.cool.throat, g = c.gf, Pr = 4 * g / (9 * g - 5), T0 = c.T * 0.97 ** 2, mu = 1.184e-7 * Math.sqrt(c.M) * T0 ** 0.6, D = 2 * r.geo.Rt, y = 1 + (g - 1) / 2;
  const s = 1 / ((0.5 * q.Twg / T0 * y + 0.5) ** 0.68 * y ** 0.12);
  near(q.hg, 0.026 / D ** 0.2 * (mu ** 0.2 * c.cpf / Pr ** 0.6) * (c.p / r.cstar) ** 0.8 * (D / (0.941 * r.geo.Rt)) ** 0.1 * s, 2e-3);
});

test('every slider corner solves', () => {
  for (const fuel of Object.keys(DEFAULTS)) for (const pc of [30, 200]) for (const thrust of [50, 8000]) for (const eps of [5, 100]) {
    const [lo, hi] = { rp1: [1.8, 3.2], ch4: [2.5, 4.2], lh2: [4, 8] }[fuel];
    for (const mr of [lo, hi]) { const r = solve({ ...BASE, fuel, ...DEFAULTS[fuel], pc, thrust, eps, mr }); for (const v of [r.vac.isp, r.sl.F, r.cool.worst.Twg, r.mgg, r.ox.rpm, r.fu.D, r.inj.dF, r.geo.Lc]) assert.ok(Number.isFinite(v), JSON.stringify(r.d)); assert.ok(r.mgg > 0 && r.mgg / r.total < 0.25, `gas generator ${r.mgg / r.total} ${JSON.stringify(r.d)}`); }
  }
});

test('wall stress is checked at every station, and matches the beam formula by hand', () => {
  for (const r of all) {
    const c = r.cool, t = r.d.wall / 1000, w = c.tight;
    for (const q of c.rows) { const S = (q.p - q.pg) / 2 * (q.w / t) ** 2 + 105e9 * 17.5e-6 * q.q * t / (2 * 0.67 * 330); near(q.bend + q.therm, S, 1e-9); assert.ok(S <= c.bend + c.therm + 1e-3); }
    near(w.bend, c.bend, 1e-12);
  }
});
