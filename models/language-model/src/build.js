// Builds the machine in 3D. A language model has no body: it is a list of numbers and the sums done with them. Here each group of numbers
// gets a plate, and each sum gets a unit, in the order in which they are used. Every coloured cell is one real number.
// The machine is a kit: each part type has one or more pieces, and each piece knows its place and the direction it comes in from.
// x runs along the text (24 lanes), y is up, the way the numbers travel, z is towards you.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { D, H, L, CTX, V as VOC, HD, FF, table, softmax } from './model.js';
import { Screen, Sign, scaleOf, share } from './screen.js';
import { show } from './token.js';

const { PI, cos, sin } = Math, TAU = PI * 2, V = THREE.Vector3, UP = new V(0, 1, 0), FRONT = [0, 0, 1], BACK = [0, 0, -1];
const std = (color, metalness, roughness, extra) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
export const MAT = {
  frame: std('#2b303b', 0.8, 0.42), dark: std('#1a1e27', 0.6, 0.5), black: std('#12151b', 0.2, 0.6), steel: std('#8d959c', 1, 0.36), bright: std('#c9cfd4', 1, 0.2), gold: std('#d8a93f', 1, 0.3), copper: std('#c67a4a', 1, 0.32), shell: std('#d9dbe6', 0.05, 0.38), chip: std('#20232e', 0.2, 0.4),
  glass: std('#6f7bb0', 0.1, 0.1, { transparent: true, opacity: 0.16, depthWrite: false }), smoke: std('#05070b', 0.1, 0.4, { transparent: true, opacity: 0.55 }), light: std('#cfc8ff', 0, 0.3, { emissive: '#8f80ff', emissiveIntensity: 1.3 }), lime: std('#a99cff', 0.1, 0.4), hot: std('#ff8d5c', 0.1, 0.4, { emissive: '#d95926', emissiveIntensity: 0.35 }), blue: std('#3987e5', 0.1, 0.4),
};
for (const [k, m] of Object.entries(MAT)) { m.name = k; if (k !== 'glass') m.side = THREE.DoubleSide; }
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (a, b, h, n = 24) => new THREE.CylinderGeometry(a, b, h, n);
const merge = (list) => mergeGeometries(list.map((g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; }));
const tube = (pts, r, seg = 60) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V(...p)), false, 'centripetal', 0.5), seg, r, 10);
const hoop = (w, h, d, t) => merge([box(w, t, d).translate(0, (h - t) / 2, 0), box(w, t, d).translate(0, -(h - t) / 2, 0), box(t, h, d).translate((w - t) / 2, 0, 0), box(t, h, d).translate(-(w - t) / 2, 0, 0)]);

export const STEP = 0.096, lane = (i) => (i - (CTX - 1) / 2) * STEP;
const WX = 2.5, Z = 0.64;
/** The floors, from the bottom: input, then attention and feed-forward for each layer, then output. */
export const FLOORS = (() => { let y = 0; return [['input', 0.5], ...Array.from({ length: L }, () => [['att', 0.42], ['ff', 0.31]]).flat(), ['out', 0.62]].map(([kind, h], i) => { const f = { kind, y, h, i, layer: kind === 'att' || kind === 'ff' ? (i - 1) >> 1 : null }; y += h; return f; }); })();
export const TOP = FLOORS.at(-1).y + FLOORS.at(-1).h;
const ringY = (j) => (j ? FLOORS[j].y + FLOORS[j].h - 0.055 : FLOORS[0].y + 0.43), RZ = 0.5; // where the numbers of floor j join the rails

