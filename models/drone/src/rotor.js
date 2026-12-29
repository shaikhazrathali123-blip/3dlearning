// Propeller theory: blade elements joined to momentum theory, with Prandtl tip loss. SI units, angles in radians.
const { PI, sin, cos, atan2, acos, exp, sqrt, max, min, abs, log10 } = Math;

/** One set of thin, cambered, low-Reynolds aerofoil constants for every propeller, fitted to the static tests of three APC propellers. */
export const FOIL = { a0: -0.0977, slope: 6.3, clMax: 1.194, cd0: 0.008, k: 0.0394, n: 0.312, lift: 0.339 };
/** Lift and drag coefficients of a blade section at an angle of attack and Reynolds number. */
export function section(al, Re, f = FOIL) {
  const q = Re / 1e5, x = f.slope * (al - f.a0) * min(1.25, max(0.55, q)) ** f.lift, top = f.clMax, cl = x > 0 ? top * Math.tanh((x / top) ** 3) ** (1 / 3) : max(-0.8, x), over = max(0, x - top);
  return [cl, f.cd0 * max(0.2, q) ** -f.n + f.k * cl * cl + 0.12 * over * over];
}
/** Air at a height: density, temperature, viscosity and speed of sound (standard atmosphere, below 11 km). */
export function atmosphere(km = 0) {
  const T = 288.15 - 6.5 * km, p = 101325 * (T / 288.15) ** 5.25588, rho = p / (287.053 * T);
  return { T, p, rho, mu: (1.458e-6 * T ** 1.5) / (T + 110.4), a: sqrt(1.4 * 287.053 * T) };
}
/** Blade shape between the given stations: [r/R, c/R, blade angle]. */
export const shape = (rows) => (x) => { let i = 1; while (i < rows.length - 1 && rows[i][0] < x) i++; const a = rows[i - 1], b = rows[i], f = (x - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };

/**
 * Thrust and torque of a propeller. `blade(x)` gives [chord/R, angle] at r = x R, `om` is rad/s and `Vc` the axial speed.
 * At each station the inflow angle φ is found where the momentum of the air equals the force on the blade.
 */
export function rotor({ R, B, blade }, om, Vc = 0, air = atmosphere(), f = FOIL, n = 24) {
  const x0 = 0.15, st = [], dx = (1 - x0) / n; let T = 0, Q = 0, Pi = 0;
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * dx, r = x * R, [cR, th] = blade(x), c = cR * R, sg = (B * c) / (2 * PI * r), J = Vc / (om * r); let W = om * r, s = null;
    const at = (ph) => { const [cl, cd] = section(th - ph, (air.rho * W * c) / air.mu, f), S = max(1e-6, abs(sin(ph))) * (ph < 0 ? -1 : 1), C = cos(ph), F = max(1e-4, (2 / PI) * acos(min(1, exp((-B / 2) * (1 - x) / (x * abs(S)))))), cn = cl * C - cd * S, ct = cl * S + cd * C, k = sg / (4 * F * S), den = C + k * ct; s = { ph, cl, cd, cn, ct, F, k, den }; return S - k * cn - J * den; };
    for (let pass = 0; pass < 2; pass++) { let a = 1e-4, b = max(0.02, th - f.a0 + 0.1); if (Vc > 0) b = max(b, atan2(Vc, om * r) + 0.1); for (let q = 0; q < 34; q++) { const m = (a + b) / 2; if (at(m) < 0) a = m; else b = m; } W = (om * r) / s.den; }
    const q = 0.5 * air.rho * W * W * B * c, dT = q * s.cn, dQ = q * s.ct * r, vi = W * s.k * s.cn;
    T += dT * dx * R; Q += dQ * dx * R; Pi += dT * dx * R * (Vc + vi);
    st.push({ x, r, c, th, ph: s.ph, al: th - s.ph, cl: s.cl, cd: s.cd, F: s.F, vi, W, Re: (air.rho * W * c) / air.mu, dT, dQ, dL: q * s.cl / B, dD: q * s.cd / B });
  }
  const rev = om / (2 * PI), D = 2 * R; return { T, Q, P: Q * om, Pi, st, CT: T / (air.rho * rev ** 2 * D ** 4), CP: (2 * PI * Q) / (air.rho * rev ** 2 * D ** 5) };
}
/** Figure of merit: the least power that momentum theory allows, over the real power. */
export const merit = (T, P, R, rho) => (T * sqrt(T / (2 * rho * PI * R * R))) / P;
