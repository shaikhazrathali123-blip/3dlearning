// Combustion chemistry: chemical equilibrium by minimising Gibbs energy, the method of NASA's CEA program
// (Gordon and McBride, RP-1311, 1994). Species data are NASA polynomials. SI units, amounts in kmol per kg of propellant.
import data from './thermo.json' with { type: 'json' };

export const RU = 8314.46261815324, G0 = 9.80665;
const W = { C: 12.011, H: 1.008, O: 15.999 };
const LOX = { el: { O: 2 }, h: -12979e3 }; // heat of formation as liquid at 90.17 K, J/kmol
export const FUELS = {
  rp1: { name: 'RP-1', formula: 'CH_{1.95}', el: { C: 1, H: 1.95 }, h: -24717.7e3 },
  ch4: { name: 'Methane', formula: 'CH_4', el: { C: 1, H: 4 }, h: -89233e3 },
  lh2: { name: 'Hydrogen', formula: 'H_2', el: { H: 2 }, h: -9012e3 },
};
const mass = (el) => Object.entries(el).reduce((a, [k, v]) => a + W[k] * v, 0);
export const stoich = (fuel) => { const e = FUELS[fuel].el; return ((2 * (e.C ?? 0) + e.H / 2) * W.O) / mass(e); };

const ALL = Object.entries(data).map(([name, s]) => ({ name, ...s, m: mass(s.el) }));
/** Dimensionless cp/R, H/RT and S/R of one species at 1 bar. */
function props(s, T) {
  const a = T > s.mid ? s.hi : s.lo, L = Math.log(T);
  return [a[0] + T * (a[1] + T * (a[2] + T * (a[3] + T * a[4]))),
    a[0] + T * (a[1] / 2 + T * (a[2] / 3 + T * (a[3] / 4 + T * a[4] / 5))) + a[5] / T,
    a[0] * L + T * (a[1] + T * (a[2] / 2 + T * (a[3] / 3 + T * a[4] / 4))) + a[6]];
}

/** What goes in: element amounts and enthalpy of one kilogram of propellant at mixture ratio mr. */
export function reactants(fuel, mr) {
  const f = FUELS[fuel], nf = 1 / (1 + mr) / mass(f.el), no = mr / (1 + mr) / mass(LOX.el);
  const els = f.el.C ? ['C', 'H', 'O'] : ['H', 'O'], b = els.map((e) => nf * (f.el[e] ?? 0) + no * (LOX.el[e] ?? 0));
  const sp = ALL.filter((s) => Object.keys(s.el).every((e) => els.includes(e)));
  return { fuel, mr, els, b, h: nf * f.h + no * LOX.h, sp, A: sp.map((s) => els.map((e) => s.el[e] ?? 0)) };
}

function linear(M) { // Gaussian elimination with pivoting, M is [A | b]
  const n = M.length;
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    [M[i], M[p]] = [M[p], M[i]];
    for (let r = i + 1; r < n; r++) { const f = M[r][i] / M[i][i]; if (f) for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c]; }
  }
  const x = Array(n);
  for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let c = i + 1; c < n; c++) s -= M[i][c] * x[c]; x[i] = s / M[i][i]; }
  return x;
}