export function build() {
  const root = new THREE.Group(), parts = [], byId = {}, pieces = [], S = 1;
  const lift = (i) => (i - 3.5) * 0.34; // how far a floor moves when the machine is taken apart
  /** One part type. Each form is a shape with the places it is used: p position, dir the way it comes in from, away its own exploded shift. */
  function kit(id, forms) {
    const node = new THREE.Group(), part = { id, node, pieces: [], forms: [], bench: null }; node.userData.part = id;
    for (const { items, at } of forms) {
      const bx = new THREE.Box3(); for (const [g] of items) { g.computeBoundingBox(); bx.union(g.boundingBox); }
      const form = { meshes: items.map(([g, m]) => { const o = new THREE.InstancedMesh(g, m, at.length); o.frustumCulled = false; node.add(o); return o; }), shown: [], all: [] };
      for (const q of at) { const pc = { id, part, i: part.pieces.length, form, home: new V(...q.p), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(q.tilt ?? 0, 0, 0)), dir: new V(...(q.dir ?? [0, 1, 0])).normalize(), away: new V(...(q.away ?? [0, 0, 0])), mid: bx.getCenter(new V()), size: bx.getSize(new V()).length(), loose: 0, spin: 0, shift: new V(), hidden: false }; part.pieces.push(pc); pieces.push(pc); form.all.push(pc); }
      part.forms.push(form);
    }
    root.add(node); parts.push(part); byId[id] = part;
  }
  /** A shape used at many places. */
  const set = (id, items, at) => kit(id, [{ items, at }]);
  /** A flat screen in a frame: w × h, facing you. */
  const plate = (scr, w, h, d = 0.016, frame = MAT.frame) => [[new THREE.PlaneGeometry(w, h).translate(0, 0, d / 2 + 0.001), scr.mat], [new THREE.PlaneGeometry(w, h).rotateY(PI).scale(1, 1, 1).translate(0, 0, -d / 2 - 0.001), scr.mat], [merge([box(w, h, d), hoop(w + 0.022, h + 0.022, d * 1.5, 0.011)]), frame]];
  const scr = { q: [], k: [], v: [], att: [], n1: [], o: [], n2: [], up: [], ub: [], gate: [], down: [], db: [], rail: [] }, atts = FLOORS.filter((f) => f.kind === 'att'), ffs = FLOORS.filter((f) => f.kind === 'ff'), F0 = FLOORS[0], FO = FLOORS.at(-1);

  // ---- 1. frame --------------------------------------------------------------------------------
  set('base', [[merge([box(WX + 0.9, 0.06, 2 * Z + 0.1).translate(0, -0.05, 0), box(WX, 0.05, 0.42).translate(0, -0.055, Z + 0.24)]), MAT.dark], [merge([box(WX + 0.9, 0.012, 0.012).translate(0, -0.03, Z + 0.052), box(WX, 0.012, 0.012).translate(0, -0.035, Z + 0.452)]), MAT.light]], [{ p: [0, 0, 0], away: [0, lift(0) - 0.12, 0] }]);
  set('foot', [[merge([cyl(0.09, 0.11, 0.05, 32).translate(0, -0.025, 0), cyl(0.05, 0.05, 0.03).translate(0, 0.012, 0)]), MAT.black]], [-1, 1].flatMap((x) => [-1, 1].map((z) => ({ p: [x * (WX / 2 + 0.3), -0.1, z * (Z - 0.1)], dir: [0, -1, 0], away: [0, lift(0) - 0.35, 0] }))));
  kit('post', FLOORS.map((f) => ({ items: [[merge([box(0.045, f.h - 0.024, 0.045), box(0.06, 0.03, 0.06).translate(0, -f.h / 2 + 0.03, 0)]), MAT.frame]], at: [-1, 1].flatMap((x) => [-1, 1].map((z) => ({ p: [x * (WX / 2 - 0.02), f.y + f.h / 2 - (f.i ? 0 : 0.01), z * (Z - 0.03)], away: [x * 0.16, lift(f.i), 0] }))) })));
  const deck = () => [[merge([box(WX + 0.02, 0.022, 0.05).translate(0, 0, Z - 0.03), box(WX + 0.02, 0.022, 0.05).translate(0, 0, -Z + 0.03), box(0.05, 0.022, 2 * Z).translate(WX / 2 - 0.02, 0, 0), box(0.05, 0.022, 2 * Z).translate(-WX / 2 + 0.02, 0, 0)]), MAT.frame], [box(WX - 0.08, 0.008, RZ - 0.06 + Z).translate(0, 0, (RZ - 0.06 - Z) / 2), MAT.glass]];
  set('deck', deck(), FLOORS.slice(1).map((f) => ({ p: [0, f.y, 0], away: [0, lift(f.i) - 0.05, 0] })));
  set('lightBar', [[box(WX - 0.1, 0.01, 0.01), MAT.light]], FLOORS.slice(1).map((f) => ({ p: [0, f.y, Z + 0.003], dir: FRONT, away: [0, lift(f.i) - 0.05, 0.08] })));
  set('roof', [[box(WX + 0.02, 0.03, 2 * Z), MAT.dark], [box(WX - 0.1, 0.01, 0.01).translate(0, 0, Z + 0.003), MAT.light]], [{ p: [0, TOP, 0], away: [0, lift(7) + 0.3, 0] }]);

  // ---- 2. input ---------------------------------------------------------------------------------
  const zT = Z + 0.24, up0 = (z = 0, y = 0) => [0, lift(0) + y, z];
  set('tray', [[merge([box(WX - 0.04, 0.02, 0.38), box(WX - 0.04, 0.05, 0.02).translate(0, 0.02, 0.19)]), MAT.frame]], [{ p: [0, 0, zT], away: up0(0.35) }]);
  set('reader', [[merge([box(WX - 0.1, 0.035, 0.05), box(0.03, 0.08, 0.05).translate(-WX / 2 + 0.05, -0.03, 0), box(0.03, 0.08, 0.05).translate(WX / 2 - 0.05, -0.03, 0)]), MAT.shell], [box(WX - 0.2, 0.006, 0.02).translate(0, -0.019, 0), MAT.light]], [{ p: [0, 0.2, zT - 0.13], away: up0(0.35, 0.2) }]);
  const tiles = Array.from({ length: CTX }, (_, i) => new Sign(64, 256, `tile${i}`, true));
  kit('tile', tiles.map((s, i) => ({ items: [[new THREE.PlaneGeometry(0.082, 0.32).rotateX(-PI / 2).translate(0, 0.0125, 0), s.mat], [box(0.086, 0.024, 0.326), MAT.dark]], at: [{ p: [lane(i), 0.045, zT + 0.02], tilt: 0.12, away: up0(0.6) }] })));
  const rows = VOC / 4; scr.tok = Array.from({ length: 4 }, (_, i) => new Screen(rows, D, `tok${i}`));
  kit('tokTable', scr.tok.map((s, i) => ({ items: plate(s, 0.575, 0.36), at: [{ p: [(i - 1.5) * 0.605, 0.23, -0.12], away: up0(-0.4) }] })));
  set('finder', [[merge([box(0.012, 0.012, 0.32).translate(0, 0, 0), cyl(0.016, 0.016, 0.03, 16).rotateX(PI / 2).translate(0, 0, -0.17)]), MAT.gold]], Array.from({ length: CTX }, (_, i) => ({ p: [lane(i), 0.41, 0.12], dir: FRONT, away: up0(-0.05, 0.12) })));
  scr.pos = new Screen(CTX, D, 'posTable'); set('posTable', plate(scr.pos, CTX * STEP, 0.24), [{ p: [0, 0.18, 0.3], away: up0(0.1) }]);
  const ring = [[new THREE.TorusGeometry(0.032, 0.0085, 10, 28).rotateX(PI / 2), MAT.lime], [merge([box(0.05, 0.006, 0.006), box(0.006, 0.006, 0.05)]), MAT.bright]], rings = (j, z) => Array.from({ length: CTX }, (_, i) => ({ p: [lane(i), ringY(j), RZ], dir: FRONT, away: [0, lift(j), z] }));
  set('posAdd', ring, rings(0, 0.3));

  // ---- 3. attention, once in every layer -----------------------------------------------------------
  const bay = (h) => (h - (H - 1) / 2) * 0.6, a3 = (f, z, y = 0, x = 0) => [x, lift(f.i) + y, z], normPlate = (list, name, floors, z) => floors.map((f, l) => { const s = new Screen(D, 2, `${name}${l}`); list[l] = s; return { items: plate(s, 2.3, 0.045), at: [{ p: [0, f.y + 0.055, 0.37], dir: FRONT, away: a3(f, z) }] }; });
  kit('normA', normPlate(scr.n1, 'n1', atts, 0.42));
  for (const [id, key, dx] of [['qPlate', 'q', -0.185], ['kPlate', 'k', 0], ['vPlate', 'v', 0.185]]) kit(id, atts.flatMap((f, l) => Array.from({ length: H }, (_, h) => { const s = new Screen(D, HD, `${key}${l}${h}`); scr[key].push(s); return { items: plate(s, 0.168, 0.1, 0.014, { q: MAT.blue, k: MAT.hot, v: MAT.lime }[key]), at: [{ p: [bay(h) + dx, f.y + 0.085, 0.24], dir: FRONT, away: a3(f, 0.28) }] }; })));
  const per = (y, z, zz, dir = FRONT, dx = 0) => atts.flatMap((f) => Array.from({ length: H }, (_, h) => ({ p: [bay(h) + dx, f.y + y, z], dir, away: a3(f, zz) })));
  set('dotUnit', [[merge([box(0.3, 0.03, 0.07), box(0.02, 0.05, 0.05).translate(-0.12, 0.03, 0), box(0.02, 0.05, 0.05).translate(0.12, 0.03, 0)]), MAT.chip], [merge(Array.from({ length: HD }, (_, i) => cyl(0.006, 0.006, 0.01, 10).translate((i - (HD - 1) / 2) * 0.018, 0.02, 0.01))), MAT.gold]], per(0.035, 0.13, 0.14));
  set('scaler', [[cyl(0.03, 0.034, 0.03, 24).rotateX(PI / 2), MAT.shell], [box(0.006, 0.026, 0.006).translate(0, 0.008, 0.017), MAT.hot]], per(0.05, 0.185, 0.18, FRONT, 0.25));
  set('gridFrame', [[merge([hoop(0.36, 0.36, 0.05, 0.022), box(0.36, 0.36, 0.008).translate(0, 0, -0.024)]), MAT.frame]], per(0.215, 0.02, -0.05));
  kit('attGrid', atts.flatMap((f, l) => Array.from({ length: H }, (_, h) => { const s = new Screen(CTX, CTX, `att${l}${h}`); scr.att.push(s); return { items: [[new THREE.PlaneGeometry(0.312, 0.312).translate(0, 0, 0.005), s.mat], [box(0.314, 0.314, 0.008), MAT.black]], at: [{ p: [bay(h), f.y + 0.215, 0.02], dir: FRONT, away: a3(f, 0.0) }] }; })));
  { const t = new THREE.Shape(); t.moveTo(-0.143, 0.156); t.lineTo(0.156, 0.156); t.lineTo(0.156, -0.143); t.closePath(); set('mask', [[new THREE.ExtrudeGeometry(t, { depth: 0.006, bevelEnabled: false }), MAT.smoke], [(() => { const g = box(0.424, 0.004, 0.008).rotateZ(-PI / 4).translate(0.0065, 0.0065, 0.004); return g; })(), MAT.lime]], per(0.215, 0.034, 0.08)); }
  set('joinBar', [[merge([box(2.36, 0.035, 0.05), ...Array.from({ length: H }, (_, h) => box(0.05, 0.05, 0.12).translate(bay(h), 0, 0.08))]), MAT.steel]], atts.map((f) => ({ p: [0, f.y + 0.05, -0.18], dir: BACK, away: a3(f, -0.22) })));
  kit('oPlate', atts.map((f, l) => { const s = new Screen(D, D, `o${l}`); scr.o[l] = s; return { items: plate(s, 2.3, 0.3), at: [{ p: [0, f.y + 0.2, -0.34], dir: BACK, away: a3(f, -0.42) }] }; }));
  kit('addA', atts.map((f) => ({ items: ring, at: rings(f.i, 0.3) })));

  // ---- 4. feed-forward, once in every layer ------------------------------------------------------------
  kit('normF', normPlate(scr.n2, 'n2', ffs, 0.42));
  kit('upPlate', ffs.map((f, l) => { const s = new Screen(FF, D, `up${l}`); scr.up[l] = s; return { items: plate(s, 2.3, 0.115), at: [{ p: [0, f.y + 0.085, 0.22], dir: FRONT, away: a3(f, 0.26) }] }; }));
  kit('upBias', ffs.map((f, l) => { const s = new Screen(FF, 1, `ub${l}`); scr.ub[l] = s; return { items: plate(s, 2.3, 0.012, 0.02, MAT.gold), at: [{ p: [0, f.y + 0.163, 0.22], away: a3(f, 0.26, 0.06) }] }; }));
  const GB = 12, GN = FF / GB; kit('gate', ffs.flatMap((f, l) => Array.from({ length: GB }, (_, i) => { const s = new Screen(GN, 1, `gate${l}-${i}`); scr.gate.push(s); return { items: [[new THREE.PlaneGeometry(0.176, 0.03).translate(0, 0, 0.0215), s.mat], [merge([box(0.184, 0.045, 0.04), box(0.03, 0.07, 0.03).translate(0, -0.055, 0)]), MAT.shell]], at: [{ p: [(i - (GB - 1) / 2) * 0.192, f.y + 0.115, 0.08], dir: FRONT, away: a3(f, 0.06) }] }; })));
  kit('downPlate', ffs.map((f, l) => { const s = new Screen(FF, D, `down${l}`); scr.down[l] = s; return { items: plate(s, 2.3, 0.18), at: [{ p: [0, f.y + 0.145, -0.1], dir: BACK, away: a3(f, -0.22) }] }; }));
  kit('downBias', ffs.map((f, l) => { const s = new Screen(D, 1, `db${l}`); scr.db[l] = s; return { items: plate(s, 2.3, 0.012, 0.02, MAT.gold), at: [{ p: [0, f.y + 0.257, -0.1], away: a3(f, -0.22, 0.06) }] }; }));
  kit('addF', ffs.map((f) => ({ items: ring, at: rings(f.i, 0.3) })));

  // ---- 5. rails: one for every token, all the way up -------------------------------------------------------
  const segs = Array.from({ length: 2 * L + 1 }, (_, j) => [ringY(j) + 0.012, j < 2 * L ? ringY(j + 1) - 0.012 : FO.y + 0.14]);
  kit('rail', segs.flatMap(([a, b], j) => Array.from({ length: CTX }, (_, i) => { const s = new Screen(1, D, `rail${j}-${i}`); (scr.rail[j] ??= [])[i] = s; const h = b - a; return { items: [[new THREE.PlaneGeometry(0.044, h).translate(0, 0, 0.011), s.mat], [box(0.052, h, 0.018), MAT.black]], at: [{ p: [lane(i), (a + b) / 2, RZ], dir: FRONT, away: [0, (lift(j) + lift(j + 1)) / 2, 0.46] }] }; })));

  // ---- 6. output ----------------------------------------------------------------------------------------
  const oa = (z, y = 0, x = 0) => [x, lift(7) + y, z]; scr.nf = new Screen(D, 2, 'nf'); set('normOut', plate(scr.nf, 2.3, 0.045), [{ p: [0, FO.y + 0.055, 0.37], dir: FRONT, away: oa(0.2) }]);
  const RW = 1.5; set('ribbon', [[box(RW, TOP - 0.3, 0.008), MAT.copper], [merge([box(RW + 0.06, 0.05, 0.07).translate(0, (TOP - 0.3) / 2, 0.03), box(RW + 0.06, 0.05, 0.07).translate(0, -(TOP - 0.3) / 2, 0.03)]), MAT.black]], [{ p: [0, 0.2 + (TOP - 0.3) / 2, -Z - 0.03], dir: BACK, away: [0, 0, -0.75] }]);
  scr.score = new Screen(64, 8, 'score'); set('scoreWall', plate(scr.score, 2.3, 0.3), [{ p: [0, FO.y + 0.33, -0.36], dir: BACK, away: oa(-0.35) }]);
  set('softUnit', [[merge([box(2.2, 0.05, 0.12), box(2.2, 0.02, 0.05).translate(0, 0.03, 0)]), MAT.chip], [merge(Array.from({ length: 32 }, (_, i) => box(0.012, 0.012, 0.08).translate((i - 15.5) * 0.068, 0.032, 0))), MAT.gold]], [{ p: [0, FO.y + 0.05, -0.06], dir: BACK, away: oa(-0.08) }]);
  const TOPN = 10, rowH = 0.046, rowY = (i) => FO.y + 0.56 - i * rowH, tags = Array.from({ length: TOPN }, (_, i) => new Sign(384, 48, `tag${i}`)); scr.chance = Array.from({ length: TOPN }, (_, i) => new Screen(200, 1, `chance${i}`));
  kit('chanceBar', scr.chance.map((s, i) => ({ items: [[new THREE.PlaneGeometry(1.68, 0.032).translate(0, 0, 0.011), s.mat], [box(1.69, 0.04, 0.02), MAT.black]], at: [{ p: [0.32, rowY(i), 0.18], dir: FRONT, away: oa(0.42) }] })));
  kit('chanceTag', tags.map((s, i) => ({ items: [[new THREE.PlaneGeometry(0.6, 0.04).translate(0, 0, 0.011), s.mat], [box(0.61, 0.043, 0.02), MAT.dark]], at: [{ p: [-0.85, rowY(i), 0.18], dir: FRONT, away: oa(0.42, 0, -0.1) }] })));
  const yr = TOP + 0.015, onTop = (x) => ({ p: [x, yr, 0.2], away: oa(0, 0.5) });
  set('heatDial', [[merge([cyl(0.13, 0.14, 0.03, 48).translate(0, 0.015, 0), cyl(0.085, 0.095, 0.07, 48).translate(0, 0.06, 0)]), MAT.dark], [merge([box(0.014, 0.01, 0.08).translate(0, 0.098, 0.045), ...Array.from({ length: 11 }, (_, i) => { const a = ((i / 10) * 270 - 135) * PI / 180; return box(0.006, 0.004, 0.022).rotateY(-a).translate(sin(a) * 0.115, 0.032, -cos(a) * 0.115); })]), MAT.hot]], [onTop(-0.75)]);
  set('topGate', [[merge([box(0.5, 0.03, 0.26).translate(0, 0.015, 0), box(0.03, 0.2, 0.2).translate(-0.22, 0.12, 0), box(0.03, 0.2, 0.2).translate(0.22, 0.12, 0), box(0.47, 0.03, 0.2).translate(0, 0.21, 0)]), MAT.dark], [merge(Array.from({ length: 9 }, (_, i) => box(0.012, 0.17, 0.012).translate((i - 4) * 0.045, 0.115, 0))), MAT.bright]], [onTop(-0.05)]);
  set('dice', [[merge([cyl(0.15, 0.16, 0.03, 48).translate(0, 0.015, 0), new THREE.TorusGeometry(0.13, 0.008, 10, 48).rotateX(PI / 2).translate(0, 0.035, 0)]), MAT.dark], [new THREE.DodecahedronGeometry(0.095).translate(0, 0.13, 0), MAT.lime]], [onTop(0.65)]);
  set('chute', [[tube([[0.8, TOP + 0.14, 0.2], [1.1, TOP + 0.2, 0.2], [1.5, TOP - 0.05, 0.25], [1.52, TOP * 0.55, 0.35], [1.5, 0.3, 0.6], [1.34, 0.1, zT]], 0.034, 120), MAT.glass], [merge([tube([[0.8, TOP + 0.14, 0.2], [1.1, TOP + 0.2, 0.2], [1.5, TOP - 0.05, 0.25], [1.52, TOP * 0.55, 0.35], [1.5, 0.3, 0.6], [1.34, 0.1, zT]], 0.007, 120)]), MAT.light]], [{ p: [0, 0, 0], dir: [1, 0, 0], away: [0.55, 0, 0] }]);

  // ---- 7. learning unit, on the left side --------------------------------------------------------------------
  const lx = -WX / 2 - 0.22, la = [-0.5, 0, 0], from = [-1, 0, 0];
  set('lossGauge', [[cyl(0.17, 0.17, 0.05, 56).rotateX(PI / 2), MAT.dark], [new THREE.TorusGeometry(0.17, 0.012, 12, 56), MAT.bright], [merge([box(0.008, 0.12, 0.006).rotateZ(-0.7).translate(0.038, 0.046, 0.03), ...Array.from({ length: 9 }, (_, i) => { const a = ((i / 8) * 240 - 120) * PI / 180; return box(0.007, 0.024, 0.004).rotateZ(-a).translate(sin(a) * 0.14, cos(a) * 0.14, 0.027); })]), MAT.hot]], [{ p: [lx, TOP - 0.25, 0.3], dir: from, away: la }]);
  set('slopeWire', [[merge([cyl(0.016, 0.016, TOP - 0.75, 14).translate(lx, (TOP - 0.25) / 2 + 0.05, 0.3), ...FLOORS.slice(1, 7).map((f) => box(0.22, 0.014, 0.014).translate(lx + 0.1, f.y + 0.14, 0.3))]), MAT.hot]], [{ p: [0, 0, 0], dir: from, away: la }]);
  set('stepBox', [[merge([box(0.3, 0.2, 0.3), box(0.2, 0.02, 0.2).translate(0, 0.11, 0)]), MAT.chip], [merge(Array.from({ length: 5 }, (_, i) => box(0.22, 0.012, 0.006).translate(0, (i - 2) * 0.03, 0.152))), MAT.hot]], [{ p: [lx + 0.0, 0.11, 0.3], dir: from, away: la }]);
  set('drive', [[box(0.28, 0.1, 0.42), MAT.steel], [box(0.2, 0.01, 0.006).translate(0, 0.02, 0.213), MAT.light]], [{ p: [lx, 0.06, -0.25], dir: from, away: [-0.5, 0, -0.1] }]);
  set('badge', [[box(0.8, 0.1, 0.02), MAT.dark], [box(0.72, 0.012, 0.006).translate(0, -0.032, 0.011), MAT.light]], [{ p: [0, TOP + 0.03, Z + 0.02], dir: FRONT, away: oa(0.4, 0.35) }]);

  // ---- moving ------------------------------------------------------------------------------------------------
  const M = new THREE.Matrix4(), p3 = new V(), q3 = new THREE.Quaternion(), one = new V(1, 1, 1), sq = new THREE.Quaternion(), view = { boom: 0, turn: [], bench: {} };
  function pose(q, p = p3, u = q3) { p.copy(q.home).addScaledVector(q.away, view.boom).add(q.shift).addScaledVector(q.dir, q.loose); u.copy(q.quat); if (q.spin) u.multiply(sq.setFromAxisAngle(UP, q.spin)); }
  function apply(only) { for (const part of parts) { if (only && !only.has(part.id)) continue; for (const f of part.forms) { f.shown = f.all.filter((q) => !q.hidden); f.shown.forEach((q, i) => { pose(q); M.compose(p3, q3, one); for (const o of f.meshes) o.setMatrixAt(i, M); }); for (const o of f.meshes) { o.count = f.shown.length; o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; o.boundingBox = o.boundingSphere = null; } } } }
  const centre = (q, out = new V()) => { pose(q); return out.copy(q.mid).applyQuaternion(q3).add(p3); };
  const hit = (x) => { const o = x.object; for (const f of byId[o.parent.userData.part].forms) if (f.meshes.includes(o)) return f.shown[x.instanceId]; };

  // ---- the numbers on the screens ----------------------------------------------------------------------------------
  /** Weights, or how strongly each should change (slopes). */
  function weights(w) {
    const T = (n) => table(w, n), fill = (s, a, at) => { const k = scaleOf(a); s.paint((x, y) => a[at(x, y)] / k); s.read = (x, y) => a[at(x, y)]; };
    const tok = T('tok.weight'), kt = scaleOf(tok); scr.tok.forEach((s, p) => { s.read = (x, y) => tok[(p * rows + x) * D + y]; s.paint((x, y) => s.read(x, y) / kt); }); fill(scr.pos, T('pos.weight'), (x, y) => x * D + y);
    const two = (s, n) => { const g = T(`${n}.weight`), b = T(`${n}.bias`), kb = scaleOf(b); s.paint((x, y) => (y ? b[x] / kb : (g[x] - (w.slope ? 0 : 1)) * (w.slope ? 1 / scaleOf(g) : 1.5))); };
    for (let l = 0; l < L; l++) { const B = `blocks.${l}.`; two(scr.n1[l], `${B}n1`); two(scr.n2[l], `${B}n2`); for (const c of ['q', 'k', 'v']) { const a = T(`${B}${c}.weight`), k = scaleOf(a); for (let h = 0; h < H; h++) { const s = scr[c][l * H + h]; s.read = (x, y) => a[(h * HD + y) * D + x]; s.paint((x, y) => s.read(x, y) / k); } } fill(scr.o[l], T(`${B}o.weight`), (x, y) => y * D + x); fill(scr.up[l], T(`${B}up.weight`), (x, y) => x * D + y); fill(scr.down[l], T(`${B}down.weight`), (x, y) => y * FF + x); fill(scr.ub[l], T(`${B}up.bias`), (x) => x); fill(scr.db[l], T(`${B}down.bias`), (x) => x); }
    two(scr.nf, 'nf');
  }
  /** The numbers of one run, up to floor `upTo`. `at` is the token whose feed-forward gates are shown. */
  function signals(r, upTo = 99, at = r.T - 1, off) {
    const xs = [r.x0, ...r.blocks.flatMap((b) => [b.mid, b.out])]; const dark = (s) => s.off();
    scr.rail.forEach((list, j) => { const x = xs[j], k = scaleOf(x) * 0.8; list.forEach((s, i) => (i < r.T && j <= upTo ? s.paint((_, y) => x[i * D + y] / k) : dark(s))); });
    r.blocks.forEach((b, l) => { for (let h = 0; h < H; h++) { const s = scr.att[l * H + h]; if (upTo < 2 * l + 1 || off?.has(`${l}.${h}`)) dark(s); else s.paint(s.read = (x, y) => (y < r.T && x <= y ? b.att[(h * r.T + y) * r.T + x] : 0), share); } for (let i = 0; i < GB; i++) { const s = scr.gate[l * GB + i]; if (upTo < 2 * l + 2 || off?.has(`m${l}`)) dark(s); else s.paint((x) => b.act[at * FF + i * GN + x] / 1.5); } });
    tiles.forEach((s, i) => s.write(i < r.T ? show(r.ids[i]) : '', i === at ? { fill: '#a99cff', ink: '#0b0818' } : i < r.T ? { fill: '#262d3d' } : {}));
    const last = r.logits.subarray(at * VOC, (at + 1) * VOC), on = upTo >= 2 * L + 1; if (on) { let m = 0; for (const v of last) m += v / VOC; let s = 0; for (const v of last) s += (v - m) ** 2 / VOC; s = 3 * Math.sqrt(s); scr.score.paint((x, y) => (last[y * 64 + x] - m) / s); } else dark(scr.score);
    const p = upTo >= 2 * L + 2 ? (r.choice ?? [...softmax(last)].map((v, i) => [i, v]).sort((a, b) => b[1] - a[1])) : []; scr.chance.forEach((s, i) => { const v = p[i]?.[1] ?? 0; s.paint((x) => ((x + 0.5) / 200 < v ? 0.42 : 0), share); tags[i].write(p[i] ? `${show(p[i][0])}  ${(v * 100).toFixed(v < 0.1 ? 1 : 0)} %` : '', { align: 'right' }); });
  }
  apply();
  return { root, parts, byId, pieces, hw: { bolts: {} }, view, unit: 0.55, apply, pose, centre, hit, S, bottom: -0.15, scr, weights, signals, ringY, lift };
}
