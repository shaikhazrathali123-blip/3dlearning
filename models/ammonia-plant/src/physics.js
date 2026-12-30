// Solves the whole ammonia loop: converter with three quenched beds, recycle, purge, condensing, compressors, heat recovery and vessel sizes.
import { RG, ATM, MW, rate, effect, mix, fresh, cp, dH, equilibrium, saturated, latent, mass } from './chem.js';
const { PI, sqrt, max, min, log, abs, cbrt } = Math;
export const BASE = { cap: 100, p: 200, Tin: 400, Tsep: -5, ghsv: 12000, inert: 1, purge: 4, act: 80, ld: 5, Tq: 200 };
export const SPLIT = [0.2, 0.3, 0.5], VOID = 0.42, GRAIN = 0.0075, C0 = 273.15;
export const STEAM = { p: 40, T: 250.4 + C0, h: 2424 }; // 40 bar saturated steam from 90 °C water, kJ/kg
export const ETA = { comp: 0.82, circ: 0.75, cold: 0.55 }, STEEL = { S: 138e6, E: 1 }, SUCTION = 25, HOT = 40 + C0, WATER = 35 + C0;
const H2O = 25 + C0;

/** One adiabatic bed. n: kmol/h of each gas, V: m³. Returns the profile down the bed. */
export function bed(n, T, V, P, act, N = 28) {
  let s = [...n, T], h = V / N, tot = (q) => q[0] + q[1] + q[2] + q[3] + q[4]; const rows = [];
  const look = (q) => { const t = tot(q), y = [q[0] / t, q[1] / t, q[2] / t, q[3] / t, q[4] / t], Z = q[2] / (2 * q[0] + q[2]); return { t, y, r: act * effect(q[5], P, Z) * rate(q[5], P, y) }; };
  const f = (q) => { const { t, y, r } = look(q); return [-r / 2, -1.5 * r, r, 0, 0, (-dH(q[5], P) * r) / (t * cp(y, q[5]))]; }, add = (a, k, c) => a.map((v, i) => v + k[i] * c);
  for (let i = 0; i <= N; i++) { const l = look(s); rows.push({ v: i * h, T: s[5], y: l.y, r: l.r, n: l.t }); if (i === N) break; const a = f(s), b = f(add(s, a, h / 2)), c = f(add(s, b, h / 2)), d = f(add(s, c, h)); s = s.map((v, j) => v + (h / 6) * (a[j] + 2 * b[j] + 2 * c[j] + d[j])); }
  return { rows, n: s.slice(0, 5), T: s[5] };
}
/** Converter for 1 kmol/h of gas y. Quench gas at Tq brings each later bed back to Tin. f: share that goes through bed 1. */
function converter(y, d, P, f) {
  const V = 22.414 / d.ghsv, Tin = d.Tin + C0, Tq = d.Tq + C0, beds = []; let n = y.map((v) => v * f), T = Tin, used = f; const q = [f];
  for (let i = 0; i < 3; i++) {
    if (i) { const t = n.reduce((a, b) => a + b), yy = n.map((v) => v / t), a = max(0, (t * cp(yy, (T + Tin) / 2) * (T - Tin)) / (cp(y, (Tin + Tq) / 2) * (Tin - Tq))); n = n.map((v, j) => v + a * y[j]); used += a; q.push(a); T = min(T, Tin); }
    const b = bed(n, T, V * SPLIT[i], P, d.act / 100); beds.push(b); n = b.n; T = b.T;
  }
  return { beds, n, T, used, q, V };
}

