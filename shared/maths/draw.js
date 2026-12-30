// The pencil of the maths labs. A lesson draws its whole picture again whenever a number changes, so a picture can never be out of date.
// World: x to the right, y up, z towards the viewer. A graph is about 9 wide and 5 high.
import * as THREE from 'three';
import { sig } from './mathml.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), TAU = Math.PI * 2, RAD = Math.PI / 180;
export const C = { blue: '#4aa8ff', orange: '#ff8a4a', green: '#4fd6a0', pink: '#f07ce0', gold: '#ffd166', violet: '#a99cff', red: '#ff5d6c', grey: '#5b6780', dark: '#1a2132', white: '#eef3fa' };
const UP = V(0, 1, 0), BALL = new THREE.SphereGeometry(1, 24, 16), ROD = new THREE.CylinderGeometry(1, 1, 1, 12), CONE = new THREE.ConeGeometry(1, 1, 20), BOX = new THREE.BoxGeometry(1, 1, 1), DISC = new THREE.CylinderGeometry(1, 1, 1, 48), KEEP = new Set([BALL, ROD, CONE, BOX, DISC]);
/** A turn by t in the plane of the picture. */
export const spin = (t) => new THREE.Quaternion(0, 0, Math.sin(t / 2), Math.cos(t / 2));
const mats = new Map();
function mat(color, o = 1, flat = false) {
  const k = `${color}|${o}|${flat}`; if (mats.has(k)) return mats.get(k);
  const c = new THREE.Color(color === 'vertex' ? '#ffffff' : color), m = new THREE.MeshStandardMaterial({ color: c, emissive: color === 'vertex' ? '#000000' : c, emissiveIntensity: 0.22, roughness: 0.45, metalness: 0.1, transparent: o < 1, opacity: o, depthWrite: o >= 0.95, side: flat ? THREE.DoubleSide : THREE.FrontSide, vertexColors: color === 'vertex' }); m.name = k; mats.set(k, m); return m;
}
/** About n round numbers between lo and hi. */
export function ticks(lo, hi, n = 6) { const raw = (hi - lo) / n || 1, m = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 5, 10].map((k) => k * m).find((k) => k >= raw * 0.999), out = []; for (let i = Math.ceil(lo / s - 1e-9); i * s <= hi + s * 1e-6; i++) out.push(i * s); return out; }

