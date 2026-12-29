// How everything moves when the crankshaft turns. Pure maths in website axes: x along the crank, y up, z towards the intake side.
import K from './layout.json' with { type: 'json' };

export const G = K._kin;
const deg = Math.PI / 180, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const OPEN = { in: 470 * deg, ex: 250 * deg }; // crank angle of full lift, after that cylinder fires

/** Crankpin, wrist pin and rod lean for cylinder i at crank angle t (radians). */
export function slider(i, t) {
  const a = t + (G.up[i] > 0 ? 0 : Math.PI), s = G.R * Math.sin(a), c = Math.sqrt(G.L * G.L - s * s);
  return { pinY: G.R * Math.cos(a), pinZ: s, wristY: G.R * Math.cos(a) + c, lean: Math.atan2(-s, c) };
}

/** Valve lift of cylinder i, side 'in' or 'ex'. */
export function lift(i, side, t) {
  const d = wrap((t - G.fire[i] * deg - OPEN[side]) / 2);
  return Math.abs(d) < Math.PI / 2.4 ? G.camLift * Math.cos(1.2 * d) ** 2 : 0;
}

export const STROKES = ['Power', 'Exhaust', 'Intake', 'Compression'];
/** Stroke number 0-3 and progress 0-1 for cylinder i. */
export function stroke(i, t) {
  const p = ((((t / deg - G.fire[i]) % 720) + 720) % 720) / 180;
  return { n: Math.floor(p) % 4, at: p % 1 };
}

/** Path of a belt or chain round a set of wheels [y, z, radius]. Returns sampled points with length along the path. */
export function wrapPath(wheels, step = 0.02) {
  const cy = wheels.reduce((s, w) => s + w[0], 0) / wheels.length, cz = wheels.reduce((s, w) => s + w[1], 0) / wheels.length;
  const w = [...wheels].sort((a, b) => Math.atan2(a[1] - cz, a[0] - cy) - Math.atan2(b[1] - cz, b[0] - cy));
  const n = w.length;
  const normal = w.map((a, i) => {
    const b = w[(i + 1) % n], dy = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dy, dz), k = (a[2] - b[2]) / L, q = Math.sqrt(1 - k * k);
    return Math.atan2((k * dz - q * dy) / L, (k * dy + q * dz) / L);
  });
  const pts = [];
  w.forEach((a, i) => {
    const from = normal[(i + n - 1) % n]; let to = normal[i];
    while (to < from - 1e-9) to += Math.PI * 2;
    const m = Math.max(2, Math.ceil(((to - from) * a[2]) / step));
    for (let j = 0; j <= m; j++) { const t = from + ((to - from) * j) / m; pts.push([a[0] + a[2] * Math.cos(t), a[1] + a[2] * Math.sin(t)]); }
  });
  let s = 0;
  const out = pts.map((p, i) => { if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); return { y: p[0], z: p[1], s }; });
  const length = s + Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]);
  out.push({ y: pts[0][0], z: pts[0][1], s: length });
  return { pts: out, length };
}

export function along(path, s) {
  s = ((s % path.length) + path.length) % path.length;
  let lo = 0, hi = path.pts.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (path.pts[m].s <= s) lo = m; else hi = m; }
  const a = path.pts[lo], b = path.pts[hi], k = (s - a.s) / (b.s - a.s || 1);
  return { y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, a: Math.atan2(b.z - a.z, b.y - a.y) };
}