export function solve(change = {}) {
  const d = { ...BASE, ...change }, P = d.p / ATM, Ts = d.Tsep + C0, phiP = d.purge / 100, mI = d.inert / 100, ys = saturated(Ts, P);
  let yI = 0.08, yZ = ys * 0.9, f = 0.6, c, y, M, V, made;
  for (let i = 0; i < 80; i++) {
    y = fresh(yI, 3, yZ); c = converter(y, d, P, f); const k = 1 / c.used; f *= k; made = (c.n[2] - y[2] * c.used) * k; const n = c.n.map((v) => v * k);
    const dry = n[0] + n[1] + n[3] + n[4], z = min(n[2], (dry * ys) / (1 - ys)); V = [n[0], n[1], z, n[3], n[4]]; M = (2 * made + phiP * (n[0] + n[1])) / (1 - mI); // hydrogen and nitrogen in = used + purged
    const I = min(0.45, (mI * M) / phiP), Z = (1 - phiP) * z, e = abs(I - yI) + abs(Z - yZ) + abs(c.used - 1); yI += (I - yI) * 0.7; yZ = Z; if (e < 1e-7) break;
  }
  // real size: 1 kmol/h of converter gas becomes F. Ammonia counted is the liquid that leaves the separator.
  const vap = V.reduce((a, b) => a + b), outN = c.n.reduce((a, b) => a + b), liq = c.n[2] - V[2], F = (d.cap * 1000) / 24 / MW[2] / liq;
  const yOut = c.n.map((v) => v / outN), yV = V.map((v) => v / vap), yM = fresh(mI), vol = c.V * F, bar = d.p * 1e5;
  const r = { d, P, ok: liq > 0, y, yOut, yV, yM, F, M: M * F, R: (1 - phiP) * vap * F, purge: phiP * vap * F, out: outN * F, liq: liq * F, conv: 1 - c.n[0] / y[0], ys, vol, beds: [], q: c.q, Tc: c.T };
  r.use = r.liq / (r.M * (1 - mI) / 2); // share of make-up H2 and N2 that ends as product
  const Tin = d.Tin + C0, Tq = d.Tq + C0; let v0 = 0;
  c.beds.forEach((b, i) => { r.beds.push({ i, V: vol * SPLIT[i], T0: b.rows[0].T, T: b.T, y0: b.rows[0].y[2], y1: b.rows.at(-1).y[2], eq: equilibrium(b.T, P, y), F: b.rows[0].n * F, rows: b.rows.map((q) => ({ ...q, v: q.v * F + v0, n: q.n * F })) }); v0 += vol * SPLIT[i]; });
  r.mol = { in: mass(y), out: mass(yOut), V: mass(yV), M: mass(yM) }; r.m = (F * r.mol.in) / 3600; // kg/s round the loop

  // heat, W. kmol/h x J/mol / 3.6 = W
  const h = (n, yy, a, b) => { let s = 0; for (let i = 0; i < 8; i++) s += cp(yy, a + ((b - a) * (i + 0.5)) / 8); return ((n * s) / 8) * (b - a) / 3.6; }, drop = (n, yy, a, Q) => { let t = a; for (let i = 0; i < 12; i++) t = a - (Q * 3.6) / (n * cp(yy, (a + t) / 2)); return t; };
  const f1 = c.q[0] / c.used, Qint = h(F * f1, y, Tq, Tin), Tout = drop(r.out, yOut, c.T, Qint), Tb = min(Tout, max(STEAM.T + 20, Tq + 30)), Qb = max(0, h(r.out, yOut, Tb, Tout));
  const Tm = ((r.R * Ts) + (r.M * HOT)) / (r.R + r.M), Qfx = h(F, y, Tm, Tq), Tfx = drop(r.out, yOut, Tb, Qfx);
  const cond = (T) => { const z = saturated(T, P), dry = r.out * (1 - yOut[2]); return max(0, r.out * yOut[2] - (dry * z) / (1 - z)); }, a1 = min(cond(WATER), r.liq), a2 = r.liq - a1;
  const Qw = h(r.out, yOut, WATER, max(WATER, Tfx)) + (a1 * latent(WATER)) / 3.6, Qc = h(r.out, yOut, Ts, WATER) + (a2 * latent((Ts + WATER) / 2)) / 3.6;
  const lm = (a, b) => { a = max(2, a); b = max(2, b); return abs(a - b) < 0.01 ? a : (a - b) / log(a / b); }, ex = (Q, U, a, b) => ({ Q, U, lm: lm(a, b), A: Q / (U * lm(a, b)), a, b });
  const Te = Ts - 8, cop = (ETA.cold * Te) / (313 - Te);
  r.heat = { rx: (made * F * -dH((Tin + c.T) / 2, P)) / 3.6, Qint, Tq, Tout, Tb, Tm, Tfx, Qb, Qfx, Qw, Qc, steam: Qb / (STEAM.h * 1e3), a1, a2, Te, cop, chill: Qc / cop, internal: ex(Qint, 400, c.T - Tin, Tout - Tq), boiler: ex(Qb, 600, Tout - STEAM.T, Tb - STEAM.T), fx: ex(Qfx, 450, Tb - Tq, Tfx - Tm), water: ex(Qw, 700, Tfx - (WATER - 3), WATER - H2O), cold: ex(Qc, 600, WATER - Te, Ts - Te) };

  // make-up compressor: three stages, gas cooled back to 40 °C between them
  const rs = cbrt(d.p / SUCTION), k = 1.4, e = (k - 1) / k, rpm = 420, stages = [0, 1, 2].map((i) => { const p1 = SUCTION * rs ** i, w = (RG * HOT * (rs ** e - 1)) / e / ETA.comp, vol1 = (r.M / 3600) * 1000 * RG * HOT / (p1 * 1e5); return { p1, p2: p1 * rs, T2: HOT * (1 + (rs ** e - 1) / ETA.comp), W: (r.M / 3.6) * w, vol: vol1 }; });
  r.comp = { ratio: rs, rpm, stages, P: stages.reduce((a, b) => a + b.W, 0), one: (r.M / 3.6) * (RG * HOT * ((d.p / SUCTION) ** e - 1)) / e / ETA.comp, iso: (r.M / 3.6) * RG * HOT * log(d.p / SUCTION), k };

  // vessels. The catalyst volume and its height-to-width ratio give the diameter
  const Db = cbrt((4 * vol) / (PI * d.ld)), D = Db / 0.86, hb = d.ld * Db, G = r.m / ((PI / 4) * Db * Db), rho = (bar * r.mol.in) / 1000 / (RG * 700), us = G / rho;
  const wall = (R, S = STEEL.S) => (bar * R) / (S - 0.6 * bar), erg = (150 * 3e-5 * (1 - VOID) ** 2 * us) / (VOID ** 3 * GRAIN ** 2) + (1.75 * (1 - VOID) * rho * us * us) / (VOID ** 3 * GRAIN);
  r.vessel = { Db, D, hb, us, rho, t: wall(D / 2), wall, dp: erg * hb, erg };
  const dpLoop = 7e5 + r.vessel.dp, rc = (bar * r.mol.V) / 1000 / (RG * Ts); r.circ = { dp: dpLoop, P: ((r.R / 3600) * 1000 * RG * Ts / bar) * dpLoop / ETA.circ, rho: rc };
  const rl = 640, vs = 0.05 * sqrt((rl - rc) / rc); r.sep = { rho: rc, rl, v: vs, Q: ((r.R + r.purge) / 3600) * r.mol.V / rc }; r.sep.D = sqrt((4 * r.sep.Q) / (PI * vs));
  r.elec = r.comp.P + r.circ.P + r.heat.chill; r.perT = (r.elec * 24) / d.cap / 1e6; // MWh per tonne
  r.eqLine = (T) => equilibrium(T, P, y);
  r.catT = vol * 2.7; // tonnes of iron catalyst
  return r;
}
