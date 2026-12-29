// The engine, sized from first principles on top of the chemistry. SI units inside unless a name says otherwise.
import { expansion, generatorGas, stoich, RU, G0, FUELS } from './chem.js';
export { G0, FUELS };
const { PI, sqrt, cos, sin, tan, atan, atan2, log, log10, exp, max, min, abs, round } = Math;

/** fuel, chamber pressure bar, chamber O/F, engine vacuum thrust kN, area ratio, altitude km, and the finer choices. */
export const BASE = { fuel: 'rp1', pc: 100, mr: 2.4, thrust: 1000, eps: 16, alt: 0, shifting: true, lstar: 1.1, cr: 2.2, bell: 0.8, pitch: 1.6, cv: 48, wall: 0.8, stiff: 0.2, film: 1 };
export const DEFAULTS = { rp1: { mr: 2.4, pc: 100, eps: 16, lstar: 1.1, cv: 48, pitch: 1.6, wall: 0.8 }, ch4: { mr: 3.4, pc: 100, eps: 16, lstar: 1.0, cv: 60, pitch: 1.6, wall: 0.7 }, lh2: { mr: 6, pc: 100, eps: 22, lstar: 0.8, cv: 200, pitch: 1.6, wall: 0.65 } };

// One fixed set of efficiencies for every propellant, so nothing is tuned engine by engine.
export const ETA = { cstar: 0.97, friction: 0.985, pumpOx: 0.75, pumpFuel: 0.72, turbine: 0.6 };
const RHO_OX = 1141, PV_OX = 1.0e5, MU_OX = 1.9e-4; // liquid oxygen at 90 K
// Turbine gas: hydrogen is solved with the chemistry. Fuel-rich kerosene and methane burn far from equilibrium, so typical values are assumed.
const FEED = {
  rp1: { rho: 806, pv: 2e3, Tin: 298, inlet: 3e5, gg: { mr: 0.42, T: 1060, cp: 2700, gam: 1.11 }, ratio: 16 },
  ch4: { rho: 423, pv: 1.0e5, Tin: 112, inlet: 3e5, gg: { mr: 0.4, T: 1000, cp: 3300, gam: 1.18 }, ratio: 14 },
  lh2: { rho: 70.8, pv: 1.0e5, Tin: 21, inlet: 2.2e5, gg: { mr: 0.9 }, ratio: 12 },
};
/** Coolant properties at bulk temperature T and pressure p: density, heat capacity, conductivity, viscosity. */
const COOL = {
  rp1: (T) => ({ rho: max(450, 806 - 0.8 * (T - 298)), cp: 2010 + 4.0 * (T - 298), k: max(0.08, 0.112 - 1.2e-4 * (T - 298)), mu: 1.5e-3 * exp(-(T - 298) / 90) + 1.0e-4 }),
  ch4: (T, p) => ({ rho: min(423, max(p / (518 * T * 0.85), 423 - 1.45 * (T - 112))), cp: 3700, k: max(0.07, 0.19 - 7e-4 * (T - 112)), mu: 1.05e-4 * exp(-(T - 112) / 70) + 1.4e-5 }),
  lh2: (T, p) => ({ rho: min(74, p / (4124 * T)), cp: 15000, k: 0.1 + 2.8e-4 * T, mu: 4e-6 + 1.8e-8 * T }),
};
// Copper alloy liner (CuCrZr, warm), and nickel alloy 718 for the outer jacket.
export const CU = { k: 330, E: 105e9, alpha: 17.5e-6, nu: 0.33, limit: 800 }, IN718 = { yield: 1030e6 };
export const SOOT = 1.3e-4; // m2 K/W, thermal resistance of the soot layer that kerosene leaves on the wall (assumed)
export const COKING = 590; // K, kerosene-side wall temperature where deposits start to build

/** International Standard Atmosphere up to 86 km. */
export function atmosphere(km) {
  const h = (6356.766 * km) / (6356.766 + km) * 1000, L = [[0, 288.15, -0.0065], [11000, 216.65, 0], [20000, 216.65, 0.001], [32000, 228.65, 0.0028], [47000, 270.65, 0], [51000, 270.65, -0.0028], [71000, 214.65, -0.002], [84852, 186.946, 0]];
  let p = 101325;
  for (let i = 0; i < L.length; i++) {
    const [h0, T0, a] = L[i], top = L[i + 1]?.[0] ?? Infinity, z = min(h, top) - h0, T = T0 + a * z;
    p *= a ? (T / T0) ** (-0.0341632 / a) : exp((-0.0341632 * z) / T0);
    if (h <= top) return { p, T };
  }
}

