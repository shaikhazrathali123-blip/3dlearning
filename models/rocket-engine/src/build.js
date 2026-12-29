// Builds the whole engine in 3D from one solved design, in metres. The chamber, nozzle, channels, injector pattern and
// impellers use the calculated sizes; brackets, valves and pipes are drawn to suit them.
// The engine is a kit: every part type has one or more pieces, and each piece knows its fitted place and the direction it comes in from.
// y is up along the engine axis with the throat at 0 (so y = -x of the calculation). With `cut`, the front half is left out.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hardware } from './joints.js';

const { PI, cos, sin, max, min, round, hypot } = Math, TAU = PI * 2, V = THREE.Vector3;
export const OX = '#3987e5', FUEL = '#d95926', HOT = '#c98500';
const std = (color, metalness, roughness, extra) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
export const MAT = {
  copper: std('#c67a4a', 1, 0.32), nickel: std('#a9a59c', 1, 0.34), steel: std('#8d959c', 1, 0.36), bright: std('#c9cfd4', 1, 0.2), alu: std('#b4babf', 0.9, 0.5),
  dark: std('#2a2f34', 0.75, 0.5), niobium: std('#4a4745', 0.85, 0.48), burnt: std('#7a6654', 1, 0.42), bolt: std('#70777d', 1, 0.35), black: std('#121416', 0.1, 0.65), hole: std('#0a0b0c', 0.2, 0.8),
  titan: std('#8f8c93', 0.95, 0.38), bronze: std('#b08a4c', 1, 0.32), white: std('#e6e6e0', 0, 0.3),
  ox: std(OX, 0.2, 0.45), fuel: std(FUEL, 0.2, 0.45), hot: std(HOT, 0.2, 0.45),
};
for (const [k, m] of Object.entries(MAT)) { m.name = k; m.side = THREE.DoubleSide; }
const face = {}; // cut faces are drawn flat and matt, as on a sectioned display engine
const cutMat = (m) => (face[m.name] ??= Object.assign(std(m.color.clone().multiplyScalar(m.metalness > 0.3 ? 0.42 : 0.62), 0, 0.85), { name: `${m.name}_cut`, side: THREE.DoubleSide }));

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
export const ROTOR = new Set(['shaft', 'fuelImpeller', 'sleeve', 'oxImpeller', 'inducer', 'shaftNut', 'turbine', 'turbineBlade', 'bladeRing', 'turbineNut']);

