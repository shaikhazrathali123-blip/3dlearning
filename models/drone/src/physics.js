// The whole drone solved from a few choices: propeller, motor, battery, mass, hover, flight time, forward flight, frame and control. SI units.
import { rotor, merit, atmosphere } from './rotor.js';
const { PI, sqrt, atan, atan2, min, max, abs, sin, cos, hypot } = Math;
export const G0 = 9.80665, IN = 0.0254, RPM = 30 / PI;

export const BASE = { type: 'camera', dia: 10, pitch: 4.5, blades: 2, cells: 4, ah: 5, load: 200, kv: 700, km: 0, chord: 1, armH: 6, armWall: 1.5, wh: 175, band: 22 };
export const TYPES = {
  racer: { dia: 5.1, pitch: 4.3, blades: 3, cells: 6, ah: 1.3, load: 30, kv: 1900, chord: 1, armH: 7, armWall: 1.5, wh: 150, band: 45 },
  camera: { dia: 10, pitch: 4.5, blades: 2, cells: 4, ah: 5, load: 200, kv: 700, chord: 1, armH: 6, armWall: 1.5, wh: 175, band: 22 },
  cargo: { dia: 18, pitch: 6.1, blades: 2, cells: 6, ah: 16, load: 1500, kv: 260, chord: 1, armH: 6.5, armWall: 1.5, wh: 190, band: 11 },
};
export const MOTOR = { shear: 22e3, km: 2000, iron: 0.0032, poles: 14, slots: 12, density: 17000 }; // airgap shear stress at full power (Pa), motor constant fit, iron loss fit, mass fit
export const CARBON = { E: 70e9, rho: 1600, allow: 250e6 }; // tube with most fibres along its length
export const LOOP = 0.003; // s, sensor filter, computing and motor-command delay
export const RESERVE = 0.2; // part of the battery left at landing
export const CDA = 1.05;

/** Open-circuit voltage of a lithium-polymer cell against state of charge (0 to 1). Typical curve. */
const OCV = [3.3, 3.61, 3.69, 3.73, 3.77, 3.8, 3.84, 3.9, 3.98, 4.08, 4.2];
export const ocv = (s) => { const x = min(1, max(0, s)) * 10, i = min(9, Math.floor(x)); return OCV[i] + (OCV[i + 1] - OCV[i]) * (x - i); };
/** Current that gives electrical power P from a source of voltage E behind a resistance R. Null when the source cannot deliver it. */
export const draw = (P, E, R) => { const q = E * E - 4 * R * P; return q < 0 ? null : (E - sqrt(q)) / (2 * R); };

/** Constant-pitch blade with a smooth outline, like a common multirotor propeller. */
export const bladeOf = (d) => (x) => [0.205 * d.chord * (x < 0.4 ? 0.62 + 0.38 * sin(((x - 0.1) / 0.3) * PI / 2) : 1 - 0.72 * ((x - 0.4) / 0.6) ** 1.7), min(0.62, atan(d.pitch / (PI * d.dia * x)))];

/** Motor electrical state at a speed and shaft torque. */
export function motorAt(m, om, Q) { const Pfe = m.iron(om), I = (Q + Pfe / max(om, 1)) / m.Kt, V = I * m.R + om * m.Kt; return { I, V, Pfe, Pcu: I * I * m.R, Pin: I * V, Pout: Q * om, eta: (Q * om) / (I * V) }; }
/** Speed controller loss: two switches conduct at a time, one leg switches at fsw. */
export function escAt(e, I, Vbat, duty) { const Iph = I, cond = 2 * e.Rds * Iph * Iph, sw = Vbat * Iph * e.tsw * e.fsw, idle = 0.3; return { cond, sw, idle, loss: cond + sw + idle, Idc: duty * I }; }