const interp = (x, xs, ys) => { if (x <= xs[0]) return ys[0]; for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + ((ys[i] - ys[i - 1]) * (x - xs[i - 1])) / (xs[i] - xs[i - 1]); return ys.at(-1); };
// Wall angles for thrust-optimised parabolic bells, read from Rao's chart (degrees), for 60, 80 and 90 % length.
const AR = [4, 5, 10, 20, 30, 40, 50, 100];
const TN = [[26.5, 28, 32, 35, 36.2, 37.1, 37.8, 40], [21.5, 23, 26.3, 28.8, 30, 31, 31.5, 33.5], [20, 21, 24, 27, 28.5, 29.5, 30.2, 32]];
const TE = [[20.5, 20.5, 16, 14.5, 14, 13.5, 13, 11.2], [14, 13, 11, 9, 8.5, 8, 7.5, 7], [11.5, 10.5, 8, 7, 6.5, 6, 6, 6]];
const angle = (tab, eps, bell) => interp(bell, [0.6, 0.8, 0.9], tab.map((r) => interp(eps, AR, r))) * PI / 180;

/** Inside wall from injector face to exit. x = 0 at the throat, negative towards the injector. */
export function contour(Rt, eps, bell, cr, lstar) {
  const Re = Rt * sqrt(eps), Rc = Rt * sqrt(cr), tn = angle(TN, eps, bell), te = angle(TE, eps, bell), b = 30 * PI / 180;
  const pts = [], up = 1.5 * Rt, dn = 0.382 * Rt, r2 = 0.8 * Rc;
  // converging: throat arc of 1.5 Rt, straight 30 degree cone, then an arc into the cylinder
  const xa = -up * sin(b), ya = Rt + up * (1 - cos(b)), yb = Rc - r2 * (1 - cos(b));
  const xb = xa - max(0, yb - ya) / tan(b), xc = xb - r2 * sin(b), kb = min(1, (Rc - ya) / (Rc - yb + 1e-12));
  const conv = [];
  for (let i = 0; i <= 12; i++) { const t = b * (i / 12), f = yb >= ya ? 1 : kb; conv.push([xc + r2 * sin(t), Rc - r2 * (1 - cos(t)) * f]); }
  for (let i = 0; i <= 14; i++) { const t = b * (1 - i / 14); conv.push([-up * sin(t), Rt + up * (1 - cos(t))]); }
  let Vc = 0; for (let i = 1; i < conv.length; i++) { const [x0, y0] = conv[i - 1], [x1, y1] = conv[i]; Vc += (PI / 3) * (x1 - x0) * (y0 * y0 + y0 * y1 + y1 * y1); }
  const V = lstar * PI * Rt * Rt, Lcyl = max(0.25 * Rc, (V - Vc) / (PI * Rc * Rc)), x0 = xc - Lcyl;
  for (let i = 0; i < 14; i++) pts.push([x0 + (Lcyl * i) / 14, Rc]);
  pts.push(...conv);
  for (let i = 1; i <= 8; i++) { const t = tn * (i / 8); pts.push([dn * sin(t), Rt + dn * (1 - cos(t))]); }
  const [xn, yn] = pts.at(-1), Ln = (bell * (sqrt(eps) - 1) * Rt) / tan(15 * PI / 180), m1 = tan(tn), m2 = tan(te);
  // quadratic Bezier with the right slope at both ends
  const xq = (Re - m2 * Ln - (yn - m1 * xn)) / (m1 - m2), yq = m1 * (xq - xn) + yn;
  for (let i = 1; i <= 48; i++) { const t = i / 48, u = 1 - t; pts.push([u * u * xn + 2 * u * t * xq + t * t * Ln, u * u * yn + 2 * u * t * yq + t * t * Re]); }
  const div = (1 + cos((atan((Re - Rt) / Ln) + te) / 2)) / 2;
  return { pts, Rt, Re, Rc, Ln, Lc: -x0, Lcyl, x0, tn, te, div, V: Vc + PI * Rc * Rc * Lcyl, up };
}

