// Engineering model of the engine. SI units throughout; angles in radians unless a name says deg.
// Crank angle 0 is top dead centre at the start of the power stroke. No three.js here, so everything can be tested.
const D = Math.PI / 180;
export const AIR = { R: 287, atm: 101325, T: 298, rho: 101325 / (287 * 298) };
export const FUEL = { heat: 44e6, afr: 14.7, burnt: 0.96 }; // petrol: J/kg, stoichiometric air-fuel ratio, share burnt

export const BASE = { bore: 0.086, stroke: 0.086, rod: 0.145, cr: 10.5, rpm: 4000, load: 1, spark: 0, mPiston: 0.40, mRod: 0.55 };
/** Valve events, taken where the cam in the 3D model lifts the valve 0.5 mm. Degrees after firing top dead centre. */
const HALF = (2 * Math.acos(Math.sqrt(0.5 / 9)) / 1.2) / D;
export const EVENTS = { evo: 250 - HALF, evc: 250 + HALF, ivo: 470 - HALF, ivc: 470 + HALF };
const FIRE = [0, 540, 180, 360];

/** Piston position from top dead centre (m, downwards), speed (m/s, downwards) and acceleration (m/s², downwards). */
export function motion(p, th) {
  const r = p.stroke / 2, l = p.rod, w = (p.rpm * 2 * Math.PI) / 60, s = Math.sin(th), c = Math.cos(th), q = Math.sqrt(l * l - r * r * s * s);
  const q1 = (-r * r * s * c) / q, q2 = (-r * r * (c * c - s * s)) / q - (r * r * s * c) ** 2 / q ** 3;
  return { x: r + l - (r * c + q), v: (r * s - q1) * w, a: (r * c - q2) * w * w, lean: Math.asin((r * s) / l) };
}
export function geometry(p) {
  const area = (Math.PI * p.bore ** 2) / 4, swept = area * p.stroke, clear = swept / (p.cr - 1);
  return { area, swept, clear, total: swept * 4, r: p.stroke / 2, ratio: p.stroke / 2 / p.rod, w: (p.rpm * 2 * Math.PI) / 60, sp: (2 * p.stroke * p.rpm) / 60, mRec: p.mPiston + p.mRod / 3, mRot: (p.mRod * 2) / 3 };
}
/** Volumetric efficiency at full throttle: an assumed curve, best at 4200 rpm. */
export const breathing = (rpm) => 0.92 - 0.1 * ((rpm - 4200) / 3000) ** 2;
const gammaOf = (T) => 1.338 - 6e-5 * T + 1e-8 * T * T; // burnt and unburnt mixture, Gatowski's fit

