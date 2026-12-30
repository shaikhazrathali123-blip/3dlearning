// Sizes of studs, pipes and machine parts. Everything follows from the solved design, so the 3D parts and the tightening torques change with it. SI units.
import { RG } from './chem.js';
const { PI, sqrt, max, min } = Math;
// Metric threads: size in mm, tensile stress area in mm² (ISO 898-1; 6 mm pitch from M72 up, as on pressure-vessel studs).
export const THREADS = [[12, 84.3], [16, 157], [20, 245], [24, 353], [30, 561], [36, 817], [42, 1121], [48, 1473], [56, 2030], [64, 2676], [72, 3460], [80, 4344], [90, 5591], [100, 6995], [110, 8556], [125, 11190], [140, 14181], [160, 18739]];
export const BOLT = { yield: 720e6, use: 0.5, K: 0.15, sf: 1.5 }; // chromium-molybdenum steel studs (B7 or B16), greased
/** Smallest stud that lets `n` of them clamp 1.5 times the force trying to open the joint. */
export function joint(n, F, floor = 12) {
  for (;; n += 4) {
    const t = THREADS.find(([d, A]) => d >= floor && A * 1e-6 * BOLT.use * BOLT.yield >= (BOLT.sf * F) / n); if (!t) { if (n > 200) throw new Error('No stud is strong enough'); continue; }
    const [d, A] = t, pre = A * 1e-6 * BOLT.use * BOLT.yield; return { n, F, d: d / 1000, A: A * 1e-6, pre, T: (BOLT.K * pre * d) / 1000, sf: F > 0 ? (n * pre) / F : null };
  }
}
export function hardware(r) {
  const { d, vessel: W, comp } = r, p = d.p * 1e5, u = W.D, t = W.t, Ri = u / 2, push = (R, q = p) => q * PI * R * R;
  // pipes sized for a gas speed of 8 m/s, held to 118 MPa hoop stress
  const pipe = (n, M, T, v = 8, rho) => { const m = (n * M) / 3600, q = rho ?? (p * M) / 1000 / (RG * T), a = sqrt(m / (q * v * PI)); return { m, rho: q, v, a, t: (p * a) / (118e6 - 0.6 * p), T, p }; };
  const H = r.heat, pipes = { feed: pipe(r.F, r.mol.in, H.Tm), hot: pipe(r.F, r.mol.in, H.Tq), out: pipe(r.out, r.mol.out, H.Tout), warm: pipe(r.out, r.mol.out, H.Tb), cool: pipe(r.out, r.mol.out, H.Tfx), gas: pipe(r.R + r.purge, r.mol.V, d.Tsep + 273.15), make: pipe(r.M, r.mol.M, 313), liquid: pipe(r.liq, 17.03, d.Tsep + 273.15, 1.5, r.sep.rl), quench: pipe(r.F * 0.3, r.mol.in, H.Tq) };
  // make-up compressor: double-acting cylinders, stroke fixed by a mean piston speed of 3.5 m/s
  const stroke = (3.5 * 30) / comp.rpm, cyl = comp.stages.map((s) => { const D = sqrt((4 * s.vol) / (PI * 2 * stroke * (comp.rpm / 60) * 0.8)); return { D, rod: (s.p2 - s.p1) * 1e5 * (PI / 4) * D * D, ...s }; }), rod = max(...cyl.map((c) => c.rod));
  const shaft = { T: comp.P / ((comp.rpm * PI) / 30) }; shaft.r = (((16 * shaft.T * 2) / (PI * 60e6)) ** (1 / 3)) / 2; // twice the mean torque, 60 MPa
  // radius of the seal ring in each joint: the pressure pushes on everything inside it
  const Rs = min(0.42 * u, max(0.24 * u, r.sep.D / 2)), seal = { closure: Ri + min(0.03 * u, 0.35 * t), filter: 0.2 * u + max(0.02 * u, W.wall(0.2 * u)) / 2, fx: 0.333 * u, boiler: 0.353 * u, cooler: 0.392 * u, sep: Rs + max(0.022 * u, W.wall(Rs)) / 2, circ: 0.26 * u + max(0.03 * u, W.wall(0.26 * u)) / 2, line: 1.15 * max(...Object.values(pipes).map((q) => q.a + q.t)) };
  const area = (A, L, D = 0.025) => Math.ceil(A / (PI * D * L)), tubes = { internal: area(H.internal.A, 0.8 * u, 0.02), boiler: area(H.boiler.A, 2.2 * u), fx: area(H.fx.A, 2 * 2.2 * u), water: area(H.water.A, 2 * 1.9 * u), cold: area(H.cold.A, 2 * 1.9 * u) };
  return {
    u, t, Ri, Ro: Ri + t, rx: 0.3 * u, seal, pipes, stroke, cyl, rod, shaft, tubes, wallOf: W.wall,
    bolts: { base: joint(12, 0, 30), saddle: joint(4, 0, 20), closure: joint(20, push(seal.closure), 36), cyl: joint(8, max(...cyl.map((c) => push(c.D / 2 * 1.1, c.p2 * 1e5)))), motor: joint(4, 0, 24), filter: joint(12, push(seal.filter)), fx: joint(16, push(seal.fx)), boiler: joint(16, push(seal.boiler)), cooler: joint(16, push(seal.cooler)), sep: joint(16, push(seal.sep)), circ: joint(16, push(seal.circ)), circMotor: joint(4, 0, 20), line: joint(6, push(seal.line)) },
  };
}