export function solve(input) {
  const d = { ...BASE, ...input }, air = atmosphere(d.km), R = (d.dia * IN) / 2, prop = { R, B: d.blades, blade: bladeOf(d) }, D = 2 * R;
  const Vmax = d.cells * 4.0, wh = d.cells * 3.7 * d.ah, mBat = wh / d.wh, vol = wh / 430 / 1000, kb = (vol / 2.34) ** (1 / 3), Kt = 60 / (2 * PI * d.kv);
  const b = max(0.26 * D, 1.12 * kb), Rcell = 0.012 / d.ah, Rbat = d.cells * Rcell + 0.004 * (0.0254 * 10 / D) ** 0.5, mProp = 0.012 * (d.dia / 10) ** 2.6 * (d.blades / 2) * d.chord;
  const esc = { fsw: 24e3, tsw: 60e-9, Rds: 0.002 };

  // full throttle: propeller and motor settle where their torques agree. Bigger torque needs a bigger motor, so repeat until it stops changing.
  let rs = 0.012, full, m, at0 = rotor(prop, 800, 0, air), kT = at0.T / 640000, kQ = at0.Q / 640000;
  for (let pass = 0; pass < 14; pass++) {
    const Ls = 0.6 * rs, iron = 0.6 * PI * rs * rs * Ls * 7700; m = { r: rs, L: Ls, Kt, Km: MOTOR.km * rs * rs * sqrt(Ls), mass: MOTOR.density * rs * rs * (Ls + 0.004 + 0.25 * rs), mIron: iron };
    m.R = (Kt / m.Km) ** 2; m.iron = (om) => iron * MOTOR.iron * ((om / (2 * PI)) * (MOTOR.poles / 2)) ** 1.6;
    const Rs = m.R + 2 * esc.Rds + 4 * Rbat; let lo = 10, hi = Vmax / Kt; // four motors share the battery, so each one sees four times its resistance
    for (let i = 0; i < 40; i++) { const om = (lo + hi) / 2, I = (kQ * om * om + m.iron(om) / om) / Kt; if (I * Rs + om * Kt < Vmax) lo = om; else hi = om; }
    const om = (lo + hi) / 2, q = rotor(prop, om, 0, air); kT = q.T / (om * om); kQ = q.Q / (om * om); full = { om, ...q, ...motorAt(m, om, q.Q) };
    const want = (q.Q / (2 * PI * 0.6 * MOTOR.shear)) ** (1 / 3); rs = rs + (max(0.004, want) - rs) * 0.8;
  }
  full.Ibat = 4 * full.I; full.V = Vmax - full.Ibat * Rbat; full.tip = full.om * R; full.mach = full.tip / air.a;
  esc.rate = full.I * 1.3; esc.mass = max(0.004, 0.0005 * esc.rate + 0.003);

  // frame: carbon box arms, wall fixed at each end by the body plates
  const mr = 1.28 * m.r, a = max(0.8 * D, b * 1.45 + mr, R + b), rb = 0.72 * b, arm = { a, L: a - rb, h: (d.armH / 100) * a, w: (d.armH / 100) * a * 1.25, t: min(d.armWall / 1000, (d.armH / 100) * a * 0.42) };
  arm.I = (arm.w * arm.h ** 3 - (arm.w - 2 * arm.t) * (arm.h - 2 * arm.t) ** 3) / 12; arm.A = arm.w * arm.h - (arm.w - 2 * arm.t) * (arm.h - 2 * arm.t);
  arm.mass = CARBON.rho * arm.A * (a - 0.25 * b + mr);
  const tp = max(0.0015, 0.022 * b), mPlate = CARBON.rho * tp * (3 * 2 * b * 2.4 * b * 0.55), mAv = 0.1 * (b / 0.066) ** 1.7, mGear = 0.16 * mPlate + 0.035 * (b / 0.066) ** 2.2;
  const tip = m.mass + mProp + 0.004 * (D / 0.254) ** 2, mass = { battery: mBat, motors: 4 * m.mass, propellers: 4 * mProp, controllers: 4 * esc.mass, frame: 4 * arm.mass + mPlate + mGear, electronics: mAv, payload: d.load / 1000 };
  const M = Object.values(mass).reduce((s, v) => s + v, 0) * 1.04, W = M * G0; mass['wires and screws'] = M - M / 1.04;

  // hover
  const speedFor = (T, Vc = 0) => { let om = sqrt(T / kT), q; for (let i = 0; i < 7; i++) { q = rotor(prop, om, Vc, air); om *= sqrt(max(0.3, min(3, T / q.T))); } return { om, ...rotor(prop, om, Vc, air) }; };
  speedFor.at = (om, Vc) => rotor(prop, om, Vc, air);
  const hover = speedFor(W / 4), A = PI * R * R; hover.vi = sqrt(W / 4 / (2 * air.rho * A)); hover.Pideal = (W / 4) * hover.vi; hover.FM = merit(hover.T, hover.P, R, air.rho); Object.assign(hover, motorAt(m, hover.om, hover.Q));
  const chain = (P) => { // motor electrical power to battery power, at nominal voltage
    const e = escAt(esc, P.I, d.cells * 3.8, min(1, P.V / (d.cells * 3.8))); return { ...e, Pbat: P.Pin + e.loss }; };
  hover.esc = chain(hover); const Pav = 4 + 60 * (b / 0.066) * 0.05, Phover = 4 * hover.esc.Pbat + Pav; hover.Pbat = Phover;
  hover.duty = hover.V / (d.cells * 3.8);

  /** Fly at constant power until the reserve is reached or the voltage under load falls to 3.2 V per cell. */
  const fly = (P, n = 200) => { const pts = [], cap = d.ah * 3600; let t = 0; for (let i = 0; i <= n; i++) { const s = 1 - ((1 - RESERVE) * i) / n, E = d.cells * ocv(s), I = draw(P, E, Rbat); if (I === null || (E - I * Rbat) / d.cells < 3.2) return { t, pts, cut: true }; pts.push({ t, s, E, V: E - I * Rbat, I }); if (i < n) t += (cap * (1 - RESERVE)) / n / I; } return { t, pts, cut: false }; };
  const time = fly(Phover);

  // forward flight: tilt, induced power by Glauert, blade drag rising with edgewise speed, body drag
  const front = 2 * b * 1.25 * b + 4 * arm.L * arm.h * 0.7, cda = CDA * front, kap = hover.Pi / hover.Pideal, Pprof = hover.P - hover.Pi, etaE = hover.Pout / hover.esc.Pbat, tipH = hover.om * R;
  const cruise = (V) => { const drag = 0.5 * air.rho * V * V * cda, T = hypot(W, drag), tilt = atan2(drag, W), Vn = V * sin(tilt), Vt = V * cos(tilt), T1 = T / 4; let vi = hover.vi; for (let i = 0; i < 40; i++) vi = 0.5 * vi + 0.5 * (T1 / (2 * air.rho * A * hypot(Vt, Vn + vi))); const mu = Vt / tipH, ind = 4 * kap * T1 * vi, prof = 4 * Pprof * (T / W) ** 1.5 * (1 + 4.65 * mu * mu), par = drag * V; return { V, drag, T, tilt, vi, ind, prof, par, P: ind + prof + par, Pbat: (ind + prof + par) / etaE + Pav }; };
  const Tmax = 4 * full.T, Pmax = 4 * full.P, curve = []; let top = 0; for (let V = 0; V <= 80; V += 0.5) { const c = cruise(V); if (c.T > 0.9 * Tmax || c.P > Pmax || c.tilt > 1.22) break; top = V; curve.push(c); }
  const slow = curve.length ? curve.reduce((p, c) => (c.Pbat < p.Pbat ? c : p)) : cruise(0), far = curve.length > 1 ? curve.slice(1).reduce((p, c) => (c.Pbat / c.V < p.Pbat / p.V ? c : p)) : cruise(1);
  const range = fly(far.Pbat).t * far.V;

  // frame checks at full thrust with a factor of 2 for gusts and hard stops
  arm.F = 2 * full.T; arm.M = arm.F * arm.L; arm.stress = (arm.M * arm.h) / (2 * arm.I); arm.defl = (full.T * arm.L ** 3) / (3 * CARBON.E * arm.I); arm.k = (3 * CARBON.E * arm.I) / arm.L ** 3; arm.f = sqrt(arm.k / (tip + 0.24 * CARBON.rho * arm.A * arm.L)) / (2 * PI); arm.f1 = hover.om / (2 * PI);

  // turning: inertia about pitch, roll and yaw, and how fast a motor can change speed
  const l = a / sqrt(2), box = (mm, x, y) => (mm * (x * x + y * y)) / 12, mc = M - 4 * tip - 4 * arm.mass - mBat, J = { x: 4 * tip * l * l + (4 * arm.mass * a * a) / 6 + box(mc, 2 * b, 1.6 * b) + box(mBat, 1.2 * kb, 0.75 * kb) + mBat * (0.6 * b) ** 2, z: 4 * tip * a * a + (4 * arm.mass * a * a) / 3 + box(mc, 2 * b, 2 * b) + box(mBat, 1.2 * kb, 2.6 * kb) };
  const Jr = 0.45 * m.mass * (1.15 * m.r) ** 2 + 0.075 * mProp * R * R, tau = Jr / (Kt * Kt / (m.R + 2 * esc.Rds) + 2 * kQ * hover.om), wc = d.band, pm = PI / 2 - atan(wc * tau) - wc * LOOP;
  const best = (() => { let w = 1; while (PI / 2 - atan(w * tau) - w * LOOP > PI / 3 && w < 400) w += 0.5; return w; })(); // crossover with 60° of phase margin

  return { d, air, prop, R, D, A, kT, kQ, b, kb, tp, mr, motor: m, esc, full, hover, M, W, mass, tip, arm, mPlate, Rbat, Rcell, wh, mBat, Pav, Phover, time, fly, cruise, curve, top, slow, far, range, front, cda, kap, Pprof, etaE, Tmax, tw: Tmax / W, J, Jr, tau, wc, pm, best, l, crate: full.Ibat / d.ah, tilt: Math.acos(min(1, W / (0.9 * Tmax))), flies: Tmax > 1.15 * W, speedFor, Vmax };
}
