// Six-degree-of-freedom flight at 1000 steps a second: four motors, their lag, the mixer and the control loops of a real flight controller.
import { G0 } from './physics.js';
const { sin, cos, sqrt, min, max, abs, hypot } = Math, clamp = (v, a, b) => min(b, max(a, v));
/** Motor places seen from above, x to the left and z forward. `spin` is the turn direction about the upward axis. */
export const MOTORS = [{ x: 1, z: 1, spin: 1 }, { x: -1, z: 1, spin: -1 }, { x: -1, z: -1, spin: 1 }, { x: 1, z: -1, spin: -1 }];
/** Thrust of each motor for a total thrust and three moments (pitch about x, yaw about y, roll about z). */
export function mix(T, Mx, My, Mz, l, c) { return MOTORS.map((m) => T / 4 - (Mx * m.z) / (4 * l) + (Mz * m.x) / (4 * l) - (My * m.spin) / (4 * c)); }
/** The opposite: what four thrusts do to the body. */
export function unmix(t, l, c) { let T = 0, Mx = 0, My = 0, Mz = 0; MOTORS.forEach((m, i) => { T += t[i]; Mx -= t[i] * m.z * l; Mz += t[i] * m.x * l; My -= t[i] * m.spin * c; }); return { T, Mx, My, Mz }; }