/** Equilibrium at pressure p with either the enthalpy (kind 'h') or the entropy (kind 's') fixed at `target`. */
export function equilibrium(R, p, kind, target, guess) {
  const { sp, A, b } = R, ne = b.length, ns = sp.length, lnp = Math.log(p / 1e5);
  let T = guess?.T ?? 3300, lnN = Math.log(guess?.n ?? 0.045);
  const ln = guess?.ln ? [...guess.ln] : sp.map(() => Math.log(0.045 / ns));
  const goal = target / RU;
  let N, P;
  for (let it = 0; it < 200; it++) {
    N = ln.map(Math.exp); P = sp.map((s) => props(s, T));
    const n = Math.exp(lnN), sum = N.reduce((a, v) => a + v, 0);
    const mu = P.map((q, j) => q[1] - q[2] + ln[j] - lnN + lnp), Sj = P.map((q, j) => q[2] - (ln[j] - lnN) - lnp);
    const D = ne + 2, M = Array.from({ length: D }, () => Array(D + 1).fill(0));
    for (let j = 0; j < ns; j++) {
      const w = N[j], h = P[j][1], cp = P[j][0], a = A[j], e = kind === 'h' ? h : Sj[j];
      for (let k = 0; k < ne; k++) if (a[k]) {
        for (let i = 0; i < ne; i++) M[k][i] += a[k] * a[i] * w;
        M[k][ne] += a[k] * w; M[k][ne + 1] += a[k] * w * h; M[k][D] += a[k] * w * mu[j] - a[k] * w;
        M[ne][k] += a[k] * w; M[ne + 1][k] += a[k] * w * e;
      }
      M[ne][ne + 1] += w * h; M[ne][D] += w * mu[j];
      M[ne + 1][ne] += w * e; M[ne + 1][ne + 1] += w * (cp + h * e); M[ne + 1][D] += w * e * mu[j] - w * e;
    }
    for (let k = 0; k < ne; k++) M[k][D] += b[k];
    M[ne][ne] = sum - n; M[ne][D] += n - sum;
    M[ne + 1][D] += kind === 'h' ? goal / T : goal + n - sum;
    const x = linear(M), dn = x[ne], dT = x[ne + 1];
    const d = ln.map((_, j) => { let v = dn - mu[j] + P[j][1] * dT; for (let k = 0; k < ne; k++) v += A[j][k] * x[k]; return v; });
    // Step limits from CEA: big changes are damped, and a rare species may not jump above a trace at once.
    let lam = 1; const big = Math.max(5 * Math.abs(dT), 5 * Math.abs(dn), ...d.filter((_, j) => ln[j] - lnN > -18.4).map(Math.abs));
    if (big > 2) lam = 2 / big;
    d.forEach((v, j) => { const r = ln[j] - lnN; if (r <= -18.4 && v > 0) lam = Math.min(lam, Math.abs((-r - 9.2103404) / (v - dn))); });
    d.forEach((v, j) => { ln[j] = Math.max(ln[j] + lam * v, lnN - 80); });
    lnN += lam * dn; T *= Math.exp(lam * dT); T = Math.min(5900, Math.max(210, T));
    if (lam === 1 && Math.abs(dT) < 1e-10 && Math.abs(dn) < 1e-10 && d.every((v, j) => N[j] * Math.abs(v) < 1e-12)) break;
    if (it === 199) throw new Error(`Equilibrium did not settle at ${R.fuel} ${R.mr}, ${p} Pa`);
  }
  return finish(R, p, T, ln, true);
}

/** Properties of a mixture. With `shifting`, heat capacity and speed of sound include the reactions. */
function finish(R, p, T, ln, shifting) {
  const { sp, A } = R, ne = R.b.length, N = ln.map(Math.exp), P = sp.map((s) => props(s, T)), n = N.reduce((a, v) => a + v, 0), lnp = Math.log(p / 1e5);
  let h = 0, s = 0, cpf = 0; N.forEach((w, j) => { h += w * P[j][1]; s += w * (P[j][2] - Math.log(w / n) - lnp); cpf += w * P[j][0]; });
  let cp = cpf, vT = 1, vp = -1;
  if (shifting) {
    const base = Array.from({ length: ne + 1 }, () => Array(ne + 1).fill(0)), rT = Array(ne + 1).fill(0), rp = Array(ne + 1).fill(0);
    N.forEach((w, j) => {
      const a = A[j]; for (let k = 0; k < ne; k++) if (a[k]) { for (let i = 0; i < ne; i++) base[k][i] += a[k] * a[i] * w; base[k][ne] += a[k] * w; base[ne][k] += a[k] * w; rT[k] -= a[k] * w * P[j][1]; rp[k] += a[k] * w; }
      rT[ne] -= w * P[j][1]; rp[ne] += w;
    });
    const xT = linear(base.map((r, i) => [...r, rT[i]])), xp = linear(base.map((r, i) => [...r, rp[i]]));
    vT = 1 + xT[ne]; vp = -1 + xp[ne]; cp = cpf;
    N.forEach((w, j) => { let q = xT[ne] + P[j][1]; for (let k = 0; k < ne; k++) q += A[j][k] * xT[k]; cp += w * P[j][1] * q; });
  }
  const cv = cp + (n * vT * vT) / vp, gam = -(cp / cv) / vp;
  return { p, T, ln, n, h: h * RU * T, s: s * RU, cp: cp * RU, cpf: cpf * RU, gf: cpf / (cpf - n), gam, a: Math.sqrt(n * RU * T * gam), rho: p / (n * RU * T), M: 1 / n, X: Object.fromEntries(sp.map((q, j) => [q.name, N[j] / n])) };
}