/** Gas state at every wall point, from the area ratio. */
function along(flow, geo) {
  const L = flow.list, it = L.indexOf(flow.t), pick = (ar, sup) => {
    const s = sup ? L.slice(it) : L.slice(0, it + 1);
    if (ar <= 1 + 1e-9) return flow.t;
    let i = 1; if (sup) { while (i < s.length - 1 && s[i].ar < ar) i++; } else { while (i < s.length - 1 && s[i].ar > ar) i++; }
    // near the throat area varies with the square of (M - 1), so interpolate on sqrt(ln A)
    const g = (q) => sqrt(max(0, log(q.ar))), a = s[i - 1], b = s[i], f = min(1.05, max(-0.05, (sqrt(log(ar)) - g(a)) / (g(b) - g(a)))), mix = (k) => a[k] + (b[k] - a[k]) * f;
    return { p: exp(log(a.p) + (log(b.p) - log(a.p)) * f), T: mix('T'), v: mix('v'), Ma: mix('Ma'), rho: exp(log(a.rho) + (log(b.rho) - log(a.rho)) * f), gam: mix('gam'), gf: mix('gf'), a: mix('a'), M: mix('M') };
  };
  return geo.pts.map(([x, r]) => ({ x, r, ar: (r / geo.Rt) ** 2, ...pickOnly(pick((r / geo.Rt) ** 2, x > 0)) }));
}
const pickOnly = ({ p, T, v, Ma, rho, gam, gf, a, M }) => ({ p, T, v, Ma, rho, gam, gf, a, M });

