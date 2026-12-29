// Screws, shaft, wires and other hardware, sized from the solved design. SI units.
import { G0, MOTOR } from './physics.js';
const { PI, max, min, ceil } = Math;
// Coarse metric threads: size in mm, tensile stress area in mm² (ISO 898-1; M2 and M2.5 from the ISO formula).
export const THREADS = [[2, 2.07], [2.5, 3.39], [3, 5.03], [4, 8.78], [5, 14.2], [6, 20.1], [8, 36.6], [10, 58]];
export const SCREW = { yield: 940e6, use: 0.5, K: 0.2, sf: 2 }; // class 10.9 steel, stretched to half of yield because the threads are often aluminium
export function joint(n, F, floor = 2) {
  const need = (SCREW.sf * F) / n, t = THREADS.find(([d, A]) => d >= floor && A * 1e-6 * SCREW.use * SCREW.yield >= need); if (!t) throw new Error('No screw is strong enough');
  const [d, A] = t, pre = A * 1e-6 * SCREW.use * SCREW.yield; return { n, F, d: d / 1000, A: A * 1e-6, pre, T: SCREW.K * pre * (d / 1000), sf: F > 0 ? (n * pre) / F : Infinity };
}
/** Small M2 screws into plastic. The plastic thread is the weak part, so the torque is a usual value, not a calculated one. */
const plastic = (n) => ({ n, F: 0, d: 0.002, A: 2.07e-6, T: 0.12, pre: 0.12 / (SCREW.K * 0.002), sf: Infinity, soft: true });
export function hardware(r) {
  const { b, arm, motor: m, full, hover, D } = r, big = b / 0.066, small = big < 0.8 ? 2 : big < 1.6 ? 2.5 : 4, mass = r.mass;
  const row = 0.42 * b, armM = arm.F * (arm.a - 0.72 * b), circle = 0.72 * m.r, drop = 40 * G0; // a hard landing at 40 g
  const bolts = {
    arm: joint(4, 2 * (armM / row), small), motor: joint(4, (2 * full.T * m.r) / circle + full.T, small), prop: joint(2, 2 * full.T, small), leg: joint(2, (r.M * G0 * 6 * 0.9 * b * 0.45) / (0.3 * b), small),
    plate: joint(8, (mass.battery + mass.electronics) * drop / 4, small), camera: joint(4, r.d.load / 1000 * drop, small), shell: plastic(8), gps: plastic(4), flow: plastic(2),
  };
  // the pull on a blade root as it spins: m ω² r_cg, at full speed
  const mBlade = (mass.propellers / 4) * 0.85 / r.d.blades, pull = mBlade * full.om ** 2 * 0.42 * r.R; const pin = max(small, [2, 2.5, 3, 4, 5, 6, 8, 10].find((q) => pull / (2 * PI * (q / 2000) ** 2) < 200e6) ?? 10) / 1000;
  const J = 6e6, A = full.I / J, shaft = max(0.002, ((16 * 3 * full.Q) / (PI * 200e6)) ** (1 / 3), 0.26 * m.r); // wire at 6 A/mm² at full throttle
  const turns = m.Kt / (2 * 8 * 0.9 * 0.95 * m.r * m.L * 0.85 * 0.95); // Kt = 2 N kw B r L for 8 coils in series, with 0.85 T in the gap
  return { bolts, row, armM, circle, small, blade: { m: mBlade, pull, pin, tau: pull / (2 * PI * (pin / 2) ** 2) }, wire: { J, A, d: 2 * Math.sqrt(A / PI), main: 2 * Math.sqrt(full.Ibat / 2 / 9e6 / PI) }, shaft: { d: shaft, tau: (16 * full.Q) / (PI * shaft ** 3) }, turns: max(1, turns), fe: (hover.om / (2 * PI)) * (MOTOR.poles / 2), D };
}
