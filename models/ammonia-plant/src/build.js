// Builds the whole ammonia plant in 3D from one solved design, in metres. The converter shell, catalyst beds, compressor cylinders,
// separator and pipe bores use the calculated sizes. Frames, supports, valves and exchanger shells are drawn to suit them.
// The plant is a kit: every part type has one or more pieces, and each piece knows its fitted place and the direction it comes in from.
// Inside this file lengths are in u, the inner diameter of the converter. y is up and the floor is at 0. With `cut`, the front half of each vessel is left out.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SPLIT } from './physics.js';
import { hardware } from './joints.js';

const { PI, cos, sin, max, min, round, hypot } = Math, TAU = PI * 2, V = THREE.Vector3;
export const FEED = '#3987e5', HOT = '#d95926', NH3 = '#199e70';
const std = (color, metalness, roughness, extra) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
export const MAT = {
  steel: std('#8d959c', 1, 0.36), bright: std('#c9cfd4', 1, 0.2), forged: std('#6f777d', 0.95, 0.42), shell: std('#a9b5b3', 0.4, 0.42), alu: std('#c3c9cc', 0.9, 0.42), dark: std('#2a2f34', 0.75, 0.5), bolt: std('#70777d', 1, 0.35), black: std('#121416', 0.1, 0.65),
  bronze: std('#b08a4c', 1, 0.32), white: std('#e6e6e0', 0, 0.35), concrete: std('#343b3f', 0, 0.95), pad: std('#5d6668', 0, 0.9), catalyst: std('#2f2a28', 0.35, 0.8), mesh: std('#9aa3a8', 1, 0.45), yellow: std('#d9a514', 0.2, 0.5), motor: std('#2f6f5a', 0.4, 0.45),
  feed: std(FEED, 0.25, 0.42), hot: std(HOT, 0.25, 0.42), nh3: std(NH3, 0.25, 0.42), water: std('#7fa9bd', 0.3, 0.45), gas: std('#8b7fd6', 0.25, 0.42), screen: std('#0b1f1a', 0.1, 0.3, { emissive: '#37d99a', emissiveIntensity: 0.35 }), glass: std('#a9d8e8', 0.1, 0.1, { emissive: '#1d5a6b', emissiveIntensity: 0.4 }),
};
MAT.fuel = MAT.nh3; // the torque wrench ring
for (const [k, m] of Object.entries(MAT)) { m.name = k; m.side = THREE.DoubleSide; }
const face = {}; // cut faces are drawn flat and matt, as on a sectioned display model
const cutMat = (m) => (face[m.name] ??= Object.assign(std(m.color.clone().multiplyScalar(m.metalness > 0.3 ? 0.5 : 0.62), 0, 0.85), { name: `${m.name}_cut`, side: THREE.DoubleSide }));

/** Spin closed outlines [r, y] about the vertical axis. Corners stay sharp, curves smooth. */
function revolve(loops, { cut = false, seg = 96 } = {}) {
  const pos = [], nor = [], idx = [], a0 = cut ? PI : 0, a1 = TAU, n = cut ? seg / 2 : seg;
  for (const L of loops) {
    const N = L.length, e = L.map((p, i) => { const q = L[(i + 1) % N], l = hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; });
    let area = 0; L.forEach((p, i) => { const q = L[(i + 1) % N]; area += p[0] * q[1] - q[0] * p[1]; }); const s = (area > 0 ? 1 : -1) * (L === loops[0] ? 1 : -1);
    for (let i = 0; i < N; i++) {
      const p = L[i], q = L[(i + 1) % N], me = e[i], join = (o) => { if (me[0] * o[0] + me[1] * o[1] < 0.8) return me; const x = me[0] + o[0], y = me[1] + o[1], l = hypot(x, y); return [x / l, y / l]; };
      if (p[0] < 1e-9 && q[0] < 1e-9) continue;
      const np = join(e[(i + N - 1) % N]), nq = join(e[(i + 1) % N]), base = pos.length / 3;
      for (let k = 0; k <= n; k++) { const a = a0 + ((a1 - a0) * k) / n, c = cos(a), z = sin(a); pos.push(p[0] * c, p[1], p[0] * z, q[0] * c, q[1], q[0] * z); nor.push(np[0] * c * s, np[1] * s, np[0] * z * s, nq[0] * c * s, nq[1] * s, nq[0] * z * s); }
      for (let k = 0; k < n; k++) { const b = base + k * 2; if (s > 0) idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); else idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    }
  }
  return geo(pos, nor, idx);
}
function geo(pos, nor, idx) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); if (!nor) g.computeVertexNormals(); return g; }
/** The two flat faces left by the cut, in the plane z = 0. */
function caps(loops) {
  const v = loops.map((L) => L.map(([r, y]) => new THREE.Vector2(r, y))), tri = THREE.ShapeUtils.triangulateShape([...v[0]], v.slice(1).map((x) => [...x])), flat = v.flat(), pos = [], nor = [], idx = [];
  for (const s of [1, -1]) { const b = pos.length / 3; for (const p of flat) { pos.push(p.x * s, p.y, 0); nor.push(0, 0, 1); } for (const t of tri) { const [i, j, k] = THREE.ShapeUtils.area(t.map((q) => flat[q])) * s > 0 ? t : [t[0], t[2], t[1]]; idx.push(b + i, b + j, b + k); } }
  return geo(pos, nor, idx);
}
const rect = (r0, r1, y0, y1, c = 0) => (c ? [[r0, y0], [r1 - c, y0], [r1, y0 + c], [r1, y1 - c], [r1 - c, y1], [r0, y1]] : [[r0, y0], [r1, y0], [r1, y1], [r0, y1]]);
const circle = (R, y, a, n = 20) => Array.from({ length: n }, (_, i) => [R + a * cos((i / n) * TAU), y + a * sin((i / n) * TAU)]);
const merge = (list) => mergeGeometries(list.map((g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; }));
const scatter = (g, places) => merge(places.map((m) => g.clone().applyMatrix4(m)));
const M4 = (p, q, s = 1) => new THREE.Matrix4().compose(p, q ?? new THREE.Quaternion(), new V(s, s, s)), UP = new V(0, 1, 0);

const DOWN = new V(0, -1, 0), v3 = (p) => (p.isVector3 ? p : new V(...p)), along = (dir) => new THREE.Quaternion().setFromUnitVectors(UP, v3(dir).clone().normalize());
const cyl = (r0, r1, h, seg = 24) => new THREE.CylinderGeometry(r0, r1, h, seg), box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
/** Bolt of diameter d: washer face, hexagon head and a threaded shank. It goes in along -y; y = 0 is the face it clamps. */
function boltGeo(d, len) {
  const p = [[0, -len], [d * 0.36, -len], [d * 0.44, -len + d * 0.12]], n = 9, thread = min(len * 0.6, d * 1.6);
  for (let i = 0; i < n; i++) { const y = -len + d * 0.12 + (thread * i) / n; p.push([d * 0.5, y + (thread * 0.5) / n], [d * 0.44, y + thread / n]); }
  p.push([d * 0.5, -len + d * 0.2 + thread], [d * 0.5, 0], [d * 0.95, 0], [d * 0.95, d * 0.1], [0, d * 0.1]);
  return merge([new THREE.LatheGeometry(p.map(([q, y]) => new THREE.Vector2(q, y)), 12), cyl(d * 0.8, d * 0.866, d * 0.55, 6).translate(0, d * 0.37, 0)]);
}
const nutGeo = (d) => merge([new THREE.LatheGeometry([[d * 0.5, 0], [d * 0.95, 0], [d * 0.95, d * 0.1], [d * 0.5, d * 0.1]].map((p) => new THREE.Vector2(...p)), 16), new THREE.ExtrudeGeometry((() => { const q = new THREE.Shape(); for (let i = 0; i < 6; i++) q[i ? 'lineTo' : 'moveTo'](cos((i * PI) / 3) * d * 0.866, sin((i * PI) / 3) * d * 0.866); q.holes.push(new THREE.Path().absarc(0, 0, d * 0.5, 0, TAU, true)); return q; })(), { depth: d * 0.7, bevelEnabled: false, curveSegments: 10 }).rotateX(-PI / 2).translate(0, d * 0.1, 0)]);
export const ROTOR = new Set(['crankshaft', 'flywheel', 'conrod', 'crosshead', 'piston', 'pistonRing', 'circShaft', 'circImpeller', 'circNut']);
const X = new V(1, 0, 0), Z = new V(0, 0, 1), LAY = new THREE.Matrix4().makeRotationZ(-PI / 2); // turns "up" into +x and keeps the front in front
const rr = (r0, r1, y0, y1, c) => rect(r0, r1, y0, y1, c);