/** Bartz heat transfer on the gas side, conduction, and forced convection in milled channels, marched from the nozzle to the injector. */
export function cooling(d, flow, geo, st, mFuel, start) {
  const { c } = flow, At = PI * geo.Rt ** 2, Dt = 2 * geo.Rt, cstar = flow.cstar * ETA.cstar, T0 = c.T * ETA.cstar ** 2;
  const g = c.gf, Pr = (4 * g) / (9 * g - 5), mu = 1.184e-7 * sqrt(c.M) * T0 ** 0.6, rc = 0.941 * geo.Rt;
  const front = (0.026 / Dt ** 0.2) * ((mu ** 0.2 * c.cpf) / Pr ** 0.6) * (c.p / cstar) ** 0.8 * (Dt / rc) ** 0.1;
  const n = max(40, round((PI * Dt) / (d.pitch / 1000))), t = d.wall / 1000, soot = d.fuel === 'rp1' && d.film ? SOOT : 0;
  const epsCool = min(d.eps, 10), use = st.filter((s) => s.x <= 0 || s.ar <= epsCool), prop = COOL[d.fuel];
  const width = (s) => ((2 * PI * (s.r + t)) / n) * 0.55, wT = width({ r: geo.Rt }), pEnd = c.p * (1 + d.stiff);
  // The designer picks the coolant speed at the throat and the depth follows, up to 10 widths. Past that all the fuel still goes through, only faster.
  // The pressure loss may not pass the pressure needed at the injector: then the speed comes down or, at full depth, some fuel goes straight to the injector.
  let rows, T, p, Q, h, m1, pIn = pEnd * 1.2, rhoT = prop(FEED[d.fuel].Tin + 30, pIn).rho, cv = start?.cv ?? d.cv, part = start?.share ?? 1, done = false;
  for (let tries = 0; tries < 80 && !done; tries++) {
  let over = false;
  for (let pass = 0; pass < 60; pass++) {
    m1 = mFuel * part; h = min(10 * wT, m1 / (n * wT * rhoT * cv)); over = false;
    T = FEED[d.fuel].Tin + 15; p = pIn; Q = 0; rows = []; let seen = rhoT;
    for (let i = use.length - 1; i >= 0; i--) {
      const s = use[i], next = use[i - 1] ?? s, dx = i ? Math.hypot(s.x - next.x, s.r - next.r) : 0;
      const pitch = (2 * PI * (s.r + t)) / n, w = width(s), rib = pitch - w, Dh = (2 * w * h) / (w + h);
      const f = prop(T, max(p, 1e5)), G = m1 / (n * w * h), v = G / f.rho, Re = (G * Dh) / f.mu, Prc = (f.cp * f.mu) / f.k;
      const hc0 = 0.023 * Re ** 0.8 * Prc ** 0.4 * f.k / Dh, mm = sqrt((2 * hc0) / (CU.k * rib)), fin = Math.tanh(mm * h) / (mm * h), hc = (hc0 * (w + 2 * fin * h)) / pitch;
      const M = s.x <= 0 ? min(1, s.Ma) : s.Ma, y = 1 + ((g - 1) / 2) * M * M, Taw = (T0 * (1 + Pr ** (1 / 3) * (y - 1))) / y;
      let Tw = 750, q = 0, hg = 0;
      for (let k = 0; k < 40; k++) {
        const sg = 1 / ((0.5 * (Tw / T0) * y + 0.5) ** 0.68 * y ** 0.12);
        hg = front * (1 / s.ar) ** 0.9 * sg; q = (Taw - T) / (1 / hg + soot + t / CU.k + 1 / hc);
        const nw = T + q * (t / CU.k + 1 / hc), near = abs(nw - Tw) < 0.01; Tw = near ? nw : 0.5 * (Tw + nw); if (near) break;
      }
      const fr = (-1.8 * log10((5e-6 / Dh / 3.7) ** 1.11 + 6.9 / Re)) ** -2;
      rows.push({ x: s.x, r: s.r, q, hg, hc, hc0, Taw, Twg: Tw, Twc: T + q / hc, T, p, v, w, rib, Dh, Re, Prc, fin, k: f.k, pg: s.p });
      if (s.x === 0) seen = f.rho;
      const area = 2 * PI * s.r * dx; Q += q * area; T += (q * area) / (m1 * f.cp); p -= ((fr * dx) / Dh) * f.rho * v * v / 2;
      if (!(p > 0.3 * pEnd)) { over = true; break; }
    }
    if (over) { if (pIn >= 2 * pEnd) break; pIn = min(2 * pEnd, pIn * 1.25); continue; }
    const miss = pEnd - p; if (abs(miss) < 2e-4 * pEnd && abs(seen / rhoT - 1) < 5e-4) { done = pIn <= 2.001 * pEnd; break; }
    if (pIn >= 2 * pEnd && miss > 0.02 * pEnd) break;
    pIn = max(pEnd, min(2 * pEnd, pIn + 0.6 * miss)); rhoT = sqrt(rhoT * seen);
  }
  if (!done) { if (h >= 9.99 * wT) part *= 0.95; else cv *= 0.95; }
  }
  rows.reverse();
  const worst = rows.reduce((a, r) => (r.Twg > a.Twg ? r : a)), hot = rows.reduce((a, r) => (r.q > a.q ? r : a)), wetWorst = max(...rows.map((r) => r.Twc));
  for (const r of rows) { r.bend = ((r.p - r.pg) / 2) * (r.w / t) ** 2; r.therm = (CU.E * CU.alpha * r.q * t) / (2 * (1 - CU.nu) * CU.k); } // wall stress between two ribs: pressure and temperature
  const tight = rows.reduce((a, r) => (r.bend + r.therm > a.bend + a.therm ? r : a));
  const share = m1 / mFuel, Tmix = T * share + (FEED[d.fuel].Tin + 15) * (1 - share);
  return { rows, cv, slowed: cv < d.cv * 0.999, n, Q, h, share, m1, throat: rows.find((r) => r.x === 0), dT: T - FEED[d.fuel].Tin - 15, dP: pIn - p, Tout: T, Tmix, pOut: p, rhoOut: prop(Tmix, p).rho, worst, hot, wetWorst, epsCool, Pr, mu, T0, front, tight, bend: tight.bend, therm: tight.therm, soot, dPwall: tight.p - tight.pg };
}