export class Flight {
  constructor(r) { this.set(r); this.reset(); }
  set(r) {
    const om = r.hover.om, up = 2; this.r = r; this.kT = r.hover.T / (om * om); this.kQ = r.hover.Q / (om * om); this.c = this.kQ / this.kT; // small blades do a little worse when they turn slowly, so the hover values are used
     this.kv = max(0, (this.kT * om * om - r.speedFor.at(om, up).T) / (om * up)); // thrust lost per rad/s of speed and m/s of climb
  }
  reset() { Object.assign(this, { p: [0, 0, 0], v: [0, 0, 0], q: [1, 0, 0, 0], w: [0, 0, 0], om: [0, 0, 0, 0], dead: [false, false, false, false], int: [0, 0, 0], zi: 0, t: 0, used: 0, on: false, land: false, goal: [0, 0, 0], yaw: 0, stick: { x: 0, z: 0, y: 0, yaw: 0 }, wind: 0, acc: 0, P: 0, crash: false, tilt: null, hold: null }); }
  get soc() { return max(0, 1 - this.used / (this.r.d.ah * 3600)); }
  /** Body axes in the world, as rows of the rotation matrix. */
  rot() { const [w, x, y, z] = this.q; return [[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]]; }
  takeOff() { if (this.crash) this.reset(); this.on = true; this.land = false; this.goal = [this.p[0], max(this.goal[1], this.r.a0 ?? this.r.D * 6), this.p[2]]; }
  tick(dt) { this.acc += min(dt, 0.05); while (this.acc >= 0.001) { this.acc -= 0.001; this.step(0.001); } }
  step(h) {
    const r = this.r, R = this.rot(), wc = r.wc, Tm = 0.98 * r.full.T; this.t += h; let want = [0, 0, 0, 0];
    if (this.on) {
      // position → speed → tilt (outer loops, each slower than the one inside it)
      const wp = wc / 14, s = this.stick, free = abs(s.x) + abs(s.z) > 0.02, vmax = min(8, 0.5 * r.top + 1), lim = min(0.6, r.tilt * 0.8);
      const cy = cos(this.yaw), sy = sin(this.yaw), vx = vmax * (s.x * cy + s.z * sy), vz = vmax * (-s.x * sy + s.z * cy);
      if (free) { this.goal[0] = this.p[0] + this.v[0] / wp * 0.5; this.goal[2] = this.p[2] + this.v[2] / wp * 0.5; }
      if (this.land) { this.goal[1] = max(-0.3, this.goal[1] - 0.8 * h); if (this.p[1] <= 0.002 && abs(this.v[1]) < 0.3) { this.on = false; this.land = false; } } else this.goal[1] = clamp(this.goal[1] + s.y * 2.5 * h, 0.3, 60);
      this.yaw += s.yaw * 1.5 * h;
      const spx = free ? vx : clamp((this.goal[0] - this.p[0]) * wp, -vmax, vmax), spz = free ? vz : clamp((this.goal[2] - this.p[2]) * wp, -vmax, vmax), spy = clamp((this.goal[1] - this.p[1]) * wp * 1.4, -1.5, 3);
      this.int[0] = clamp(this.int[0] + (spx - this.v[0]) * h * wp * 0.8, -4, 4); this.int[2] = clamp(this.int[2] + (spz - this.v[2]) * h * wp * 0.8, -4, 4); this.zi = clamp(this.zi + (spy - this.v[1]) * h * wp * 2, -3, 3);
      let ax = (spx - this.v[0]) * wp * 2 + this.int[0], az = (spz - this.v[2]) * wp * 2 + this.int[2]; const ay = G0 + (spy - this.v[1]) * wp * 3 + this.zi, m = hypot(ax, az), top = G0 * Math.tan(lim); if (m > top) { ax *= top / m; az *= top / m; }
      if (this.tilt !== null) { ax = 0; az = G0 * Math.tan(this.tilt); }
      // wanted "up" direction, then the angle error in body axes
      const n = hypot(ax, ay, az), u = [ax / n, ay / n, az / n], b = [0, 1, 2].map((i) => R[0][i] * u[0] + R[1][i] * u[1] + R[2][i] * u[2]); // u seen from the body
      const head = Math.atan2(R[0][2], R[2][2]); let ey = this.yaw - head; ey = Math.atan2(sin(ey), cos(ey)); const flip = b[1] < 0 ? 1 / max(0.05, hypot(b[0], b[2])) : 1;
      const wa = wc / 3, ws = [clamp(b[2] * flip * wa, -9, 9), clamp(ey * wa * 0.4, -2, 2), clamp(-b[0] * flip * wa, -9, 9)];
      const M = [r.J.x * wc * (ws[0] - this.w[0]), r.J.z * wc * 0.35 * (ws[1] - this.w[1]), r.J.x * wc * (ws[2] - this.w[2])], T = clamp((r.M * ay) / max(0.5, R[1][1]), 0.05 * r.W, 3.9 * r.full.T);
      const cap = 0.35 * T * this.c; want = mix(clamp(T, 0, 0.94 * r.Tmax), M[0], clamp(M[1], -cap, cap), M[2], r.l, this.c); // yaw is weak, so it gives way first
    }
    this.om = this.om.map((o, i) => { const g = this.on && !this.dead[i] ? sqrt(clamp(want[i], 0, Tm) / this.kT) : 0; return min(r.full.om, o + ((g - o) * h) / r.tau); });
    const va = [this.v[0] - this.wind, this.v[1], this.v[2]], up = R[0][1] * va[0] + R[1][1] * va[1] + R[2][1] * va[2]; this.T = this.om.map((o) => max(0, this.kT * o * o - this.kv * o * up)); const f = unmix(this.T, r.l, this.c);
    const sp = hypot(...va), dr = 0.5 * r.air.rho * r.cda * sp, F = [0, 1, 2].map((i) => R[i][1] * f.T - dr * va[i] - (i === 1 ? r.W : 0)), wet = 0.5 * r.air.rho * r.D ** 4 * r.D * 0.4, wd = hypot(...this.w);
    const I = [r.J.x, r.J.z, r.J.x], w = this.w, Mo = [f.Mx, f.My, f.Mz].map((q, i) => q - wet * wd * w[i]), al = [(Mo[0] - (I[2] - I[1]) * w[1] * w[2]) / I[0], (Mo[1] - (I[0] - I[2]) * w[2] * w[0]) / I[1], (Mo[2] - (I[1] - I[0]) * w[0] * w[1]) / I[2]];
    for (let i = 0; i < 3; i++) { this.w[i] += al[i] * h; this.v[i] += (F[i] / r.M) * h; this.p[i] += this.v[i] * h; }
    const [a, b, c, e] = this.q, [x, y, z] = this.w, k = h / 2; let q = [a - k * (b * x + c * y + e * z), b + k * (a * x + c * z - e * y), c + k * (a * y + e * x - b * z), e + k * (a * z + b * y - c * x)]; const L = hypot(...q); this.q = q.map((s) => s / L);
    if (this.p[1] <= 0) { const hard = this.v[1] < -3 || R[1][1] < 0.6; this.p[1] = 0; if (hard && this.t > 0.2) { this.crash = true; this.on = false; this.v = [0, 0, 0]; this.w = [0, 0, 0]; this.om = [0, 0, 0, 0]; } else { this.v[1] = max(0, this.v[1]); this.v[0] *= 0.98; this.v[2] *= 0.98; this.w = this.w.map((s) => s * 0.95); if (!this.on) { const g = Math.atan2(this.rot()[0][2], this.rot()[2][2]); this.q = [cos(g / 2), 0, sin(g / 2), 0]; } } }
    this.P = this.om.reduce((s, o) => s + this.kQ * o ** 3, 0) / r.etaE + (this.on ? r.Pav : 0); this.used += (this.P / (r.d.cells * 3.8)) * h; if (this.soc <= 0.05) this.on = false;
  }
  get lean() { return Math.acos(clamp(this.rot()[1][1], -1, 1)); }
}
/** Tilt answer to a sudden command, from the same simulation. */
export function response(r, angle = 0.35, T = 1.2) { const f = new Flight(r); f.p = [0, 20, 0]; f.goal = [0, 20, 0]; f.om = f.om.map(() => r.hover.om); f.on = true; f.tilt = angle; const x = [], y = [], n = 240; for (let i = 0; i <= n; i++) { x.push((i / n) * T); y.push(f.lean); if (i < n) for (let k = 0; k < Math.round((T / n) * 1000); k++) f.step(0.001); } return { x, y }; }
