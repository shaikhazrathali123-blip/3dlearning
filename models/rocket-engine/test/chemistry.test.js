import test from 'node:test';
import assert from 'node:assert/strict';
import ref from './reference.json' with { type: 'json' };
import { expansion, equilibrium, reactants } from '../src/chem.js';

// Cantera is a separate, widely used program. Both use NASA's species data, so answers must agree closely.
test('combustion and nozzle flow agree with Cantera to 0.01 %', () => {
  let worst = 0;
  const near = (a, b, what) => { const e = Math.abs(a / b - 1); worst = Math.max(worst, e); assert.ok(e < 1e-4, `${what}: ${a} vs ${b}`); };
  for (const r of ref) for (const kind of ['shifting', 'frozen']) {
    const x = expansion(r.fuel, r.mr, r.pc * 1e5, r.eps, kind === 'shifting'), q = r[kind], at = `${r.fuel} O/F ${r.mr} ${r.pc} bar ${kind}`;
    near(x.c.T, r.T, `${at} chamber temperature`); near(x.c.M, r.M, `${at} molar mass`); near(x.c.cpf, r.cpf, `${at} cp`);
    near(x.cstar, q.cstar, `${at} c*`); near(x.t.p / x.c.p, q.pt, `${at} throat pressure`);
    near(x.e.p, q.pe, `${at} exit pressure`); near(x.e.T, q.Te, `${at} exit temperature`); near(x.ivac, q.ivac, `${at} vacuum Isp`);
    for (const [n, v] of Object.entries(r.X)) assert.ok(Math.abs(x.c.X[n] - v) < 1e-5, `${at} ${n}`);
  }
  console.log(`largest difference ${(worst * 100).toFixed(4)} %`);
});

test('atoms are conserved and entropy stays constant', () => {
  const x = expansion('rp1', 2.4, 100e5, 25), R = reactants('rp1', 2.4);
  for (const q of [x.c, x.t, x.e]) {
    R.els.forEach((_, k) => { const sum = q.ln.reduce((a, l, j) => a + Math.exp(l) * R.A[j][k], 0); assert.ok(Math.abs(sum / R.b[k] - 1) < 1e-8); });
    assert.ok(Math.abs(q.s / x.c.s - 1) < 1e-8);
  }
  assert.ok(Math.abs(equilibrium(R, 100e5, 'h', R.h).h - R.h) < 1);
});

test('speed of sound matches the pressure-density slope', () => {
  const x = expansion('lh2', 6, 100e5, 40), s = x.c.s, R = x.R;
  const a = equilibrium(R, 50.0e5, 's', s, x.t), b = equilibrium(R, 50.01e5, 's', s, x.t), m = equilibrium(R, 50.005e5, 's', s, x.t);
  assert.ok(Math.abs(Math.sqrt((b.p - a.p) / (b.rho - a.rho)) / m.a - 1) < 1e-4);
});

// Values from NASA CEA2 itself (through RocketCEA 1.2.3): 100 bar, area ratio 20, Isp in vacuum, shifting then frozen.
test('agrees with NASA CEA', () => {
  for (const [fuel, mr, T, cstar, isp, ispF] of [['rp1', 2.27, 3608.9, 1815.3, 339.87, 325.69], ['rp1', 2.6, 3730.8, 1802.4, 344.54, 323.69], ['lh2', 5.5, 3432.0, 2345.3, 439.02, 425.36], ['lh2', 6, 3523.8, 2311.0, 436.3, 419.36], ['ch4', 3.4, 3597.7, 1846.7, 354.63, 334.23]]) {
    const a = expansion(fuel, mr, 100e5, 20), b = expansion(fuel, mr, 100e5, 20, false);
    for (const [x, y, tol] of [[a.c.T, T, 3e-3], [a.cstar, cstar, 2e-3], [a.ivac / 9.80665, isp, 2e-3], [b.ivac / 9.80665, ispF, 2e-3]]) assert.ok(Math.abs(x / y - 1) < tol, `${fuel} ${mr}: ${x} vs ${y}`);
  }
});
