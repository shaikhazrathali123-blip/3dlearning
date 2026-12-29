// Builds the whole drone in 3D from one solved design, in metres. Propellers, motors, arms, wires, screws and battery use the
// calculated sizes; circuit boards, camera, covers and brackets are drawn to suit them.
// The drone is a kit: every part type has one or more pieces, and each piece knows its fitted place and the direction it comes in from.
// y is up, z is forward. With `cut`, the outer half of each motor and the covers are left out.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hardware } from './joints.js';
import { MOTORS } from './flight.js';
import { MOTOR } from './physics.js';

const { PI, cos, sin, max, min, hypot, sqrt } = Math, TAU = PI * 2, V = THREE.Vector3;
export const PLUS = '#d95926', SIGNAL = '#3987e5';
const std = (color, metalness, roughness, extra) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
export const MAT = {
  carbon: std('#1a1c1f', 0.25, 0.5), copper: std('#c67a4a', 1, 0.32), steel: std('#8d959c', 1, 0.36), bright: std('#c9cfd4', 1, 0.2), alu: std('#b4babf', 0.9, 0.42), bell: std('#3b4148', 0.95, 0.3), lam: std('#6d7378', 1, 0.5), magnet: std('#aab0b4', 1, 0.16),
  bolt: std('#70777d', 1, 0.35), black: std('#15181a', 0.1, 0.6), dark: std('#2a2f34', 0.75, 0.5), chip: std('#1c1f22', 0.1, 0.45), pcb: std('#0f4a3c', 0.1, 0.5), pcb2: std('#16365e', 0.1, 0.5), gold: std('#d8a93f', 1, 0.3), white: std('#e6e6e0', 0, 0.35), foil: std('#b9bec2', 0.8, 0.4),
  rubber: std('#33383b', 0, 0.85), shell: std('#dfe3e2', 0.05, 0.38), lime: std('#a8d63c', 0.05, 0.42), plus: std(PLUS, 0.1, 0.5), signal: std(SIGNAL, 0.1, 0.5), glass: std('#1b2740', 0.6, 0.06), lens: std('#7f9fc4', 0.4, 0.05), prop: std('#1b1e20', 0.1, 0.36), led: std('#eafff4', 0, 0.3, { emissive: '#8fffd0', emissiveIntensity: 0.5 }), ceramic: std('#9a7b58', 0.1, 0.5), foam: std('#4b5156', 0, 0.95),
};
for (const [k, m] of Object.entries(MAT)) { m.name = k; m.side = THREE.DoubleSide; }
const face = {}; // cut faces are drawn flat and matt, as on a sectioned display motor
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
/** Flat shape in the x-z plane with holes, standing on y = 0. Outlines are lists of [x, z]. */
const plate = (outline, holes, h) => { const s = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z))); for (const q of holes) s.holes.push(q.length === 3 && !Array.isArray(q[0]) ? new THREE.Path().absarc(q[0], -q[1], q[2], 0, TAU, true) : new THREE.Path(q.map(([x, z]) => new THREE.Vector2(x, -z)))); return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 14 }).rotateX(-PI / 2); };
/** A chip: body, legs on two or four sides. */
const chip = (w, l, h, legs = 4, n = 6) => { const pins = []; for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n - 0.5) * 0.86; pins.push(box(w * 1.14, h * 0.12, (l * 0.4) / n).translate(0, h * 0.06, t * l)); if (legs === 4) pins.push(box((w * 0.4) / n, h * 0.12, l * 1.14).translate(t * w, h * 0.06, 0)); } return [[merge([box(w, h * 0.86, l).translate(0, h * 0.55, 0), cyl(w * 0.05, w * 0.05, h * 0.02, 10).translate(-w * 0.36, h * 0.985, -l * 0.36)]), MAT.chip], [merge(pins), MAT.steel]]; };
const tube = (pts, r, seg = 24, m = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v3), false, 'centripetal'), seg, r, m);
/** Propeller blade along +x, from the calculated chord and angle. Its front edge meets the air when it turns by `spin` about the upward axis. */
export function bladeGeo(prop, spin, x0 = 0.13) {
  const pos = [], idx = [], n = 30, m = 22, R = prop.R;
  for (let i = 0; i <= n; i++) {
    const x = x0 + (1 - x0) * sin((i / n) * PI / 2) ** 0.92, [cR, th0] = prop.blade(max(0.16, x)), root = min(1, max(0, (x - x0) / 0.16)), k = root * root * (3 - 2 * root), c = cR * R * (0.42 + 0.58 * k) * (i === n ? 0.35 : 1), th = th0 * (0.55 + 0.45 * k), t = 0.09 + 0.16 * (1 - k);
    for (let j = 0; j < m; j++) { const a = (j / m) * TAU, s = 0.5 - 0.5 * cos(a), h = 5 * t * (0.2969 * sqrt(s) - 0.126 * s - 0.3516 * s * s + 0.2843 * s ** 3 - 0.1036 * s ** 4) * (a < PI ? 1 : -1) + 0.05 * k * 4 * s * (1 - s), z = (s - 0.35) * c, y = h * c; pos.push(x * R, y * cos(th) - z * sin(th), (z * cos(th) + y * sin(th)) * spin); }
    if (i) for (let j = 0; j < m; j++) { const p = (i - 1) * m + j, q = (i - 1) * m + ((j + 1) % m); idx.push(p, q, p + m, q, q + m, p + m); }
  }
  for (let j = 1; j < m - 1; j++) idx.push(n * m, n * m + j, n * m + j + 1);
  return geo(pos, null, idx);
}
export const ROTOR = new Set(['bell', 'shaft', 'fluxRing', 'magnet', 'circlip', 'adapter', 'hub', 'blade', 'bladePin', 'hubTop', 'propBolt']);