/** One whole four-stroke cycle of one cylinder, then the engine's totals. Closed part: single-zone energy balance with a Wiebe burn. */
export function solve(input) {
  const p = { ...BASE, ...input }, g = geometry(p), N = 720, ve = breathing(p.rpm) * (0.12 + 0.88 * p.load);
  const V = (deg) => g.clear + g.area * motion(p, deg * D).x;
  const mAir = ve * AIR.rho * g.swept, mFuel = mAir / FUEL.afr, heat = mFuel * FUEL.heat * FUEL.burnt;
  const mResidual = 0.04 * mAir + 0.6 * AIR.rho * 0.35 * g.clear, m = mAir + mFuel + mResidual;
  const pIn = AIR.atm * Math.min(0.98, 0.2 + 0.78 * p.load), pEx = 1.06 * AIR.atm;
  // Burn: 5 to 50 % by mass is centred so that half the fuel is burnt 8° after top dead centre, the usual best-torque timing.
  const burn = 42 + p.rpm / 250, start = 8 - 0.5177 * burn - p.spark, wiebe = (d) => (d <= start ? 0 : 1 - Math.exp(-5 * ((d - start) / burn) ** 3));
  const P = new Float64Array(N + 1), T = new Float64Array(N + 1), Q = new Float64Array(N + 1);
  const T1 = 335, from = Math.round(EVENTS.ivc) - 720, to = Math.round(EVENTS.evo), put = (d, a, b) => { const k = (d + 720) % 720; P[k] = a; T[k] = b; };
  const area = (deg) => 2.2 * g.area + Math.PI * p.bore * motion(p, deg * D).x;
  let pr = (m * AIR.R * T1) / V(from), lost = 0;
  put(from, pr, T1);
  const SUB = 4, h = 1 / SUB, sec = 1 / (6 * p.rpm); // seconds per degree
  const slope = (d, q) => {
    const v = V(d), t = (q * v) / (m * AIR.R), gm = gammaOf(t), dv = (V(d + 0.05) - V(d - 0.05)) / 0.1;
    const film = 130 * v ** -0.06 * (q / 1e5) ** 0.8 * t ** -0.4 * (g.sp + 1.4) ** 0.8; // Hohenberg wall heat transfer
    const wall = film * area(d) * (t - 450) * sec, fire = heat * (wiebe(d + 0.05) - wiebe(d - 0.05)) / 0.1;
    return [((gm - 1) / v) * (fire - wall) - (gm * q * dv) / v, wall];
  };
  for (let d = from; d < to; d++) {
    for (let j = 0; j < SUB; j++) { const a = d + j * h, [k1, w1] = slope(a, pr), [k2] = slope(a + h / 2, pr + (k1 * h) / 2); pr += k2 * h; lost += w1 * h; }
    put(d + 1, pr, (pr * V(d + 1)) / (m * AIR.R));
  }
  // Open part: blowdown to the exhaust, then the intake at manifold pressure, easing up to the trapped state.
  const pEvo = pr, tEvo = T[(to + 720) % 720], close = Math.round(EVENTS.ivc), pTrap = P[(from + 720) % 720];
  for (let d = to + 1; d < close; d++) {
    let q = pEx + (pEvo - pEx) * Math.exp(-(d - to) / 16);
    if (d > 350) q = pEx + (pIn - pEx) * Math.min(1, (d - 350) / 25);
    if (d > 540) q = pIn + (pTrap - pIn) * ((d - 540) / (close - 540)) ** 2;
    P[d] = q; T[d] = d < 360 ? tEvo * (q / pEvo) ** 0.24 : T1 + (tEvo - T1) * 0.4 * Math.exp(-(d - 360) / 12);
  }
  P[720] = P[0]; T[720] = T[0];
  // Forces and torque through the cycle, positive pressure force downwards on the piston.
  const c = { deg: [], x: [], v: [], a: [], V: [], P, T, gas: [], inertia: [], net: [], side: [], rod: [], torque: [], total: new Float64Array(N + 1) };
  let work = 0, high = 0;
  for (let d = 0; d <= N; d++) {
    const k = motion(p, d * D), gas = (P[d] - AIR.atm) * g.area, inertia = -g.mRec * k.a, net = gas + inertia;
    c.deg.push(d); c.x.push(k.x); c.v.push(k.v); c.a.push(k.a); c.V.push(V(d));
    c.gas.push(gas); c.inertia.push(inertia); c.net.push(net); c.side.push(net * Math.tan(k.lean)); c.rod.push(net / Math.cos(k.lean));
    c.torque.push((net * g.r * Math.sin(d * D + k.lean)) / Math.cos(k.lean));
    if (d) { work += ((P[d] + P[d - 1]) / 2) * (c.V[d] - c.V[d - 1]); if (d <= 180 || d >= 540) high += ((P[d] + P[d - 1]) / 2) * (c.V[d] - c.V[d - 1]); }
  }
  for (let d = 0; d <= N; d++) for (const f of FIRE) c.total[d] += c.torque[(d - f + 1440) % 720];
  let peak = 0; for (let d = 0; d <= N; d++) if (P[d] > P[peak]) peak = d;
  const imep = work / g.swept, fmep = 1e5 * (0.4 + 0.005 * (P[peak] / 1e5) + 0.09 * g.sp + 0.0009 * g.sp ** 2); // Chen-Flynn friction
  const bmep = imep - fmep, torque = (bmep * g.total) / (4 * Math.PI), power = torque * g.w, fuelRate = (mFuel * 4 * p.rpm) / 120;
  return { p, g, c, burn, start, wiebe, ve, mAir, mFuel, heat, lost, work, grossWork: high, imep, fmep, bmep, torque, power, fuelRate, peak: { deg: peak > 360 ? peak - 720 : peak, P: P[peak] }, Tmax: Math.max(...T),
    etaI: work / (mFuel * FUEL.heat), etaB: power / (fuelRate * FUEL.heat), etaOtto: 1 - p.cr ** -0.4, bsfc: power > 0 ? (fuelRate * 3.6e9) / power : Infinity };
}

/** Shaking force of the four pistons, upwards positive (N): exact, then its first and second order parts. */
export function shake(p, th) {
  const g = geometry(p), k = g.mRec * g.r * g.w ** 2;
  let exact = 0, first = 0, second = 0;
  for (const f of FIRE) { const a = th - f * D; exact += g.mRec * motion(p, a).a; first += k * Math.cos(a); second += k * g.ratio * Math.cos(2 * a); }
  return { exact, first, second, one: g.mRec * motion(p, th).a, size: k };
}
/** Full-load curves against speed. */
export const sweep = (p, from = 1000, to = 6500, step = 500) => { const o = []; for (let n = from; n <= to; n += step) { const s = solve({ ...p, rpm: n }); o.push({ rpm: n, torque: s.torque, power: s.power, bsfc: s.bsfc, bmep: s.bmep }); } return o; };
/** Clamping force of a bolt from its tightening torque. K = 0.2 is the usual figure for plain steel threads. */
export const preload = (torque, d, K = 0.2) => torque / (K * d);
/** Tensile stress area of a standard coarse thread. */
export const THREAD = { 5: [0.8, 14.2], 6: [1, 20.1], 8: [1.25, 36.6], 9: [1.25, 48.1], 10: [1.5, 58], 11: [1.5, 72.3], 12: [1.75, 84.3], 14: [2, 115], 16: [2, 157] };