export function build(r, { cut = false } = {}) {
  const hw = hardware(r), { u } = hw, B = hw.bolts, root = new THREE.Group(), parts = [], byId = {}, pieces = [], k1 = 1 / u, front = (z) => !cut || z <= 1e-6;
  const Ri = 0.5, tw = hw.t * k1, Ro = Ri + tw, Rb = 0.43, bed = r.vessel.hb * k1, ap = (q, lo = 0.045) => max(lo, (q.a + q.t) * k1), pipes = hw.pipes, seg = 72;

  /** One part type. Each form is a shape with the places it is used: p position, dir the way it comes in from, q turn, away its own exploded shift. */
  function kit(id, away, forms, bench = null) {
    const node = new THREE.Group(), part = { id, node, pieces: [], forms: [], bench }; node.userData.part = id; let i = 0;
    for (const { items, at } of forms) {
      const list = items.filter(([g]) => g), box = new THREE.Box3(); if (!list.length) { i += at.length; continue; }
      for (const [g] of list) { g.scale(u, u, u); g.computeBoundingBox(); box.union(g.boundingBox); }
      const form = { meshes: list.map(([g, m]) => { const o = new THREE.InstancedMesh(g, m, at.length); o.frustumCulled = false; node.add(o); return o; }), shown: [], all: [] };
      for (const a of at) {
        const dir = v3(a.dir ?? UP).clone().normalize(), q = a.q ?? (a.turn === false ? new THREE.Quaternion() : along(dir));
        const pc = { id, part, i: i++, form, home: v3(a.p).clone().multiplyScalar(u), quat: q, dir, away: new V(...away).add(v3(a.away ?? [0, 0, 0])).multiplyScalar(u), mid: box.getCenter(new V()), size: box.getSize(new V()).length(), loose: 0, spin: 0, shift: new V(), hidden: false, move: a.move };
        part.pieces.push(pc); pieces.push(pc); form.all.push(pc);
      }
      part.forms.push(form);
    }
    if (part.pieces.length) { root.add(node); parts.push(part); byId[id] = part; }
  }
  /** A part modelled in its place. Its origin moves to its own centre so that it can be handled. */
  function put(items, dir = UP, own, move) {
    const list = items.filter(([g]) => g).map(([g, m]) => [g, m]), b = new THREE.Box3(); for (const [g] of list) { g.computeBoundingBox(); b.union(g.boundingBox); }
    if (!list.length) return { items: [], at: [{ p: [0, 0, 0] }] };
    const c = b.getCenter(new V()); for (const [g] of list) g.translate(-c.x, -c.y, -c.z);
    return { items: list, at: [{ p: c, dir, turn: false, away: own, move }] };
  }
  const add = (id, away, items, dir, bench, move) => kit(id, away, [put(items, dir, null, move)], bench);
  /** Turned shapes. c: where the axis starts, lay: the axis runs along +x instead of up. */
  const place = (g, c, lay) => { if (!g) return g; if (lay) g.applyMatrix4(LAY); return g.translate(...c); };
  const spin = (m, c, lay, ...loops) => [[place(revolve(loops, { cut, seg }), c, lay), m], [cut && place(caps(loops), c, lay), cutMat(m)]];
  const solid = (m, c, lay, ...loops) => [[place(revolve(loops, { seg: 48 }), c, lay), m]]; // never cut open
  /** n places on a circle round an axis through c. */
  const ringAt = (n, R, c, dir, own = 0, off = 0.5) => { const D = v3(dir).clone().normalize(), q = along(D); return Array.from({ length: n }, (_, i) => { const a = ((i + off) / n) * TAU; return { p: new V(cos(a) * R, 0, sin(a) * R).applyQuaternion(q).add(v3(c)), dir: D, away: D.clone().multiplyScalar(own).toArray() }; }).filter((q) => !cut || q.p.z - v3(c).z <= 1e-6 || Math.abs(D.z) > 0.5); };
  const stud = (b, len, at) => ({ items: [[boltGeo(b.d * k1, len), MAT.bolt]], at });
  const tubeG = (pts, a, n = 40, m = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v3), false, 'centripetal'), n, a, m);
  const boxAt = (x, y, z, sx, sy, sz) => box(sx, sy, sz).translate(x, y, z), cylAt = (p, dir, r0, len, n = 20, r1 = r0) => cyl(r1, r0, len, n).applyMatrix4(M4(v3(p).clone().addScaledVector(v3(dir).clone().normalize(), len / 2), along(dir)));
  /** Outline of a domed end: from [R, y] to the axis, s = 1 up or -1 down. e: height over radius. */
  const cap = (R, y, s, e = 0.5, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * (PI / 2); return [R * cos(a), y + s * e * R * sin(a)]; });
  const domed = (R, w, y, s, e) => [...cap(R, y, s, e), ...cap(R - w, y, s, e).reverse()];
  /** A nozzle: short pipe with a flange. Returns its shape; the free end is where a line starts. */
  const nozzle = (p, dir, a, len = 0.16) => { const D = v3(dir).clone().normalize(), e = v3(p).clone().addScaledVector(D, len); return merge([new THREE.CylinderGeometry(a, a, len, 20, 1, true).applyMatrix4(M4(v3(p).clone().addScaledVector(D, len / 2), along(D))), flangeG(e, D.clone().negate(), a)]); };
  const flangeG = (p, D, a) => revolve([rr(a * 0.86, a * 2.05, 0, a * 0.5, a * 0.05)], { seg: 28 }).applyMatrix4(M4(v3(p), along(D)));

  // ---- foundations -------------------------------------------------------------------------
  const FX = [2.9, 0.98, 1.95], BO = [2.9, 0.98, 0], CO = [6.45, 0.98, 0], CH = [6.45, 1.02, 1.95], TK = [6.5, 1.08, 4.3], SE = [8.9, 0, 1.45], FD = [8.9, 0, 3.1], CI = [2.5, 0.98, 4.3], CP = [-4.35, 0, 2.3], FI = [-1.75, 0, 2.3], IC = [[-4.35, 0.62, 0.5], [-4.35, 1.36, 0.5]], ME = [8.9, 0, -0.75];
  const rf = 0.34, h1 = 1.12, h2 = 1.0, rt = 0.5, ht = 1.15, pad = 0.12;
  add('slab', [0, -0.5, 0], [[boxAt(1.3, -0.15, 1.65, 17.6, 0.3, 7.2), MAT.concrete], [merge([[-7.35, 1.65, 0.07, 6.9], [9.95, 1.65, 0.07, 6.9]].map(([x, z, a, b]) => boxAt(x, 0.004, z, a, 0.008, b)).concat([[1.3, -1.8], [1.3, 5.1]].map(([x, z]) => boxAt(x, 0.004, z, 17.3, 0.008, 0.07)))), MAT.yellow]]);
  kit('plinth', [0, -0.25, 0], [[0, 0, 1.75, 1.75], [-4.35, 2.3, 3.1, 1.25], [-6.35, 2.3, 0.85, 0.9], [-4.35, 0.5, 2.2, 0.7], [-1.75, 2.3, 0.8, 0.8], [8.9, 1.45, 1.15, 1.15], [8.9, 3.1, 0.8, 0.8], [2.0, 4.3, 2.7, 0.9], [8.9, -0.75, 0.9, 0.9]].map(([x, z, a, b]) => put([[boxAt(x, pad / 2, z, a, pad, b), MAT.pad]])));
  { const shape = (R, y) => { const s = new THREE.Shape(), w = R * 0.86; s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, y - R * 0.5); s.absarc(0, y, R * 1.002, -PI / 6, -PI + PI / 6, true); s.lineTo(-w, 0); return new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false, curveSegments: 20 }).rotateY(PI / 2).translate(-0.06, 0, 0); }, sad = [], sb = [];
    for (const [c, R, dx] of [[FX, rf, 0.65], [BO, rf + 0.02, 0.65], [CO, rf * 0.94, 0.55], [CH, 0.4, 0.55], [TK, rt, 0.8]]) for (const e of [-1, 1]) { const x = c[0] + e * dx, w = R * 0.86; sad.push(put([[merge([shape(R, c[1]).translate(x, 0, c[2]), boxAt(x, 0.03, c[2], 0.3, 0.06, w * 2.1)]), MAT.dark]])); for (const a of [-1, 1]) for (const b of [-1, 1]) sb.push({ p: [x + a * 0.11, 0.06, c[2] + b * w * 0.85], dir: UP, away: [0, 0.12, 0] }); }
    kit('saddle', [0, -0.05, 0], sad); kit('saddleBolt', [0, -0.05, 0], [stud(B.saddle, 0.12, sb)]); }

  // ---- converter ----------------------------------------------------------------------------
  const yb = 1.05, hx = 0.95, y3 = yb + hx + 0.16, gap = 0.2, hs = SPLIT.map((f) => f * bed), tops = []; { let y = y3; for (const i of [2, 1, 0]) { tops[i] = [y, y + hs[i]]; y += hs[i] + gap; } }
  const yTop = tops[0][1] + 0.3, yT = yTop + 0.12, dC = B.closure.d * k1, Rs = max(Ro * 0.98, Ri + dC * 1.2), Rfl = Rs + dC * 1.45, hf = max(0.24, tw * 2.2), len = yT - yb, up = 0.3 * len, O = [0, 0, 0], ao = ap(pipes.out), ah = ap(pipes.hot), aq = ap(pipes.quench, 0.035);
  add('skirt', [0, -0.1, 0], [...spin(MAT.forged, O, false, [[Ro - 0.03, yb - 0.02], [Ro + 0.012, yb - 0.02], [Ro + 0.06, 0.2], [Ro + 0.2, 0.2], [Ro + 0.2, pad], [Ro, pad], [Ro, 0.2]])]);
  kit('baseBolt', [0, 0.1, 0], [stud(B.base, 0.2, ringAt(12, Ro + 0.135, [0, 0.2, 0], UP))]);
  add('bottomHead', [0, 0.25, 0], [...spin(MAT.forged, O, false, [[Ro, yb], ...cap(Ro, yb, -1).slice(1, -2), [ao * 1.15, yb - Ro * 0.49], [ao * 1.15, yb - Ro * 0.5 - 0.12], [ao * 0.8, yb - Ro * 0.5 - 0.12], [ao * 0.8, yb - Ri * 0.49], ...cap(Ri, yb, -1).slice(0, -2).reverse()])]);
  kit('course', [0, 0.25, 0], [0, 1, 2].map((i) => put(spin(MAT.shell, O, false, rr(Ri, Ro, yb + ((yT - hf - yb) * i) / 3 + 0.004, yb + ((yT - hf - yb) * (i + 1)) / 3)), UP, [0, up * 0.32 * (i + 1), 0])));
  add('shellFlange', [0, 0.25 + up * 1.3, 0], spin(MAT.forged, O, false, rr(Ri, Rfl, yT - hf, yT, 0.02)));
  const qd = new V(1.15, 0, 0.95).normalize(), qy = [tops[0][0] - gap * 0.5, tops[1][0] - gap * 0.5];
  kit('sideNozzle', [0.35, 0.25 + up * 0.6, 0.3], qy.map((y) => put([[nozzle(qd.clone().multiplyScalar(Ro - 0.01).setY(y), qd, aq, 0.17), MAT.forged]], qd)));
  // basket: exchanger at the bottom, three beds above it
  const K = 'basket', b0 = [0, 0.25, 0], lift = up * 1.5, Rh = 0.36, holes = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 6 * (i + 1); j++) { const a = (j / (6 * (i + 1))) * TAU, R = 0.13 + i * 0.085; holes.push([R * cos(a), R * sin(a)]); }
  const bk = (id, y, items, dir, forms) => (forms ? kit(id, [0, 0.25 + lift + y, 0], forms, K) : kit(id, [0, 0.25 + lift + y, 0], [put(items, dir)], K));
  bk('lowSheet', 0, spin(MAT.steel, O, false, rr(ao * 0.9, Rh, yb + 0.02, yb + 0.07, 0.005)));
  bk('hxBaffle', 0.05, null, null, [0, 1, 2, 3].map((i) => put(spin(MAT.alu, O, false, i % 2 ? rr(0.05, Rh * 0.72, yb + 0.2 + i * 0.17, yb + 0.215 + i * 0.17) : rr(Rh * 0.42, Rh * 0.98, yb + 0.2 + i * 0.17, yb + 0.215 + i * 0.17)), UP, [0, i * 0.03, 0])));
  bk('hxTube', 0.3, null, null, [{ items: [[cyl(0.017, 0.017, hx - 0.1, 10), MAT.bright]], at: holes.filter(([, z]) => front(z)).map(([x, z]) => ({ p: [x, yb + 0.02 + hx / 2, z] })) }]);
  bk('highSheet', 0.45, spin(MAT.steel, O, false, rr(0.055, Rh, yb + hx - 0.05, yb + hx, 0.005)));
  bk('hxShroud', 0.45, spin(MAT.steel, O, false, [[Rh + 0.004, yb + 0.22], [Rh + 0.02, yb + 0.22], [Rh + 0.02, yb + hx - 0.02], [Rb + 0.018, yb + hx + 0.06], [Rb + 0.018, y3 - 0.03], [Rb, y3 - 0.03], [Rb, yb + hx + 0.07], [Rh + 0.004, yb + hx - 0.01]]));
  bk('centreTube', 0.6, spin(MAT.bright, O, false, rr(0.036, 0.05, yb + hx - 0.12, yTop - 0.1)));
  bk('grid', 0.55, null, null, tops.map(([y], i) => put([...spin(MAT.steel, O, false, rr(Rb - 0.035, Rb - 0.002, y - 0.04, y - 0.005), rr(Rb - 0.034, Rb - 0.0021, y - 0.039, y - 0.006)).slice(0, 1), [merge([-3, -2, -1, 0, 1, 2, 3].map((j) => { const x = j * 0.11, w = Math.sqrt((Rb - 0.02) ** 2 - x * x), z0 = -w, z1 = cut ? 0 : w; return boxAt(x, y - 0.025, (z0 + z1) / 2, 0.014, 0.035, z1 - z0); })), MAT.steel]], UP, [0, (2 - i) * 0.12, 0])));
  bk('basketWall', 0.6, null, null, tops.map(([y, z], i) => put(spin(MAT.alu, O, false, rr(Rb, Rb + 0.018, y - 0.03 - (i < 2 ? gap * 0.5 : 0), z + (i ? gap * 0.5 - 0.032 : 0.14))), UP, [0, (2 - i) * 0.12, 0])));
  bk('mesh', 0.65, null, null, tops.map(([y], i) => put(spin(MAT.mesh, O, false, rr(0.052, Rb - 0.003, y - 0.004, y + 0.004)), UP, [0, (2 - i) * 0.12, 0])));
  bk('catalyst', 0.7, null, null, tops.map(([y, z], i) => put([...spin(MAT.catalyst, O, false, rr(0.052, Rb - 0.004, y + 0.006, z)), [grains(Rb - 0.03, z, cut), MAT.catalyst]], UP, [0, (2 - i) * 0.12, 0])));
  bk('quenchRing', 0.72, null, null, qy.map((y, i) => put([[merge([new THREE.TorusGeometry(0.27, 0.017, 10, 48, cut ? PI : TAU).rotateX(-PI / 2), cylAt(cut ? [0.27, 0, 0] : qd.clone().multiplyScalar(0.27), cut ? X : qd, 0.017, Rb - 0.27)]).translate(0, y, 0), MAT.feed]], UP, [0, (1 - i) * 0.12 + 0.1, 0])));
  bk('basketLid', 0.95, spin(MAT.steel, O, false, [[0.051, yTop - 0.17], [Rb + 0.018, yTop - 0.17], [Rb + 0.018, yTop - 0.14], [0.12, yTop - 0.1], [0.051, yTop - 0.1]]));
  // closure
  const yl = 0.25 + lift + 1.1, hl = max(0.3, tw * 2.4), ytop = yT + hl;
  add('lidSeal', [0, yl, 0], spin(MAT.bright, O, false, circle(Ri + min(0.03, tw * 0.35), yT, 0.012, 12)));
  const st = ringAt(B.closure.n, Rs, [0, yT, 0], UP, 0);
  kit('stud', [0, yl + 0.1, 0], [{ items: [[threadG(dC, hl + dC * 1.5 + hf * 0.8), MAT.bolt]], at: st.map((q) => ({ ...q, p: q.p.clone().setY(yT + (hl + dC * 1.5 - hf * 0.8) / 2) })) }]);
  add('lid', [0, yl + 0.35, 0], [...spin(MAT.forged, O, false, [[ah * 0.8, yT + 0.005], [Rfl, yT + 0.005], [Rfl, ytop - 0.03], [Rfl - 0.03, ytop], [0.3, ytop], [0.2, ytop + 0.1], [ah * 1.1, ytop + 0.1], [ah * 1.1, ytop + 0.2], [ah * 2.05, ytop + 0.2], [ah * 2.05, ytop + 0.2 + ah * 0.5], [ah * 0.8, ytop + 0.2 + ah * 0.5]])]); // the studs pass through drilled holes, drawn as contact
  kit('studNut', [0, yl + 0.55, 0], [{ items: [[nutGeo(dC), MAT.bolt]], at: st.map((q) => ({ ...q, p: q.p.clone().setY(ytop) })) }]);
  const lances = [0, 1, 2].map((i) => { const a = PI * (1.2 + i * 0.3), R = 0.24, y = tops[i][0] + 0.12; return { a, x: R * cos(a), z: R * sin(a), y }; });
  kit('thermoLance', [0, yl + 0.8, 0], lances.map((q) => put([[merge([cylAt([q.x, q.y, q.z], UP, 0.009, ytop + 0.05 - q.y, 10), cylAt([q.x, ytop, q.z], UP, 0.022, 0.05, 6), cylAt([q.x, ytop + 0.05, q.z], UP, 0.03, 0.09, 16)]), MAT.bright], [cylAt([q.x, ytop + 0.12, q.z], UP, 0.034, 0.03, 16), MAT.black]])));
  const lidN = [0, ytop + 0.2 + ah * 0.5, 0];

  // ---- make-up compressor ---------------------------------------------------------------------
  const pit = 0.85, xs = [-1, 0, 1].map((i) => CP[0] + i * pit), zc = CP[2], yk = 0.56, thr = max(0.09, (hw.stroke / 2) * k1), rod = 0.62, Dm = hw.cyl.map((c) => max(0.1, c.D * k1)), cw = (i) => max(0.03, Dm[i] * 0.16 * (i + 1) ** 0.5), ycy = 1.72, hc = 2 * thr + 0.24, y0c = 1.36, rs = max(0.05, hw.shaft.r * k1), dHd = B.cyl.d * k1, phase = [0, TAU / 3, (2 * TAU) / 3], Rcy = Dm.map((D, i) => D / 2 + cw(i)), Rfc = Rcy.map((q) => q + dHd * 2.1), act = [-2.2, 1.6, 2.4], af = act;
  const slide = (a) => yk + thr * cos(a) + Math.sqrt(rod * rod - (thr * sin(a)) ** 2); // height of the small end
  { const w = pit * 3 + 0.1, d = 0.86, y1 = 0.92; add('crankcase', [af[0], 0.1, af[2]], [[merge([boxAt(CP[0], pad + 0.04, zc, w, 0.08, d), boxAt(CP[0], (pad + y1) / 2, zc - d / 2 + 0.03, w, y1 - pad, 0.06), ...(cut ? [] : [boxAt(CP[0], 0.24, zc + d / 2 - 0.03, w, 0.24, 0.06)]), ...[-1.5, -0.5, 0.5, 1.5].map((i) => { const s = new THREE.Shape(); s.moveTo(-d / 2 + 0.03, pad); s.lineTo(d / 2 - 0.03, pad); s.lineTo(d / 2 - 0.03, 0.36); s.lineTo(rs * 1.7, yk); s.absarc(0, yk, rs * 1.35, 0, -PI, true); s.lineTo(-rs * 1.7, y1 - 0.02); s.lineTo(-d / 2 + 0.03, y1 - 0.02); return new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: false, curveSegments: 16 }).rotateY(PI / 2).translate(CP[0] + i * pit - 0.045, 0, zc); })]), MAT.motor]]); }
  kit('mainBearing', [af[0], 0.25, af[2]], [{ items: [[revolve([rr(rs * 1.02, rs * 1.34, -0.045, 0.045)], { seg: 40 }).applyMatrix4(LAY), MAT.bronze]], at: [-1.5, -0.5, 0.5, 1.5].map((i) => ({ p: [CP[0] + i * pit, yk, zc], turn: false })) }]);
  const spinX = { type: 'spin', c: new V(0, yk, zc).multiplyScalar(u) };
  { const g = [], x0 = CP[0] - 1.5 * pit - 0.42, j = 0.13; for (let i = -1.5; i <= 1.5; i++) g.push(cylAt([CP[0] + i * pit - (i === -1.5 ? 0.46 : pit / 2 - j), yk, zc], X, rs, i === -1.5 ? 0.46 + pit / 2 - j : i === 1.5 ? pit / 2 - j + 0.1 : pit - 2 * j, 24));
    xs.forEach((x, i) => { const a = phase[i], y = yk + thr * cos(a), z = zc + thr * sin(a); g.push(cylAt([x - j, y, z], X, rs * 0.85, 2 * j, 24)); for (const e of [-1, 1]) { const web = new THREE.CylinderGeometry(rs * 1.5, rs * 1.5, 0.05, 24).rotateZ(PI / 2).translate(x + e * (j - 0.02), y, z); g.push(web, box(0.05, thr + rs, rs * 2.4).rotateX(a).translate(x + e * (j - 0.02), (y + yk) / 2, (z + zc) / 2), new THREE.CylinderGeometry(rs * 2.4, rs * 2.4, 0.05, 28, 1, false, 0, PI).rotateZ(PI / 2).rotateX(a + PI).translate(x + e * (j - 0.02), yk, zc)); } });
    void x0; add('crankshaft', [af[0], 0.5, af[2]], [[merge(g), MAT.bright]], UP, null, spinX); }
  const cy = xs.map((x, i) => ({ x, a: phase[i], i })), rodQ = (a) => new THREE.Quaternion().setFromAxisAngle(X, Math.asin((-thr * sin(a)) / rod));
  kit('crosshead', [af[0], 0.85, af[2]], [{ items: [[merge([boxAt(0, 0, 0, 0.17, 0.15, 0.17), cylAt([-0.1, 0, 0], X, 0.035, 0.2, 16)]), MAT.steel]], at: cy.map(({ x, a }) => ({ p: [x, slide(a), zc], turn: false, move: { type: 'slide', a } })) }]);
  kit('conrod', [af[0], 0.65, af[2]], [{ items: [[merge([boxAt(0, -rod / 2, 0, 0.05, rod - 0.12, 0.075), revolve([rr(rs * 0.88, rs * 1.45, -0.05, 0.05)], { seg: 28 }).applyMatrix4(LAY).translate(0, -rod, 0), revolve([rr(0.036, 0.062, -0.045, 0.045)], { seg: 24 }).applyMatrix4(LAY)]), MAT.steel]], at: cy.map(({ x, a }) => ({ p: [x, slide(a), zc], q: rodQ(a), move: { type: 'rod', a } })) }]);
  kit('guide', [af[0], 1.05, af[2]], xs.map((x, i) => put(spin(MAT.motor, [x, 0, zc], false, [[0.15, 0.92], [0.28, 0.92], [0.28, 0.96], [0.2, 0.97], [0.2, y0c - 0.05], [max(0.24, Rfc[i]), y0c - 0.045], [max(0.24, Rfc[i]), y0c - 0.002], [0.035, y0c - 0.002], [0.035, y0c - 0.045], [0.15, y0c - 0.05]]))));
  const yc1 = y0c + hc, side = (i) => [[xs[i], ycy, zc - Rcy[i] + 0.01], [0, 0, -1]];
  kit('cylinder', [af[0], 1.35, af[2]], xs.map((x, i) => put([...spin(MAT.forged, [x, 0, zc], false, [[Dm[i] / 2, y0c], [Rfc[i], y0c], [Rfc[i], y0c + 0.045], [Rcy[i], y0c + 0.05], [Rcy[i], yc1 - 0.05], [Rfc[i], yc1 - 0.045], [Rfc[i], yc1], [Dm[i] / 2, yc1]]), [nozzle(...side(i), ap(pipes.make), 0.1), MAT.forged]])));
  const pt = (a) => slide(a) + (ycy - (yk + rod)); // piston centre
  kit('piston', [af[0], 1.75, af[2]], cy.map(({ x, a, i }) => { const f = put([[merge([cylAt([x, pt(a) - 0.05, zc], UP, Dm[i] / 2 - 0.004, 0.1, 32), cylAt([x, slide(a) + 0.07, zc], UP, 0.03, ycy - yk - rod - 0.07, 16)]), MAT.bright]]); f.at[0].move = { type: 'slide', a }; return f; }));
  kit('pistonRing', [af[0], 1.85, af[2]], cy.flatMap(({ x, a, i }) => [-0.025, 0.025].map((e) => { const f = put([[revolve([rr(Dm[i] / 2 - 0.012, Dm[i] / 2 - 0.0008, pt(a) + e - 0.007, pt(a) + e + 0.007)], { seg: 40 }).translate(x, 0, zc), MAT.black]]); f.at[0].move = { type: 'slide', a }; return f; })));
  kit('cylHead', [af[0], 2.0, af[2]], xs.map((x, i) => put(spin(MAT.forged, [x, 0, zc], false, [[0, yc1 + 0.004], [Rfc[i], yc1 + 0.004], [Rfc[i], yc1 + 0.07], [Rcy[i] * 0.9, yc1 + 0.1], [0, yc1 + 0.1]]))));
  kit('headBolt', [af[0], 2.15, af[2]], [stud(B.cyl, 0.13, xs.flatMap((x, i) => Array.from({ length: B.cyl.n }, (_, j) => { const a = ((j + 0.5) / B.cyl.n) * TAU; return { p: [x + cos(a) * (Rcy[i] + dHd * 1.05), yc1 + 0.07, zc + sin(a) * (Rcy[i] + dHd * 1.05)], dir: UP }; })))]);
  kit('gasValve', [af[0], 1.35, af[2] + 0.5], [{ items: [[merge([cyl(0.05, 0.05, 0.05, 20), cyl(0.075, 0.075, 0.025, 20).translate(0, 0.03, 0), cyl(0.03, 0.03, 0.03, 6).translate(0, 0.055, 0)]), MAT.bronze]], at: xs.flatMap((x, i) => [-1, 1].map((e) => ({ p: [x + e * 0.085, ycy + e * 0.05, zc + Math.sqrt(max(1e-4, Rcy[i] ** 2 - 0.0072)) + 0.02], dir: Z }))) }]);
  const xf = CP[0] - 1.5 * pit - 0.3;
  add('flywheel', [af[0] - 0.5, 0.5, af[2]], [[merge([revolve([rr(0.32, 0.42, -0.06, 0.06, 0.01)], { seg: 64 }), revolve([rr(rs, rs * 1.9, -0.07, 0.07)], { seg: 32 }), ...[0, 1, 2, 3, 4].map((i) => box(0.06, 0.05, 0.3).translate(0, 0, 0.2).rotateY((i / 5) * TAU))]).applyMatrix4(LAY).translate(xf, yk, zc), MAT.dark]], [-1, 0, 0], null, spinX);
  { const xm = -6.42, R = 0.3; add('motor', [af[0] - 0.9, 0.1, af[2]], [[merge([cylAt([xm - 0.32, yk, zc], X, R, 0.64, 40), ...Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * TAU; return box(0.56, 0.05, 0.012).translate(0, R + 0.02, 0).rotateX(a).translate(xm, yk, zc); }), boxAt(xm, 0.19, zc, 0.6, 0.14, 0.62), boxAt(xm, yk + R + 0.1, zc, 0.24, 0.16, 0.24)]), MAT.motor], [cylAt([xm + 0.32, yk, zc], X, rs * 0.9, xf - 0.09 - xm - 0.32, 20), MAT.bright]], [-1, 0, 0]);
    kit('motorBolt', [af[0] - 0.9, 0.3, af[2]], [stud(B.motor, 0.18, [-1, 1].flatMap((a) => [-1, 1].map((b) => ({ p: [xm + a * 0.24, 0.26, zc + b * 0.27], dir: UP }))))]); }

  // ---- gas cooling and filter --------------------------------------------------------------------
  const ric = 0.17, lic = 0.85, am = ap(pipes.make);
  kit('interCooler', [-1.6, 0.4, -1.2], IC.map(([x, y, z], i) => put([...spin(MAT.shell, [x, y, z], true, [[ric - 0.012, -lic], [ric, -lic], [ric, lic], ...cap(ric, lic, 1).slice(1), ...cap(ric - 0.012, lic, 1).reverse()], ), ...spin(MAT.shell, [x, y, z], true, [[ric, -lic], ...cap(ric, -lic, -1).slice(1), ...cap(ric - 0.012, -lic, -1).reverse()]), [merge(Array.from({ length: 7 }, (_, j) => { const a = (j / 6) * TAU, q = j === 6 ? 0 : 0.095; return cylAt([x - lic, y + q * sin(a), z + q * cos(a)], X, 0.016, 2 * lic, 8); })), MAT.bright], [merge([-0.6, 0.6].map((e) => boxAt(x + e, i ? y - ric - 0.2 : (y - ric + pad) / 2, z, 0.08, i ? 0.42 : y - ric - pad + 0.06, 0.26))), MAT.dark]], UP, [0, i * 0.3, 0])));
  { const zb = (i) => zc - Rcy[i] - 0.08, e = [0.75, -0.75], run = (pts) => put([[roundPipe(pts, am * 0.9), MAT.feed]], [0, 0, -1]);
    kit('interPipe', [-1.6, 0.9, -0.9], [
      run([[xs[0], ycy, zb(0)], [xs[0], ycy, 1.25], [xs[0] - 0.1, IC[0][1], 1.25], [xs[0] - 0.1, IC[0][1], IC[0][2] + ric]]),
      run([[IC[0][0] + e[0], IC[0][1], IC[0][2] + ric], [IC[0][0] + e[0], IC[0][1], 1.05], [xs[1] + 0.2, ycy + 0.12, 1.05], [xs[1] + 0.06, ycy + 0.05, zb(1)]]),
      run([[xs[1] - 0.06, ycy - 0.05, zb(1)], [xs[1] - 0.2, ycy - 0.1, 1.45], [xs[1] - 0.5, IC[1][1], 1.3], [IC[1][0] - 0.6, IC[1][1], IC[1][2] + ric]]),
      run([[IC[1][0] + 0.5, IC[1][1], IC[1][2] + ric], [IC[1][0] + 0.5, IC[1][1], 1.2], [xs[2] + 0.05, ycy, 1.2], [xs[2], ycy, zb(2)]]),
      run([[xs[2] + Rcy[2] * 0.7, ycy + 0.1, zc - Rcy[2] * 0.7], [xs[2] + 0.3, ycy + 0.1, 1.75], [FI[0], ycy + 0.1, 1.75], [FI[0], ycy + 0.1, FI[2] - 0.24]].map((q, i) => (i === 3 ? [q[0], ycy + 0.1, FI[2] - 0.2] : q))),
    ]); }
  const rF = 0.2, tF = max(0.02, hw.wallOf(rF)), RF = rF + tF, dF = B.filter.d * k1, Ff = RF + dF * 2.3, y1f = 2.1;
  add('filterShell', [-1.1, 0.2, 0.9], [...spin(MAT.shell, FI, false, [[RF, 0.5], [RF, y1f - 0.09], [Ff, y1f - 0.085], [Ff, y1f], [rF, y1f], [rF, 0.5], ...cap(rF, 0.5, -1).slice(1), ...cap(RF, 0.5, -1).reverse().slice(0, -1)]), [merge([0, 1, 2].map((i) => { const a = (i / 3) * TAU + 0.5; return cylAt([FI[0] + cos(a) * RF * 0.92, pad, FI[2] + sin(a) * RF * 0.92], UP, 0.03, 0.4, 12); })), MAT.dark]]);
  add('filterElement', [-1.1, 0.7, 0.9], [[merge([cylAt([FI[0], 0.55, FI[2]], UP, 0.11, 1.35, 28), ...Array.from({ length: 20 }, (_, i) => box(0.012, 1.3, 0.03).translate(0, 1.22, 0.12).rotateY((i / 20) * TAU).translate(FI[0], 0, FI[2]))]), MAT.white], [cylAt([FI[0], 1.9, FI[2]], UP, 0.13, 0.04, 28), MAT.steel]]);
  add('filterSeal', [-1.1, 0.9, 0.9], spin(MAT.bright, FI, false, circle(rF + tF * 0.5, y1f, 0.008, 10)));
  add('filterLid', [-1.1, 1.05, 0.9], [...spin(MAT.forged, FI, false, [[am * 0.8, y1f + 0.003], [Ff, y1f + 0.003], [Ff, y1f + 0.1], [am * 1.1, y1f + 0.11], [am * 1.1, y1f + 0.2], [am * 2.05, y1f + 0.2], [am * 2.05, y1f + 0.2 + am * 0.5], [am * 0.8, y1f + 0.2 + am * 0.5]])]);
  kit('filterBolt', [-1.1, 1.2, 0.9], [stud(B.filter, 0.19, ringAt(B.filter.n, RF + dF * 1.2, [FI[0], y1f + 0.1, FI[2]], UP))]);

  // ---- shell-and-tube exchangers -------------------------------------------------------------------
  const rx = 0.3; /** Shell along x with a flange at the +x end, a channel head bolted to it, tubes, seal and studs. */
  function exchanger({ c, R, h, w = 0.02, joint, mat = MAT.shell, shellN = [], headN = [], a, away, ids, closed = true, headM = MAT.forged, tubes = 24, bench }) {
    const d = joint.d * k1, xh = h, th = max(0.02, hw.wallOf(rx)), Rk = R + d * 2.35, Rc2 = R + d * 1.2, ff = 0.09, hd = 0.3;
    const n = (list, m) => list.map(([p, dir, b = a]) => [nozzle(v3(p).clone().add(v3(c)), dir, b, 0.14), m]);
    add(ids[0], away, [...spin(mat, c, true, closed ? [[R - w, xh], [Rk, xh], [Rk, xh - ff], [R, xh - ff - 0.005], [R, -h], ...cap(R, -h, -1).slice(1), ...cap(R - w, -h, -1).reverse()] : [[R - w, xh], [Rk, xh], [Rk, xh - ff], [R, xh - ff - 0.005], [R, -h], [R - w, -h]]), ...n(shellN, mat)]);
    const pts = []; for (let y = -0.24; y <= 0.241; y += 0.08) for (let z = -0.24; z <= 0.241; z += 0.08) if (hypot(y, z) < 0.265 && front(z) && Math.abs(y) > 0.02) pts.push([y, z]);
    add(ids[2], [away[0] + 0.9, away[1], away[2]], spin(MAT.bright, c, true, circle(R * 0.98, xh + 0.055, 0.009, 10)), X);
    add(ids[3], [away[0] + 1.15, away[1], away[2]], [...spin(headM, c, true, [[rx, xh + 0.06], [Rk, xh + 0.06], [Rk, xh + 0.06 + ff], [rx + th, xh + 0.065 + ff], [rx + th, xh + hd], ...cap(rx + th, xh + hd, 1, 0.45).slice(1), ...cap(rx, xh + hd, 1, 0.45).reverse()]), ...n(headN, headM)], X);
    kit(ids[4], [away[0] + 1.4, away[1], away[2]], [stud(joint, ff * 2 + 0.09, ringAt(joint.n, Rc2, [c[0] + xh + 0.06 + ff, c[1], c[2]], X))]);
    return { pts, tubes, xh, hd, th, end: c[0] + xh + hd + (rx + th) * 0.45, Rk, sheet: (R0) => spin(MAT.steel, c, true, rr(0.0, R0, xh + 0.002, xh + 0.05)) };
  }
  const uTube = (c, h, [y, z], xh) => { const s = Math.sign(y), a = Math.abs(y), x0 = c[0] - h + 0.28; void s; return [[c[0] + xh + 0.02, c[1] + a, c[2] + z], [c[0], c[1] + a, c[2] + z], [x0, c[1] + a, c[2] + z], [x0 - a * 0.8, c[1] + a * 0.6, c[2] + z], [x0 - a, c[1], c[2] + z], [x0 - a * 0.8, c[1] - a * 0.6, c[2] + z], [x0, c[1] - a, c[2] + z], [c[0], c[1] - a, c[2] + z], [c[0] + xh + 0.02, c[1] - a, c[2] + z]]; };
  const uKit = (id, away, c, h, e, m, bench) => kit(id, away, e.pts.filter(([y]) => y > 0).map((q) => put([[tubeG(uTube(c, h, q, e.xh), 0.014, 60, 8), m]], X)), bench);
  // feed exchanger
  const af2 = ap(pipes.feed), aw = ap(pipes.warm), ac = ap(pipes.cool), hz = hw.rx * k1, e1 = [0.4, 0.5, 1.3]; void hz;
  const tz = hw.wallOf(rf - 0.02), F1 = exchanger({ c: FX, R: rf, h: h1, w: max(0.022, tz), joint: B.fx, a: af2, shellN: [[[0.7, rf - 0.01, 0], [0, 1, 0]], [[-0.8, rf - 0.01, 0], [0, 1, 0], ah]], headN: [[[h1 + 0.28, rx + max(0.02, hw.wallOf(rx)) - 0.01, 0], [0, 1, 0], aw], [[h1 + 0.28, 0, rx + max(0.02, hw.wallOf(rx)) - 0.01], [0, 0, 1], ac]], away: e1, ids: ['fxShell', null, 'fxSeal', 'fxHead', 'fxBolt'] });
  const eb = [e1[0] + 0.7, e1[1], e1[2]]; add('fxSheet', eb, F1.sheet(rf), X, 'bundle');
  kit('fxBaffle', eb, [0, 1, 2, 3, 4].map((i) => { const x = FX[0] + 0.75 - i * 0.36, s = new THREE.Shape(), R = 0.29, a = 0.35 * (i % 2 ? -1 : 1); if (a > 0) s.absarc(0, 0, R, -PI / 2 - 1.95, -PI / 2 + 1.95, false); else s.absarc(0, 0, R, PI / 2 - 1.95, PI / 2 + 1.95, false); return put([[new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: false, curveSegments: 28 }).rotateY(PI / 2).translate(x, FX[1], FX[2]), MAT.alu]], [-1, 0, 0]); }), 'bundle');
  uKit('fxTube', eb, FX, h1, F1, MAT.bright, 'bundle');
  // boiler: straight tubes with hot gas inside and boiling water outside
  const e2 = [0.4, 0.55, -0.9], F2 = exchanger({ c: BO, R: rf + 0.02, h: h1, joint: B.boiler, a: aw, closed: false, headN: [[[h1 + 0.3 + (rx + hw.wallOf(rx)) * 0.43, 0, 0], X, aw]], away: e2, ids: ['boilerShell', null, 'boilerSeal', 'boilerHead', 'boilerBolt'], headM: MAT.forged });
  kit('boilerTube', [e2[0] + 0.5, e2[1], e2[2]], [{ items: [[cyl(0.016, 0.016, 2 * h1, 10).applyMatrix4(LAY), MAT.bright]], at: F2.pts.map(([y, z]) => ({ p: [BO[0] + 0.02, BO[1] + y, BO[2] + z], dir: X, turn: false })) }]);
  const xL = BO[0] - h1; kit('boilerSheet', [e2[0] - 0.2, e2[1], e2[2]], [put(F2.sheet(rf + 0.02), X, [0.8, 0, 0]), put([...spin(MAT.forged, BO, true, [[rx, -h1 - 0.05], [rf + 0.02, -h1], [rf + 0.02, -h1 - 0.12], ...cap(rf + 0.02, -h1 - 0.12, -1).slice(1, -2), [ao * 1.1, -h1 - 0.3], [ao * 0.8, -h1 - 0.3], ...cap(rx, -h1 - 0.12, -1).slice(0, -3).reverse()]), ...spin(MAT.steel, BO, true, rr(0, rx, -h1 - 0.05, -h1 - 0.005)), [nozzle([xL - 0.27, BO[1], BO[2]], [-1, 0, 0], ao, 0.1), MAT.forged]], [-1, 0, 0], [-0.4, 0, 0])]);
  const YD = 2.35, xd = [BO[0] - 0.55, BO[0], BO[0] + 0.55], drumR = 0.27, dl = 0.95;
  const legs = (list, a, m, z) => list.map((x) => put([[tubeG([[x, BO[1] + (rf + 0.02) * (z ? 0.55 : 0.98), BO[2] + z * 0.3], [x, 1.55, BO[2] + z], [x, YD - 0.45, BO[2] + z], [x, YD - drumR * 0.93, BO[2] + z * 0.25]], a, 40, 14), m]], UP));
  kit('downcomer', [e2[0], e2[1] + 0.45, e2[2]], legs([BO[0] - 0.8, BO[0] + 0.75], 0.045, MAT.water, -0.3)); kit('riser', [e2[0], e2[1] + 0.45, e2[2]], legs(xd, 0.05, MAT.water, 0));
  add('steamDrum', [e2[0], e2[1] + 0.95, e2[2]], [...spin(MAT.shell, [BO[0], YD, BO[2]], true, [[drumR - 0.02, -dl], [drumR, -dl], [drumR, dl], ...cap(drumR, dl, 1).slice(1), ...cap(drumR - 0.02, dl, 1).reverse()]), ...spin(MAT.shell, [BO[0], YD, BO[2]], true, [[drumR, -dl], ...cap(drumR, -dl, -1).slice(1), ...cap(drumR - 0.02, -dl, -1).reverse()]), [nozzle([BO[0] - 0.55, YD + drumR - 0.01, BO[2]], UP, 0.05, 0.12), MAT.shell], [merge([-0.75, 0.75].map((e) => boxAt(BO[0] + e, (YD - drumR + BO[1] + rf) / 2 - 0.02, BO[2] - 0.17, 0.08, YD - drumR - BO[1] - rf + 0.14, 0.06))), MAT.dark], ...(cut ? [[boxAt(BO[0], YD - drumR * 0.35, BO[2] - 0.13, 2 * dl, 0.01, 0.24), MAT.glass]] : [])]);
  add('gaugeGlass', [e2[0], e2[1] + 1.05, e2[2] + 0.4], [[cylAt([BO[0] + 0.4, YD - 0.17, BO[2] + drumR + 0.07], UP, 0.014, 0.34, 12), MAT.glass], [merge([-0.18, 0.18].map((e) => cylAt([BO[0] + 0.4, YD + e, BO[2] + 0.17], Z, 0.018, drumR + 0.09 - 0.17, 12))), MAT.bright]], Z);
  add('safetyValve', [e2[0], e2[1] + 1.3, e2[2]], [[merge([cylAt([BO[0] + 0.4, YD + drumR - 0.01, BO[2]], UP, 0.035, 0.14), cylAt([BO[0] + 0.4, YD + drumR + 0.12, BO[2]], UP, 0.06, 0.06, 20), cylAt([BO[0] + 0.4, YD + drumR + 0.18, BO[2]], UP, 0.045, 0.2, 20), cylAt([BO[0] + 0.4, YD + drumR + 0.15, BO[2]], [0, 0, -1], 0.04, 0.16), cylAt([BO[0] + 0.4, YD + drumR + 0.38, BO[2]], UP, 0.02, 0.05, 6)]), MAT.bronze]]);
  // water cooler and chiller
  const ag = ap(pipes.gas), al = ap(pipes.liquid, 0.032), Rw = rf * 0.94, thk = max(0.02, hw.wallOf(rx)), e3 = [2.0, 0.55, -0.9], e4 = [2.0, 0.5, 1.3];
  const F3 = exchanger({ c: CO, R: Rw, h: h2, w: 0.014, joint: B.cooler, a: ac, shellN: [[[0.6, Rw - 0.01, 0], UP, 0.07], [[-0.75, Rw - 0.01, 0], UP, 0.07]], headN: [[[h2 + 0.28, rx + thk - 0.01, 0], UP], [[h2 + 0.28, 0, rx + thk - 0.01], Z]], away: e3, ids: ['coolShell', null, 'coolSeal', 'coolHead', 'coolBolt'] });
  uKit('coolTube', [e3[0] + 0.7, e3[1], e3[2]], CO, h2, F3, MAT.bright);
  const F4 = exchanger({ c: CH, R: 0.4, h: h2, w: 0.014, joint: B.cooler, a: ac, shellN: [[[0.55, 0.39, 0], UP, 0.08], [[-0.75, 0.39, 0], UP, 0.05]], headN: [[[h2 + 0.28, rx + thk - 0.01, 0], UP], [[h2 + 0.28, 0, rx + thk - 0.01], Z]], away: e4, ids: ['chillShell', null, 'chillSeal', 'chillHead', 'chillBolt'] });
  uKit('chillTube', [e4[0] + 0.7, e4[1], e4[2]], CH, h2, F4, MAT.bright);
  // each bundle carries its own tube plate
  for (const [id, F, R] of [['coolTube', F3, Rw], ['chillTube', F4, 0.4]]) { const p = byId[id].pieces[0], g = F.sheet(R).filter(([q]) => q); for (const [q, m] of g) { q.scale(u, u, u).translate(-p.home.x, -p.home.y, -p.home.z); const o = new THREE.InstancedMesh(q, m, 1); o.frustumCulled = false; p.form.meshes.push(o); byId[id].node.add(o); } }
  const stub = (x, y, z, a, m, hgt) => put([[merge([flangeG([x, y, z], UP, a), roundPipe([[x, y, z], [x, y + hgt, z], [x, y + hgt, -1.45], [x, 0.02, -1.45]], a)]), m]]);
  kit('waterPipe', [e3[0], e3[1] + 0.6, e3[2]], [stub(CO[0] + 0.6, CO[1] + Rw + 0.13, CO[2], 0.07, MAT.water, 0.35), stub(CO[0] - 0.75, CO[1] + Rw + 0.13, CO[2], 0.07, MAT.water, 0.35)]);
  kit('coldPipe', [e4[0], e4[1] + 0.75, e4[2]], [[0.55, 0.08, 0.5, 0.42], [-0.75, 0.05, 0.5, 0.42]].map(([x, a, hgt]) => put([[merge([flangeG([CH[0] + x, CH[1] + 0.53, CH[2]], UP, a), roundPipe([[CH[0] + x, CH[1] + 0.53, CH[2]], [CH[0] + x, CH[1] + 0.53 + hgt, CH[2]], [CH[0] + x, CH[1] + 0.53 + hgt, 1.0], [CH[0] + x, 0.02, 1.0]], a)]), MAT.water]])));

  // ---- separator and tank ------------------------------------------------------------------------------
  const Rsi = min(0.42, max(0.24, (r.sep.D / 2) * k1)), ts = max(0.022, hw.wallOf(Rsi)), Rso = Rsi + ts, dS = B.sep.d * k1, sy0 = 0.95, sy1 = 3.0, Rsf = Rso + dS * 2.3, e5 = [3.1, 0.3, 0.6];
  add('sepSkirt', [e5[0], 0.05, e5[2]], spin(MAT.dark, SE, false, [[Rso - 0.02, 0.95], [Rso + 0.006, 0.95], [Rso + 0.03, pad + 0.05], [Rso + 0.12, pad + 0.05], [Rso + 0.12, pad], [Rso - 0.02, pad]]));
  add('sepShell', [e5[0], 0.4, e5[2]], [...spin(MAT.shell, SE, false, [[Rso, sy0], [Rso, sy1 - 0.1], [Rsf, sy1 - 0.095], [Rsf, sy1], [Rsi, sy1], [Rsi, sy0], ...cap(Rsi, sy0, -1).slice(1, -2), [al * 0.8, sy0 - Rsi * 0.48], [al * 0.8, sy0 - Rso * 0.5 - 0.06], [al * 1.1, sy0 - Rso * 0.5 - 0.06], ...cap(Rso, sy0, -1).slice(1, -2).reverse()]), [nozzle([SE[0] - Rso + 0.01, 1.95, SE[2]], [-1, 0, 0], ac, 0.16), MAT.shell], ...(cut ? [[place(caps([[[0, sy0 - Rsi * 0.48], ...cap(Rsi, sy0, -1).slice(0, -1).reverse().slice(1), [Rsi - 0.001, 1.35], [0, 1.35]]]).translate(0, 0, -0.002), SE), MAT.nh3]] : [])]);
  add('cyclone', [e5[0], 1.0, e5[2]], [...spin(MAT.steel, SE, false, [[Rsi * 0.55, 1.6], [Rsi * 0.6, 1.6], [Rsi * 0.6, 2.25], [Rsi - 0.004, 2.28], [Rsi - 0.004, 2.3], [Rsi * 0.55, 2.3]]), [merge(Array.from({ length: 8 }, (_, i) => box(0.012, 0.3, Rsi * 0.34).rotateY(0.5).translate(0, 1.95, Rsi * 0.78).rotateY((i / 8) * TAU).translate(...SE)).filter((g) => { g.computeBoundingBox(); return front(g.boundingBox.getCenter(new V()).z - SE[2] - 0.02); })), MAT.bright]]);
  add('demister', [e5[0], 1.35, e5[2]], [...spin(MAT.mesh, SE, false, rr(0, Rsi - 0.006, 2.55, 2.72)), [merge([-2, -1, 0, 1, 2].map((i) => { const x = i * Rsi * 0.35, w = Math.sqrt(Rsi * Rsi * 0.94 - x * x), z1 = cut ? 0 : w; return boxAt(SE[0] + x, 2.735, SE[2] + (z1 - w) / 2, 0.015, 0.025, z1 + w); })), MAT.steel]]);
  add('sepSeal', [e5[0], 1.6, e5[2]], spin(MAT.bright, SE, false, circle(Rsi + ts * 0.5, sy1, 0.009, 10)));
  add('sepLid', [e5[0], 1.8, e5[2]], spin(MAT.forged, SE, false, [[ag * 0.8, sy1 + 0.004], [Rsf, sy1 + 0.004], [Rsf, sy1 + 0.14], [Rso * 0.7, sy1 + 0.17], [ag * 1.1, sy1 + 0.19], [ag * 1.1, sy1 + 0.3], [ag * 2.05, sy1 + 0.3], [ag * 2.05, sy1 + 0.3 + ag * 0.5], [ag * 0.8, sy1 + 0.3 + ag * 0.5]]));
  kit('sepBolt', [e5[0], 2.05, e5[2]], [stud(B.sep, 0.24, ringAt(B.sep.n, Rso + dS * 1.2, [SE[0], sy1 + 0.14, SE[2]], UP))]);
  { const x = SE[0] + Rso * 0.72, z = SE[2] + Rso * 0.72, D = new V(1, 0, 1).normalize(); add('levelGauge', [e5[0] + 0.5, 0.5, e5[2] + 0.5], [[cylAt([x + 0.09, 1.0, z + 0.09], UP, 0.025, 0.75, 14), MAT.glass], [merge([1.06, 1.68].map((y) => cylAt([x - 0.02, y, z - 0.02], D, 0.018, 0.17, 10))), MAT.bright]], D); }
  const RD = 0.26; add('flashDrum', [e5[0], 0.3, e5[2] + 0.8], [...spin(MAT.shell, FD, false, [[RD, 0.75], [RD, 1.75], ...cap(RD, 1.75, 1).slice(1), ...cap(RD - 0.016, 1.75, 1).reverse(), [RD - 0.016, 0.75]]), ...spin(MAT.shell, FD, false, [[RD, 0.75], ...cap(RD, 0.75, -1).slice(1), ...cap(RD - 0.016, 0.75, -1).reverse()]), [merge([nozzle([FD[0], 1.3, FD[2] - RD + 0.01], [0, 0, -1], al, 0.12), nozzle([FD[0], 0.63, FD[2]], [0, -1, 0], al, 0.14), nozzle([FD[0], 1.87, FD[2]], UP, 0.035, 0.12)]), MAT.shell], [merge([0, 1, 2].map((i) => { const a = (i / 3) * TAU + 0.5; return cylAt([FD[0] + cos(a) * RD * 0.92, pad, FD[2] + sin(a) * RD * 0.92], UP, 0.028, 0.68, 12); })), MAT.dark]]);
  add('tank', [2.0, 0.4, 2.5], [...spin(MAT.white, TK, true, [[rt, -ht], [rt, ht], ...cap(rt, ht, 1).slice(1), ...cap(rt - 0.02, ht, 1).reverse(), [rt - 0.02, -ht], ...cap(rt - 0.02, -ht, -1).slice(1), ...cap(rt, -ht, -1).reverse().slice(0, -1)].filter((q, i, a) => i === 0 || hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 1e-6)), [nozzle([TK[0] + 0.85, TK[1] + rt - 0.01, TK[2]], UP, al, 0.12), MAT.white], ...(cut ? [[boxAt(TK[0], TK[1] - 0.05, TK[2] - 0.24, 2 * ht, 0.006, 0.46), MAT.nh3]] : [])]);
  add('manway', [2.0, 1.1, 2.5], [[merge([cylAt([TK[0] - 0.2, TK[1] + rt - 0.02, TK[2]], UP, 0.17, 0.12, 32), cylAt([TK[0] - 0.2, TK[1] + rt + 0.1, TK[2]], UP, 0.22, 0.035, 32), ...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU; return cylAt([TK[0] - 0.2 + cos(a) * 0.195, TK[1] + rt + 0.135, TK[2] + sin(a) * 0.195], UP, 0.014, 0.02, 6); }), tubeG([[TK[0] - 0.28, TK[1] + rt + 0.13, TK[2]], [TK[0] - 0.24, TK[1] + rt + 0.19, TK[2]], [TK[0] - 0.16, TK[1] + rt + 0.19, TK[2]], [TK[0] - 0.12, TK[1] + rt + 0.13, TK[2]]], 0.01, 20, 8)]), MAT.steel]]);

  // ---- circulator: a barrel with one impeller, driven by a motor -------------------------------------------
  const rb = 0.26, tb = max(0.03, hw.wallOf(rb)), Rbo = rb + tb, dK = B.circ.d * k1, Rbf = Rbo + dK * 2.3, xb = 0.36, e6 = [-0.4, 0.3, 2.4], D1 = rb * 0.72, cx = { type: 'spin', c: new V(0, CI[1], CI[2]).multiplyScalar(u), k: 5 };
  add('circBody', e6, [...spin(MAT.forged, CI, true, [[0.07, -xb], [Rbo, -xb], [Rbo, xb - 0.1], [Rbf, xb - 0.095], [Rbf, xb], [rb, xb], [rb, -xb + 0.12], [0.07, -xb + 0.12]]), [merge([nozzle([CI[0] - 0.12, CI[1] + Rbo - 0.02, CI[2]], UP, af2, 0.14), nozzle([CI[0] + 0.16, CI[1] + Rbo - 0.02, CI[2]], UP, ag, 0.14)].slice(0, 2)), MAT.forged], [merge([-0.24, 0.14].map((e) => boxAt(CI[0] + e, (CI[1] - Rbo + pad) / 2 + 0.02, CI[2], 0.1, CI[1] - Rbo - pad + 0.08, 0.5))), MAT.dark]]);
  kit('circBearing', [e6[0] - 0.3, e6[1], e6[2]], [{ items: [[revolve([rr(0.041, 0.069, -0.025, 0.025)], { seg: 32 }).applyMatrix4(LAY), MAT.bronze]], at: [-xb + 0.03, -xb + 0.09].map((x) => ({ p: [CI[0] + x, CI[1], CI[2]], dir: X, turn: false })) }]);
  add('circShaft', [e6[0] + 0.5, e6[1], e6[2]], [[merge([cylAt([CI[0] - xb - 0.2, CI[1], CI[2]], X, 0.04, xb + 0.42, 24), cylAt([CI[0] + 0.1, CI[1], CI[2]], X, 0.028, 0.12, 24)]), MAT.bright]], X, null, cx);
  add('circDiffuser', [e6[0] + 0.7, e6[1], e6[2]], [...spin(MAT.steel, CI, true, rr(D1 + 0.012, rb - 0.003, -0.02, 0.0), rr(D1 + 0.0121, rb - 0.0031, -0.0199, -0.0001)).slice(0, 1), [merge(Array.from({ length: 14 }, (_, i) => box(0.075, 0.055, 0.008).rotateY(0).translate(0.02, D1 + 0.04, 0).rotateX((i / 14) * TAU).translate(...CI))), MAT.steel]], X);
  add('circImpeller', [e6[0] + 0.95, e6[1], e6[2]], [[merge([revolve([[[0.041, -0.03], [D1, -0.03], [D1, -0.018], [0.1, 0.0], [0.065, 0.1], [0.041, 0.1]]], { seg: 48 }).applyMatrix4(LAY), ...Array.from({ length: 12 }, (_, i) => box(0.06, D1 * 0.66, 0.007).rotateX(0.5).translate(0.012, D1 * 0.64, 0).rotateX((i / 12) * TAU))]).translate(...CI), MAT.alu]], X, null, cx);
  add('circNut', [e6[0] + 1.1, e6[1], e6[2]], [[merge([cylAt([CI[0] + 0.1, CI[1], CI[2]], X, 0.055, 0.04, 6), cylAt([CI[0] + 0.14, CI[1], CI[2]], X, 0.05, 0.07, 24, 0.012)]), MAT.bright]], X, null, cx);
  add('circSeal', [e6[0] + 1.25, e6[1], e6[2]], spin(MAT.bright, CI, true, circle(rb + tb * 0.5, xb, 0.009, 10)), X);
  add('circCover', [e6[0] + 1.4, e6[1], e6[2]], spin(MAT.forged, CI, true, [[0, xb + 0.004], [Rbf, xb + 0.004], [Rbf, xb + 0.12], [Rbo * 0.7, xb + 0.15], [0, xb + 0.15]]), X);
  kit('circBolt', [e6[0] + 1.65, e6[1], e6[2]], [stud(B.circ, 0.22, ringAt(B.circ.n, Rbo + dK * 1.2, [CI[0] + xb + 0.12, CI[1], CI[2]], X))]);
  { const xm = CI[0] - 1.1, R = 0.24, y = CI[1]; add('circMotor', [e6[0] - 0.7, e6[1], e6[2]], [[merge([cylAt([xm - 0.34, y, CI[2]], X, R, 0.68, 40), ...Array.from({ length: 20 }, (_, i) => box(0.6, 0.04, 0.01).translate(0, R + 0.016, 0).rotateX((i / 20) * TAU).translate(xm, y, CI[2])), boxAt(xm, (y - R + pad) / 2, CI[2], 0.56, y - R - pad + 0.06, 0.36), boxAt(xm, pad + 0.02, CI[2], 0.62, 0.04, 0.56)]), MAT.motor], [merge([cylAt([xm + 0.34, y, CI[2]], X, 0.035, 0.24, 20), cylAt([xm + 0.44, y, CI[2]], X, 0.085, 0.1, 28)]), MAT.bright]], [-1, 0, 0]);
    kit('circMotorBolt', [e6[0] - 0.7, e6[1] + 0.15, e6[2]], [stud(B.circMotor, 0.12, [-1, 1].flatMap((a) => [-1, 1].map((b) => ({ p: [xm + a * 0.25, pad + 0.04, CI[2] + b * 0.23], dir: UP }))))]); }

  // ---- pipes ---------------------------------------------------------------------------------------------------
  const nx = h1 + 0.28, wall = rx + thk - 0.01 + 0.14, seals = [], lb = [], L = {}, bd = B.line.d * k1, yr = ytop + 0.62, xr = 1.15, zr = 0.95;
  const runs = { // outer radius, colour, exploded shift, way in, corner points, flanges at the two ends
    makeupLine: [am, MAT.feed, [-0.4, 1.5, 1.0], UP, [[FI[0], y1f + 0.2 + am * 0.5, FI[2]], [FI[0], 2.75, FI[2]], [FI[0], 2.75, 3.6], [CI[0] - 0.12, 2.75, 3.6], [CI[0] - 0.12, 2.0 + af2 * 0.8, 3.6]], [1, 0]],
    recycleLine: [af2, MAT.feed, [0.2, 1.2, 1.9], UP, [[CI[0] - 0.12, CI[1] + Rbo + 0.12, CI[2]], [CI[0] - 0.12, 2.0, CI[2]], [CI[0] - 0.12, 2.0, 3.05], [FX[0] + 0.7, 2.0, 3.05], [FX[0] + 0.7, 2.0, FX[2]], [FX[0] + 0.7, FX[1] + rf + 0.13, FX[2]]], [1, 1]],
    feedLine: [ah, MAT.feed, [0.55, 1.7, 0.8], UP, [[FX[0] - 0.8, FX[1] + rf + 0.13, FX[2]], [FX[0] - 0.8, 1.85, FX[2]], [xr, 1.85, FX[2]], [xr, 1.85, zr], [xr, yr, zr], [0, yr, zr], [0, yr, 0], lidN], [1, 1]],
    hotLine: [ao, MAT.hot, [0.1, -0.05, 0.4], [0, 0, 1], [[0, yb - Ro * 0.5 - 0.12, 0], [0, 0.3, 0], [1.05, 0.3, 0], [1.05, BO[1], 0], [xL - 0.37, BO[1], 0]], [1, 1]],
    warmLine: [aw, MAT.hot, [1.4, 1.0, 0.4], UP, [[BO[0] + h1 + 0.3 + (rx + thk) * 0.43 + 0.14, BO[1], 0], [4.92, BO[1], 0], [4.92, 1.85, 0], [4.92, 1.85, FX[2]], [FX[0] + nx, 1.85, FX[2]], [FX[0] + nx, FX[1] + wall, FX[2]]], [1, 1]],
    coolLine: [ac, MAT.hot, [1.8, 1.4, 0.9], UP, [[FX[0] + nx, FX[1], FX[2] + wall], [FX[0] + nx, FX[1], 2.85], [5.0, FX[1], 2.85], [5.0, 2.2, 2.85], [5.0, 2.2, 0.95], [CO[0] + h2 + 0.28, 2.2, 0.95], [CO[0] + h2 + 0.28, 2.2, 0], [CO[0] + h2 + 0.28, CO[1] + wall, 0]], [1, 1]],
    chillLine: [ac, MAT.nh3, [2.6, 0.9, 0.3], UP, [[CO[0] + h2 + 0.28, CO[1], wall], [CO[0] + h2 + 0.28, CO[1], 0.95], [CO[0] + h2 + 0.28, 1.8, 0.95], [CO[0] + h2 + 0.28, 1.8, CH[2]], [CO[0] + h2 + 0.28, CH[1] + wall, CH[2]]], [1, 1]],
    mixLine: [ac, MAT.nh3, [2.7, 0.7, 1.4], Z, [[CH[0] + h2 + 0.28, CH[1], CH[2] + wall], [CH[0] + h2 + 0.28, CH[1], 2.95], [8.15, CH[1], 2.95], [8.15, 1.95, 2.95], [8.15, 1.95, SE[2]], [SE[0] - Rso - 0.15, 1.95, SE[2]]], [1, 1]],
    gasLine: [ag, MAT.gas, [1.4, 2.4, 1.6], UP, [[SE[0], sy1 + 0.3 + ag * 0.5, SE[2]], [SE[0], 3.75, SE[2]], [SE[0], 3.75, 3.35], [CI[0] + 0.16, 3.75, 3.35], [CI[0] + 0.16, 3.75, CI[2]], [CI[0] + 0.16, CI[1] + Rbo + 0.12, CI[2]]], [1, 1]],
    liquidLine: [al, MAT.nh3, [3.1, 0.1, 1.1], Z, [[SE[0], sy0 - Rso * 0.5 - 0.06, SE[2]], [SE[0], 0.34, SE[2]], [SE[0], 0.34, 2.45], [SE[0], 1.3, 2.45], [FD[0], 1.3, FD[2] - RD - 0.11]], [0, 1]],
    productLine: [al, MAT.nh3, [2.9, 0.6, 2.1], Z, [[FD[0], 0.49, FD[2]], [FD[0], 0.28, FD[2]], [FD[0], 0.28, TK[2]], [FD[0], 2.0, TK[2]], [TK[0] + 0.85, 2.0, TK[2]], [TK[0] + 0.85, TK[1] + rt + 0.11, TK[2]]], [1, 1]],
    purgeLine: [0.034, MAT.gas, [3.3, 1.8, -0.2], UP, [[SE[0], 3.75 + ag * 0.3, SE[2]], [SE[0], 4.05, SE[2]], [SE[0], 4.05, ME[2]], [SE[0], 1.98, ME[2]]], [0, 1]],
  };
  const ends = (id, k) => { const q = runs[id][4]; return k ? [q.at(-1), q.at(-2)] : [q[0], q[1]]; }, qp = qy.map((y) => { const a = qd.clone().multiplyScalar(Ro + 0.16).setY(y), b = new V(xr, y, zr); return [a, b.clone().addScaledVector(qd, -ah * 0.7)]; });
  { const at = [4.95, 7.6].map((x) => put([[merge([boxAt(x, 1.8, 3.35, 0.1, 3.6, 0.1), boxAt(x, 3.62, 3.35, 0.12, 0.08, 0.7), boxAt(x, 0.03, 3.35, 0.34, 0.06, 0.34), boxAt(x, 3.38, 3.2, 0.06, 0.5, 0.05).applyMatrix4(new THREE.Matrix4())]), MAT.yellow]])); kit('rack', [1.4, 0.2, 1.6], at); }
  for (const [id, [a, m, away, dir, pts, fl]] of Object.entries(runs)) {
    const g = [roundPipe(pts, a)]; fl.forEach((on, k) => { if (!on) return; const [p, q] = ends(id, k).map(v3), D = q.clone().sub(p).normalize(); g.push(flangeG(p, D, a)); seals.push({ p: p.clone(), D, a, away, id }); for (let i = 0; i < B.line.n; i++) { const w = ((i + 0.5) / B.line.n) * TAU; lb.push({ p: new V(cos(w) * a * 1.62, 0, sin(w) * a * 1.62).applyQuaternion(along(D)).add(p).addScaledVector(D, a * 0.5), dir: D.clone(), away: new V(...away).add(D.clone().multiplyScalar(0.12)).toArray() }); } });
    L[id] = pts; add(id, away, [[merge(g), m]], dir);
  }
  const lineDs = [...new Set(seals.map((s) => s.a))]; kit('lineSeal', [0, 0, 0], lineDs.map((a) => ({ items: [[new THREE.TorusGeometry(a * 1.15, a * 0.07, 8, 28).rotateX(PI / 2), MAT.bright]], at: seals.filter((s) => s.a === a).map((s) => ({ p: s.p, dir: s.D, away: new V(...s.away).multiplyScalar(0.8).toArray() })) })));
  kit('lineBolt', [0, 0, 0], [stud({ d: min(B.line.d, 0.028 * u) }, 0.05, lb)]);
  kit('quenchLine', [0.5, 1.5, 0.6], qp.map(([a, b]) => put([[merge([new THREE.CylinderGeometry(aq, aq, a.distanceTo(b), 18).applyMatrix4(M4(a.clone().lerp(b, 0.5), along(qd))), flangeG(a, qd, aq)]), MAT.feed]], [0.3, 0, 1])));
  const valveG = (a) => [[merge([new THREE.SphereGeometry(a * 1.9, 24, 16), cylAt([0, 0, 0], UP, a * 0.8, a * 4, 16), revolve([rr(a * 1.0, a * 2.1, -a * 1.9, -a * 1.5), ], { seg: 24 }).applyMatrix4(LAY), revolve([rr(a * 1.0, a * 2.1, a * 1.5, a * 1.9)], { seg: 24 }).applyMatrix4(LAY)]), MAT.steel], [merge([cylAt([0, a * 4, 0], UP, a * 2.3, a * 0.7, 24), cylAt([0, a * 4.7, 0], UP, a * 2.3, a * 0.9, 24, a * 0.7)]), MAT.yellow]], turnTo = (D) => new THREE.Quaternion().setFromUnitVectors(X, v3(D).clone().normalize());
  kit('quenchValve', [0.6, 1.8, 0.75], [{ items: valveG(aq), at: qp.map(([a, b]) => ({ p: a.clone().lerp(b, 0.52), q: turnTo(qd), dir: UP })) }]);
  kit('letdownValve', [3.1, 0.5, 1.4], [{ items: valveG(al), at: [{ p: [SE[0], 0.34, 2.12], q: turnTo(Z), dir: UP }] }]);
  kit('purgeValve', [3.3, 2.1, -0.2], [{ items: valveG(0.034), at: [{ p: [SE[0], 4.05, 0.5], q: turnTo(Z), dir: UP }] }]);
  add('membrane', [3.2, 0.5, -0.9], [[merge([-0.22, 0, 0.22].map((e) => cylAt([ME[0] + e, 0.35, ME[2]], UP, 0.085, 1.35, 24))), MAT.shell], [merge([boxAt(ME[0], 0.24, ME[2], 0.75, 0.24, 0.4), boxAt(ME[0], 1.76, ME[2], 0.72, 0.1, 0.2), cylAt([ME[0], 1.8, ME[2]], UP, 0.034, 0.18, 16)]), MAT.steel]]);

  // ---- safety and control -------------------------------------------------------------------------------------------
  const yi0 = yb + 0.02, yi1 = yT - hf - 0.03, half = (loop, a) => revolve([loop], { cut: true, seg: 72 }).rotateY(a);
  kit('insulation', [0, 0.25 + up * 0.6, 0], [0, 1].flatMap((i) => { const lo = yi0 + ((yi1 - yi0) * i) / 2 + 0.006, hi = yi0 + ((yi1 - yi0) * (i + 1)) / 2 - 0.006, w = [[Ro + 0.012, lo], [Ro + 0.07, lo], [Ro + 0.07, hi], [Ro + 0.012, hi]]; return [...(cut ? [] : [put([[half(w, PI), MAT.alu]], Z, [0, 0, 1.1])]), put([[half(w, 0), MAT.alu], [cut && caps([w]), cutMat(MAT.alu)]], [0, 0, -1], [0, 0, -1.1])]; }));
  const yp = [tops[2][1] + 0.02, yT - hf - 0.1], Rp0 = Ro + 0.09, Rp1 = Ro + 0.62, arcP = (y) => { const s = new THREE.Shape(), a0 = 0.62 * PI, a1 = 1.62 * PI; s.absarc(0, 0, Rp1, a0, a1, false); s.absarc(0, 0, Rp0, a1, a0, true); return new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: false, curveSegments: 40 }).rotateX(PI / 2).translate(0, y, 0); }; // open at the front right, where the feed pipe runs
  const onP = (a, R, y) => new V(R * cos(a), y, R * sin(a)), A0 = 0.62 * PI, A1 = 1.62 * PI;
  kit('platform', [-1.2, 0.25 + up * 0.6, -0.7], yp.map((y) => put([[merge([arcP(y), ...[0.75, 1.05, 1.4].map((f) => { const a = f * PI, p = onP(a, Rp0, y - 0.35), q = onP(a, Rp1 - 0.05, y - 0.03), D = q.clone().sub(p); return cylAt(p, D, 0.018, D.length(), 8); })]), MAT.dark]], [-1, 0, -0.5])));
  const hand = (y) => { const g = []; for (const h of [0.22, 0.42]) g.push(tubeG(Array.from({ length: 22 }, (_, i) => onP(A0 + ((A1 - A0) * i) / 21, Rp1 - 0.02, y + h)), 0.012, 80, 8)); for (let i = 0; i < 9; i++) g.push(cylAt(onP(A0 + ((A1 - A0) * i) / 8, Rp1 - 0.02, y), UP, 0.012, 0.42, 8)); return merge(g); };
  { const x = -(Rp1 + 0.1), g = [-0.13, 0.13].map((z) => cylAt([x, 0.02, z], UP, 0.016, yp[1] + 0.45, 8)); for (let y = 0.2; y < yp[1] + 0.4; y += 0.15) g.push(cylAt([x, y, -0.13], Z, 0.009, 0.26, 6)); for (const y of yp) g.push(boxAt(x + 0.05, y - 0.02, 0, 0.12, 0.03, 0.26)); add('ladder', [-1.8, 0.25, -0.7], [[merge(g), MAT.yellow]], [-1, 0, 0]); }
  kit('handrail', [-1.2, 0.6 + up * 0.6, -0.7], yp.map((y) => put([[hand(y), MAT.yellow]])));
  const dial = () => [[merge([cyl(0.075, 0.075, 0.035, 28).rotateX(PI / 2), cylAt([0, -0.2, 0], UP, 0.014, 0.15, 10)]), MAT.bright], [new THREE.CircleGeometry(0.064, 28).translate(0, 0, 0.0185), MAT.white], [box(0.007, 0.05, 0.004).translate(0, 0.018, 0).rotateZ(-0.7).translate(0, 0, 0.021), MAT.black]];
  kit('gauge', [0, 1.9, 0.8], [{ items: dial(), at: [[FI[0], 2.75 + am, 3.0], [xr, 1.85 + ah, 1.5], [4.92, 1.85 + aw, 1.0], [CI[0] + 0.7, 2.0 + af2, 3.05], [5.9, 3.75 + ag, 3.35], [8.15, 1.95 + ac, 2.3]].map(([x, y, z]) => ({ p: [x, y + 0.2, z], turn: false, dir: UP })) }]);
  add('analyser', [2.2, 0.4, 2.8], [[merge([boxAt(4.3, 0.75, 3.35, 0.34, 0.5, 0.2), cylAt([4.3, 0, 3.35], UP, 0.03, 0.5, 12), boxAt(4.3, 0.02, 3.35, 0.3, 0.04, 0.3)]), MAT.shell], [boxAt(4.3, 0.85, 3.452, 0.22, 0.14, 0.006), MAT.screen]]);
  kit('gasDetector', [0, 0.5, 2.6], [{ items: [[merge([cylAt([0, 0, 0], UP, 0.022, 0.62, 12), boxAt(0, 0.02, 0, 0.2, 0.04, 0.2)]), MAT.yellow], [merge([boxAt(0, 0.68, 0, 0.14, 0.16, 0.08), cylAt([0, 0.58, 0.02], [0, -1, 0.4], 0.028, 0.06, 14)]), MAT.dark], [new THREE.SphereGeometry(0.032, 16, 12).translate(0, 0.79, 0), MAT.hot]], at: [[8.1, 4.7], [4.6, 4.75], [-2.6, 4.2], [8.0, -1.3]].map(([x, z]) => ({ p: [x, 0, z], turn: false })) }]);
  add('cableTray', [0, 0.35, 3.0], [[merge([boxAt(-0.6, 0.06, 4.95, 9, 0.02, 0.2), boxAt(-0.6, 0.09, 4.86, 9, 0.06, 0.012), boxAt(-0.6, 0.09, 5.04, 9, 0.06, 0.012)]), MAT.steel], [merge([-0.05, 0, 0.05].map((e) => cylAt([-5, 0.09, 4.95 + e], X, 0.018, 8.8, 8))), MAT.black]]);
  add('controlPanel', [-1.4, 0.7, 2.9], [[merge([boxAt(-0.55, 0.62, 4.3, 1.3, 1.24, 0.42)]), MAT.shell], [merge([boxAt(-0.86, 0.92, 4.515, 0.5, 0.34, 0.01), boxAt(-0.26, 0.92, 4.515, 0.5, 0.34, 0.01)]), MAT.screen], [cylAt([-0.1, 0.5, 4.51], Z, 0.045, 0.05, 20), MAT.hot], [merge([0, 1, 2, 3].map((i) => cylAt([-0.95 + i * 0.13, 0.5, 4.51], Z, 0.022, 0.03, 14))), MAT.bright]]);
  { const x = -1.9, z = -1.1; add('ventStack', [-1.8, 1.0, -1.4], [[merge([cylAt([x, 0, z], UP, 0.06, ytop + 0.7, 20), cylAt([x, 0, z], UP, 0.2, 0.05, 24), cylAt([x, ytop + 0.7, z], UP, 0.1, 0.16, 20, 0.07), ...[0, 1, 2].map((i) => { const a = (i / 3) * TAU, p = new V(x + cos(a) * 0.75, 0.01, z + sin(a) * 0.6), D = new V(x, ytop * 0.62, z).sub(p); return cylAt(p, D, 0.007, D.length(), 6); })]), MAT.steel]]); }

  // ---- drawing ---------------------------------------------------------------------------------------------------------
  const M = new THREE.Matrix4(), p3 = new V(), q3 = new THREE.Quaternion(), one = new V(1, 1, 1), sp = new THREE.Quaternion(), view = { boom: 0, turn: 0, bench: { basket: 0, bundle: 0 } }, high = (yT - yb + 0.5) * u, far = 2.6 * u;
  /** The basket is lifted over the shell and lowered in. The tube bundle slides in from the end. */
  const benchAt = { basket: (k, p) => { const s = (a, b) => max(0, min(1, (k - a) / (b - a))), e = (x) => x * x * (3 - 2 * x); p.y += high * e(s(0, 0.4)) - (high + (yb - 0.1) * u) * e(s(0.72, 1)); p.x -= far * e(s(0.4, 0.72)); }, bundle: (k, p) => { p.x += 2.75 * u * k; } };
  function pose(q, p = p3, w = q3, bench = q.part.bench ? view.bench[q.part.bench] : 0) {
    p.copy(q.home); w.copy(q.quat); const m = q.move;
    if (m && view.turn) {
      if (m.type === 'spin') { sp.setFromAxisAngle(X, view.turn * (m.k ?? 1)); const x = p.x; p.x = 0; p.sub(m.c).applyQuaternion(sp).add(m.c); p.x = x; w.premultiply(sp); }
      else { const a = m.a + view.turn; p.y += (slide(a) - slide(m.a)) * u; if (m.type === 'rod') w.copy(rodQ(a)); }
    }
    p.addScaledVector(q.away, view.boom).add(q.shift).addScaledVector(q.dir, q.loose); if (bench) benchAt[q.part.bench](bench, p);
    if (q.spin) w.multiply(sp.setFromAxisAngle(UP, q.spin));
  }
  function apply(only) {
    for (const part of parts) {
      if (only && !only.has(part.id)) continue;
      for (const f of part.forms) {
        f.shown = f.all.filter((q) => !q.hidden);
        f.shown.forEach((q, i) => { pose(q); M.compose(p3, q3, one); for (const o of f.meshes) o.setMatrixAt(i, M); });
        for (const o of f.meshes) { o.count = f.shown.length; o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; o.boundingBox = o.boundingSphere = null; }
      }
    }
  }
  const centre = (q, out = new V(), bench) => { pose(q, p3, q3, bench); return out.copy(q.mid).applyQuaternion(q3).add(p3); };
  /** The piece a ray hit. */
  const hit = (x) => { let o = x.object; for (const f of byId[o.parent.userData.part].forms) if (f.meshes.includes(o)) return f.shown[x.instanceId]; };
  apply();
  // the way the gas takes, for the moving molecules: corner points and pipe radius in metres
  const S = (p) => v3(p).clone().multiplyScalar(u), way = (pts) => rounded(pts.map(v3), 0.12).map(S), inX = (c, a, b, y = 0) => [[c[0] + a, c[1] + y, c[2]], [c[0] + b, c[1] + y, c[2]]];
  const flow = {
    makeup: { a: am * u, pts: way(L.makeupLine) }, feed: { a: af2 * u, pts: way(L.recycleLine) }, warm: { a: 0.2 * u, pts: way(inX(FX, 0.7, -0.8)) }, hot: { a: ah * u, pts: way(L.feedLine) },
    down: { a: 0.02 * u, ring: 0.475 * u, pts: way([[0, yT - 0.05, 0], [0, yb + 0.12, 0]]) }, under: { a: 0.3 * u, pts: way([[0, yb + 0.15, 0], [0, yb + hx - 0.12, 0]]) }, rise: { a: 0.034 * u, pts: way([[0, yb + hx - 0.12, 0], [0, yTop - 0.12, 0]]) },
    beds: tops.map(([y, z]) => ({ a: 0.36 * u, pts: way([[0, z + 0.06, 0], [0, y - 0.04, 0]]) })), quench: qp.map(([a, b]) => ({ a: aq * u, pts: [S(b), S(a), S(a.clone().multiplyScalar(0.4 / a.length()).setY(a.y))] })), leave: { a: 0.28 * u, pts: way([[0, y3 - 0.1, 0], [0, yb - 0.05, 0]]) },
    out: { a: ao * u, pts: way(L.hotLine) }, boiler: { a: 0.24 * u, pts: way(inX(BO, -h1 - 0.1, h1 + 0.2)) }, warmOut: { a: aw * u, pts: way(L.warmLine) }, fxTube: { a: 0.06 * u, pts: way([[FX[0] + h1 + 0.2, FX[1] + 0.16, FX[2]], [FX[0] - h1 + 0.2, FX[1] + 0.16, FX[2]], [FX[0] - h1 + 0.2, FX[1] - 0.16, FX[2]], [FX[0] + h1 + 0.2, FX[1] - 0.16, FX[2]]]) },
    cool: { a: ac * u, pts: way(L.coolLine) }, coTube: { a: 0.06 * u, pts: way([[CO[0] + h2 + 0.2, CO[1] + 0.16, CO[2]], [CO[0] - h2 + 0.2, CO[1] + 0.16, CO[2]], [CO[0] - h2 + 0.2, CO[1] - 0.16, CO[2]], [CO[0] + h2 + 0.2, CO[1] - 0.16, CO[2]]]) }, chill: { a: ac * u, pts: way(L.chillLine) }, chTube: { a: 0.06 * u, pts: way([[CH[0] + h2 + 0.2, CH[1] + 0.16, CH[2]], [CH[0] - h2 + 0.2, CH[1] + 0.16, CH[2]], [CH[0] - h2 + 0.2, CH[1] - 0.16, CH[2]], [CH[0] + h2 + 0.2, CH[1] - 0.16, CH[2]]]) },
    mix: { a: ac * u, pts: way(L.mixLine) }, sepUp: { a: 0.2 * u, pts: way([[SE[0], 1.9, SE[2]], [SE[0], sy1 + 0.2, SE[2]]]) }, sepDown: { a: 0.2 * u, pts: way([[SE[0], 1.8, SE[2]], [SE[0], 0.8, SE[2]]]) }, gas: { a: ag * u, pts: way(L.gasLine) }, purge: { a: 0.034 * u, pts: way(L.purgeLine) }, liquid: { a: al * u, pts: way(L.liquidLine) }, product: { a: al * u, pts: way(L.productLine) },
  };
  const Y = (y) => y * u;
  const names = [['Make-up compressor', CP[0], yc1 + 0.45, zc], ['Gas coolers', IC[1][0], 1.75, 0.5], ['Filter', FI[0], y1f + 0.55, FI[2]], ['Converter', -0.55, ytop + 0.55, 0], ['Feed exchanger', FX[0] - 0.1, 1.72, FX[2]], ['Boiler and steam drum', BO[0], YD + 0.6, 0], ['Water cooler', CO[0] - 0.1, 1.62, 0], ['Chiller', CH[0] - 0.1, 1.72, CH[2]], ['Separator', SE[0] + 0.1, sy1 + 0.75, SE[2]], ['Let-down drum', FD[0], 2.2, FD[2]], ['Product tank', TK[0] - 0.4, 1.95, TK[2]], ['Circulator', CI[0] - 0.7, 1.6, CI[2]], ['Hydrogen recovery', ME[0], 2.15, ME[2]]].map(([n, ...p]) => [n, S(p)]);
  return { root, parts, byId, pieces, hw, view, apply, pose, centre, hit, names, unit: 0.6 * u, u, flow, tops: tops.map((q) => q.map(Y)), Rb: Rb * u, top: Y(ytop + 0.3), yT: Y(yT), yb: Y(yb), Ro: Ro * u, steam: S([BO[0] - 0.55, YD + drumR + 0.12, BO[2]]), vent: S([-1.9, ytop + 0.86, -1.1]), tank: { p: S(TK), r: rt * u, h: ht * u }, xs: [-7.4 * u, 10 * u] };
}
/** Corner points with rounded corners, evenly sampled. */
function rounded(pts, R) {
  const out = [pts[0].clone()]; for (let i = 1; i < pts.length - 1; i++) { const a = pts[i].clone().sub(pts[i - 1]), b = pts[i + 1].clone().sub(pts[i]), k = min(R, a.length() * 0.48, b.length() * 0.48), p = pts[i].clone().addScaledVector(a.normalize(), -k), q = pts[i].clone().addScaledVector(b.normalize(), k); for (let j = 0; j <= 6; j++) { const t = j / 6; out.push(p.clone().multiplyScalar((1 - t) ** 2).addScaledVector(pts[i], 2 * t * (1 - t)).addScaledVector(q, t * t)); } } out.push(pts.at(-1).clone()); return out;
}
/** Pipe with bent corners. */
function roundPipe(pts, a, m = 18) {
  const P = rounded(pts.map(v3), max(0.13, a * 2.2)), pos = [], nor = [], idx = [], n = P.length, T = P.map((_, i) => P[min(n - 1, i + 1)].clone().sub(P[max(0, i - 1)]).normalize()), N = new V(0.3, 0.5, 0.8).cross(T[0]).normalize(), B = new V(), v = new V();
  for (let i = 0; i < n; i++) { N.addScaledVector(T[i], -N.dot(T[i])).normalize(); B.crossVectors(T[i], N); for (let j = 0; j <= m; j++) { const w = (j / m) * TAU; v.copy(N).multiplyScalar(cos(w)).addScaledVector(B, sin(w)); nor.push(v.x, v.y, v.z); pos.push(P[i].x + v.x * a, P[i].y + v.y * a, P[i].z + v.z * a); } }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) { const q = i * (m + 1) + j, w = q + m + 1; idx.push(q, q + 1, w, q + 1, w + 1, w); } return geo(pos, nor, idx);
}
/** Loose grains on top of a catalyst bed. */
function grains(R, y, cut) { const g = [], n = cut ? 150 : 260; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const a = cut ? PI + rnd() * PI : rnd() * TAU, q = 0.07 + (R - 0.07) * Math.sqrt(rnd()); g.push(new THREE.IcosahedronGeometry(0.012 + rnd() * 0.01, 0).translate(q * cos(a), y + 0.002, q * sin(a))); } return merge(g); }
/** Threaded rod of diameter d, centred on the origin. */
function threadG(d, len) { const p = [[0, -len / 2]], n = 26; for (let i = 0; i <= n; i++) { const y = -len / 2 + (len * i) / n; p.push([d * 0.44, y], [d * 0.5, min(len / 2, y + len / n / 2)]); } p.push([0, len / 2]); return new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), 14); }
