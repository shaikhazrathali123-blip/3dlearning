// Sizes of the hardware that holds the engine together: bolts, shaft, bearings, struts, pins and pipes.
// Everything follows from the solved design, so the 3D parts and the tightening torques change with it. SI units.
const { PI, sqrt, max, min, sin, cos, hypot, round } = Math, DEG = PI / 180;

// Coarse metric threads: size in mm, tensile stress area in mm² (ISO 898-1).
export const THREADS = [[5, 14.2], [6, 20.1], [8, 36.6], [10, 58], [12, 84.3], [14, 115], [16, 157], [18, 192], [20, 245], [22, 303], [24, 353], [27, 459], [30, 561], [33, 694], [36, 817], [39, 976], [42, 1121], [48, 1473], [56, 2030], [64, 2680]];
export const BOLT = { yield: 1030e6, use: 0.65, K: 0.15, sf: 1.5 }; // nickel alloy 718 at room temperature, dry-film lubricant
const TAU_SHAFT = 300e6, TAU_PIN = 350e6, STRUT = { s: 500e6, E: 200e9, wall: 0.2 };

/** Smallest bolt that lets `n` of them clamp 1.5 times the force trying to open the joint. More bolts if none is big enough. */
export function joint(n, F, floor = 6) {
  for (;; n += 4) {
    const need = (BOLT.sf * F) / n, t = THREADS.find(([d, A]) => d >= floor && A * 1e-6 * BOLT.use * BOLT.yield >= need);
    if (!t) { if (n > 400) throw new Error('No bolt is strong enough'); continue; }
    const [d, A] = t, pre = A * 1e-6 * BOLT.use * BOLT.yield;
    return { n, F, d: d / 1000, A: A * 1e-6, pre, T: BOLT.K * pre * (d / 1000), sf: F > 0 ? (n * pre) / F : Infinity };
  }
}