/** Cooling and expanding with the composition locked in. */
function frozen(R, from, p) {
  let T = from.T * (p / from.p) ** ((from.gf - 1) / from.gf);
  for (let i = 0; i < 60; i++) { const q = finish(R, p, T, from.ln, false), d = (from.s - q.s) / q.cpf; T *= Math.exp(d); if (Math.abs(d) < 1e-12) break; }
  return finish(R, p, T, from.ln, false);
}

const cache = new Map();
/**
 * One-dimensional isentropic flow from the chamber through the throat and out to at least area ratio `eps`.
 * Returns the chamber, throat and a list of stations with speed v, Mach and area ratio ar.
 */
export function expansion(fuel, mr, pc, eps, shifting = true) {
  const key = [fuel, mr.toFixed(3), pc.toFixed(0), eps.toFixed(2), shifting].join();
  if (cache.has(key)) return cache.get(key);
  const R = reactants(fuel, mr), c = equilibrium(R, pc, 'h', R.h);
  if (!shifting) Object.assign(c, { ...finish(R, pc, c.T, c.ln, false), T: c.T });
  let last = c;
  const at = (p) => { const q = shifting ? equilibrium(R, p, 's', c.s, last) : frozen(R, c, p); last = q; q.v = Math.sqrt(Math.max(0, 2 * (c.h - q.h))); q.Ma = q.v / q.a; q.G = q.rho * q.v; return q; };
  let x = 0.57, t; // throat: where speed equals the speed of sound
  for (let i = 0; i < 40; i++) { t = at(pc * x); const d = (t.Ma ** 2 - 1) / (t.gam + 1); x *= 1 + d; if (Math.abs(d) < 1e-11) break; }
  const G = t.G, tag = (q) => { q.ar = G / q.G; return q; }; tag(t); t.Ma = 1;
  const sub = [0.9995, 0.998, 0.995, 0.99, 0.98, 0.965, 0.94, 0.9, 0.85, 0.79, 0.73, 0.67, 0.62].map((f) => tag(at(pc * f)));
  last = t; const sup = []; let y = Math.log(t.p);
  while (sup.length < 80) { y -= sup.length < 6 ? 0.06 : 0.14; const q = tag(at(Math.exp(y))); sup.push(q); if (q.ar > eps * 1.001) break; }
  let lo = sup.at(-2) ?? t, hi = sup.pop(), e = hi; // exit: match the area ratio exactly
  let z = Math.log(hi.p);
  for (let i = 0; i < 40; i++) { const d = Math.log(e.ar / eps) * (-1 / (1 / e.gam - 1 / (e.gam * e.Ma ** 2))) * -1; z += d; e = tag(at(Math.exp(z))); if (Math.abs(d) < 1e-11) break; }
  while (sup.length && sup.at(-1).ar >= eps) sup.pop();
  const cstar = pc / G, ivac = e.v + e.p / (e.rho * e.v);
  const out = { R, c, t, e, list: [...sub, t, ...sup, e], cstar, ivac, cfvac: ivac / cstar };
  if (cache.size > 400) cache.clear(); cache.set(key, out);
  return out;
}

/** Fuel-rich hydrogen gas-generator gas, solved like the main chamber. */
export function generatorGas(fuel, mr, p) { const R = reactants(fuel, mr); return equilibrium(R, p, 'h', R.h, { T: 1000, n: 0.2, ln: R.sp.map((s) => Math.log(s.name === 'H2' ? 0.15 : s.name === 'H2O' ? 0.05 : 1e-9)) }); }