export class Draw {
  constructor(root) { this.root = root; this.begin(0); }
  begin(step = 99) { for (const m of this.root.children) if (!KEEP.has(m.geometry)) m.geometry.dispose(); this.root.clear(); this.labels = []; this.handles = []; this.step = step; this.box = new THREE.Box3(); }
  /** Is this stage of the picture reached? */
  on(k) { return this.step >= k; }
  put(geo, m, p, q, s) { const o = new THREE.Mesh(geo, m); if (p) o.position.copy(p); if (q) o.quaternion.copy(q); if (s) o.scale.copy(s); this.root.add(o); return o; }
  grow(...ps) { for (const p of ps) this.box.expandByPoint(p); }
  ball(p, r = 0.1, c = C.white, o = 1) { this.grow(V(p.x - r, p.y - r, p.z - r), V(p.x + r, p.y + r, p.z + r)); return this.put(BALL, mat(c, o), p, null, V(r, r, r)); }
  rod(a, b, r = 0.03, c = C.white, o = 1, geo = ROD) { const d = b.clone().sub(a), l = d.length(); if (l < 1e-6) return null; this.grow(a, b); return this.put(geo, mat(c, o), a.clone().addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.multiplyScalar(1 / l)), V(r, l, r)); }
  /** A disc or wheel round the line from a to b. */
  disc(a, b, r, c = C.blue, o = 1) { this.grow(V(a.x - r, a.y - r, a.z), V(a.x + r, a.y + r, a.z)); return this.rod(a, b, r, c, o, DISC); }
  arrow(a, b, c = C.blue, r = 0.045) { const d = b.clone().sub(a), l = d.length(); if (l < 1e-4) return this.ball(a, r * 1.6, c); const h = Math.min(l * 0.5, r * 6), neck = b.clone().addScaledVector(d.normalize(), -h); this.rod(a, neck, r, c); return this.rod(neck, b, r * 2.4, c, 1, CONE); }
  block(p, s, c = C.blue, o = 1, turn) { this.grow(V(p.x - s.x / 2, p.y - s.y / 2, p.z - s.z / 2), V(p.x + s.x / 2, p.y + s.y / 2, p.z + s.z / 2)); return this.put(BOX, mat(c, o), p, turn, V(Math.max(s.x, 1e-4), Math.max(s.y, 1e-4), Math.max(s.z, 1e-4))); }
  /** The twelve edges of a block. */
  frame(p, s, c = C.white, r = 0.015) { const h = s.clone().multiplyScalar(0.5), at = (i, j, k) => V(p.x + i * h.x, p.y + j * h.y, p.z + k * h.z); for (const i of [-1, 1]) for (const j of [-1, 1]) { this.rod(at(-1, i, j), at(1, i, j), r, c); this.rod(at(i, -1, j), at(i, 1, j), r, c); this.rod(at(i, j, -1), at(i, j, 1), r, c); } }
  /** One round line through many points. */
  line(ps, c = C.blue, r = 0.035, o = 1) {
    if (ps.length < 2) return null; const N = 7, pos = [], nor = [], idx = [], t = V(), n = V(), b = V();
    ps.forEach((p, i) => { t.copy(ps[Math.min(i + 1, ps.length - 1)]).sub(ps[Math.max(i - 1, 0)]); if (t.lengthSq() < 1e-14) t.set(1, 0, 0); t.normalize(); n.set(0, 0, 1); if (Math.abs(t.z) > 0.9) n.set(0, 1, 0); b.crossVectors(t, n).normalize(); n.crossVectors(b, t); for (let k = 0; k < N; k++) { const a = (k / N) * TAU, x = Math.cos(a), y = Math.sin(a); nor.push(b.x * x + n.x * y, b.y * x + n.y * y, b.z * x + n.z * y); pos.push(p.x + r * nor.at(-3), p.y + r * nor.at(-2), p.z + r * nor.at(-1)); if (i) { const q = (i - 1) * N, k2 = (k + 1) % N; idx.push(q + k, q + N + k, q + k2, q + k2, q + N + k, q + N + k2); } } this.grow(p); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return this.put(g, mat(c, o, true));
  }
  /** Many thin lines at once: points two by two. */
  threads(ps, c = C.white, o = 0.6) { if (!ps.length) return null; const pos = new Float32Array(ps.length * 3); ps.forEach((p, i) => { p.toArray(pos, i * 3); this.grow(p); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const k = `thread|${c}|${o}`; if (!mats.has(k)) mats.set(k, new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o })); const l = new THREE.LineSegments(g, mats.get(k)); this.root.add(l); return l; }
  dash(a, b, c = C.white, r = 0.016, gap = 0.16) { const n = Math.min(60, Math.max(1, Math.round(a.distanceTo(b) / gap))); for (let i = 0; i < n; i++) this.rod(a.clone().lerp(b, i / n), a.clone().lerp(b, (i + 0.55) / n), r, c); }
  /** A flat shape with corners in order (it must bulge outwards). */
  poly(ps, c = C.blue, o = 0.4) { const pos = [], n = ps[1].clone().sub(ps[0]).cross(ps.at(-1).clone().sub(ps[0])).normalize(); if (!Number.isFinite(n.x) || n.lengthSq() < 0.5) return null; for (let i = 1; i < ps.length - 1; i++) for (const p of [ps[0], ps[i], ps[i + 1]]) pos.push(p.x, p.y, p.z); this.grow(...ps); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => [n.x, n.y, n.z][i % 3]), 3)); return this.put(g, mat(c, o, true)); }
  /** A strip between two lines of points. */
  strip(a, b, c = C.blue, o = 0.35) { for (let i = 0; i + 1 < a.length; i++) { this.grow(a[i], b[i]); } const pos = [], idx = [], nor = []; a.forEach((p, i) => { pos.push(p.x, p.y, p.z, b[i].x, b[i].y, b[i].z); nor.push(0, 0, 1, 0, 0, 1); if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); const m = this.put(g, mat(c, o, true)); m.renderOrder = -1; return m; }
  /** A slice of a round cake lying in the x-y plane, from angle a to b. */
  slice(p, r, a, b, c = C.blue, o = 1, depth = 0.4) { const n = Math.max(2, Math.ceil((b - a) / 0.12)), sh = new THREE.Shape(); sh.moveTo(0, 0); for (let i = 0; i <= n; i++) { const t = a + ((b - a) * i) / n; sh.lineTo(r * Math.cos(t), r * Math.sin(t)); } const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false }); this.grow(V(p.x - r, p.y - r, p.z), V(p.x + r, p.y + r, p.z + depth)); return this.put(g, mat(c, o), p); }
  arc(p, r, a, b, c = C.gold, w = 0.03) { const n = Math.max(2, Math.ceil(Math.abs(b - a) / 0.06)); return this.line(Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return V(p.x + r * Math.cos(t), p.y + r * Math.sin(t), p.z); }), c, w); }
  /** A landscape: height f(x, y) over a square, coloured from low to high. M turns x, y, height into a place. */
  surf(f, [x0, x1], [y0, y1], M, n = 44, low = '#26306b', high = '#ff9d5c', o = 1) {
    const pos = [], col = [], idx = [], z = [], a = new THREE.Color(low), b = new THREE.Color(high), mid = new THREE.Color('#c05bc4'), c = new THREE.Color(); let lo = Infinity, hi = -Infinity;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const h = f(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * j) / n); z.push(h); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const k = j * (n + 1) + i, p = M(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * j) / n, z[k]), t = (z[k] - lo) / (hi - lo || 1); pos.push(p.x, p.y, p.z); this.grow(p); t < 0.5 ? c.copy(a).lerp(mid, t * 2) : c.copy(mid).lerp(b, t * 2 - 1); col.push(c.r, c.g, c.b); if (i < n && j < n) idx.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return this.put(g, mat('vertex', o, true));
  }
  /** A coil spring from a to b. */
  spring(a, b, r = 0.25, turns = 10, c = C.white) { const d = b.clone().sub(a), l = d.length(), u = d.clone().normalize(), n = Math.abs(u.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0), w = V().crossVectors(u, n).normalize(); n.crossVectors(w, u); const N = turns * 16, ps = [a]; for (let i = 0; i <= N; i++) { const t = (i / N) * turns * TAU, s = 0.08 + 0.84 * (i / N); ps.push(a.clone().addScaledVector(d, s).addScaledVector(n, r * Math.cos(t)).addScaledVector(w, r * Math.sin(t))); } ps.push(b); this.length = l; return this.line(ps, c, 0.03); }
  label(p, text, kind = '') { this.labels.push({ p: p.clone(), text: String(text), kind }); }
  /** A point that can be dragged. move(p) gets the new place and returns the numbers to change. ground: drag over the floor. */
  handle(p, move, c = C.gold, r = 0.16, ground = false) { const m = this.ball(p, r, c); this.handles.push({ mesh: m, p: p.clone(), move, ground }); this.arcRing(p, r * 1.55, c); return m; }
  arcRing(p, r, c) { this.arc(p, r, 0, TAU, c, 0.014); }
  /** Axes with a grid. Returns P(x, y, z), which turns graph numbers into a place. */
  axes({ x = [0, 10], y = [0, 10], w = 9, h = 5, at = V(-4.5, 0, 0), xn = 'x', yn = 'y', nx = 6, ny = 5, fx = sig, fy = sig, plate = true } = {}) {
    const P = (a, b, z = 0.04) => V(at.x + ((a - x[0]) / (x[1] - x[0])) * w, at.y + ((b - y[0]) / (y[1] - y[0])) * h, at.z + z); P.x = x; P.y = y; P.back = (p) => [x[0] + ((p.x - at.x) / w) * (x[1] - x[0]), y[0] + ((p.y - at.y) / h) * (y[1] - y[0])]; P.sx = w / (x[1] - x[0]); P.sy = h / (y[1] - y[0]);
    if (plate) this.block(V(at.x + w / 2, at.y + h / 2, at.z - 0.08), V(w + 0.3, h + 0.3, 0.06), '#0d1220');
    const zero = (r) => (r[0] <= 0 && r[1] >= 0 ? 0 : r[0]), X = ticks(...x, nx), Y = ticks(...y, ny);
    for (const t of X) { this.rod(P(t, y[0], 0), P(t, y[1], 0), 0.007, '#33405c'); if (fx(t)) this.label(P(t, y[0], 0).add(V(0, -0.24, 0)), fx(t), 'tick'); } for (const t of Y) { this.rod(P(x[0], t, 0), P(x[1], t, 0), 0.007, '#33405c'); this.label(P(x[0], t, 0).add(V(-0.16, 0, 0)), fy(t), 'tick end'); }
    this.rod(P(x[0], zero(y), 0), P(x[1], zero(y), 0), 0.022, '#93a3c4'); this.rod(P(zero(x), y[0], 0), P(zero(x), y[1], 0), 0.022, '#93a3c4'); if (xn) this.label(P(x[1], y[0], 0).add(V(0, -0.6, 0)), xn, 'axis end'); if (yn) this.label(P(x[0], y[1], 0).add(V(0, 0.32, 0)), yn, 'axis start'); return P;
  }
  /** The graph of f. Parts above or below the axes are left out. */
  curve(P, f, a = P.x[0], b = P.x[1], c = C.blue, r = 0.04, n = 160, z = 0.06) { let run = []; const pad = (P.y[1] - P.y[0]) * 1e-6, end = () => { if (run.length > 1) this.line(run, c, r); run = []; }; for (let i = 0; i <= n; i++) { const x = a + ((b - a) * i) / n, y = f(x); if (Number.isFinite(y) && y >= P.y[0] - pad && y <= P.y[1] + pad) run.push(P(x, y, z)); else end(); } end(); }
  /** The area between f and zero. */
  area(P, f, a, b, c = C.blue, o = 0.35, n = 80) { const t = [], u = []; for (let i = 0; i <= n; i++) { const x = a + ((b - a) * i) / n; t.push(P(x, clamp(f(x), ...P.y), 0.02)); u.push(P(x, clamp(0, ...P.y), 0.02)); } this.strip(t, u, c, o); }
  bar(P, x0, x1, y, c = C.blue, o = 0.75, d = 0.3, from = 0) { const a = P(x0, clamp(from, ...P.y), 0), b = P(x1, clamp(y, ...P.y), 0); return this.block(V((a.x + b.x) / 2, (a.y + b.y) / 2, a.z + d / 2), V(Math.abs(b.x - a.x) * 0.94, Math.max(Math.abs(b.y - a.y), 0.004), d), c, o); }
}
/** The same "random" numbers every time for one seed, so a trial can be shown again. */
export const dice = (seed) => { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const bell = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(TAU * r());