export function hardware(r) {
  const { geo: G, cool, d, ox, fu, turb, pumps } = r, Rc = G.Rc, t = d.wall / 1000, h = cool.h, tj = max(r.jacket, 0.02 * Rc), Ro = Rc + t + h + tj, pc = d.pc * 1e5;
  const s = min(1.05 * Rc, max(0.62 * Rc, max(ox.D, fu.D) / 2)), ro = min(1, max(0.62, ox.D / 2 / s)) * s, rf = min(1, max(0.62, fu.D / 2 / s)) * s;
  const pOx = pc * (1 + d.stiff), pOxPump = pumps.dpo + 3.5e5, pFuPump = pumps.dpf + 3e5, pGen = turb.ratio * 4e5; // turbine outlet taken as 4 bar
  const F = max(r.vac.F, 1);

  // shaft: solid, sized by twist
  const om = r.shared ? ox.om : max(pumps.Po / ox.om, pumps.Pf / fu.om) === pumps.Po / ox.om ? ox.om : fu.om, torque = r.shared ? turb.P / ox.om : max(pumps.Po / ox.om, pumps.Pf / fu.om);
  const rs = min(0.17 * s, max(0.1 * s, ((16 * torque) / (PI * TAU_SHAFT)) ** (1 / 3) / 2)), rpm = (om * 30) / PI;
  const shaft = { r: rs, torque, om, rpm, tau: (16 * torque) / (PI * (2 * rs) ** 3), spline: 0.24 * s, splineTau: (4 * torque) / (PI * (2 * rs) ** 2 * 0.24 * s), DN: 2 * rs * 1000 * rpm };

  // turbine blades: untapered, so stress at the root is the pull of everything outside it
  const omT = r.shared ? ox.om : om, r1 = 0.92 * s, r2 = 1.12 * s, blade = { n: 58, r1, r2, om: omT, stress: (8200 * omT ** 2 * (r2 ** 2 - r1 ** 2)) / 2, U: omT * (r1 + r2) / 2 };
  blade.nu = blade.U / turb.c0;

  // nozzle extension: gas pressure on a widening wall pushes it up against the chamber; air pushes the other way
  let up = 0, Rj = G.Rt * sqrt(cool.epsCool);
  for (let i = 1; i < r.st.length; i++) { const a = r.st[i - 1], b = r.st[i]; if (a.x > 0 && a.r >= Rj * 0.999) up += ((a.p + b.p) / 2) * PI * (b.r ** 2 - a.r ** 2); }
  const area = max(0, PI * (G.Re ** 2 - Rj ** 2)), skirt = { up, air: 101325 * area, area, open: max(0, 101325 * area - up) };

  // gimbal and thrust frame
  const gb = 0.3 * Rc, trunnion = max(0.075 * Rc, sqrt(F / 2 / (PI * TAU_PIN))), Rf = 2.1 * Rc, H = 1.1 * Rc, c = 22.5 * DEG, a = 1.2 * gb;
  const len = hypot(Rf * cos(c) - a, Rf * sin(c), H), N = F / 8 / (H / len), A = PI * (1 - (1 - STRUT.wall) ** 2), I = (PI / 4) * (1 - (1 - STRUT.wall) ** 4);
  const q = max(sqrt(N / (A * STRUT.s)), ((2 * N * len ** 2) / (PI ** 2 * STRUT.E * I)) ** 0.25), strut = { r: q, len, N, wall: q * STRUT.wall, stress: N / (A * q * q), euler: (PI ** 2 * STRUT.E * I * q ** 4) / len ** 2 };
  const pinR = max(q * 0.5, sqrt(N / 2 / (PI * TAU_PIN))), side = F * sin(5 * DEG), arm = 0.29 * Rc;
  const gimbal = { r: trunnion, tau: F / 2 / (PI * trunnion ** 2), side, M: side * arm, arm };

  // pipes: inner radius, flow, liquid speed, wall for 150 MPa hoop stress
  const pipe = (a, m, rho, p, c) => ({ a, m, rho, p, c, v: m / (rho * PI * a * a), wall: (p * a) / 150e6, hammer: rho * c * (m / (rho * PI * a * a)) });
  const sound = { rp1: 1300, ch4: 1340, lh2: 1100 }[d.fuel];
  const pipes = { ox: pipe(0.27 * s, pumps.mo, r.rhoOx, pOxPump, 900), fuel: pipe(0.24 * s, pumps.mf, r.rhoF, pFuPump, sound), oxIn: pipe(0.62 * s, pumps.mO, r.rhoOx, 3.5e5, 900), fuelIn: pipe(0.4 * s, pumps.mF, r.rhoF, 3e5, sound) };
  const push = (p, R) => p * PI * R * R, flange = (q, n) => joint(n, push(q.p, q.a * 1.1), round(max(5, min(12, q.a * 90))));

  return {
    Rc, t, h, tj, Ro, s, ro, rf, F, pOx, pOxPump, pFuPump, pGen, shaft, blade, skirt, strut, pinR, gimbal, pipes, gb, Rf, H, Rj,
    bolts: {
      chamber: joint(36, push(pOx, 0.985 * Ro)), skirt: joint(36, skirt.open, 6),
      gimbal: joint(8, (4 * gimbal.M) / (2.3 * gb), 8), // tension from the sideways moment; thrust itself presses this joint shut
      fuelCase: joint(24, push(pFuPump, rf * 1.05)), oxCase: joint(24, push(pOxPump, ro * 1.05)), seal: joint(12, 0, 5), spacer: joint(12, 0, 5),
      turbine: joint(24, push(4e5, 1.15 * s)), generator: joint(14, push(pGen, 0.34 * s)),
      oxLine: flange(pipes.ox, 8), fuelLine: flange(pipes.fuel, 8), oxInlet: flange(pipes.oxIn, 12), fuelInlet: flange(pipes.fuelIn, 12), exhaust: joint(10, push(4e5, 0.4 * s)), controller: joint(4, 0, 5),
    },
  };
}