/** Everything about one design. */
export function solve(input) {
  const d = { ...BASE, ...input }, pc = d.pc * 1e5, F0 = d.thrust * 1e3, feed = FEED[d.fuel];
  const flow = expansion(d.fuel, d.mr, pc, d.eps, d.shifting), cstar = flow.cstar * ETA.cstar;
  let gg = feed.gg; if (d.fuel === 'lh2') { const q = generatorGas('lh2', gg.mr, pc * 0.8); gg = { mr: gg.mr, T: q.T, cp: q.cpf, gam: q.gf }; }
  const Rg = (gg.cp * (gg.gam - 1)) / gg.gam;
  let ggF = 0.02, geo, st, cool, At, m, pumps, mgg, w;
  for (let k = 0; k < 7; k++) { // thrust chamber, cooling loss and gas-generator flow depend on each other
    const unit = contour(1, d.eps, d.bell, d.cr, 1);
    const cfv = flow.cfvac * unit.div * ETA.friction;
    At = F0 / (1 + ggF) / (pc * cfv); const Rt = sqrt(At / PI);
    geo = contour(Rt, d.eps, d.bell, d.cr, d.lstar); geo.At = At;
    m = (pc * At) / cstar; const mo = (m * d.mr) / (1 + d.mr), mf = m / (1 + d.mr);
    st = along(flow, geo);
    cool = cooling(d, flow, geo, st, mf, k > 1 ? cool : null);
    const dpo = pc * (1 + d.stiff + 0.08) - 3.5e5, dpf = pc * (1 + d.stiff + 0.08) + cool.dP - feed.inlet;
    const eo = dpo / (RHO_OX * ETA.pumpOx), ef = dpf / (feed.rho * ETA.pumpFuel); // work per kg pumped
    w = ETA.turbine * gg.cp * gg.T * (1 - feed.ratio ** (-(gg.gam - 1) / gg.gam)); // work per kg of turbine gas
    const go = gg.mr / (1 + gg.mr), gf = 1 / (1 + gg.mr);
    mgg = (mo * eo + mf * ef) / (w - go * eo - gf * ef);
    const mO = mo + go * mgg, mF = mf + gf * mgg;
    // the spent gas leaves through its own small nozzle, expanded about 5:1 in area
    const T2 = gg.T * (1 - ETA.turbine * (1 - feed.ratio ** (-(gg.gam - 1) / gg.gam))), ve = 0.9 * sqrt((2 * gg.gam * Rg * T2) / (gg.gam - 1) * (1 - 0.04 ** ((gg.gam - 1) / gg.gam)));
    pumps = { mo, mf, mO, mF, dpo, dpf, Po: mO * eo, Pf: mF * ef, T2, ve };
    const Fg = mgg * ve; ggF = Fg / (F0 / (1 + ggF)); pumps.Fg = Fg; ggF = Fg / (F0 - Fg);
  }
  const total = m + mgg, mrEngine = pumps.mO / pumps.mF, cfTheo = flow.cfvac, lossF = geo.div * ETA.friction;

  // thrust against altitude, with the flow leaving the wall when the exit pressure is too far below the air
  const schm = (M) => (1.88 * M - 1) ** -0.64, sup = flow.list.slice(flow.list.indexOf(flow.t));
  const at = (km) => {
    const pa = atmosphere(km).p; let e = flow.e, sep = null;
    if (e.p < schm(e.Ma) * pa) { let i = sup.length - 1; while (i > 1 && sup[i].p < schm(sup[i].Ma) * pa) i--; const a = sup[i], b = sup[i + 1], k = (q) => q.p / (schm(q.Ma) * pa) - 1, f = min(1, max(0, k(a) / (k(a) - k(b)))); sep = { ar: a.ar + (b.ar - a.ar) * f, p: a.p + (b.p - a.p) * f, v: a.v + (b.v - a.v) * f }; }
    const mth = pc / flow.cstar, vac = sep ? (mth * sep.v + sep.p * sep.ar) / pc : cfTheo, cf = vac * lossF - (pa / pc) * (sep ? sep.ar : d.eps);
    const F = pc * At * cf + max(0, pumps.Fg * (1 - 0.35 * min(1, pa / 101325)));
    return { km, pa, cf, F, isp: F / (total * G0), sep };
  };
  const now = at(d.alt), sl = at(0), vac = { cf: cfTheo * lossF, F: pc * At * cfTheo * lossF + pumps.Fg }; vac.isp = vac.F / (total * G0);

  // injector
  const cd = 0.8, dpi = pc * d.stiff, rf = cool.rhoOut, vo = cd * sqrt((2 * dpi) / RHO_OX), vf = cd * sqrt((2 * dpi) / rf);
  const Ao = pumps.mo / (RHO_OX * vo), Af = pumps.mf / (rf * vf), nEl = max(18, round(m / (d.fuel === 'rp1' ? 0.55 : 0.75))), per = d.fuel === 'rp1' ? 2 : 1;
  const inj = { cd, dpi, rf, vo, vf, Ao, Af, n: nEl, per, dO: sqrt((4 * Ao) / (PI * nEl * per)), dF: sqrt((4 * Af) / (PI * nEl * per)), J: (rf * vf * vf) / (RHO_OX * vo * vo), rv: vf / vo };
  if (per === 1) { const post = inj.dO + 0.0012; inj.gap = (sqrt(post * post + (4 * Af) / (PI * nEl)) - post) / 2; inj.post = post; }

  // turbopump: speed limited by cavitation at the inlet (suction specific speed of 10 with an inducer)
  const pump = (mdot, rho, dp, pin, pv, S = 10, stages = 1) => {
    const Qv = mdot / rho, npsh = (pin - pv) / (rho * G0) + 2, H = dp / (rho * G0); const om = (S * (G0 * npsh) ** 0.75) / sqrt(Qv);
    return { Q: Qv, npsh, H, om, stages };
  };
  const ox = pump(pumps.mO, RHO_OX, pumps.dpo, 3.5e5, PV_OX), fu = pump(pumps.mF, feed.rho, pumps.dpf, feed.inlet, feed.pv, d.fuel === 'lh2' ? 14 : 10, d.fuel === 'lh2' ? 2 : 1), shared = d.fuel !== 'lh2';
  if (shared) ox.om = fu.om = min(ox.om, fu.om);
  for (const q of [ox, fu]) { q.head1 = (G0 * q.H) / q.stages; q.tip = sqrt(q.head1 / 0.5); q.D = (2 * q.tip) / q.om; q.rpm = (q.om * 30) / PI; q.ns = (q.om * sqrt(q.Q)) / q.head1 ** 0.75; q.nss = (q.om * sqrt(q.Q)) / (G0 * q.npsh) ** 0.75; }
  const turb = { ...gg, w, ratio: feed.ratio, mdot: mgg, P: mgg * w, T2: pumps.T2, c0: sqrt(2 * gg.cp * gg.T * (1 - feed.ratio ** (-(gg.gam - 1) / gg.gam))) };

  // sound waves in the chamber, structure, and time for gas to pass through
  const a = flow.c.a * ETA.cstar, Dc = 2 * geo.Rc, Le = geo.Lcyl + (geo.Lc - geo.Lcyl) * 0.5;
  const modes = [['First longitudinal', a / (2 * Le), '1L'], ['First tangential', (1.8412 * a) / (PI * Dc), '1T'], ['Second tangential', (3.0542 * a) / (PI * Dc), '2T'], ['First radial', (3.8317 * a) / (PI * Dc), '1R']].map(([name, f, id]) => ({ name, f, id }));
  const stay = (flow.c.rho / ETA.cstar ** 2) * geo.V / m, pj = max(cool.rows[0].p, pc * (1 + d.stiff)), jacket = (1.5 * pj * (geo.Rc + d.wall / 1000 + cool.h)) / IN718.yield;
  return { d, flow, geo, st, cool, At, m, mgg, total, mrEngine, cstar, lossF, pumps, turb, ox, fu, shared, inj, now, sl, vac, at, modes, a, stay, jacket, pj, atm: atmosphere(d.alt), sepLimit: schm(flow.e.Ma), stoich: stoich(d.fuel), rhoOx: RHO_OX, rhoF: feed.rho, Le, muOx: MU_OX };
}

/** Published figures, used only to check the model. mr is the engine mixture ratio, including the gas generator. */
export const REAL = [
  { name: 'F-1', craft: 'Saturn V, first stage', fuel: 'rp1', pc: 70, eps: 16, mr: 2.27, thrust: 7770, isp: 304, ispSL: 263 },
  { name: 'J-2', craft: 'Saturn V, upper stages', fuel: 'lh2', pc: 52.6, eps: 27.5, mr: 5.5, thrust: 1033, isp: 421 },
  { name: 'RS-68A', craft: 'Delta IV', fuel: 'lh2', pc: 109, eps: 21.5, mr: 5.97, thrust: 3558, isp: 411, ispSL: 362 },
];
/** Model settings that reproduce a real engine: only the chamber mixture is found, so that the whole engine matches. */
export function likeReal(e) {
  let mr = e.mr * 1.04; const base = { fuel: e.fuel, pc: e.pc, eps: e.eps, thrust: e.thrust, lstar: DEFAULTS[e.fuel].lstar, cv: DEFAULTS[e.fuel].cv, pitch: 2.4 };
  for (let i = 0; i < 6; i++) mr *= e.mr / solve({ ...base, mr }).mrEngine;
  return { ...BASE, ...base, mr };
}