export function build(r, { cut = false } = {}) {
  const { b, kb, tp, arm, motor: mo, D, R, d } = r, hw = hardware(r), B = hw.bolts, root = new THREE.Group(), parts = [], byId = {}, pieces = [], S = arm.a, rm = mo.r, a = arm.a;
  const turn4 = MOTORS.map((m) => new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(m.x, m.z)));

  /** One part type. Each form is a shape with the places it is used: p position, dir the way it comes in from, q turn, away its own exploded shift, m the motor it turns with. */
  function kit(id, away, forms, bench = null) {
    const node = new THREE.Group(), part = { id, node, pieces: [], forms: [], bench }; node.userData.part = id; let i = 0;
    for (const { items, at } of forms) {
      const list = items.filter(([g]) => g), bx = new THREE.Box3(); if (!list.length) continue; for (const [g] of list) { g.computeBoundingBox(); bx.union(g.boundingBox); }
      const places = at.filter((q) => !(cut && q.front)); if (!places.length) { i += at.length; continue; }
      const form = { meshes: list.map(([g, m]) => { const o = new THREE.InstancedMesh(g, m, places.length); o.frustumCulled = false; node.add(o); return o; }), shown: [] };
      for (const q of at) {
        const n = i++; if (!places.includes(q)) continue; const dir = v3(q.dir ?? UP).clone().normalize();
        const pc = { id, part, i: n, form, home: v3(q.p).clone(), quat: q.q ?? (q.turn === false ? new THREE.Quaternion() : along(dir)), dir, away: new V(...away).add(v3(q.away ?? [0, 0, 0])).multiplyScalar(S), mid: bx.getCenter(new V()), size: bx.getSize(new V()).length(), loose: 0, spin: 0, shift: new V(), hidden: false, m: q.m };
        part.pieces.push(pc); pieces.push(pc); (form.all ??= []).push(pc);
      }
      part.forms.push(form);
    }
    if (part.pieces.length) { root.add(node); parts.push(part); byId[id] = part; }
  }
  const centred = (items) => { const list = items.filter(([g]) => g), bx = new THREE.Box3(); for (const [g] of list) { g.computeBoundingBox(); bx.union(g.boundingBox); } const c = bx.getCenter(new V()); for (const [g] of list) g.translate(-c.x, -c.y, -c.z); return [list, c]; };
  /** A part modelled in its place. Its origin moves to its own centre so that it can be handled. */
  const add = (id, away, items, dir = UP, bench = null) => { const [list, c] = centred(items); kit(id, away, [{ items: list, at: [{ p: c, dir, turn: false }] }], bench); };
  /** Small parts placed upright at points [x, y, z]. */
  const set = (id, away, items, pts, bench = null, dir = UP) => kit(id, away, [{ items, at: pts.map((p) => (Array.isArray(p) ? { p, dir, turn: false } : { dir, turn: false, ...p })) }], bench);
  /** The same thing on all four arms. Shapes and places are given for one arm: x across, y up, z outward from the middle of the drone. */
  const arms = (id, away, items, dir = [0, 1, 0], bench = null, pts = null, spin = false) => {
    let list = items, at; if (!pts) { const [l, c] = centred(items); list = l; at = [{ p: c, dir, turn: false }]; } else at = pts.map((p) => (Array.isArray(p) ? { p, dir, turn: false } : { dir, ...p }));
    kit(id, [0, 0, 0], [{ items: list, at: turn4.flatMap((q, m) => at.map((s) => { const w = v3(s.dir).clone().normalize(); return { p: v3(s.p).clone().applyQuaternion(q), dir: w.clone().applyQuaternion(q), q: q.clone().multiply(s.q ?? (s.turn === false ? new THREE.Quaternion() : along(w))), away: new V(...away).add(v3(s.away ?? [0, 0, 0])).applyQuaternion(q), m: spin ? m : undefined, front: s.front }; })) }], bench);
  };
  const spin = (m, ...loops) => [[revolve(loops, { cut, seg: 72 }), m], [cut && caps(loops), cutMat(m)]], shiftZ = (items, y) => { for (const [g] of items) if (g) g.translate(0, y, a); return items; };
  const bolt = (j, len) => [[boltGeo(j.d, len), MAT.bolt]], sq = (x, z, y) => [[x, y, z], [-x, y, z], [-x, y, -z], [x, y, -z]];

  // ---- outline of the body and levels ----------------------------------------------------------------
  const wx = 0.85 * b, wz = 1.15 * b, reach = min((wx + wz) * 0.86, 0.93 * (a - R) * sqrt(2)), oct = (o = 0) => { const X = wx + o, Z = wz + o, q = reach + o * 1.41; return [[X, q - X], [q - Z, Z], [Z - q, Z], [-X, q - X], [-X, X - q], [Z - q, -Z], [q - Z, -Z], [X, X - q]]; };
  const y1 = tp + arm.h, y2 = y1 + tp, hb = 0.62 * b, y3 = y2 + hb, y4 = y3 + tp, legH = 1.28 * b, dA = B.arm.d, side = arm.w / 2 + dA * 1.15, rows = [0.45 * b, 0.45 * b + hw.row];
  const armHoles = turn4.flatMap((q) => rows.flatMap((z) => [-1, 1].map((e) => { const p = new V(e * side, 0, z).applyQuaternion(q); return [p.x, p.z, dA * 0.53]; }))), posts = [[0.8 * wx, 0.25 * wz], [0.3 * wx, 0.7 * wz]].flatMap(([x, z]) => [[x, z], [-x, z], [-x, -z], [x, -z]]), dP = B.plate.d, sp = 0.36 * b;
  const slotZ = (z, w, l) => [[-w, z - l], [w, z - l], [w, z + l], [-w, z + l]];

  // ---- 1. frame ------------------------------------------------------------------------------------------
  add('bottomPlate', [0, -0.22, 0], [[plate(oct(), [...armHoles, slotZ(0, 0.12 * b, 0.12 * b)], tp), MAT.carbon]]);
  const r0 = max(0.25 * b, 0.62 * arm.w), hw2 = arm.w / 2, inner = arm.t, end = a + rm * 0.4, tubeShape = new THREE.Shape([[-hw2, 0], [hw2, 0], [hw2, arm.h], [-hw2, arm.h]].map((p) => new THREE.Vector2(...p))); tubeShape.holes.push(new THREE.Path([[-hw2 + inner, inner], [-hw2 + inner, arm.h - inner], [hw2 - inner, arm.h - inner], [hw2 - inner, inner]].map((p) => new THREE.Vector2(...p))));
  arms('arm', [0, 0, 0.34], [[new THREE.ExtrudeGeometry(tubeShape, { depth: end - r0, bevelEnabled: false }).translate(0, tp, r0), MAT.carbon]], [0, 0, 1]);
  arms('armPlug', [0, 0, 0.52], [[merge([box(arm.w - 2 * inner, arm.h - 2 * inner, 0.09 * b).translate(0, tp + arm.h / 2, end - 0.045 * b), box(arm.w, arm.h, 0.02 * b).translate(0, tp + arm.h / 2, end + 0.01 * b)]), MAT.lime]], [0, 0, 1]);
  add('midPlate', [0, 0.1, 0], [[plate(oct(), [...armHoles, ...posts.map(([x, z]) => [x, z, dP * 0.52]), ...sq(sp, sp, 0).map((p) => [p[0], p[2], 0.0011])], tp).translate(0, y1, 0), MAT.carbon]]);
  arms('armBolt', [0, 0.26, 0], bolt(B.arm, 2 * tp + arm.h + dA * 0.9), UP, null, rows.flatMap((z) => [-1, 1].map((e) => [e * side, y2, z])));
  arms('armNut', [0, -0.4, 0], [[nutGeo(dA), MAT.bolt]], DOWN, null, rows.flatMap((z) => [-1, 1].map((e) => ({ p: [e * side, 0, z], dir: DOWN }))));
  set('standoff', [0, 0.2, 0], [[merge([cyl(dP * 1.05, dP * 1.05, hb, 6).translate(0, hb / 2, 0), cyl(dP * 0.48, dP * 0.48, tp, 12).translate(0, -tp / 2, 0)]), MAT.lime]], posts.map(([x, z]) => [x, y2, z]));

  // ---- 2. landing gear ------------------------------------------------------------------------------------
  const rl = min(a - rm * 2.4, 1.3 * b), dl = B.leg.d, lr = 0.05 * b, lean = 0.3 * b, legA = new V(0, tp - 0.09 * b, rl), legB = new V(0, -legH + 0.05 * b, rl + lean), axis = legB.clone().sub(legA), legLen = axis.length(), lq = along(axis);
  arms('legBracket', [0, -0.12, 0.1], [[merge([box(arm.w * 1.9, 0.035 * b, 0.42 * b).translate(0, tp - 0.0175 * b, rl), new THREE.CylinderGeometry(lr * 1.35, lr * 1.35, 0.16 * b, 20, 1, true).applyQuaternion(lq).translate(0, legA.y - 0.02 * b, rl + 0.01 * b)]), MAT.dark]], DOWN);
  arms('legScrew', [0, -0.24, 0.1], bolt(B.leg, 0.035 * b + arm.h * 0.4), DOWN, null, [-1, 1].map((e) => ({ p: [0, tp - 0.035 * b, rl + e * 0.16 * b], dir: DOWN })));
  arms('leg', [0, -0.36, 0.14], [[new THREE.CylinderGeometry(lr, lr, legLen, 20).applyQuaternion(lq).translate(0, (legA.y + legB.y) / 2, rl + lean / 2), MAT.carbon]], DOWN);
  arms('foot', [0, -0.5, 0.16], [[merge([new THREE.CapsuleGeometry(lr * 1.5, 0.3 * b, 6, 16).rotateX(PI / 2).translate(0, -legH + lr * 1.5, rl + lean), cyl(lr * 1.35, lr * 1.35, 0.14 * b, 16).applyQuaternion(lq).translate(0, legB.y + 0.05 * b, rl + lean * 0.96)]), MAT.rubber]], DOWN);

  // ---- 3. motors. Everything here is drawn about the motor axis, then moved to the end of the arm ----------
  const pad = 0.14 * rm, ym = y1 + pad, Ls = mo.L, s0 = 0.42 * rm, s1 = s0 + Ls, bore = 0.27 * rm, sd = hw.shaft.d / 2, dm = B.motor.d, rc = hw.circle, br = max(sd * 1.9, bore * 0.8), bh = 0.2 * rm, tubeR = bore * 1.18, fl = 0.13 * rm;
  const M_ = (id, away, items, dir, bench, sp) => arms(id, away, shiftZ(items, ym), dir, bench, null, sp);
  arms('motorPad', [0, 0.05, 0.34], shiftZ([[plate(Array.from({ length: 40 }, (_, i) => [cos(i / 40 * TAU) * rm * 1.12, sin(i / 40 * TAU) * rm * 1.12]), Array.from({ length: 4 }, (_, i) => [cos((i + 0.5) * PI / 2) * rc, sin((i + 0.5) * PI / 2) * rc, dm * 0.55]), pad), MAT.alu]], y1));
  const ring = max(rc - dm * 1.3, tubeR * 1.3);
  M_('motorBase', [0, 0.1, 0.34], [...spin(MAT.alu, [[br, 0], [rm * 0.98, 0], [rm * 0.98, fl], [tubeR + 0.08 * rm, fl], [tubeR, fl + 0.08 * rm], [tubeR, s1 + 0.1 * rm], [br, s1 + 0.1 * rm]])]);
  arms('motorBolt', [0, 0.17, 0.34], bolt(B.motor, fl + pad + arm.h * 0.25), UP, null, Array.from({ length: 4 }, (_, i) => { const q = (i + 0.5) * PI / 2; return { p: [cos(q) * rc, ym + fl, a + sin(q) * rc], turn: false, front: sin(q) > 0.01 }; }));
  const bearing = (y) => { const g = (br - sd) / 3; const it = [...spin(MAT.bright, rect(sd, sd + g * 0.8, y, y + bh)), ...spin(MAT.steel, rect(br - g * 0.8, br, y, y + bh))], n = 9, list = []; for (let i = 0; i < n; i++) { const q = ((i + 0.5) / n) * TAU; if (cut && sin(q) > 0.05) continue; list.push(new THREE.SphereGeometry(g * 0.62, 12, 8).translate(cos(q) * (sd + br) / 2, y + bh / 2, sin(q) * (sd + br) / 2)); } return [...it, [merge(list), MAT.bright]]; };
  M_('bearingLow', [0, 0.23, 0.34], bearing(0.04 * rm));
  const N = MOTOR.slots, tw = 0.2 * rm, r1 = 0.52 * rm, r2 = 0.86 * rm, lamShape = () => { const s = [], at = (rr, q) => [rr * cos(q), rr * sin(q)]; for (let i = 0; i < N; i++) { const q = (i / N) * TAU, h1 = Math.asin(tw / 2 / r1), h2 = Math.asin(tw / 2 / r2), tip = (PI / N) * 0.86; s.push(at(r1, q - h1), at(r2, q - h2), at(rm * 0.93, q - tip), at(rm, q - tip), at(rm, q - tip / 3), at(rm, q + tip / 3), at(rm, q + tip), at(rm * 0.93, q + tip), at(r2, q + h2), at(r1, q + h1)); } return s; };
  const half = (list) => (cut ? clipBack(list) : list);
  /** Keep the part of an outline with z <= 0. */
  function clipBack(p) { const o = []; p.forEach((q, i) => { const n = p[(i + 1) % p.length], ia = q[1] <= 0, ib = n[1] <= 0; if (ia) o.push(q); if (ia !== ib) { const t = q[1] / (q[1] - n[1]); o.push([q[0] + (n[0] - q[0]) * t, 0]); } }); return o; }
  const arc = (rr, n = 40) => Array.from({ length: n + 1 }, (_, i) => [rr * cos(PI + (i / n) * PI), rr * sin(PI + (i / n) * PI)]);
  const stack = (h, grow = 1) => { const o = lamShape().map(([x, z]) => [x * grow, z * grow]); if (!cut) return plate(o, [[0, 0, tubeR]], h); const c = clipBack(o), i0 = c.findIndex((p, i) => p[1] === 0 && c[(i + 1) % c.length][1] < 0), l = [...c.slice(i0), ...c.slice(0, i0)]; let k = l.length - 1; void k; return plate([...l, ...(l[0][0] > 0 ? arc(tubeR) : arc(tubeR).reverse())], [], h); };
  void half;
  M_('stator', [0, 0.32, 0.34], [[merge([0, 1, 2, 3, 4, 5, 6].map((i) => stack((Ls / 7) * 0.9).translate(0, s0 + (i * Ls) / 7, 0))), MAT.lam]]);
  M_('insulator', [0, 0.39, 0.34], [[merge([stack(0.035 * rm, 0.985).translate(0, s0 - 0.035 * rm, 0), stack(0.035 * rm, 0.985).translate(0, s1, 0)]), MAT.white]]);
  { const w = tw * 1.0, hC = Ls + 0.08 * rm, len = (r2 - r1) * 0.94, layers = 5, coils = []; for (let i = 0; i < layers; i++) { const s = new THREE.Shape(), X = w / 2 + 0.07 * rm, Y = hC / 2 + 0.07 * rm, c = 0.05 * rm; s.moveTo(-X + c, -Y); s.lineTo(X - c, -Y); s.quadraticCurveTo(X, -Y, X, -Y + c); s.lineTo(X, Y - c); s.quadraticCurveTo(X, Y, X - c, Y); s.lineTo(-X + c, Y); s.quadraticCurveTo(-X, Y, -X, Y - c); s.lineTo(-X, -Y + c); s.quadraticCurveTo(-X, -Y, -X + c, -Y); s.holes.push(new THREE.Path([[-w / 2, -hC / 2], [-w / 2, hC / 2], [w / 2, hC / 2], [w / 2, -hC / 2]].map((p) => new THREE.Vector2(...p)))); coils.push(new THREE.ExtrudeGeometry(s, { depth: (len / layers) * 0.86, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, r1 + ((i + 0.1) * len) / layers)); }
    arms('winding', [0, 0.32, 0.34], [[merge(coils), MAT.copper]], UP, null, Array.from({ length: N }, (_, i) => { const q = (i / N) * TAU, o = new V(cos(q), 0, sin(q)); return { p: [0, ym + (s0 + s1) / 2, a], dir: o, q: new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(o.x, o.z)), away: [o.x * 0.09, 0, o.z * 0.09], front: o.z > 0.01 }; })); }
  const re = max(1.35 * b, reach / sqrt(2) + 0.06 * b), escL = min(0.62 * b, (a - rm * 1.6 - re) * 0.72), ec = (re + a - rm * 1.45) / 2, ew = max(arm.w * 1.25, 0.24 * b), wr = max(hw.wire.d / 2, 0.0006), eb = y1 + 0.045 * b;
  arms('phaseLead', [0, 0.06, 0.26], [[tube([[0, ym + s0 * 0.55, a - rm * 0.7], [0, ym + s0 * 0.35, a - rm * 1.15], [0, eb + 0.03 * b, ec + escL / 2 + 0.05 * b], [0, eb + 0.02 * b, ec + escL / 2 - 0.03 * b]], wr), MAT.black]].map(([g, m]) => [g, m]), UP, null, [-1, 0, 1].map((e) => ({ p: [e * ew * 0.3, 0, 0], turn: false })));
  M_('bearingHigh', [0, 0.44, 0.34], bearing(s1 - bh * 0.95));
  // the rotor is put together above the motor
  const ri = rm * 1.035, rg = ri + 0.09 * rm, rb = rg + 0.06 * rm, ro = r.mr, yb0 = s0 - 0.14 * rm, yt = s1 + 0.3 * rm, cap = 0.12 * rm, spokes = Array.from({ length: 7 }, (_, i) => box(rb - 0.42 * rm, cap, 0.24 * rm).translate((rb + 0.42 * rm) / 2, yt + cap / 2, 0).rotateY((i / 7) * TAU));
  M_('bell', [0, 0.62, 0.34], [...spin(MAT.bell, [[rb, yb0], [ro, yb0], [ro, yt + cap * 0.6], [ro - 0.08 * rm, yt + cap], [rb - 0.1 * rm, yt + cap], [rb - 0.1 * rm, yt], [rb, yt]]), ...spin(MAT.bell, [[sd, yt - 0.06 * rm], [0.46 * rm, yt - 0.06 * rm], [0.46 * rm, yt + cap], [0.4 * rm, yt + cap * 1.35], [sd, yt + cap * 1.35]]), [merge(cut ? spokes.filter((_, i) => sin(-(i / 7) * TAU) <= 0.05) : spokes), MAT.bell]], UP, 'rotor', true);
  const hubY = yt + cap * 1.35, hubH = 0.3 * rm + 0.004, shTop = hubY + hubH * 1.9;
  M_('shaft', [0, 0.52, 0.34], [...spin(MAT.bright, [[0, -0.02 * rm], [sd * 0.8, -0.02 * rm], [sd, 0.02 * rm], [sd, shTop - sd * 0.3], [sd * 0.7, shTop], [0, shTop]])], DOWN, 'rotor', true);
  M_('fluxRing', [0, 0.55, 0.34], spin(MAT.steel, rect(rg, rb, yb0 + 0.02 * rm, yt - 0.02 * rm)), DOWN, 'rotor', true);
  { const P = MOTOR.poles, w = (TAU / P) * 0.86, s = new THREE.Shape(); s.absarc(0, 0, rg, -w / 2, w / 2, false); s.absarc(0, 0, ri, w / 2, -w / 2, true); const g = new THREE.ExtrudeGeometry(s, { depth: Ls * 1.04, bevelEnabled: false, curveSegments: 8 }).rotateX(-PI / 2);
    arms('magnet', [0, 0.49, 0.34], [[g, MAT.magnet]], DOWN, 'rotor', Array.from({ length: P }, (_, i) => { const q = ((i + 0.5) / P) * TAU; return { p: [0, ym + s0 - 0.02 * Ls, a], dir: DOWN, q: new THREE.Quaternion().setFromAxisAngle(UP, -q), front: sin(q) > 0.05 }; }), true); }
  M_('circlip', [0, -0.03, 0.34], spin(MAT.bright, rect(sd * 0.92, sd * 1.6, 0.0, 0.035 * rm)), DOWN, null, true);

  // ---- 4. power board --------------------------------------------------------------------------------------
  const yp = y2 + 0.09 * b, pt = 0.024 * b, ph = 0.42 * b, pc = yp + pt, c3 = (g, x, y, z) => g.map(([q, m]) => [q.translate(x, y, z), m]), chamf = (h, c) => [[h, h - c], [h - c, h], [c - h, h], [-h, h - c], [-h, c - h], [c - h, -h], [h - c, -h], [h, c - h]], brd = (h, y, m, holes = true) => [plate(chamf(h, 0.08 * b), holes ? sq(sp, sp, 0).map((p) => [p[0], p[2], 0.0012]) : [], pt).translate(0, y, 0), m];
  const pads = turn4.flatMap((q) => [-1, 1].map((e) => box(0.07 * b, pt * 0.3, 0.1 * b).applyQuaternion(q).translate(...new V(e * 0.07 * b, pc, 0.45 * b).applyQuaternion(q).toArray())));
  set('stackPost', [0, 0.12, 0], [[merge([cyl(0.0011, 0.0011, 0.54 * b, 12).translate(0, 0.27 * b, 0), cyl(0.0024, 0.0024, 0.09 * b, 6).translate(0, 0.045 * b, 0)]), MAT.bright]], sq(sp, sp, y2));
  add('pdb', [0, 0.17, 0], [brd(ph, yp, MAT.pcb2), [merge(pads), MAT.gold]]);
  set('powerNut', [0, 0.24, 0], [[cyl(0.0024, 0.0024, 0.045 * b, 6).translate(0, 0.0225 * b, 0), MAT.white]], sq(sp, sp, pc));
  add('shunt', [0, 0.23, 0], [[merge([box(0.05 * b, 0.025 * b, 0.05 * b).translate(-0.07 * b, 0, 0), box(0.05 * b, 0.025 * b, 0.05 * b).translate(0.07 * b, 0, 0)]).translate(0, pc + 0.0125 * b, -0.3 * b), MAT.copper], [box(0.09 * b, 0.02 * b, 0.05 * b).translate(0, pc + 0.018 * b, -0.3 * b), MAT.dark]]);
  add('currentChip', [0, 0.25, 0], c3(chip(0.07 * b, 0.09 * b, 0.025 * b, 2, 4), 0, pc, -0.18 * b));
  set('regulator', [0, 0.25, 0], chip(0.09 * b, 0.09 * b, 0.028 * b, 4, 4), [[-0.17 * b, pc, 0.05 * b], [0.17 * b, pc, 0.05 * b]]);
  set('inductor', [0, 0.28, 0], [[merge([box(0.12 * b, 0.07 * b, 0.12 * b).translate(0, 0.035 * b, 0), cyl(0.045 * b, 0.045 * b, 0.004 * b, 20).translate(0, 0.072 * b, 0)]), MAT.dark]], [[-0.17 * b, pc, 0.2 * b], [0.17 * b, pc, 0.2 * b]]);
  const cc = (k = 1) => [[box(0.03 * b * k, 0.028 * b * k, 0.03 * b * k).translate(0, 0.014 * b * k, 0), MAT.ceramic], [merge([-1, 1].map((e) => box(0.012 * b * k, 0.03 * b * k, 0.032 * b * k).translate(e * 0.021 * b * k, 0.015 * b * k, 0))), MAT.bright]];
  set('powerCap', [0, 0.24, 0], cc(1.3), [[-0.05, 0.05], [0.05, 0.05], [-0.05, 0.13], [0.05, 0.13], [-0.05, 0.21], [0.05, 0.21]].map(([x, z]) => [x * b, pc, z * b]));
  add('surgeDiode', [0, 0.24, 0], [[box(0.07 * b, 0.04 * b, 0.05 * b).translate(0.2 * b, pc + 0.02 * b, -0.2 * b), MAT.chip], [box(0.1 * b, 0.008 * b, 0.03 * b).translate(0.2 * b, pc + 0.004 * b, -0.2 * b), MAT.steel]]);
  const cr = 0.085 * b; add('bulkCap', [0, 0.12, -0.3], [[cyl(cr, cr, 0.36 * b, 28).rotateZ(PI / 2).translate(0, pc + 0.03 * b, -0.62 * b), MAT.dark], [cyl(cr * 1.01, cr * 1.01, 0.05 * b, 28).rotateZ(PI / 2).translate(0.15 * b, pc + 0.03 * b, -0.62 * b), MAT.white], [merge([-1, 1].map((e) => tube([[-0.18 * b, pc + 0.03 * b, -0.62 * b + e * 0.03 * b], [-0.25 * b, pc + 0.03 * b, -0.55 * b], [-0.1 * b + e * 0.06 * b, pc + 0.01 * b, -0.4 * b]], 0.008 * b, 16, 6))), MAT.steel]], [0, 0, -1]);
  const wm = hw.wire.main / 2 * 1.35, yK = y3 - 0.12 * b; kit('mainLead', [0, 0.14, -0.4], [-1, 1].map((e) => { const [l, c] = centred([[tube([[e * 0.11 * b, pc + 0.01 * b, -0.37 * b], [e * 0.13 * b, pc + 0.1 * b, -0.5 * b], [e * 0.2 * b, yK - 0.08 * b, -0.72 * b], [e * 0.045 * b, yK, -wz * 0.86]], wm, 30, 10), e > 0 ? MAT.plus : MAT.black]]); return { items: l, at: [{ p: c, dir: [0, 0, -1], turn: false }] }; }));
  add('mainPlug', [0, 0.16, -0.5], [[merge([box(0.2 * b, 0.1 * b, 0.16 * b), box(0.17 * b, 0.075 * b, 0.05 * b).translate(0, 0, -0.1 * b)]).translate(0, yK, -wz * 0.92), MAT.lime], [merge([-1, 1].map((e) => cyl(0.026 * b, 0.026 * b, 0.2 * b, 14).rotateX(PI / 2).translate(e * 0.045 * b, yK, -wz * 0.96))), MAT.gold]], [0, 0, -1]);

  // ---- 5. speed controllers on the arms ----------------------------------------------------------------------
  const et = 0.02 * b, eT = eb + et, el = (x, z) => [x * ew, eT, ec + z * escL], AX = [0, 0.16, 0.12];
  arms('thermalPad', [0, 0.08, 0.12], [[box(ew * 0.7, 0.045 * b, escL * 0.8).translate(0, y1 + 0.0225 * b, ec), MAT.foam]]);
  arms('escBoard', [0, 0.12, 0.12], [[box(ew, et, escL).translate(0, eb + et / 2, ec), MAT.pcb], [merge([-1, 0, 1].flatMap((e) => [box(ew * 0.2, et * 0.2, escL * 0.07).translate(e * ew * 0.3, eT, ec + escL * 0.45), ...(e ? [box(ew * 0.26, et * 0.2, escL * 0.07).translate(e * ew * 0.28, eT, ec - escL * 0.45)] : [])])), MAT.gold]]);
  arms('mosfet', AX, chip(ew * 0.2, escL * 0.12, 0.02 * b, 2, 4), UP, null, [-1, 0, 1].flatMap((e) => [0.12, 0.29].map((z) => el(e * 0.3, z))));
  arms('gateDriver', AX, chip(ew * 0.17, escL * 0.1, 0.018 * b, 4, 4), UP, null, [-1, 0, 1].map((e) => el(e * 0.3, -0.05)));
  arms('escMcu', AX, chip(ew * 0.3, escL * 0.17, 0.02 * b, 4, 6), UP, null, [el(0, -0.24)]);
  arms('escCap', AX, cc(max(0.7, min(1.3, ew / (0.24 * b) * 0.8))), UP, null, [[-0.34, -0.2], [-0.34, -0.3], [0.34, -0.2], [0.34, -0.3]].map(([x, z]) => el(x, z)));
  arms('heatSink', [0, 0.24, 0.12], [[merge([box(ew * 0.98, 0.014 * b, escL * 0.36).translate(0, eT + 0.03 * b, ec + escL * 0.205), ...Array.from({ length: 6 }, (_, i) => box(ew * 0.05, 0.05 * b, escL * 0.36).translate((i - 2.5) * ew * 0.18, eT + 0.06 * b, ec + escL * 0.205))]), MAT.alu]]);
  const inZ = 0.43 * b, wp = max(hw.wire.d / 2, 0.0006) * 1.15, feed = (e) => tube([[e * 0.07 * b, pc + 0.01 * b, inZ], [e * 0.08 * b, pc + 0.03 * b, inZ + 0.16 * b], [e * ew * 0.24, y2 + 0.07 * b, reach / sqrt(2) * 0.97], [e * ew * 0.28, eT + 0.02 * b, ec - escL * 0.6], [e * ew * 0.28, eT + 0.006 * b, ec - escL * 0.43]], wp, 30, 8);
  kit('powerWire', [0, 0, 0], [1, -1].map((e) => { const [l, c] = centred([[feed(e), e > 0 ? MAT.plus : MAT.black]]); return { items: l, at: turn4.map((q) => ({ p: c.clone().applyQuaternion(q), q, dir: UP, away: new V(e * 0.05, 0.3, 0.1).applyQuaternion(q) })) }; }));
  arms('signalWire', [0, 0.36, 0.1], [[tube([[0, pc + 0.02 * b, 0.4 * b], [0, y2 + 0.2 * b, 0.62 * b], [0, y2 + 0.09 * b, reach / sqrt(2) * 0.97], [0, eT + 0.04 * b, ec - escL * 0.55], [0, eT + 0.012 * b, ec - escL * 0.36]], 0.009 * b, 26, 6), MAT.signal]]);

  // ---- 6. flight controller, put together above the drone ------------------------------------------------------
  const yf = y2 + 0.36 * b, fc = yf + pt, F = (id, up, items, dir) => add(id, [0, up, 0], items, dir ?? UP, 'stack'), Fs = (id, up, items, pts) => set(id, [0, up, 0], items, pts.map(([x, z]) => [x * b, fc, z * b]), 'stack');
  const fh = 0.42 * b; F('fcBoard', 0.36, [brd(fh, yf, MAT.pcb), [merge(sq(sp, sp, yf).map((p) => new THREE.CylinderGeometry(0.0026, 0.0026, pt * 1.06, 20, 1, true).translate(p[0], p[1] + pt / 2, p[2]))), MAT.gold]]);
  set('grommet', [0, 0.32, 0], [[new THREE.LatheGeometry([[0.0012, -0.02 * b], [0.0036, -0.02 * b], [0.0036, 0], [0.0025, 0], [0.0025, pt], [0.0036, pt], [0.0036, pt + 0.02 * b], [0.0012, pt + 0.02 * b]].map((p) => new THREE.Vector2(...p)), 20), MAT.lime]], sq(sp, sp, yf), 'stack');
  F('fcMcu', 0.42, c3(chip(0.2 * b, 0.2 * b, 0.03 * b, 4, 12), 0, fc, 0)); Fs('imu', 0.43, chip(0.055 * b, 0.055 * b, 0.02 * b, 4, 3), [[-0.17, 0.2], [0.17, 0.2]]);
  F('crystal', 0.42, [[box(0.07 * b, 0.022 * b, 0.045 * b).translate(0.17 * b, fc + 0.011 * b, 0.02 * b), MAT.bright]]);
  F('barometer', 0.43, [[box(0.055 * b, 0.022 * b, 0.05 * b).translate(0, fc + 0.011 * b, 0.21 * b), MAT.bright], [cyl(0.006 * b, 0.006 * b, 0.002 * b, 10).translate(0.01 * b, fc + 0.0225 * b, 0.21 * b), MAT.black]]);
  F('baroFoam', 0.47, [[box(0.1 * b, 0.05 * b, 0.1 * b).translate(0, fc + 0.047 * b, 0.21 * b), MAT.foam]]);
  F('flash', 0.42, c3(chip(0.08 * b, 0.08 * b, 0.024 * b, 2, 4), -0.18 * b, fc, 0)); F('osdChip', 0.42, c3(chip(0.08 * b, 0.13 * b, 0.022 * b, 2, 7), -0.17 * b, fc, -0.2 * b)); F('fcRegulator', 0.42, c3(chip(0.06 * b, 0.05 * b, 0.022 * b, 2, 3), 0.17 * b, fc, -0.18 * b));
  Fs('fcCap', 0.42, cc(0.75), [[-0.06, 0.14], [0.06, 0.14], [-0.12, 0.09], [0.12, 0.09], [-0.12, -0.1], [0.12, -0.1], [-0.05, -0.15], [0.05, -0.15], [0.08, -0.22], [0.25, -0.24]]);
  Fs('fcLed', 0.42, [[box(0.03 * b, 0.014 * b, 0.018 * b).translate(0, 0.007 * b, 0), MAT.led]], [[0.25, 0.06], [0.25, 0.02], [0.25, -0.02]]);
  F('usbPort', 0.4, [[box(0.13 * b, 0.05 * b, 0.1 * b).translate(0, fc + 0.025 * b, -0.37 * b), MAT.bright], [box(0.1 * b, 0.022 * b, 0.02 * b).translate(0, fc + 0.025 * b, -0.415 * b), MAT.black]], UP);
  kit('socket', [0, 0.42, 0], [{ items: [[box(0.13 * b, 0.05 * b, 0.05 * b).translate(0, 0.025 * b, 0), MAT.white], [box(0.1 * b, 0.02 * b, 0.02 * b).translate(0, 0.03 * b, 0.018 * b), MAT.dark]], at: [[0.12, 0.38, 0], [-0.12, 0.38, 0], [0.38, 0.12, PI / 2], [0.38, -0.12, PI / 2], [-0.38, 0.12, -PI / 2], [-0.38, -0.12, -PI / 2]].map(([x, z, q]) => ({ p: [x * b, fc, z * b], dir: UP, q: new THREE.Quaternion().setFromAxisAngle(UP, q) })) }], 'stack');
  set('stackNut', [0, 0.5, 0], [[nutGeo(0.002), MAT.lime]], sq(sp, sp, fc + 0.02 * b));
  add('ribbon', [0.26, 0.3, 0], [[new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [0.12, 0.01], [0.13, 0.16], [0.02, 0.26], [0.01, 0.25], [0.115, 0.155], [0.105, 0.025], [0, 0.012]].map(([x, y]) => new THREE.Vector2(x * b, y * b))), { depth: 0.12 * b, bevelEnabled: false }).translate(0.4 * b, pc + 0.02 * b, -0.18 * b), MAT.signal]], [1, 0, 0]);

  // ---- 7. radio, navigation and sensors --------------------------------------------------------------------------
  const by = y2 + 0.02 * b, RX = 0.62 * b, card = (w, l, x, y, z, m) => [box(w, pt * 0.8, l).translate(x, y, z), m];
  add('rxBoard', [-0.42, 0.1, 0], [card(0.2 * b, 0.34 * b, -RX, by + 0.05 * b, -0.02 * b, MAT.pcb2), [merge([-1, 1].map((e) => box(0.03 * b, 0.05 * b, 0.05 * b).translate(-RX, by + 0.02 * b, -0.02 * b + e * 0.13 * b))), MAT.foam]]);
  add('rxChip', [-0.42, 0.15, 0], c3(chip(0.08 * b, 0.08 * b, 0.02 * b, 4, 5), -RX, by + 0.06 * b, 0)); add('rxShield', [-0.42, 0.2, 0], [[box(0.15 * b, 0.05 * b, 0.17 * b).translate(-RX, by + 0.088 * b, 0), MAT.bright]]);
  add('vtxBoard', [0.42, 0.1, 0], [card(0.22 * b, 0.38 * b, RX, by + 0.05 * b, 0, MAT.pcb2), [merge([-1, 1].map((e) => box(0.03 * b, 0.05 * b, 0.05 * b).translate(RX, by + 0.02 * b, e * 0.15 * b))), MAT.foam]]);
  add('vtxChip', [0.42, 0.15, 0], c3(chip(0.1 * b, 0.1 * b, 0.02 * b, 4, 6), RX, by + 0.06 * b, 0.04 * b)); add('vtxCooler', [0.42, 0.2, 0], [[merge([box(0.19 * b, 0.015 * b, 0.22 * b).translate(0, 0.0075 * b, 0), ...Array.from({ length: 7 }, (_, i) => box(0.012 * b, 0.06 * b, 0.22 * b).translate((i - 3) * 0.028 * b, 0.04 * b, 0))]).translate(RX, by + 0.082 * b, 0.02 * b), MAT.alu]]);
  add('buzzer', [-0.3, 0.12, -0.3], [[cyl(0.075 * b, 0.075 * b, 0.09 * b, 24).translate(-0.42 * b, by + 0.045 * b, -0.6 * b), MAT.black], [cyl(0.02 * b, 0.02 * b, 0.004 * b, 12).translate(-0.42 * b, by + 0.092 * b, -0.6 * b), MAT.hole ?? MAT.dark]]);
  add('visionBoard', [0, 0.1, 0.4], [[box(0.72 * b, 0.13 * b, pt).translate(0, y2 + 0.24 * b, wz * 0.84), MAT.pcb], [box(0.14 * b, 0.09 * b, 0.02 * b).translate(0, y2 + 0.24 * b, wz * 0.84 - 0.025 * b), MAT.chip]], [0, 0, 1]);
  kit('visionCam', [0, 0.1, 0.5], [{ items: [[merge([box(0.12 * b, 0.12 * b, 0.06 * b), cyl(0.045 * b, 0.05 * b, 0.05 * b, 24).rotateX(PI / 2).translate(0, 0, 0.05 * b)]), MAT.black], [new THREE.SphereGeometry(0.036 * b, 20, 10, 0, TAU, 0, PI / 2.6).rotateX(PI / 2).translate(0, 0, 0.05 * b), MAT.lens]], at: [-1, 1].map((e) => ({ p: [e * 0.27 * b, y2 + 0.24 * b, wz * 0.84 + 0.045 * b], dir: [0, 0, 1], turn: false })) }]);
  const zf = -0.42 * b; add('flowBoard', [0, -0.3, -0.12], [[box(0.4 * b, 0.05 * b, 0.26 * b).translate(0, -0.025 * b, zf), MAT.shell]], DOWN);
  add('flowLens', [0, -0.38, -0.12], [[cyl(0.06 * b, 0.07 * b, 0.05 * b, 24).translate(-0.1 * b, -0.075 * b, zf), MAT.dark], [new THREE.SphereGeometry(0.05 * b, 20, 10, 0, TAU, PI / 2, PI / 2).scale(1, 0.4, 1).translate(-0.1 * b, -0.1 * b, zf), MAT.lens]], DOWN);
  add('rangeSensor', [0.05, -0.38, -0.12], [[merge([cyl(0.028 * b, 0.028 * b, 0.02 * b, 18).translate(0.07 * b, -0.06 * b, zf), cyl(0.028 * b, 0.028 * b, 0.02 * b, 18).translate(0.14 * b, -0.06 * b, zf)]), MAT.glass]], DOWN);
  kit('flowScrew', [0, -0.42, -0.12], [{ items: [[boltGeo(0.002, 0.05 * b + tp), MAT.bolt]], at: [-1, 1].map((e) => ({ p: [e * 0.17 * b, -0.05 * b, zf + 0.09 * b], dir: DOWN })) }]);
  add('topPlate', [0, 0.62, 0], [[plate(oct(), [...posts.map(([x, z]) => [x, z, dP * 0.52]), slotZ(-wz * 0.8, 0.13 * b, 0.05 * b)], tp).translate(0, y3, 0), MAT.carbon]]);
  kit('plateScrew', [0, 0.7, 0], [{ items: bolt(B.plate, tp + dP * 2.2), at: posts.map(([x, z]) => ({ p: [x, y4, z], dir: UP })) }]);
  kit('rxAntenna', [0, 0.2, -0.45], [-1, 1].map((e) => { const pt0 = [e * 0.38 * b, y2 + 0.4 * b, -wz * 1.02], pt1 = [e * 0.75 * b, y2 + 0.75 * b, -wz * 1.4]; const [l, c] = centred([[tube([pt0, [e * 0.5 * b, y2 + 0.5 * b, -wz * 1.15], pt1], 0.016 * b, 16, 8), MAT.black], [box(0.09 * b, 0.05 * b, 0.05 * b).translate(...pt0), MAT.dark]]); return { items: l, at: [{ p: c, dir: [0, 0, -1], turn: false }] }; }));
  const ph2 = 0.75 * kb, zg = -(1.3 * kb + 0.2 * b), yg = y4 + 0.09 * b + ph2 + 0.14 * b, gr = 0.24 * b, gy = yg + 0.03 * b, G_ = (id, up, items, dir) => add(id, [0, up, -0.3], items, dir);
  G_('gpsFoot', 0.64, [[merge([box(0.24 * b, 0.03 * b, Math.abs(zg + wz * 0.72) + 0.2 * b).translate(0, y4 + 0.015 * b, (zg - wz * 0.72) / 2), new THREE.CylinderGeometry(0.05 * b, 0.05 * b, 0.12 * b, 18, 1, true).translate(0, y4 + 0.08 * b, zg)]), MAT.dark]]);
  G_('gpsMast', 0.74, [[cyl(0.036 * b, 0.036 * b, yg - y4 - 0.03 * b, 18).translate(0, (yg + y4 + 0.03 * b) / 2, zg), MAT.carbon]]);
  G_('gpsBase', 0.86, [[new THREE.LatheGeometry([[0, 0], [gr * 0.4, 0], [gr, 0.025 * b], [gr, 0.06 * b], [gr * 0.95, 0.06 * b], [gr * 0.95, 0.03 * b], [0, 0.02 * b]].map((p) => new THREE.Vector2(...p)), 40).translate(0, yg, zg), MAT.black]]);
  G_('gpsBoard', 0.92, [[cyl(gr * 0.9, gr * 0.9, pt * 0.8, 40).translate(0, gy + 0.015 * b, zg), MAT.pcb]]); G_('gpsChip', 0.955, c3(chip(0.09 * b, 0.09 * b, 0.02 * b, 4, 5), -0.12 * b, gy + 0.025 * b, zg)); G_('compass', 0.955, c3(chip(0.045 * b, 0.045 * b, 0.018 * b, 4, 3), 0.14 * b, gy + 0.025 * b, zg + 0.09 * b));
  G_('gpsPatch', 0.985, [[box(0.2 * b, 0.035 * b, 0.2 * b).translate(0.03 * b, gy + 0.062 * b, zg), MAT.ceramic], [box(0.15 * b, 0.004 * b, 0.15 * b).translate(0.03 * b, gy + 0.081 * b, zg), MAT.gold]]);
  G_('gpsCover', 1.06, [[new THREE.LatheGeometry([[gr, 0], [gr, 0.05 * b], [gr * 0.9, 0.085 * b], [gr * 0.5, 0.105 * b], [0, 0.11 * b]].map((p) => new THREE.Vector2(...p)), 40).translate(0, gy + 0.03 * b, zg), MAT.shell]]);
  kit('gpsScrew', [0, 0.8, -0.3], [{ items: [[boltGeo(0.002, 0.04 * b), MAT.bolt]], at: sq(gr * 0.6, gr * 0.6, 0).map(([x, , z]) => ({ p: [x, yg + 0.005 * b, zg + z], dir: DOWN })) }]);

  // ---- 8. camera on its three-axis gimbal -------------------------------------------------------------------------
  const zc = 0.62 * wz, cy0 = -0.62 * b, K = (id, dy, dz, items, dir = DOWN) => add(id, [0, dy, 0.16 + dz], items, dir, 'camera'), gm = (rr, l) => merge([cyl(rr, rr, l, 32), cyl(rr * 0.7, rr * 0.7, l * 1.08, 24)]);
  add('gimbalPlate', [0, -0.28, 0.16], [[plate([[-0.27, -0.27], [0.27, -0.27], [0.27, 0.27], [-0.27, 0.27]].map(([x, z]) => [x * b, z * b]), [], 0.02 * b).translate(0, -0.02 * b, zc), MAT.dark]], DOWN);
  set('gimbalBolt', [0, -0.33, 0.16], [[boltGeo(B.camera.d, tp + 0.02 * b).rotateX(PI), MAT.bolt]], sq(0.21 * b, 0.1 * b, 0).map((p) => ({ p: [p[0], -0.02 * b, zc + p[2]], dir: DOWN })));
  set('damper', [0, -0.36, 0.16], [[new THREE.LatheGeometry([[0.025, 0], [0.05, -0.02], [0.062, -0.055], [0.05, -0.09], [0.025, -0.11]].map(([x, y]) => new THREE.Vector2(x * b, y * b)), 24), MAT.lime]], sq(0.21 * b, 0.21 * b, 0).map((p) => [p[0], -0.02 * b, zc + p[2]]), null, DOWN);
  K('gimbalFrame', -0.42, 0, [[plate([[-0.27, -0.27], [0.27, -0.27], [0.27, 0.27], [-0.27, 0.27]].map(([x, z]) => [x * b, z * b]), [], 0.02 * b).translate(0, -0.15 * b, zc), MAT.alu]]);
  K('yawMotor', -0.48, 0, [[gm(0.12 * b, 0.1 * b).translate(0, -0.2 * b, zc), MAT.dark]]);
  K('yawArm', -0.54, 0, [[merge([cyl(0.1 * b, 0.1 * b, 0.025 * b, 28).translate(0, -0.265 * b, zc), box(0.09 * b, 0.03 * b, 0.36 * b).translate(0, -0.265 * b, zc - 0.19 * b), box(0.09 * b, 0.4 * b, 0.03 * b).translate(0, -0.46 * b, zc - 0.36 * b), cyl(0.1 * b, 0.1 * b, 0.03 * b, 28).rotateX(PI / 2).translate(0, cy0, zc - 0.36 * b)]), MAT.alu]]);
  K('rollMotor', -0.6, -0.06, [[gm(0.11 * b, 0.09 * b).rotateX(PI / 2).translate(0, cy0, zc - 0.3 * b), MAT.dark]], [0, 0, 1]);
  K('rollArm', -0.6, 0, [[merge([cyl(0.095 * b, 0.095 * b, 0.022 * b, 28).rotateX(PI / 2).translate(0, cy0, zc - 0.243 * b), box(0.36 * b, 0.09 * b, 0.022 * b).translate(0.18 * b, cy0, zc - 0.243 * b), box(0.026 * b, 0.09 * b, 0.28 * b).translate(0.355 * b, cy0, zc - 0.115 * b), cyl(0.095 * b, 0.095 * b, 0.026 * b, 28).rotateZ(PI / 2).translate(0.355 * b, cy0, zc)]), MAT.alu]], [0, 0, 1]);
  K('pitchMotor', -0.6, 0.04, [[gm(0.11 * b, 0.09 * b).rotateZ(PI / 2).translate(0.297 * b, cy0, zc), MAT.dark]], [-1, 0, 0]);
  K('cameraCase', -0.6, 0.08, [[merge([box(0.46 * b, 0.03 * b, 0.32 * b).translate(0, 0.165 * b, 0), box(0.46 * b, 0.03 * b, 0.32 * b).translate(0, -0.165 * b, 0), box(0.03 * b, 0.33 * b, 0.32 * b).translate(0.215 * b, 0, 0), box(0.03 * b, 0.33 * b, 0.32 * b).translate(-0.215 * b, 0, 0), box(0.43 * b, 0.33 * b, 0.02 * b).translate(0, 0, -0.15 * b)]).translate(0.015 * b, cy0, zc), MAT.shell]], [0, 0, 1]);
  K('imageBoard', -0.6, 0.14, [[box(0.34 * b, 0.27 * b, 0.02 * b).translate(0, cy0, zc - 0.1 * b), MAT.pcb]], [0, 0, 1]); K('imageSensor', -0.6, 0.18, [[box(0.17 * b, 0.13 * b, 0.014 * b).translate(0, cy0, zc - 0.083 * b), MAT.chip], [box(0.14 * b, 0.1 * b, 0.004 * b).translate(0, cy0, zc - 0.075 * b), MAT.lens]], [0, 0, 1]);
  K('irFilter', -0.6, 0.21, [[box(0.18 * b, 0.14 * b, 0.008 * b).translate(0, cy0, zc - 0.062 * b), MAT.glass]], [0, 0, 1]);
  K('lensBarrel', -0.6, 0.25, [[new THREE.LatheGeometry([[0.115, -0.05], [0.15, -0.05], [0.15, 0.12], [0.165, 0.12], [0.165, 0.26], [0.125, 0.26], [0.115, 0.2]].map(([x, y]) => new THREE.Vector2(x * b, y * b)), 48).rotateX(PI / 2).translate(0, cy0, zc), MAT.black]], [0, 0, 1]);
  kit('lens', [0, -0.6, 0.16 + 0.3], [[0.0, 0.1, 0.022], [0.07, 0.105, 0.016], [0.14, 0.11, 0.026]].map(([z, q, t], i) => ({ items: [[new THREE.SphereGeometry(q * b, 32, 16).scale(1, 1, t / q), MAT.lens]], at: [{ p: [0, cy0, zc + (z + 0.01) * b], dir: [0, 0, 1], turn: false, away: [0, 0, i * 0.04] }] })), 'camera');
  K('caseFront', -0.6, 0.48, [[plate([[-0.215, -0.165], [0.2, -0.165], [0.2, 0.165], [-0.215, 0.165]].map(([x, z]) => [(x + 0.015) * b, z * b]), [[0, 0, 0.17 * b]], 0.02 * b).rotateX(PI / 2).translate(0, cy0, zc + 0.15 * b), MAT.shell]], [0, 0, 1]);
  K('lensGlass', -0.6, 0.54, [[cyl(0.14 * b, 0.14 * b, 0.012 * b, 40).rotateX(PI / 2).translate(0, cy0, zc + 0.252 * b), MAT.glass], [new THREE.TorusGeometry(0.145 * b, 0.016 * b, 10, 48).translate(0, cy0, zc + 0.26 * b), MAT.lime]], [0, 0, 1]);
  add('cameraCable', [-0.14, -0.4, 0.06], [[tube([[-0.05 * b, 0, zc - 0.32 * b], [-0.12 * b, -0.16 * b, zc - 0.42 * b], [-0.16 * b, -0.45 * b, zc - 0.46 * b], [-0.1 * b, cy0, zc - 0.2 * b]], 0.018 * b, 26, 8), MAT.signal]], [-1, 0, 0]);

  // ---- 9. battery ----------------------------------------------------------------------------------------------------
  const yq = y4 + 0.035 * b, W2 = 1.2 * kb, L2 = 2.6 * kb, wall = 0.035 * kb, n = d.cells, ch = (ph2 - 2 * wall) / n, yc0 = yq + 0.025 * b, P_ = (id, up, items, dir) => add(id, [0, up, 0], items, dir ?? UP, 'pack'), bodyL = L2 * 0.82, zb = L2 * 0.05;
  add('batteryTray', [0, 0.78, 0], [[merge([box(W2 * 1.08, 0.02 * b, L2 * 1.02).translate(0, y4 + 0.01 * b, 0), ...[-1, 1].map((e) => box(0.02 * b, 0.1 * b, L2 * 1.02).translate(e * W2 * 0.55, y4 + 0.05 * b, 0))]), MAT.dark]]);
  add('gripPad', [0, 0.82, 0], [[box(W2 * 0.94, 0.03 * b, L2 * 0.9).translate(0, y4 + 0.035 * b, 0), MAT.lime]]);
  P_('packTub', 0.92, [[merge([box(W2, wall, L2), box(wall, ph2 * 0.8, L2).translate(W2 / 2 - wall / 2, ph2 * 0.4, 0), box(wall, ph2 * 0.8, L2).translate(-W2 / 2 + wall / 2, ph2 * 0.4, 0), box(W2, ph2 * 0.8, wall).translate(0, ph2 * 0.4, L2 / 2 - wall / 2), box(W2, ph2 * 0.8, wall).translate(0, ph2 * 0.4, -L2 / 2 + wall / 2)]).translate(0, yc0 + wall / 2, 0), MAT.black]]);
  kit('cell', [0, 1, 0], [{ items: [[merge([box(W2 * 0.86, ch * 0.86, bodyL), box(W2 * 0.92, ch * 0.2, bodyL * 1.015)]), MAT.foil], [box(W2 * 0.4, ch * 0.88, bodyL * 0.4), MAT.signal]], at: Array.from({ length: n }, (_, i) => ({ p: [0, yc0 + wall + (i + 0.5) * ch, zb], dir: UP, turn: false, away: [0, i * 0.045, 0] })) }], 'pack');
  const zt = zb - bodyL / 2 - 0.035 * L2, tabAt = (e) => Array.from({ length: n }, (_, i) => ({ p: [e * (i % 2 ? -1 : 1) * W2 * 0.24, yc0 + wall + (i + 0.5) * ch, zt], dir: [0, 0, -1], turn: false, away: [0, i * 0.045, -0.1] }));
  kit('cellTab', [0, 1, 0], [{ items: [[box(W2 * 0.2, max(0.0004, ch * 0.08), 0.07 * L2), MAT.alu]], at: tabAt(1) }, { items: [[box(W2 * 0.2, max(0.0004, ch * 0.08), 0.07 * L2), MAT.copper]], at: tabAt(-1) }], 'pack');
  if (n > 1) kit('busBar', [0, 1.02, -0.18], [{ items: [[box(W2 * 0.18, ch * 1.12, 0.012 * L2), MAT.bright]], at: Array.from({ length: n - 1 }, (_, i) => ({ p: [(i % 2 ? 1 : -1) * W2 * 0.24, yc0 + wall + (i + 1) * ch, zt - 0.035 * L2], dir: [0, 0, -1], turn: false, away: [0, i * 0.045, 0] })) }], 'pack');
  const ybm = yc0 + ph2 - wall * 1.2; P_('bms', 1.32, [[box(W2 * 0.8, 0.016 * kb, 0.1 * L2).rotateX(PI / 2).translate(0, yc0 + ph2 * 0.5, -L2 / 2 + wall * 1.9), MAT.pcb], [merge(Array.from({ length: 4 }, (_, i) => box(0.09 * W2, ph2 * 0.09, 0.02 * kb).translate((i - 1.5) * W2 * 0.17, yc0 + ph2 * 0.5, -L2 / 2 + wall * 2.5))), MAT.chip]]); void ybm;
  P_('balanceLead', 1.4, [[merge(Array.from({ length: n + 1 }, (_, i) => tube([[(i / n - 0.5) * W2 * 0.55, yc0 + ph2 * 0.55, -L2 / 2 + wall * 2.4], [(i / n - 0.5) * W2 * 0.4 + W2 * 0.08, yc0 + ph2 * 0.9, -L2 / 2 + wall * 3], [W2 * 0.28 + i * 0.012 * kb, yc0 + ph2 * 0.97, -L2 / 2 - 0.01 * kb], [W2 * 0.3 + i * 0.012 * kb, yc0 + ph2 * 0.8, -L2 / 2 - 0.12 * kb]], 0.006 * kb, 16, 5))), MAT.signal], [box(0.16 * kb + n * 0.012 * kb, 0.08 * kb, 0.1 * kb).translate(W2 * 0.3 + n * 0.006 * kb, yc0 + ph2 * 0.76, -L2 / 2 - 0.14 * kb), MAT.white]]);
  P_('packLid', 1.48, [[merge([box(W2, wall, L2).translate(0, ph2 - wall / 2, 0), box(W2 * 1.01, ph2 * 0.14, wall).translate(0, ph2 * 0.93, L2 / 2), ...[-1, 1].map((e) => box(wall, ph2 * 0.16, L2).translate(e * W2 * 0.5, ph2 * 0.9, 0))]).translate(0, yc0, 0), MAT.black], [box(W2 * 0.6, wall * 0.3, L2 * 0.5).translate(0, yc0 + ph2 + wall * 0.1, 0), MAT.lime]]);
  const jb = [0, yc0 + ph2 * 0.35, -L2 / 2 - 0.02 * kb]; kit('packLead', [0, 0.95, -0.28], [-1, 1].map((e) => { const [l, c] = centred([[tube([[e * 0.12 * kb, jb[1], jb[2] + 0.04 * kb], [e * 0.16 * b, jb[1] - 0.05 * b, jb[2] - 0.12 * b], [e * 0.2 * b, y3 + 0.02 * b, min(jb[2], -wz) - 0.26 * b], [e * 0.045 * b, yK, -wz * 0.92 - 0.24 * b], [e * 0.045 * b, yK, -wz * 0.92 - 0.16 * b]], wm, 36, 10), e > 0 ? MAT.plus : MAT.black]]); return { items: l, at: [{ p: c, dir: [0, 0, -1], turn: false }] }; }));
  add('packPlug', [0, 0.2, -0.72], [[box(0.22 * b, 0.12 * b, 0.14 * b).translate(0, yK, -wz * 0.92 - 0.14 * b), MAT.lime]], [0, 0, -1]);
  const sr = (z) => { const X = W2 / 2 * 1.13, t = 0.018 * b, yb = y4 - tp * 0.2, yT = yc0 + ph2 + wall * 0.5; return plate([[-X - t, 0], [X + t, 0], [X + t, yT - yb + t], [-X - t, yT - yb + t]], [[[-X, t * 0.4], [-X, yT - yb], [X, yT - yb], [X, t * 0.4]]], 0.2 * kb).rotateX(PI / 2).translate(0, 2 * (yT - yb + t) * 0 + yb + (yT - yb + t), 0).rotateX(0).translate(0, 0, z - 0.1 * kb); };
  kit('strap', [0, 1.62, 0], [-1, 1].map((e) => { const [l, c] = centred([[sr(0), MAT.rubber]]); c.y = (y4 + yc0 + ph2 + wall) / 2; return { items: l, at: [{ p: c.add(new V(0, 0, e * 0.6 * kb)), dir: UP, turn: false }] }; }));
  set('buckle', [0, 1.72, 0], [[merge([box(0.3 * kb, 0.03 * b, 0.26 * kb), box(0.16 * kb, 0.05 * b, 0.05 * kb)]), MAT.dark]], [-1, 1].map((e) => [W2 * 0.25, yc0 + ph2 + wall + 0.03 * b, e * 0.6 * kb]));

  // ---- 10. covers and lights -------------------------------------------------------------------------------------------
  if (!cut) {
    const o1 = oct(0.05 * b), o0 = oct(0.025 * b), halfOf = (e) => { const f = (l) => l.filter(([x]) => x * e > 0).sort((p, q) => q[1] - p[1]), A = f(o1), I = f(o0); return plate([[0, A[0][1]], ...A, [0, A.at(-1)[1]], [0, I.at(-1)[1]], ...I.reverse(), [0, I[0][1] < 0 ? -I[0][1] : I[0][1]]], [], hb * 0.985); };
    kit('sideCover', [0, 0.05, 0], [1, -1].map((e) => { const [l, c] = centred([[halfOf(e).translate(0, y2 + hb * 0.008, 0), MAT.shell]]); return { items: l, at: [{ p: c, dir: [e, 0, 0], turn: false, away: [e * 0.62, 0, 0] }] }; }));
    const sx = wx + 0.05 * b; kit('coverScrew', [0, 0.05, 0], [{ items: [[boltGeo(0.002, 0.05 * b), MAT.bolt]], at: [1, -1].flatMap((e) => [-1, 1].flatMap((z) => [0.12, 0.88].map((y) => ({ p: [e * sx, y2 + hb * y, z * max(0.02 * b, (reach - wx) * 0.7)], dir: [e, 0, 0], away: [e * 0.72, 0, 0] })))) }]);
    add('noseWindow', [0, 0.1, 0.66], [[box(0.8 * b, 0.2 * b, 0.02 * b).translate(0, y2 + 0.24 * b, wz + 0.06 * b), MAT.glass]], [0, 0, 1]);
    kit('vent', [0, 0.05, 0], [{ items: [[merge(Array.from({ length: 5 }, (_, i) => box(0.02 * b, 0.018 * b, 0.26 * b).translate(0, (i - 2) * 0.045 * b, 0))), MAT.dark]], at: [1, -1].map((e) => ({ p: [e * sx, y2 + hb * 0.5, 0], dir: [e, 0, 0], turn: false, away: [e * 0.78, 0, 0] })) }]);
    add('powerButton', [0.2, 0.1, -0.6], [[cyl(0.05 * b, 0.05 * b, 0.03 * b, 24).rotateX(PI / 2).translate(0.32 * b * min(1, (reach - wz) / (0.4 * b)), y2 + 0.42 * b, -wz - 0.06 * b), MAT.lime]], [0, 0, -1]);
  }
  arms('armLight', [0, -0.14, 0.4], [[box(arm.w * 0.7, 0.02 * b, 0.12 * b).translate(0, tp - 0.01 * b, a - rm * 0.4), MAT.pcb], [merge([-1, 1].map((e) => box(arm.w * 0.16, 0.012 * b, 0.03 * b).translate(e * arm.w * 0.18, tp - 0.026 * b, a - rm * 0.4))), MAT.led]], DOWN);
  arms('lightCover', [0, -0.2, 0.42], [[new THREE.SphereGeometry(1, 24, 12, 0, TAU, PI / 2, PI / 2).scale(arm.w * 0.5, 0.06 * b, 0.1 * b).translate(0, tp, a - rm * 0.4), MAT.white]], DOWN);

  // ---- 11. propellers, always last ----------------------------------------------------------------------------------------
  const nb = d.blades, dp = B.prop.d, pinR = max(0.55 * rm, 0.055 * R), pinD = hw.blade.pin, hr = pinR + pinD * 2.2, h1 = hubY, ht = max(0.1 * rm, 0.0012), rootH = max(0.16 * rm, 0.0025), bx = sd + dp * 1.3, yBl = ym + h1 + ht + rootH / 2;
  const lobes = (h, holes) => plate(Array.from({ length: 96 }, (_, i) => { const q = (i / 96) * TAU, k = max(0, cos((nb * q) % TAU)); const rr = bx + dp * 1.4 + (hr - bx - dp * 1.4) * k ** 1.5; return [cos(q) * rr, sin(q) * rr]; }), [[0, 0, sd * 1.02], ...Array.from({ length: nb }, (_, i) => [cos(i / nb * TAU) * pinR, sin(i / nb * TAU) * pinR, pinD * 0.52]), ...holes], h), bq = [PI / nb, PI / nb + PI].map((q) => (nb % 2 ? q + PI / 2 : q)), bh2 = bq.map((q) => [cos(q) * bx, sin(q) * bx, dp * 0.53]);
  M_('hub', [0, 0.78, 0.34], [[lobes(ht, bh2).translate(0, h1, 0), MAT.alu]], UP, null, true);
  kit('blade', [0, 0, 0], [1, -1].map((s) => { const g = bladeGeo(r.prop, s), rt = merge([g, cyl(pinD * 1.9, pinD * 1.9, rootH, 24).translate(pinR, 0, 0), box(R * 0.14 - pinR + pinD * 2, rootH * 0.8, pinD * 2.6).translate((pinR + R * 0.14 + pinD) / 2, 0, 0)]); return { items: [[rt, MAT.prop], [merge([box(R * 0.05, rootH * 0.3, r.prop.blade(0.95)[0] * R * 0.6).translate(R * 0.9, -rootH * 0.02, 0)]), s > 0 ? MAT.lime : MAT.white]], at: MOTORS.flatMap((m, i) => (m.spin === s ? Array.from({ length: nb }, (_, k) => { const q = turn4[i].clone().multiply(new THREE.Quaternion().setFromAxisAngle(UP, -(k / nb) * TAU)); return { p: new V(0, yBl, a).applyQuaternion(turn4[i]), dir: UP, q, away: new V(0, 0.9, 0.34).applyQuaternion(turn4[i]), m: i }; }) : [])) }; }));
  M_('hubTop', [0, 1.0, 0.34], [[lobes(ht, bh2).translate(0, h1 + ht + rootH, 0), MAT.lime]], UP, null, true);
  arms('bladePin', [0, 1.08, 0.34], [[merge([cyl(pinD / 2, pinD / 2, 2 * ht + rootH, 14).translate(0, -(2 * ht + rootH) / 2, 0), cyl(pinD * 0.9, pinD * 0.9, pinD * 0.35, 18).translate(0, pinD * 0.17, 0)]), MAT.bright]], UP, null, Array.from({ length: nb }, (_, k) => { const q = (k / nb) * TAU; return { p: [cos(q) * pinR, ym + h1 + 2 * ht + rootH, a + sin(q) * pinR], turn: false }; }), true);
  arms('propBolt', [0, 1.14, 0.34], bolt(B.prop, 2 * ht + rootH + cap * 1.6), UP, null, bq.map((q) => ({ p: [cos(q) * bx, ym + h1 + 2 * ht + rootH, a + sin(q) * bx], turn: false })), true);

  // ---- drawing -------------------------------------------------------------------------------------------------------------
  const M = new THREE.Matrix4(), p3 = new V(), q3 = new THREE.Quaternion(), one = new V(1, 1, 1), sq4 = new THREE.Quaternion(), hubs = turn4.map((q) => new V(0, 0, a).applyQuaternion(q));
  const benchBy = { rotor: new V(0, 0.45 * rm + s1 + 1.5 * rm, 0), stack: new V(0, 1.15 * b, 0), camera: new V(0, 0, 1.5 * b), pack: new V(0, 1.5 * b, 0) }, view = { boom: 0, turn: [0, 0, 0, 0], bench: { rotor: 0, stack: 0, camera: 0, pack: 0 } };
  /** Where a piece is now. */
  function pose(q, p = p3, u = q3, bench = q.part.bench ? view.bench[q.part.bench] : 0) {
    p.copy(q.home); u.copy(q.quat);
    if (q.m !== undefined && view.turn[q.m]) { sq4.setFromAxisAngle(UP, view.turn[q.m]); p.sub(hubs[q.m]).applyQuaternion(sq4).add(hubs[q.m]); u.premultiply(sq4); }
    p.addScaledVector(q.away, view.boom).add(q.shift).addScaledVector(q.dir, q.loose); if (bench) p.addScaledVector(benchBy[q.part.bench], bench);
    if (q.spin) u.multiply(sq4.setFromAxisAngle(UP, q.spin));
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
  return { root, parts, byId, pieces, hw, view, unit: b, apply, pose, centre, hit, S, top: gy + 0.14 * b, bottom: -legH, legH, hubs, yProp: yBl, yMotor: ym, motorTop: ym + shTop, bay: [y2, y3], stand: y1, wz, wx, rm };
}