export function build(r, { cut = false } = {}) {
  const { geo: G, cool, d, inj } = r, root = new THREE.Group(), parts = [], byId = {}, pieces = [], L = G.Lc + G.Ln, hw = hardware(r), B = hw.bolts;
  const { Rc, t, h, tj, Ro, s, ro, rf, gb, Rf } = hw, rs = hw.shaft.r, top = G.Lc, yl = (x) => -x;
  const keep = (z) => !cut || z <= 1e-6;

  /** One part type. Each form is a shape with the places it is used: p position, dir the way it comes in from, q turn, away its own exploded shift. */
  function kit(id, away, forms, bench = null) {
    const node = new THREE.Group(), part = { id, node, pieces: [], forms: [], bench }; node.userData.part = id; let i = 0;
    for (const { items, at } of forms) {
      const list = items.filter(([g]) => g), box = new THREE.Box3(); if (!list.length) continue;
      for (const [g] of list) { g.computeBoundingBox(); box.union(g.boundingBox); }
      const places = at.filter((a) => a.all || keep(v3(a.p).z)); if (!places.length) { i += at.length; continue; }
      const form = { meshes: list.map(([g, m]) => { const o = new THREE.InstancedMesh(g, m, places.length); o.frustumCulled = false; node.add(o); return o; }), shown: [] };
      for (const a of at) {
        const n = i++; if (!places.includes(a)) continue;
        const dir = v3(a.dir ?? UP).clone().normalize(), q = a.q ?? (a.turn === false ? new THREE.Quaternion() : along(dir));
        const pc = { id, part, i: n, form, home: v3(a.p).clone(), quat: q, dir, away: new V(...away).add(v3(a.away ?? [0, 0, 0])).multiplyScalar(L), mid: box.getCenter(new V()), size: box.getSize(new V()).length(), loose: 0, spin: 0, shift: new V(), hidden: false };
        part.pieces.push(pc); pieces.push(pc); (form.all ??= []).push(pc);
      }
      part.forms.push(form);
    }
    if (part.pieces.length) { root.add(node); parts.push(part); byId[id] = part; }
  }
  /** A part modelled in its place. Its origin moves to its own centre so that it can be handled. */
  function put(items, dir = UP, own, P) {
    const list = items.filter(([g]) => g).map(([g, m]) => [g, m]), b = new THREE.Box3(); for (const [g] of list) { g.computeBoundingBox(); b.union(g.boundingBox); }
    const c = b.getCenter(new V()); for (const [g] of list) g.translate(-c.x, -c.y, -c.z);
    return { items: list, at: [{ p: P ? c.clone().add(P) : c, dir, turn: false, all: true, away: own }] };
  }
  const add = (id, away, items, dir, bench, P) => kit(id, away, [put(items, dir, null, P)], bench);
  const spin = (m, ...loops) => [[revolve(loops, { cut }), m], [cut && caps(loops), cutMat(m)]];
  /** Places on a circle about the vertical axis through c. */
  const circleAt = (n, R, y, dir, c = [0, 0], own = 0, off = 0.5) => Array.from({ length: n }, (_, i) => { const a = ((i + off) / n) * TAU; return { p: new V(c[0] + R * cos(a), y, c[1] + R * sin(a)), dir, away: [0, own * v3(dir).y, 0] }; });
  const boltSet = (b, len, at) => ({ items: [[boltGeo(b.d, len), MAT.bolt]], at });
  const strutGeo = (len, a, b = a, seg = 16) => cyl(b, a, len, seg), between = (a, b) => { const A = v3(a), D = v3(b).clone().sub(A); return { p: A.clone().addScaledVector(D, 0.5), q: along(D), len: D.length(), u: D.normalize() }; };

  const curve = (pts) => new THREE.CatmullRomCurve3(pts.map(v3), false, 'centripetal');
  const slice = (c, a, b, n = 14) => new THREE.CatmullRomCurve3(Array.from({ length: n }, (_, i) => c.getPointAt(a + ((b - a) * i) / (n - 1))), false, 'centripetal');
  /** Pipe along part of a curve, with flanges. Returns the shapes and the bolt places at both ends. */
  const pipe = (c, a, m, { ends = [1, 1], band, n = 8 } = {}) => {
    const items = [[new THREE.TubeGeometry(c, 56, a, 22), m]], fl = [], bolts = [], faces = [], w = a * 0.32;
    ends.forEach((on, k) => {
      const p = c.getPointAt(k), dir = c.getTangentAt(k).normalize(), q = along(dir), out = dir.clone().multiplyScalar(k ? -1 : 1); faces.push({ p, dir: out }); if (!on) { bolts.push([]); return; }
      const mid = p.clone().addScaledVector(out, w / 2); fl.push(cyl(a * 1.5, a * 1.5, w, 36).applyMatrix4(M4(mid, q)));
      bolts.push(Array.from({ length: n }, (_, i) => { const u = ((i + 0.5) / n) * TAU; return { p: new V(cos(u) * a * 1.27, 0, sin(u) * a * 1.27).applyQuaternion(q).add(p).addScaledVector(out, w), dir: out, away: out.clone().multiplyScalar(0.05).toArray(), all: !cut }; }));
    });
    if (fl.length) items.push([merge(fl), m]);
    if (band) { const p = c.getPointAt(0.5), q = along(c.getTangentAt(0.5)); items.push([new THREE.CylinderGeometry(a * 1.03, a * 1.03, a * 0.6, 28, 1, true).applyMatrix4(M4(p, q)), band]); }
    return { items, bolts, faces, w };
  };
  const ring = (a, m = MAT.bright) => [[new THREE.TorusGeometry(a * 1.12, a * 0.045, 8, 40).rotateX(PI / 2), m]];

  // ---- 1. cooled chamber -----------------------------------------------------------------
  const inner = G.pts.filter(([x], i) => x <= 0 || (G.pts[i][1] / G.Rt) ** 2 <= cool.epsCool * 1.0001).map(([x, q]) => [q, yl(x)]), end = inner.at(-1), shell = (a, b) => [...inner.map(([q, y]) => [q + a, y]), ...[...inner].reverse().map(([q, y]) => [q + b, y])];
  const every = Math.ceil(cool.n / 460), ribs = [];
  { const pos = [], idx = [], st = inner.filter((_, i) => i % 2 === 0 || i === inner.length - 1);
    for (let k = 0; k < cool.n; k += every) {
      const a = (k / cool.n) * TAU; if (!keep(sin(a))) continue;
      const base = pos.length / 3, ha = (0.45 * PI) / cool.n;
      for (const [q, y] of st) for (const [rr, e] of [[q + t, -1], [q + t + h, -1], [q + t + h, 1], [q + t, 1]]) pos.push(rr * cos(a + e * ha), y, rr * sin(a + e * ha));
      for (let i = 0; i < st.length - 1; i++) for (let e = 0; e < 3; e++) { const u = base + i * 4 + e, w = u + 4; idx.push(u, w, u + 1, u + 1, w, w + 1); }
    }
    const g = geo(pos, null, idx).toNonIndexed(); g.computeVertexNormals(); ribs.push([g, MAT.copper]); }
  add('liner', [0, 0, 0], [...spin(MAT.copper, shell(0, t)), ...ribs, ...(cut ? [[caps([shell(t, t + h)]).translate(0, 0, -0.0004), MAT.fuel]] : [])]);
  const jr = (y) => { let b = inner[0]; for (const p of inner) if (Math.abs(p[1] - y) < Math.abs(b[1] - y)) b = p; return b[0] + t + h + tj; };
  /** Two half shells that close round something from the front and the back. The front half is left out of the cutaway. */
  const halves = (m, loop, own = 0) => [...(cut ? [] : [put([[revolve([loop], { cut: true }).rotateY(PI), m]], [0, 0, 1], [0, 0, own])]), put([[revolve([loop], { cut: true }), m], [cut && caps([loop]), cutMat(m)]], [0, 0, -1], [0, 0, -own])];
  kit('jacket', [0, 0, 0], halves(MAT.nickel, shell(t + h, t + h + tj), 0.62));
  kit('hoop', [0, 0.0, 0], [0.4, 0.75].map((f, i) => { const y = top - G.Lcyl * f; return put(spin(MAT.steel, rect(Ro * 1.0, Ro * 1.045, y - 0.035 * Rc, y + 0.035 * Rc, 0.008 * Rc)), UP, [0, 0.1 - i * 0.05, 0]); }));
  const f1 = top - 0.12 * Rc, chamberD = B.chamber.d, Rh = Ro * 1.09 + max(chamberD * 1.1, Ro * 0.07), Rb = Ro * 1.09;
  add('flange', [0, 0.14, 0], spin(MAT.nickel, rect(Ro * 1.0, Rh, f1, top, 0.01 * Rc)));
  const a2 = 0.13 * Rc, dS = B.skirt.d, ym = end[1] + 1.3 * a2, Rm = jr(ym) + a2 * 0.72, xj = end[0] + t + h + tj, Rs = xj + dS * 1.3 + 0.01 * Rc, lip = 0.2 * a2;
  add('fuelManifold', [0, -0.2, 0], [...spin(MAT.nickel, circle(Rm, ym, a2, 28), circle(Rm, ym, a2 * 0.82, 28)), ...spin(MAT.nickel, rect(xj, Rs + dS * 1.3, end[1], end[1] + lip, 0.1 * lip)), ...(cut ? [[caps([circle(Rm, ym, a2 * 0.82, 28)]).translate(0, 0, -0.0006), MAT.fuel]] : [])], DOWN);

  // ---- 2. nozzle extension ---------------------------------------------------------------
  if (d.eps > cool.epsCool * 1.02) {
    const sk = G.pts.filter(([x, q]) => x > 0 && (q / G.Rt) ** 2 > cool.epsCool * 0.999).map(([x, q]) => [q, yl(x)]), w = max(0.0015, 0.008 * G.Rt), list = [[end[0], end[1]], ...sk];
    const loop = [...list, ...[...list].reverse().map(([q, y]) => [q + w, y])], fy = end[1] - 0.002 * Rc;
    add('skirtSeal', [0, -0.3, 0], spin(MAT.bright, circle(end[0] + (t + h + tj) * 0.7, end[1], 0.012 * Rc, 10)), DOWN);
    add('skirt', [0, -0.5, 0], [...spin(MAT.niobium, loop), ...spin(MAT.niobium, rect(end[0] + w * 0.5, Rs + dS * 1.3, fy - lip, fy, 0.1 * lip))], DOWN);
    kit('skirtBolt', [0, -0.5, 0], [boltSet(B.skirt, lip * 2.1, circleAt(B.skirt.n, Rs, fy - lip, DOWN, [0, 0], 0.06))]);
    kit('band', [0, -0.5, 0], [0.3, 0.55, 0.78, 0.985].flatMap((f) => { const p = list[min(list.length - 1, round(f * (list.length - 1)))]; return halves(MAT.burnt, rect(p[0] + w, p[0] + w + 0.06 * G.Rt, p[1] - 0.035 * G.Rt, p[1] + 0.035 * G.Rt, 0.012 * G.Rt), 0.5); }));
  }

  // ---- 3. injector, dome, igniter ----------------------------------------------------------
  const ip = 0.16 * Rc, spots = [], fp = top + ip * 0.35, yf = top - 0.002 * Rc; let rings;
  { const n = inj.n, R = Rc * 0.95, pitch = Math.sqrt((PI * R * R) / n); rings = max(2, round(R / pitch)); let left = n; const w = Array.from({ length: rings }, (_, i) => i + 0.5), sum = w.reduce((a, b) => a + b, 0);
    for (let i = rings - 1; i >= 0; i--) { const k = i ? round((n * w[i]) / sum) : left, q = R * ((i + 0.5) / rings); left -= k; for (let j = 0; j < k; j++) { const a = ((j + (i % 2) * 0.5) / k) * TAU; spots.push([q * cos(a), q * sin(a), a, i]); } } }
  add('injector', [0, 0.3, 0], spin(MAT.steel, rect(0, Rh, fp, top + ip, 0.01 * Rc)), UP, 'injector');
  const discs = (list, a, m) => (list.length ? [scatter(new THREE.CircleGeometry(a, 10).rotateX(PI / 2), list.map(([x, z]) => M4(new V(x, yf, z)))), m] : [null]), off = (q, u, w) => [q[0] + cos(q[2]) * u - sin(q[2]) * w, q[1] + sin(q[2]) * u + cos(q[2]) * w];
  kit('injRing', [0, 0.22, 0], Array.from({ length: rings }, (_, i) => {
    const w = (Rc * 0.95) / rings, a = i * w + 0.02 * w, b = i === rings - 1 ? Rc * 0.997 : (i + 1) * w - 0.02 * w, c = 0.1 * w, mine = spots.filter((q) => q[3] === i && keep(q[1])), m = i % 2 ? MAT.nickel : MAT.copper, it = spin(m, [[a, fp], [a, top + c], [a + c, top], [b - c, top], [b, top + c], [b, fp]]), g = max(inj.dO * 1.6, min(0.0035, w * 0.3));
    if (inj.per === 2) it.push(discs(mine.flatMap((q) => [off(q, g, g), off(q, g, -g)]).filter((q) => keep(q[1])), inj.dO / 2, MAT.ox), discs(mine.flatMap((q) => [off(q, -g, g), off(q, -g, -g)]).filter((q) => keep(q[1])), inj.dF / 2, MAT.fuel));
    else it.push([mine.length ? scatter(new THREE.RingGeometry(inj.post / 2, inj.post / 2 + inj.gap, 16).rotateX(PI / 2), mine.map(([x, z]) => M4(new V(x, yf, z)))) : null, MAT.fuel], discs(mine, inj.dO / 2, MAT.ox));
    return put(it, DOWN, [0, -0.004 * (rings - i), 0]);
  }), 'injector');
  if (inj.per === 2) { // blades against sideways sound waves
    const hub = 0.42 * Rc, hb = 0.32 * Rc, len = Rc * 0.985 - hub - 0.017 * Rc;
    add('baffleHub', [0, 0.1, 0], spin(MAT.copper, rect(hub - 0.017 * Rc, hub + 0.017 * Rc, top - hb, top)), DOWN, 'injector');
    kit('baffleBlade', [0, 0.08, 0], [{ items: [[merge([box(len, hb * 0.9, 0.035 * Rc).translate(0, -hb * 0.05, 0), box(len * 0.96, hb * 0.1, 0.02 * Rc).translate(0, hb * 0.45, 0)]).rotateX(PI), MAT.copper]], at: Array.from({ length: 5 }, (_, i) => { const a = PI * 1.1 + (i / 5) * TAU, R = hub + 0.017 * Rc + len / 2; return { p: [cos(a) * R, top - hb / 2, sin(a) * R], dir: DOWN, q: new THREE.Quaternion().setFromAxisAngle(UP, -a).multiply(new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), PI)) }; }) }], 'injector');
  }
  const y0 = top + ip, Rd = Ro * 1.02, hd = 0.62 * Rc, w = 0.07 * Rc, dome = [], cs = 0.013 * Rc;
  add('chamberSeal', [0, 0.18, 0], spin(MAT.bright, circle(Ro * 1.03, top, cs, 10)));
  add('distributor', [0, 0.37, 0], [...spin(MAT.steel, rect(0, Rd - w * 1.25, y0 + 0.13 * Rc, y0 + 0.17 * Rc)), ...spin(MAT.steel, rect(Rd - w * 1.6, Rd - w * 1.25, y0, y0 + 0.13 * Rc)), [scatter(new THREE.CircleGeometry(0.03 * Rc, 12).rotateX(-PI / 2), Array.from({ length: 5 }, (_, i) => Array.from({ length: 6 * (i + 1) }, (_, j) => { const a = (j / (6 * (i + 1))) * TAU, R = ((i + 1) / 5.7) * Rc * 0.95; return [R * cos(a), R * sin(a)]; })).flat().filter((p) => keep(p[1])).map(([x, z]) => M4(new V(x, y0 + 0.171 * Rc, z)))), MAT.hole]]);
  add('domeSeal', [0, 0.42, 0], spin(MAT.bright, circle(Ro * 1.03, y0, cs, 10)));
  for (let i = 0; i <= 14; i++) { const a = (i / 14) * (PI / 2) * 0.93; dome.push([Rd * cos(a), y0 + 0.06 * Rc + hd * sin(a)]); }
  dome.push([0, dome.at(-1)[1]]);
  const domeIn = [...dome].reverse().map(([q, y], i) => [i ? max(0, q - w) : 0, y - w * (i < 6 ? 1 : 0.6)]), yd = dome.at(-1)[1], yg = yd + 0.02 * Rc, f2 = y0 + 0.08 * Rc;
  add('dome', [0, 0.48, 0], [...spin(MAT.alu, [[Rd, y0], ...dome, ...domeIn, [Rd - w, y0]]), ...spin(MAT.alu, rect(Rd * 0.98, Rh, y0, f2, 0.01 * Rc)), ...spin(MAT.alu, rect(0, 1.4 * gb, yd - 0.09 * Rc, yg)), ...(cut ? [[caps([[[0, y0], [Rd - w, y0], ...[...domeIn].reverse()]]).translate(0, 0, -0.0006), MAT.ox]] : [])]);
  kit('chamberBolt', [0, 0.48, 0], [boltSet(B.chamber, f2 - f1 + chamberD * 0.95, circleAt(B.chamber.n, Rb, f2, UP, [0, 0], 0.1))]);
  kit('chamberNut', [0, 0.06, 0], [{ items: [[nutGeo(chamberD), MAT.bolt]], at: circleAt(B.chamber.n, Rb, f1, DOWN, [0, 0], 0.02) }]);
  const iu = new V(0, 1, 0).applyAxisAngle(new V(0, 0, 1), 0.75), iq = along(iu), ip0 = new V(-Rd * 0.72, yd - 0.12 * Rc, -0.12 * Rc), ia = [-0.13, 0.12, 0], onIg = (y, x = 0, z = 0) => new V(x, y, z).multiplyScalar(Rc).applyQuaternion(iq).add(ip0);
  kit('igniterSeal', [-0.1, 0.56, 0], [{ items: [[new THREE.TorusGeometry(0.085 * Rc, 0.012 * Rc, 8, 28).rotateX(PI / 2), MAT.bright]], at: [{ p: onIg(-0.245), dir: iu }] }]);
  kit('igniter', [-0.13, 0.6, 0], [{ items: [[merge([cyl(0.075 * Rc, 0.075 * Rc, 0.56 * Rc), cyl(0.13 * Rc, 0.13 * Rc, 0.07 * Rc).translate(0, -0.2 * Rc, 0), cyl(0.1 * Rc, 0.1 * Rc, 0.14 * Rc, 6).translate(0, 0.2 * Rc, 0)]), MAT.bright]], at: [{ p: ip0, dir: iu }] }]);
  kit('spark', [-0.16, 0.63, 0], [{ items: [[merge([cyl(0.03 * Rc, 0.03 * Rc, 0.08 * Rc, 6), cyl(0.012 * Rc, 0.012 * Rc, 0.08 * Rc, 10).translate(0, -0.06 * Rc, 0)]), MAT.steel], [cyl(0.017 * Rc, 0.022 * Rc, 0.1 * Rc, 14).translate(0, 0.08 * Rc, 0), MAT.white]], at: [-1, 1].map((e) => ({ p: onIg(0.32, 0.045 * e), dir: iu.clone().applyAxisAngle(new V(0, 0, 1), -0.25 * e), away: [-0.02, 0.03 * (1 + e), 0] })) }]);

  // ---- 4. gimbal and thrust frame -----------------------------------------------------------
  const rt = hw.gimbal.r, yc = yg + 0.31 * Rc, yt = yg + 0.58 * Rc, H = hw.H, lug = (x, z, m) => { const sh = new THREE.Shape(), a = 0.45 * gb, up = 0.15 * Rc; sh.moveTo(-a, -0.21 * Rc); sh.lineTo(a, -0.21 * Rc); sh.lineTo(a, 0); sh.absarc(0, 0, max(a, up, rt * 1.5), 0, PI); sh.lineTo(-a, -0.21 * Rc); sh.holes.push(new THREE.Path().absarc(0, 0, rt * 1.12, 0, TAU, true)); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.4 * gb, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -0.2 * gb); if (m) g.rotateZ(PI); if (x) g.rotateY(PI / 2); return g.translate(x, yc, z); };
  add('gimbal', [0, 0.62, 0], [[merge([cyl(1.35 * gb, 1.35 * gb, 0.1 * Rc, 40).translate(0, yg + 0.05 * Rc, 0), lug(-0.74 * gb, 0), lug(0.74 * gb, 0)]), MAT.steel]]);
  kit('gimbalBolt', [0, 0.62, 0], [boltSet(B.gimbal, 0.16 * Rc, circleAt(B.gimbal.n, 1.15 * gb, yg + 0.1 * Rc, UP, [0, 0], 0.05).map((q) => ({ ...q, all: !cut })))]);
  add('gimbalCross', [0, 0.68, 0], [[merge([cyl(rt, rt, 1.96 * gb, 28).rotateZ(PI / 2).translate(0, yc, 0), cyl(rt, rt, 1.96 * gb, 28).rotateX(PI / 2).translate(0, yc, 0), new THREE.SphereGeometry(max(0.17 * Rc, rt * 1.35), 28, 18).translate(0, yc, 0)]), MAT.bright]]);
  add('gimbalTop', [0, 0.75, 0], [[merge([lug(0, -0.74 * gb, 1), lug(0, 0.74 * gb, 1), cyl(1.4 * gb, 1.3 * gb, 0.12 * Rc, 40).translate(0, yt - 0.04 * Rc, 0)]), MAT.dark]]);
  kit('trunnionCup', [0, 0.68, 0], [{ items: [[new THREE.LatheGeometry([[rt * 1.01, -0.42 * gb], [rt * 1.11, -0.42 * gb], [rt * 1.11, 0], [rt * 1.35, 0], [rt * 1.35, 0.06 * gb], [0, 0.06 * gb]].map((p) => new THREE.Vector2(...p)), 28), MAT.bronze]], at: [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([x, z]) => ({ p: [x * 0.95 * gb, yc + (z ? 0.0 : -0.0), z * 0.95 * gb], dir: [x, 0, z], away: [x * 0.09, z ? 0.03 : -0.02, z * 0.09], all: !cut })) }]);
  const yr = yt + H, Hd = 0.05 * Rc;
  add('frame', [0, 0.95, 0], [[new THREE.TorusGeometry(Rf, 0.07 * Rc, 14, 72).rotateX(PI / 2).translate(0, yr, 0), MAT.dark], [merge(Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * TAU; return box(0.16 * Rc, 0.14 * Rc, 0.16 * Rc).rotateY(-a).translate(cos(a) * Rf, yr - 0.06 * Rc, sin(a) * Rf); })), MAT.steel]]);
  const legs = Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * TAU, b = (Math.floor(i / 2) / 4) * TAU + PI / 4, e = (i % 2 ? 0.17 : -0.17); return between([cos(b + e) * 1.2 * gb, yt + Hd, sin(b + e) * 1.2 * gb], [cos(a) * Rf, yr - 0.07 * Rc, sin(a) * Rf]); }), qs = hw.strut.r;
  kit('strut', [0, 0.84, 0], [{ items: [[merge([strutGeo(legs[0].len * 0.86, qs), cyl(qs * 0.55, qs, legs[0].len * 0.07, 16).translate(0, legs[0].len * 0.465, 0), cyl(qs, qs * 0.55, legs[0].len * 0.07, 16).translate(0, -legs[0].len * 0.465, 0)]), MAT.steel]], at: legs.map((l) => ({ p: l.p, q: l.q, dir: UP, all: !cut, away: [l.p.x * 0.12, 0, l.p.z * 0.12] })) }]);
  const pr = hw.pinR, tang = (l) => new V(-l.p.z, 0, l.p.x).normalize();
  kit('strutPin', [0, 0.84, 0], [{ items: [[merge([cyl(pr, pr, 0.2 * Rc, 18), cyl(pr * 1.5, pr * 1.5, 0.02 * Rc, 18).translate(0, 0.1 * Rc, 0)]), MAT.bright]], at: legs.flatMap((l) => [-1, 1].map((e) => ({ p: l.p.clone().addScaledVector(l.u, e * l.len * 0.48), dir: tang(l), all: !cut, away: [l.p.x * 0.12 + tang(l).x * 0.05, e * 0.03, l.p.z * 0.12 + tang(l).z * 0.05] }))) }]);

  // ---- 5. turbopump, drawn on one shaft ------------------------------------------------------
  const X = max(Ro * 1.16 + s * 1.75, jr(-G.Ln * 0.1) + s * 1.9), y1 = top * 0.42, P = new V(X, y1, 0), PA = 0.72, on = (id, y, items, dir = UP) => add(id, [PA, y, 0], items, dir, 'pump', P);
  const imp = (R, y, n, flip) => { // shrouded-less impeller with backward-swept blades
    const k = flip ? -1 : 1, hub = spin1([[rs, y - 0.2 * s * k], [R, y - 0.2 * s * k], [R, y - 0.15 * s * k], [0.55 * R, y - 0.04 * s * k], [0.3 * s, y + 0.24 * s * k], [rs, y + 0.24 * s * k]]);
    const bl = []; for (let i = 0; i < n * 2; i++) { const long = i % 2 === 0, r1 = (long ? 0.38 : 0.62) * R, pts = [], off0 = (i / (n * 2)) * TAU, pos = [], idx = [];
      for (let j = 0; j <= 12; j++) { const q = r1 + ((R - r1) * j) / 12, a = off0 + 1.35 * Math.log(q / (0.38 * R)), low = y + (q > 0.55 * R ? -0.15 + 0.11 * (1 - (q - 0.55 * R) / (0.45 * R)) : -0.04 + 0.28 * ((0.55 * R - q) / (0.55 * R - 0.3 * s))) * s * k, high = y + (0.05 + 0.24 * ((R - q) / R)) * s * k, th = 0.014 * s;
        for (const e of [-1, 1]) for (const yy of [low, high]) pos.push(q * cos(a) - e * th * sin(a), yy, q * sin(a) + e * th * cos(a)); }
      for (let j = 0; j < 12; j++) { const b = j * 4, c = b + 4; for (const [u, w2] of [[0, 1], [1, 3], [3, 2]]) idx.push(b + u, b + w2, c + u, b + w2, c + w2, c + u); }
      bl.push(geo(pos, null, idx).toNonIndexed()); pts.length = 0; }
    bl.forEach((g) => g.computeVertexNormals()); return merge([hub, ...bl]); };
  const spin1 = (loop) => revolve([loop], { seg: 64 });
  const helix = (y2, yy, R, n) => { const l = []; for (let i = 0; i < n; i++) { const pos = [], idx = []; for (let j = 0; j <= 36; j++) { const f = j / 36, a = (i / n) * TAU + f * 4.4; for (const q of [0.2 * s, R * (0.72 + 0.28 * min(1, f * 4))]) pos.push(q * cos(a), y2 + (yy - y2) * f, q * sin(a)); } for (let j = 0; j < 36; j++) { const b = j * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } l.push(geo(pos, null, idx)); } return merge([spin1([[rs, yy], [max(0.24 * s, 1.4 * rs), yy], [max(0.17 * s, 1.25 * rs), y2], [rs, y2]]), ...l]); };
  const volute = (R, y, a0, m, col) => { // casing whose passage grows as it collects the flow
    const pos = [], idx = [], nu = 72, nv = 18; let row = -1;
    for (let i = 0; i <= nu; i++) { const f = i / nu, a = -PI / 2 - f * TAU, z = sin(a); if (cut && z > 0.02) { row = -1; continue; } const q = a0 * Math.sqrt(0.18 + 0.82 * f), cR = R + q * 0.9, b = pos.length / 3; for (let j = 0; j <= nv; j++) { const v = (j / nv) * TAU, rr = cR + q * cos(v); pos.push(rr * cos(a), y + q * sin(v), rr * z); } if (row >= 0) for (let j = 0; j < nv; j++) idx.push(row + j, row + j + 1, b + j, row + j + 1, b + j + 1, b + j); row = b; }
    return [[geo(pos, null, idx), m]]; };
  const yo = 1.45 * s, yfu = 0.2 * s, yT = -0.95 * s, bs = 1.6 * rs, br = max(0.3 * s, bs * 1.12), bo = 1.9 * rs, bw = 0.11 * s, thr = 0.03 * s;
  const around = (id, y, b, len, R, yy, dir, own = 0.05) => kit(id, [PA, y, 0], [boltSet(b, len, circleAt(b.n, R, y1 + yy, dir, [X, 0], own))], 'pump');
  on('shaft', 0, [[merge([spin1([[0, -1.25 * s], [rs * 0.85, -1.25 * s], [rs, -1.22 * s], [rs, 2.32 * s], [rs * 0.85, 2.35 * s], [0, 2.35 * s]]), ...[[-0.98 * s, 0.22 * s], [0.2 * s, 0.3 * s], [1.45 * s, 0.3 * s]].flatMap(([y, l]) => Array.from({ length: 16 }, (_, i) => box(rs * 0.12, l, rs * 0.16).translate(rs, y, 0).rotateY((i / 16) * TAU)))]), MAT.bright]]);
  on('fuelImpeller', -0.03, [[imp(rf, yfu, 6, false), MAT.titan]]);
  on('fuelWear', 0.02, spin(MAT.bronze, rect(0.5 * s, 0.62 * s, 0.42 * s, 0.5 * s, 0.01 * s)));
  const dF = B.fuelCase.d, dO = B.oxCase.d, wf = rf * 1.12 + dF * 1.4, wo = ro * 1.12 + dO * 1.4;
  on('fuelPump', 0.06, [...volute(rf * 1.04, yfu - 0.02 * s, 0.32 * s, MAT.steel), ...spin(MAT.steel, [[0.52 * s, 0.7 * s], [0.6 * s, 0.7 * s], [0.72 * s, 0.56 * s], [rf * 1.12, yfu + 0.3 * s], [rf * 1.12, yfu + 0.22 * s], [rf * 1.04, yfu + 0.22 * s], [0.66 * s, 0.5 * s], [0.52 * s, 0.62 * s]]), ...spin(MAT.steel, rect(rf * 1.05, wf, yfu - 0.3 * s, yfu - 0.23 * s, 0.01 * s))]);
  on('fuelBackplate', -0.12, spin(MAT.steel, [[bo, -0.05 * s], [rf * 1.03, -0.05 * s], [rf * 1.05, yfu - 0.3 * s], [wf, yfu - 0.3 * s], [wf, yfu - 0.38 * s], [bo, yfu - 0.36 * s]]), DOWN);
  const bearing = () => [[merge([spin1(rect(rs, rs * 1.25, -bw / 2, bw / 2, 0.01 * s)), spin1(rect(rs * 1.65, bo, -bw / 2, bw / 2, 0.01 * s))]), MAT.bright], [scatter(new THREE.SphereGeometry(rs * 0.24, 14, 10), Array.from({ length: 11 }, (_, i) => M4(new V(cos((i / 11) * TAU) * rs * 1.45, 0, sin((i / 11) * TAU) * rs * 1.45)))), MAT.white], [spin1(rect(rs * 1.38, rs * 1.52, -bw * 0.2, bw * 0.2)), MAT.bronze]];
  const bearingAt = (id, y, yy, dir) => kit(id, [PA, y, 0], [{ items: bearing(), at: [{ p: [X, y1 + yy, 0], dir, all: true }] }], 'pump');
  bearingAt('bearingLow', -0.17, -0.105 * s, DOWN);
  around('fuelCaseBolt', -0.12, B.fuelCase, 0.16 * s, rf * 1.12 + dF * 0.35, yfu - 0.38 * s, DOWN);
  on('sleeve', 0.1, [[spin1(rect(rs, rs * 1.5, 0.52 * s, 1.08 * s, 0.01 * s)), MAT.steel]]);
  on('seal', 0.14, spin(MAT.steel, [[bs, 0.7 * s], [0.6 * s, 0.7 * s], [0.6 * s, 0.8 * s], [max(0.4 * s, br + 0.04 * s), 0.82 * s], [max(0.4 * s, br + 0.04 * s), 1.09 * s], [br, 1.09 * s], [br, 0.78 * s], [bs, 0.78 * s]]));
  around('sealBolt', 0.14, B.seal, 0.12 * s, 0.545 * s, 0.8 * s, UP, 0.03);
  kit('carbonRing', [PA, 0.19, 0], [{ items: [[merge([0, 1, 2].map((i) => new THREE.ExtrudeGeometry((() => { const q = new THREE.Shape(); q.absarc(0, 0, br * 0.985, 0.04, TAU / 3 - 0.04); q.absarc(0, 0, rs * 1.53, TAU / 3 - 0.04, 0.04, true); return q; })(), { depth: 0.075 * s, bevelEnabled: false, curveSegments: 16 }).rotateZ((i / 3) * TAU).rotateX(-PI / 2).translate(0, -0.0375 * s, 0))), MAT.black]], at: [0.83, 0.93, 1.03].map((y, i) => ({ p: [X, y1 + y * s, 0], dir: UP, all: true, away: [0, i * 0.018, 0] })) }], 'pump');
  on('oxBackplate', 0.27, spin(MAT.alu, [[bo, 1.09 * s], [bo, 1.2 * s], [ro * 1.03, 1.2 * s], [ro * 1.05, yo - 0.34 * s], [wo, yo - 0.34 * s], [wo, yo - 0.41 * s], [0.5 * s, yo - 0.41 * s], [0.46 * s, 1.09 * s]]));
  bearingAt('bearingHigh', 0.32, 1.145 * s, UP);
  on('oxImpeller', 0.38, [[imp(ro, yo, 6, false), MAT.alu]]);
  on('inducer', 0.46, [[helix(2.25 * s, 1.72 * s, 0.56 * s, 3), MAT.bright]]);
  on('shaftNut', 0.55, [[merge([cyl(rs * 1.45, rs * 1.6, 0.1 * s, 6).translate(0, 2.31 * s, 0), new THREE.SphereGeometry(rs * 1.35, 20, 10, 0, TAU, 0, PI / 2).scale(1, 1.3, 1).translate(0, 2.36 * s, 0)]), MAT.bolt]]);
  on('oxWear', 0.6, spin(MAT.bronze, rect(0.56 * s, 0.655 * s, 1.64 * s, 1.72 * s, 0.01 * s)));
  on('oxPump', 0.68, [...volute(ro * 1.04, yo - 0.02 * s, 0.3 * s, MAT.alu), ...spin(MAT.alu, [[0.6 * s, 2.55 * s], [0.6 * s, 1.95 * s], [0.66 * s, 1.72 * s], [ro * 1.04, yo + 0.22 * s], [ro * 1.12, yo + 0.22 * s], [ro * 1.12, yo + 0.3 * s], [0.74 * s, 1.84 * s], [0.68 * s, 2.0 * s], [0.68 * s, 2.55 * s]]), ...spin(MAT.alu, rect(ro * 1.05, wo, yo - 0.34 * s, yo - 0.27 * s, 0.01 * s)), ...spin(MAT.alu, rect(0.68 * s, 0.93 * s, 2.46 * s, 2.55 * s, 0.01 * s))]);
  around('oxCaseBolt', 0.24, B.oxCase, 0.14 * s, ro * 1.12 + dO * 0.35, yo - 0.41 * s, DOWN, 0.02);

  // ---- 6. turbine ----------------------------------------------------------------------------
  const sy = yT + 0.44 * s; // face of the heat shield
  on('spacer', -0.18, [...spin(MAT.steel, rect(0.74 * s, 0.79 * s, sy, yfu - 0.38 * s)), ...spin(MAT.steel, rect(0.66 * s, 0.79 * s, yfu - 0.42 * s, yfu - 0.38 * s)), [scatter(new THREE.CircleGeometry(0.045 * s, 16), Array.from({ length: 16 }, (_, i) => (i / 16) * TAU).filter((a) => keep(cos(a) * 1)).map((a) => new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(0, (sy + yfu - 0.38 * s) / 2, 0.792 * s)))), MAT.hole]], DOWN);
  on('heatShield', -0.23, spin(MAT.burnt, rect(1.15 * rs, 0.93 * s, sy - 0.08 * s, sy, 0.01 * s)), DOWN);
  around('spacerBolt', -0.23, B.spacer, 0.12 * s, 0.765 * s, sy - 0.08 * s, DOWN, 0.03);
  const dT = B.turbine.d, Rq = 1.2 * s + dT * 1.05, Rw = Rq + dT * 1.1;
  on('turbineCase', -0.29, [...spin(MAT.burnt, circle(1.17 * s, yT + 0.5 * s, 0.24 * s, 24), circle(1.17 * s, yT + 0.5 * s, 0.2 * s, 24)), ...spin(MAT.burnt, rect(1.14 * s, 1.2 * s, yT - 0.2 * s, yT + 0.31 * s)), ...spin(MAT.burnt, rect(1.2 * s, Rw, yT - 0.2 * s, yT - 0.14 * s, 0.01 * s))], DOWN);
  { const n = 58, R = 0.92 * s, st = [], airfoil = (tw) => { const sh = new THREE.Shape(); sh.moveTo(-0.075 * s, -0.012 * s); sh.quadraticCurveTo(0, 0.055 * s * tw, 0.075 * s, -0.012 * s); sh.quadraticCurveTo(0, 0.022 * s * tw, -0.075 * s, -0.012 * s); return new THREE.ExtrudeGeometry(sh, { depth: 0.2 * s, bevelEnabled: false, curveSegments: 5 }).rotateZ(PI / 2); };
    for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; if (keep(cos(a))) st.push(M4(new V(R * sin(a), yT + 0.2 * s, R * cos(a)), new THREE.Quaternion().setFromAxisAngle(UP, a))); }
    on('stator', -0.37, [[scatter(airfoil(-1), st), MAT.steel], ...spin(MAT.steel, rect(0.84 * s, 0.93 * s, yT + 0.115 * s, yT + 0.3 * s)), ...spin(MAT.steel, rect(1.1 * s, 1.14 * s, yT + 0.115 * s, yT + 0.3 * s))], DOWN);
    on('turbine', -0.42, [[merge([spin1([[rs, yT - 0.13 * s], [0.3 * s, yT - 0.13 * s], [0.42 * s, yT - 0.05 * s], [0.76 * s, yT - 0.05 * s], [0.84 * s, yT - 0.08 * s], [0.84 * s, yT + 0.08 * s], [0.76 * s, yT + 0.05 * s], [0.42 * s, yT + 0.05 * s], [0.3 * s, yT + 0.13 * s], [rs, yT + 0.13 * s]]), ...Array.from({ length: n }, (_, i) => box(0.05 * s, 0.16 * s, 0.045 * s).translate(0, 0, 0.862 * s).rotateY(((i + 0.5) / n) * TAU).translate(0, yT, 0))]), MAT.burnt]], DOWN);
    const root1 = merge([box(0.036 * s, 0.15 * s, 0.03 * s).translate(0, 0, -0.06 * s), box(0.022 * s, 0.15 * s, 0.05 * s).translate(0, 0, -0.04 * s), box(0.092 * s, 0.16 * s, 0.018 * s).translate(0, 0, -0.008 * s)]), foil = airfoil(1), all = merge([foil, root1]).rotateX(PI); // local +y is the way out, which is down
    kit('turbineBlade', [PA, -0.42, 0], [{ items: [[all, MAT.bright]], at: Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return { p: [X + R * sin(a), y1 + yT, R * cos(a)], dir: DOWN, q: new THREE.Quaternion().setFromAxisAngle(UP, a).multiply(new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), PI)), all: true, away: [sin(a) * 0.05, 0, cos(a) * 0.05] }; }) }], 'pump');
    on('bladeRing', -0.46, [[spin1(rect(0.8 * s, 0.9 * s, yT - 0.115 * s, yT - 0.082 * s, 0.006 * s)), MAT.bright]], DOWN);
    on('turbineNut', -0.5, [[cyl(rs * 1.6, rs * 1.6, 0.11 * s, 6).translate(0, yT - 0.19 * s, 0), MAT.bolt]], DOWN); }
  on('exhaustCone', -0.58, [...spin(MAT.burnt, [[1.14 * s, yT - 0.2 * s], [1.2 * s, yT - 0.2 * s], [1.2 * s, yT - 0.24 * s], [0.44 * s, yT - 0.72 * s], [0.44 * s, yT - 0.8 * s], [0.38 * s, yT - 0.8 * s], [0.38 * s, yT - 0.7 * s], [1.14 * s, yT - 0.23 * s]]), ...spin(MAT.burnt, rect(1.2 * s, Rw, yT - 0.26 * s, yT - 0.2 * s, 0.01 * s)), ...spin(MAT.burnt, rect(0.44 * s, 0.58 * s, yT - 0.8 * s, yT - 0.74 * s))], DOWN);
  around('turbineBolt', -0.58, B.turbine, 0.13 * s, Rq, yT - 0.26 * s, DOWN);
  const stub = (R, l) => merge([cyl(R, R, l, 14).translate(0, l * 0.1, 0), cyl(R * 1.7, R * 1.7, l * 0.25, 6).translate(0, -l * 0.1, 0)]);
  kit('speedProbe', [PA, 0.14, 0], [{ items: [[stub(0.05 * s, 0.34 * s), MAT.bright]], at: [{ p: [X - max(0.4 * s, br + 0.04 * s) - 0.12 * s, y1 + 0.95 * s, 0], dir: [-1, 0, 0], away: [-0.08, 0, 0], all: true }] }], 'pump');
  const links = [-1, 1].flatMap((e) => [between([Rh * 0.95, top - 0.06 * Rc, e * 0.32 * Rc], [X - ro * 0.9, y1 + yo - 0.24 * s, e * 0.45 * s]), between([jr(0.12 * top) * 1.0, 0.12 * top, e * 0.25 * Rc], [X - 0.72 * s, y1 + sy + 0.1 * s, e * 0.4 * s])]);
  kit('mount', [0.3, 0, 0], links.map((l) => ({ items: [[merge([cyl(0.035 * Rc, 0.035 * Rc, l.len, 14), new THREE.SphereGeometry(0.06 * Rc, 14, 10).translate(0, l.len / 2, 0), new THREE.SphereGeometry(0.06 * Rc, 14, 10).translate(0, -l.len / 2, 0)]), MAT.steel]], at: [{ p: l.p, q: l.q, dir: [0, 0, Math.sign(l.p.z)], away: [0, 0, Math.sign(l.p.z) * 0.12] }] })));
  kit('mountPin', [0.3, 0, 0], [{ items: [[merge([cyl(0.022 * Rc, 0.022 * Rc, 0.17 * Rc, 14), cyl(0.036 * Rc, 0.036 * Rc, 0.02 * Rc, 14).translate(0, 0.085 * Rc, 0)]), MAT.bright]], at: links.flatMap((l) => [-1, 1].map((e) => ({ p: l.p.clone().addScaledVector(l.u, (e * l.len) / 2), dir: [0, 0, Math.sign(l.p.z)], away: [e * 0.02, 0, Math.sign(l.p.z) * 0.18] }))) }]);

  // ---- 7. gas generator -----------------------------------------------------------------------
  const gx = X + 1.95 * s, gy = y1 + 0.55 * s, gz = -0.35 * s, gR = 0.34 * s + B.generator.d * 0.95, gW = gR + B.generator.d, gat = (id, away, items, dir = UP) => add(id, away, items, dir, null, new V(gx, gy, gz));
  gat('generator', [1.1, -0.05, 0], [[merge([new THREE.CylinderGeometry(0.34 * s, 0.34 * s, 0.86 * s, 32, 1, true).translate(0, 0.02 * s, 0), new THREE.CylinderGeometry(0.29 * s, 0.29 * s, 0.86 * s, 32, 1, true).translate(0, 0.02 * s, 0), new THREE.SphereGeometry(0.34 * s, 32, 12, 0, TAU, PI / 2, PI / 2).translate(0, -0.41 * s, 0), spin1(rect(0.29 * s, gW, 0.37 * s, 0.45 * s, 0.01 * s))]), MAT.burnt]], [1, 0, 0]);
  gat('ggSeal', [1.1, 0.06, 0], [[spin1(circle(0.315 * s, 0.45 * s, 0.012 * s, 8)), MAT.bright]]);
  gat('ggInjector', [1.1, 0.12, 0], [[merge([cyl(gW, gW, 0.1 * s, 36).translate(0, 0.5 * s, 0), cyl(0.2 * s, 0.32 * s, 0.22 * s, 32).translate(0, 0.66 * s, 0), cyl(0.28 * s, 0.28 * s, 0.05 * s, 32).translate(0, 0.43 * s, 0)]), MAT.steel]]);
  kit('ggBolt', [1.1, 0.12, 0], [boltSet(B.generator, 0.2 * s, circleAt(B.generator.n, gR, gy + 0.55 * s, UP, [gx, gz], 0.06))]);
  kit('ggSpark', [1.1, -0.02, 0], [{ items: [[stub(0.045 * s, 0.26 * s), MAT.bright]], at: [{ p: [gx + 0.4 * s, gy + 0.2 * s, gz], dir: [1, 0, 0], away: [0.08, 0, 0] }] }]);
  const duct = curve([[gx, gy - 0.72 * s, gz], [gx - 0.04 * s, gy - 1.0 * s, gz], [X + 1.55 * s, y1 + yT + 0.5 * s, -0.4 * s], [X + 1.3 * s, y1 + yT + 0.5 * s, -0.42 * s]]);
  add('ggDuct', [1.0, -0.22, 0], pipe(duct, 0.16 * s, MAT.burnt, { ends: [0, 0] }).items, [0, 0, -1]);
  const ga = 0.075 * s, gox = curve([[X + 0.95 * s, y1 + yo, -0.98 * s], [X + 1.6 * s, y1 + yo + 0.15 * s, -0.95 * s], [gx + 0.05 * s, gy + 1.1 * s, gz - 0.2 * s], [gx, gy + 0.76 * s, gz]]), gfu = curve([[X + 1.0 * s, y1 + yfu, -1.05 * s], [X + 1.5 * s, y1 + yfu + 0.1 * s, -1.05 * s], [gx + 0.1 * s, gy + 0.1 * s, gz - 0.9 * s], [gx, gy + 0.5 * s, gz - gW]]);
  add('ggOxLine', [1.05, 0.3, -0.1], pipe(gox, ga, MAT.steel, { ends: [0, 0], band: MAT.ox }).items);
  add('ggFuelLine', [1.05, 0.06, -0.3], pipe(gfu, ga, MAT.steel, { ends: [0, 0], band: MAT.fuel }).items, [0, 0, -1]);
  /** Ball valve on a pipe: body with an open top, the ball, and the actuator that turns it. */
  const valve = (c, f, a, m, want = [0, 0.25, -1]) => { const p = c.getPointAt(f), x = c.getTangentAt(f).normalize(), y = v3(want).clone().normalize(); y.addScaledVector(x, -y.dot(x)).normalize(); const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
    return { at: [{ p, q, dir: y }], y, body: [[merge([new THREE.SphereGeometry(a * 1.55, 28, 18, 0, TAU, 0.62, PI - 0.62), new THREE.CylinderGeometry(a * 1.05, a * 1.05, a * 1.2, 24, 1, true).translate(0, a * 1.55, 0), ...[-1, 1].map((e) => cyl(a * 1.5, a * 1.5, a * 0.3, 36).rotateZ(PI / 2).translate(e * a * 1.5, 0, 0))]), MAT.steel], [new THREE.TorusGeometry(a * 1.58, a * 0.1, 8, 40).rotateY(PI / 2), m]],
      ball: [[merge([new THREE.SphereGeometry(a * 1.3, 28, 18), cyl(a * 0.28, a * 0.28, a * 1.2, 14).translate(0, a * 1.5, 0)]), MAT.bright], [merge([-1, 1].map((e) => new THREE.CircleGeometry(a * 0.95, 24).rotateY(PI / 2).translate(e * a * 1.31, 0, 0))), MAT.hole]],
      act: [[merge([cyl(a * 1.3, a * 1.3, a * 0.25, 30).translate(0, a * 2.25, 0), cyl(a * 0.75, a * 0.75, a * 1.3, 24).translate(0, a * 2.95, 0)]), MAT.steel], [box(a * 2.4, a * 1.1, a * 1.5).translate(0, a * 4.0, 0), MAT.dark]] }; };
  kit('ggValve', [1.05, 0.2, -0.2], [[gox, MAT.ox, 0.12], [gfu, MAT.fuel, -0.1]].map(([c, m, y]) => { const q = valve(c, 0.42, ga, m); return { items: [...q.body, ...q.act], at: [{ ...q.at[0], away: [0, y, -0.12] }] }; }));

  // ---- 8. main pipes and valves ---------------------------------------------------------------
  const line = (k, c, a, f, m, away, b) => {
    const dl = (a * 1.65) / c.getLength(), A = pipe(slice(c, 0, f - dl), a, MAT.steel), Z = pipe(slice(c, f + dl, 1), a, MAT.steel, { band: m }), q = valve(c, f, a, m), [x, y, z] = away, blen = a * 0.32 + b.d * 1.2;
    kit(`${k}Seal`, away, [{ items: ring(a), at: [A.faces[0], Z.faces[1]].map(({ p, dir }, i) => ({ p, dir, all: !cut, away: [0, i ? 0.05 : -0.05, 0] })) }]);
    add(`${k}LineA`, [x, y - 0.06, z], A.items, [0, 0, -1]); kit(`${k}Valve`, away, [{ items: q.body, at: q.at }]); kit(`${k}Ball`, [x, y, z - 0.12], [{ items: q.ball, at: q.at }]); kit(`${k}Actuator`, [x, y, z - 0.22], [{ items: q.act, at: q.at }]); add(`${k}LineB`, [x, y + 0.08, z], Z.items, [0, 0.3, -1]);
    kit(`${k}Bolt`, away, [boltSet(b, blen, [...A.bolts, ...Z.bolts].flat())]);
  };
  line('ox', curve([[X - 0.2 * s, y1 + yo, -ro * 1.04 - 0.5 * s], [X - 1.0 * s, y1 + yo + 0.2 * s, -ro - 0.8 * s], [Ro * 1.05, yd + 0.1 * Rc, -Ro * 0.85], [Rd * 0.55, yd - 0.0 * Rc, -Rd * 0.5]]), hw.pipes.ox.a, 0.36, MAT.ox, [0.3, 0.55, -0.42], B.oxLine);
  { const am = -0.62, q = Rm + a2 * 2.6; line('fuel', curve([[X - 0.2 * s, y1 + yfu, -rf * 1.04 - 0.5 * s], [X - 0.55 * s, y1 + yfu - 0.9 * s, -rf - 0.8 * s], [q * cos(am), ym + 0.32 * G.Ln, q * sin(am) - 0.2 * s], [(Rm + a2 * 0.95) * cos(am), ym + a2 * 0.75, (Rm + a2 * 0.95) * sin(am)]]), hw.pipes.fuel.a, 0.32, MAT.fuel, [0.3, -0.35, -0.5], B.fuelLine); }

  // ---- 9. inlets from the tanks ------------------------------------------------------------------
  const yh = max(yr, y1 + 3.9 * s), ribbed = (a, l, n = 9) => { const p = []; for (let i = 0; i <= n * 6; i++) p.push([a * (1.06 + 0.1 * sin((i / 6) * TAU)), -l / 2 + (l * i) / (n * 6)]); return new THREE.LatheGeometry(p.map(([q, y]) => new THREE.Vector2(q, y)), 36); };
  const inlet = (k, x, z, a, ya, m, mat, away, b, low) => { // elbow or spool, bellows, duct
    const lo = pipe(low, a, mat, { ends: [1, 0], n: b.n }), duct = pipe(curve([[x, ya + 0.38 * s, z], [x, (ya + yh) / 2 + 0.19 * s, z], [x, yh, z]]), a, mat, { ends: [0, 1], band: m, n: b.n });
    add(`${k}Inlet`, away, lo.items); kit(`${k}Bellows`, [away[0], away[1] + 0.1, away[2]], [{ items: [[ribbed(a, 0.36 * s), MAT.bright]], at: [{ p: [x, ya + 0.19 * s, z], dir: UP, all: true }] }]); add(`${k}Duct`, [away[0], away[1] + 0.2, away[2]], duct.items);
    return boltSet(b, a * 0.32 + b.d, lo.bolts[0].map((q) => ({ ...q, away: v3(q.away).add(new V(...away)).toArray() })));
  };
  const fx = X + 1.0 * s, fz = -1.75 * s, ya = y1 + 2.75 * s, i1 = inlet('ox', X, 0, hw.pipes.oxIn.a, ya, MAT.ox, MAT.alu, [PA, 0.82, 0], B.oxInlet, curve([[X, y1 + 2.55 * s, 0], [X, y1 + 2.65 * s, 0], [X, ya, 0]]));
  const i2 = inlet('fuel', fx + 0.15 * s, fz, hw.pipes.fuelIn.a, ya, MAT.fuel, MAT.steel, [0.95, 0.5, -0.4], B.fuelInlet, curve([[X + 0.5 * s, y1 + 0.72 * s, -0.68 * s], [fx - 0.1 * s, y1 + 0.95 * s, -1.4 * s], [fx + 0.15 * s, y1 + 1.8 * s, fz], [fx + 0.15 * s, y1 + 2.4 * s, fz], [fx + 0.15 * s, ya, fz]]));
  kit('inletBolt', [0, 0, 0], [i1, i2]);
  const mesh = (a) => { const l = [cyl(a * 0.98, a * 0.98, 0.02 * s, 32)], o = []; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (hypot(i, j) < 4.4) o.push(M4(new V(i * a * 0.2, 0.011 * s, j * a * 0.2))); return [[l[0], MAT.steel], [scatter(new THREE.CircleGeometry(a * 0.075, 8).rotateX(-PI / 2), o), MAT.hole]]; };
  kit('inletScreen', [0, 0, 0], [[X, 0, hw.pipes.oxIn.a, [PA, 1.1, 0]], [fx + 0.15 * s, fz, hw.pipes.fuelIn.a, [0.95, 0.78, -0.4]]].map(([x, z, a, away]) => ({ items: mesh(a), at: [{ p: [x, yh + 0.012 * s, z], dir: UP, all: true, away }] })));

  // ---- 10. turbine exhaust ----------------------------------------------------------------------
  const yb = -G.Ln * 0.86, clear = (y) => { let q = 0; for (const [x, rr] of G.pts) if (Math.abs(yl(x) - y) < G.Ln * 0.06) q = max(q, rr); return q; }, ea = 0.36 * s, xb = max(X, clear(yb) + ea * 2.4), ye = y1 + yT - 0.8 * s, exc = curve([[X, ye, 0], [X, ye - 0.4 * s, 0], [max(X, clear(yb * 0.6) + ea * 2), yb * 0.62, 0], [xb, yb, 0]]), exh = pipe(exc, ea, MAT.burnt, { ends: [1, 0], n: B.exhaust.n });
  kit('exhaustSeal', [PA, -0.7, 0], [{ items: ring(ea), at: [{ p: [X, ye, 0], dir: DOWN, all: true }] }]);
  add('exhaust', [PA, -0.78, 0], exh.items, DOWN);
  kit('exhaustBolt', [PA, -0.78, 0], [boltSet(B.exhaust, ea * 0.32 + 0.08 * s, exh.bolts[0])]);
  add('exhaustNozzle', [PA, -0.95, 0], [[merge([new THREE.CylinderGeometry(ea, ea * 1.55, ea * 2.4, 40, 1, true).translate(xb, yb - ea * 1.2, 0), new THREE.CylinderGeometry(ea * 1.55, ea * 1.62, ea * 0.16, 40, 1, true).translate(xb, yb - ea * 2.4, 0)]), MAT.burnt]], DOWN);
  { const pts = [], n = 6; for (let i = 0; i <= n * 20; i++) { const u = i / (n * 20), c = exc.getPointAt(0.3 + 0.32 * u), T = exc.getTangentAt(0.3 + 0.32 * u).normalize(), a = u * n * TAU, x = new V(0, 0, 1), y = T.clone().cross(x).normalize(); pts.push(c.addScaledVector(x, cos(a) * ea * 1.2).addScaledVector(y, sin(a) * ea * 1.2)); }
    add('heatExchanger', [PA + 0.18, -0.72, 0], [[new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 260, ea * 0.13, 8), MAT.copper]], DOWN); }
  { const c = exc.getPointAt(0.78), q = clear(c.y) + 0.06 * G.Rt; kit('exhaustHanger', [0.45, -0.72, 0], [-1, 1].map((e) => { const l = between([q * cos(0.22), c.y + ea * 0.3, e * q * sin(0.22)], [c.x - ea * 0.7, c.y, e * ea * 0.75]); return { items: [[merge([cyl(0.03 * Rc, 0.03 * Rc, l.len, 12), new THREE.SphereGeometry(0.05 * Rc, 12, 8).translate(0, l.len / 2, 0), new THREE.SphereGeometry(0.05 * Rc, 12, 8).translate(0, -l.len / 2, 0)]), MAT.steel]], at: [{ p: l.p, q: l.q, dir: [0, 0, e], away: [0, 0, e * 0.06] }] }; })); }

  // ---- 11. steering --------------------------------------------------------------------------------
  const act = [PI * 1.25, PI * 0.75].map((a) => { const yy = 0.35 * top, q = jr(yy) + 0.09 * Rc, l = between([cos(a) * q, yy, sin(a) * q], [cos(a) * Rf, yr - 0.09 * Rc, sin(a) * Rf]); return { ...l, a, out: new V(cos(a), 0, sin(a)) }; }), al = act[0].len;
  const actAt = act.map((l) => ({ p: l.p, q: l.q, dir: l.out, away: [l.out.x * 0.4, 0, l.out.z * 0.4] }));
  kit('actuators', [0, 0.05, 0], [{ items: [[merge([cyl(0.1 * Rc, 0.1 * Rc, al * 0.5, 28).translate(0, al * 0.22, 0), cyl(0.12 * Rc, 0.12 * Rc, al * 0.04, 28).translate(0, -al * 0.03, 0), cyl(0.12 * Rc, 0.12 * Rc, al * 0.04, 28).translate(0, al * 0.47, 0), box(0.12 * Rc, al * 0.3, 0.12 * Rc).translate(0.14 * Rc, al * 0.22, 0)]), MAT.dark]], at: actAt }]);
  kit('actuatorRod', [0, -0.1, 0], [{ items: [[merge([cyl(0.045 * Rc, 0.045 * Rc, al * 0.44, 20).translate(0, -al * 0.27, 0), new THREE.TorusGeometry(0.06 * Rc, 0.025 * Rc, 10, 24).translate(0, -al * 0.5, 0)]), MAT.bright]], at: actAt.map((q, i) => ({ ...q, dir: act[i].u.clone().negate() })) }]);
  kit('actuatorPin', [0, 0, 0], [{ items: [[merge([cyl(0.032 * Rc, 0.032 * Rc, 0.24 * Rc, 16), cyl(0.055 * Rc, 0.055 * Rc, 0.025 * Rc, 16).translate(0, 0.12 * Rc, 0)]), MAT.steel]], at: act.flatMap((l) => [-1, 1].map((e) => ({ p: l.p.clone().addScaledVector(l.u, e * al * 0.49), dir: [-l.out.z, 0, l.out.x], away: [l.out.x * 0.4 - l.out.z * 0.1, e * 0.06, l.out.z * 0.4 + l.out.x * 0.1] }))) }]);

  // ---- 12. control ---------------------------------------------------------------------------------
  const bx = -Ro * 1.3, by = top + 0.45 * Rc, bz = -0.55 * Rc, dC = B.controller.d;
  add('controller', [-0.42, 0.12, -0.1], [[box(0.2 * Rc, 0.46 * Rc, 0.56 * Rc).translate(bx, by, bz), MAT.dark], [merge(Array.from({ length: 6 }, (_, i) => box(0.05 * Rc, 0.4 * Rc, 0.02 * Rc).translate(bx - 0.12 * Rc, by, bz + (i - 2.5) * 0.08 * Rc))), MAT.steel], [strutGeo(0.42 * Rc, 0.03 * Rc).rotateZ(0.9).translate(bx + 0.2 * Rc, by - 0.32 * Rc, bz), MAT.steel]], [-1, 0, 0]);
  kit('controllerBolt', [-0.52, 0.12, -0.1], [boltSet(B.controller, 0.12 * Rc, [-1, 1].flatMap((a) => [-1, 1].map((b) => ({ p: [bx - 0.1 * Rc, by + a * 0.2 * Rc, bz + b * 0.25 * Rc], dir: [-1, 0, 0] }))))]);
  const tap = (list, own) => list.map(([a, f]) => { const y = top * f, q = jr(y) + 0.07 * Rc; return { p: [cos(a) * q, y, sin(a) * q], dir: [cos(a), 0, sin(a)], away: [cos(a) * own, 0, sin(a) * own] }; }), press = tap([[PI * 1.06, 0.9], [PI * 1.13, 0.6], [PI * 1.2, 0.3]], 0.22), temps = tap([[PI * 1.02, 0.5], [PI * 1.1, 0.12], [PI * 1.33, 0.88]], 0.22);
  kit('sensors', [0, 0, 0], [{ items: [[stub(0.035 * Rc, 0.2 * Rc), MAT.bright]], at: press }]);
  kit('thermo', [0, 0, 0], [{ items: [[stub(0.018 * Rc, 0.22 * Rc), MAT.bronze]], at: temps }]);
  add('harness', [-0.33, 0.04, -0.12], [[merge([...press, ...temps].map(({ p, dir }) => { const A = v3(p).clone().addScaledVector(v3(dir), 0.11 * Rc), M = v3(dir).clone().multiplyScalar(Ro * 1.35).setY((p[1] + by) / 2); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([A, M, new V(bx, by - 0.22 * Rc, bz)]), 24, 0.013 * Rc, 7); })), MAT.black]], [-1, 0, 0]);
  const hr = 0.3 * Rc, hp = new V(-Ro * 1.0, -0.15 * top, -Ro * 1.35), sealP = new V(X - 0.1 * s, y1 + 0.95 * s, -max(0.4 * s, br + 0.04 * s));
  { const out = new V(hp.x, 0, hp.z).normalize(), wall = (dy) => { const y = hp.y + dy; return out.clone().multiplyScalar(jr(y)).setY(y); }, ringAt = (dy) => hp.clone().addScaledVector(out, -hr * 1.03).add(new V(0, dy, 0)); // a hoop, and two arms welded to the jacket
    add('heliumStrap', [-0.3, -0.05, -0.36], [[merge([new THREE.TorusGeometry(hr * 1.04, 0.022 * Rc, 8, 40).rotateX(PI / 2).translate(hp.x, hp.y, hp.z), ...[-0.2, 0.2].map((e) => { const l = between(wall(e * Rc), ringAt(0)); return strutGeo(l.len, 0.03 * Rc).applyQuaternion(l.q).translate(l.p.x, l.p.y, l.p.z); })]), MAT.steel]], [out.x, 0, out.z]); }
  kit('heliumBottle', [-0.3, 0.08, -0.36], [{ items: [[new THREE.SphereGeometry(hr, 36, 24), MAT.black], [cyl(0.05 * Rc, 0.06 * Rc, 0.14 * Rc, 14).translate(0, hr + 0.04 * Rc, 0), MAT.bright]], at: [{ p: hp, dir: UP }] }]);
  add('heliumLine', [0.1, 0.12, -0.55], [[new THREE.TubeGeometry(curve([hp.clone().add(new V(0, hr + 0.1 * Rc, 0)), new V(-Ro * 0.7, 0.25 * top, -Ro * 1.55), new V(Ro * 0.7, 0.5 * top, -Ro * 1.6), sealP.clone().add(new V(-0.2 * s, 0.05 * s, -1.0 * s)), sealP]), 90, 0.022 * Rc, 9), MAT.bright]], [0, 0, -1]);

  // ---- drawing ---------------------------------------------------------------------------------------
  const M = new THREE.Matrix4(), p3 = new V(), q3 = new THREE.Quaternion(), one = new V(1, 1, 1), sp = new THREE.Quaternion();
  const benchBy = { injector: new V(0, Rc * 2.1, 0), pump: new V(2.2 * s, 0, 0) }, view = { boom: 0, turn: 0, bench: { injector: 0, pump: 0 } };
  /** Where a piece is now. */
  function pose(q, p = p3, u = q3, bench = q.part.bench ? view.bench[q.part.bench] : 0) {
    p.copy(q.home); u.copy(q.quat);
    if (view.turn && ROTOR.has(q.id)) { sp.setFromAxisAngle(UP, view.turn); p.sub(P).applyQuaternion(sp).add(P); u.premultiply(sp); }
    p.addScaledVector(q.away, view.boom).add(q.shift).addScaledVector(q.dir, q.loose); if (bench) p.addScaledVector(benchBy[q.part.bench], bench);
    if (q.spin) u.multiply(sp.setFromAxisAngle(UP, q.spin));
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
  return { root, parts, byId, pieces, hw, view, apply, pose, centre, hit, L, top: yh, bottom: -G.Ln, pump: P, s, Ro, inner: G.pts.map(([x, q]) => [q, yl(x)]), exitR: G.Re };
}
