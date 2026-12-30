import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { solve, BASE, TYPES } from './physics.js';
import { build, ROTOR } from './build.js';
import { PARTS } from './parts.js';
import { cards } from './cards.js';
import { workshop } from './workshop.js';
import { LESSONS } from './lessons.js';
import { easyHtml, easyLessonHtml } from './easy.js';
import { line } from './charts.js';
import { Flight, MOTORS } from './flight.js';
import { math, sig } from './mathml.js';

const $ = (s) => document.querySelector(s), V = THREE.Vector3, TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let shop; // build and strip-down modes, made once the page is ready
let d = { ...BASE }, r = solve(d), eng, lesson = LESSONS[0], view = 'whole', field = 'speed', picked = null, alone = null, boom = 0, dirty = true;

// ---- scene ---------------------------------------------------------------------------------
const canvas = $('#scene'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.01, 1000), controls = new OrbitControls(camera, canvas); scene.background = new THREE.Color('#070b10');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.75;
const key = new THREE.DirectionalLight('#ffffff', 2.2), rim = new THREE.DirectionalLight('#dbe6ff', 1.1); key.position.set(-3, 5, 6); rim.position.set(4, 2, -6); scene.add(key, rim);
controls.enableDamping = true; controls.dampingFactor = 0.12; controls.addEventListener('change', () => { dirty = true; }); controls.addEventListener('start', () => { fly = null; });

const small = () => innerWidth < 900;
/** The part of the canvas that no panel covers, in canvas pixels. */
function free() { const w = canvas.clientWidth, h = canvas.clientHeight; const p = ['#field', '#fly'].map($).find((q) => !q.hidden); if (small()) return { w, h, x: 0, y: 46, fw: w, fh: h - 46 - (p ? p.offsetHeight + 12 : 0) }; const c = getComputedStyle(document.documentElement), L = parseFloat(c.getPropertyValue('--left')), R = parseFloat(c.getPropertyValue('--right')); const B = parseFloat(c.getPropertyValue('--foot')); return { w, h, x: L, y: 56, fw: w - L - R, fh: h - 56 - B - (p ? p.offsetHeight + 16 : 0) }; }
function size() { const f = free(); renderer.setSize(f.w, f.h, false); camera.aspect = f.w / f.h; camera.setViewOffset(f.w, f.h, f.w / 2 - (f.x + f.fw / 2), f.h / 2 - (f.y + f.fh / 2), f.w, f.h); camera.updateProjectionMatrix(); dirty = true; }
new ResizeObserver(() => { if (eng) { size(); frame(false); } }).observe(canvas);

// ---- camera --------------------------------------------------------------------------------
let fly = null;
function go(box, dir, ease = true, pad = 1.12) {
  const f = free(), c = box.getCenter(new V()), D = new V(...dir).normalize(), right = new V(0, 1, 0).cross(D).normalize(), up = D.clone().cross(right), s = box.getSize(new V()).multiplyScalar(0.5);
  const need = (a) => Math.abs(a.x) * s.x + Math.abs(a.y) * s.y + Math.abs(a.z) * s.z, t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / f.h, dist = pad * Math.max(need(up) / (t * f.fh), need(right) / (t * f.fw)) + need(D);
  const to = { p: c.clone().addScaledVector(D, dist), t: c }; camera.near = dist / 200; camera.far = dist * 40; camera.updateProjectionMatrix(); controls.minDistance = dist * 0.04; controls.maxDistance = dist * 4;
  if (!ease || still) { camera.position.copy(to.p); controls.target.copy(to.t); controls.update(); } else fly = { p0: camera.position.clone(), t0: controls.target.clone(), ...to, k: 0 };
  dirty = true;
}
const boxOf = (ids) => { const b = new THREE.Box3(); for (const p of eng.parts) if (p.node.visible && (!ids || ids.includes(p.id))) b.expandByObject(p.node); return b; };
const FOCUS = { battery: ['cell', 'cellTab', 'busBar', 'bms', 'packTub'], control: ['fcBoard', 'grommet', 'fcMcu', 'imu', 'crystal', 'barometer', 'flash', 'osdChip', 'fcRegulator', 'fcCap', 'fcLed', 'usbPort', 'socket'] };
FOCUS.sensors = [...FOCUS.control, 'baroFoam']; FOCUS.radio = ['rxBoard', 'rxChip', 'rxShield', 'rxAntenna', 'vtxBoard', 'vtxChip', 'vtxCooler'];
function frame(ease = true) {
  if (!eng) return; eng.root.updateMatrixWorld(true); const f = lesson.focus, b = eng.unit, h = eng.hubs[1], at = (x, y, z, s, t = s) => new THREE.Box3(new V(x - s, y - t, z - s), new V(x + s, y + t, z + s));
  if (alone) return go(boxOf(alone), [-0.6, 0.8, 1], ease, 1.25);
  if (shop?.mode) return;
  if (view === 'fly') return chase(ease);
  if (view === 'flow') return f === 'propeller' && field === 'lift' ? go(at(0, eng.yProp, 0, eng.S * 0.75 + r.R, r.R * 0.7), [-0.35, 0.45, 1], ease, 0.86) : go(at(0, eng.yProp - r.R * 0.7, 0, eng.S * 0.75 + r.R, r.R * 1.9), [-0.45, 0.14, 1], ease, 1);
  if (view === 'cut' && f === 'motor') return go(at(h.x, eng.yMotor + eng.rm * 0.9, h.z, eng.rm * 1.5, eng.rm * 1.3), [-0.75, 0.42, 1], ease);
  if (view === 'cut' && f === 'battery') return go(boxOf(FOCUS.battery), [-0.6, 0.55, -1], ease, 1.3);
  if (view === 'whole' && f === 'esc') { const q = boxOf(['escBoard']).getCenter(new V()).x; const c = h.clone().multiplyScalar(0.62); return go(at(c.x, eng.stand + b * 0.1, c.z, b * (0.62 + 0 * q), b * 0.3), [-0.6, 0.9, 1], ease); }
  go(boxOf(), view === 'cut' ? [-0.6, 0.42, 1] : [-0.6, 0.5, 1], ease, 0.84);
}

// ---- drone ---------------------------------------------------------------------------------
let builtKey = '';
const keyOf = () => JSON.stringify([d, view === 'cut']);
function rebuild() {
  const k = keyOf(); if (k === builtKey) return; builtKey = k;
  if (eng) { scene.remove(eng.root); for (const q of discs) q.removeFromParent(); eng.root.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); }
  eng = build(r, { cut: view === 'cut' }); scene.add(eng.root); dress(); if (picked && !eng.parts.some((p) => p.id === picked)) pick(null);
  place(); paint(); gas(); dims(); sim.set(r); dirty = true;
}
const place = () => { eng.view.boom = boom; eng.apply(); dirty = true; };
const lit = {}, OPEN = new Set(['packLid', 'strap', 'buckle', 'topPlate', 'plateScrew', 'gpsCover', 'caseFront', 'batteryTray', 'gripPad']), BASEP = new Set(['topPlate', 'plateScrew', 'batteryTray', 'gripPad']); // lifted off in the cutaway
function paint() {
  for (const p of eng.parts) { p.node.visible = alone ? alone.includes(p.id) : !(view === 'cut' && OPEN.has(p.id) && !(lesson.focus === 'battery' && BASEP.has(p.id))); for (const m of p.node.children) { m.userData.mat ??= m.material; const a = m.userData.mat; if (p.id !== picked) m.material = a; else { if (!lit[a.name]) { lit[a.name] = a.clone(); lit[a.name].emissive.set('#4c8a12'); lit[a.name].emissiveIntensity = 0.55; } m.material = lit[a.name]; } } }
  dirty = true;
}
function pick(id) {
  picked = id; if (eng) paint(); $('#card').hidden = !id; $('#alone').setAttribute('aria-pressed', !!alone && alone.includes(id)); $('#field').hidden = view !== 'flow' || !!id; if (!id) return;
  const [name, mat, does, , nums] = PARTS[id]; $('#card h2').textContent = name; $('#card .mat').textContent = mat; $('#card .does').textContent = does; $('#card dl').innerHTML = nums(r, eng.hw).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  $('#simple div').innerHTML = easyHtml(id, r, eng.hw);
  const list = cards(id, r, eng.hw), w = $('#worked'); w.hidden = !list.length; w.querySelector('div').innerHTML = list.map(([t, eq, sub, why]) => `<h4>${t}</h4>${eq ? math(eq) : ''}${sub ? math(sub) : ''}<p>${why}</p>`).join('');
}
let down = null; const ray = new THREE.Raycaster(), mouse = (e) => { const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), camera); };
canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', (e) => { if (shop?.mode || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return; mouse(e); const x = ray.intersectObjects(eng.parts.filter((p) => p.node.visible).map((p) => p.node))[0]; pick(x ? eng.hit(x)?.id ?? null : null); });
canvas.addEventListener('pointermove', (e) => { if (view !== 'flow' || e.buttons) return; mouse(e); const p = ray.ray.intersectPlane(new THREE.Plane(new V(0, 1, 0), -eng.yProp), new V()); if (!p) return; const x = Math.min(...eng.hubs.map((h) => Math.hypot(p.x - h.x, p.z - h.z))); if (x > 0.15 * r.R && x <= r.R) probe(x); });

// ---- air through the propellers ----------------------------------------------------------------
const FIELD = { speed: ['Air speed', 'm/s'], lift: ['Lift on the blades', 'N/m'] };
const RAMP = ['#10243f', '#1f5796', '#3987e5', '#8dbcf3', '#eaf3fd'].map((c) => new THREE.Color(c)), ramp = (t, out) => { const k = clamp(t, 0, 1) * (RAMP.length - 1), i = Math.min(RAMP.length - 2, Math.floor(k)); return out.copy(RAMP[i]).lerp(RAMP[i + 1], k - i); };
const near = (x) => r.hover.st.reduce((b, s) => (Math.abs(s.r - x) < Math.abs(b.r - x) ? s : b));
const NS = 1500, streaks = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.9 })), loads = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true, toneMapped: false })), ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 96 }, (_, i) => new V(Math.cos((i / 96) * TAU), 0, Math.sin((i / 96) * TAU)))), new THREE.LineBasicMaterial({ color: '#a6f04a', toneMapped: false }));
for (const n of ['position', 'color']) streaks.geometry.setAttribute(n, new THREE.BufferAttribute(new Float32Array(NS * 6), 3)); streaks.frustumCulled = loads.frustumCulled = false; scene.add(streaks, loads, ring);
const bits = Array.from({ length: NS }, (_, i) => ({ m: i % 4, x: Math.sqrt(0.04 + 0.94 * Math.random()), a: Math.random() * TAU, z: null }));
let slow = 1, probeX = null, marks = [];
/** Axial speed on the way through the disc, z metres below it: half the final speed at the disc, all of it far below. */
const axial = (vi, z) => vi * (1 + z / Math.hypot(z, r.R));
const TOP = 1.3, END = 3.2; // the drawn column, in propeller radii above and below
function gas() {
  const on = view === 'flow'; streaks.visible = on && field === 'speed'; loads.visible = on && field === 'lift'; if (!on) return; const st = r.hover.st, top = field === 'speed' ? 2 * Math.max(...st.map((s) => s.vi)) : Math.max(...st.map((s) => s.dT / r.d.blades));
  const [a, b] = $('#scale').querySelectorAll('span'), u = FIELD[field][1]; a.textContent = `0 ${u}`; b.textContent = `${sig(top)} ${u}`; $('#scale i').setAttribute('aria-label', FIELD[field][0]); for (const q of $('#field .seg').children) q.setAttribute('aria-pressed', q.dataset.f === field);
  slow = ((TOP + END) * r.R) / (1.3 * r.hover.vi) ; slow = 4 / slow; for (const q of bits) q.z ??= (Math.random() * (TOP + END) - TOP) * r.R;
  // lift arrows stand on every blade, as long as the force there
  const P = [], C = [], c = new THREE.Color(), n = 40; eng.hubs.forEach((h, m) => { const h0 = Math.atan2(h.x, h.z); for (let k = 0; k < r.d.blades; k++) { const q = h0 - (k / r.d.blades) * TAU, dx = Math.cos(q), dz = -Math.sin(q); let was = null; for (let i = 0; i < n; i++) { const x = 0.16 + (0.835 * i) / (n - 1), s = near(x * r.R), f = s.dT / r.d.blades / top, X = h.x + dx * x * r.R, Z = h.z + dz * x * r.R, Y = eng.yProp + r.R * 0.02, H = Y + f * 0.55 * r.R; ramp(0.25 + 0.75 * f, c); P.push(X, Y, Z, X, H, Z); C.push(c.r, c.g, c.b, c.r, c.g, c.b); if (was) { P.push(...was, X, H, Z); C.push(c.r, c.g, c.b, c.r, c.g, c.b); } was = [X, H, Z]; } } void m; });
  loads.geometry.dispose(); loads.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3)).setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); probe(probeX ?? 0.75 * r.R);
}
const col = new THREE.Color();
function stream(dt) {
  if (!streaks.visible) return; const P = streaks.geometry.attributes.position, C = streaks.geometry.attributes.color, top = 2 * Math.max(...r.hover.st.map((s) => s.vi)), R = r.R, h = dt / slow;
  bits.forEach((b, i) => {
    const s = near(b.x * R), v = axial(s.vi, b.z); b.z += Math.max(v, 0.08 * r.hover.vi) * h; const swirl = b.z > 0 ? (s.dQ / (4 * Math.PI * r.air.rho * s.r ** 3 * Math.max(s.vi, 0.3))) * 2 : 0; b.a -= MOTORS[b.m].spin * swirl * h * -1; if (b.z > END * R) { b.z = -TOP * R * (0.7 + 0.3 * Math.random()); b.a = Math.random() * TAU; }
    const len = clamp(v / r.hover.vi, 0.15, 2) * 0.07 * R, H = eng.hubs[b.m], pt = (z, j) => { const k = b.x * R * Math.sqrt(s.vi / Math.max(axial(s.vi, z), 0.3 * s.vi)); P.setXYZ(j, H.x + Math.cos(b.a) * k, eng.yProp - z, H.z + Math.sin(b.a) * k); }; pt(b.z, i * 2); pt(b.z - len, i * 2 + 1);
    const e = Math.min(1, (b.z / R + TOP) / 0.4, (END - b.z / R) / 0.7); ramp(v / top, col).multiplyScalar(clamp(e, 0, 1)); C.setXYZ(i * 2, col.r, col.g, col.b); C.setXYZ(i * 2 + 1, col.r * 0.3, col.g * 0.3, col.b * 0.3);
  }); P.needsUpdate = C.needsUpdate = true;
}
function probe(x) {
  probeX = x; const s = near(x), show = view === 'flow' && !alone, h = eng?.hubs[1]; ring.visible = show; if (h) ring.position.set(h.x, eng.yProp + r.R * 0.02, h.z); ring.scale.set(x, 1, x);
  for (const m of marks) m(x); $('#probe').innerHTML = `${sig(x * 1e3)} mm from the hub: blade moves ${sig(r.hover.om * s.r)} m/s, meets the air at ${sig((s.al * 180) / Math.PI, 2)}°, lifts ${sig(s.dT / r.d.blades)} N/m.<br>${field === 'speed' ? `Air speed at the disc ${sig(s.vi)} m/s. Shown ${sig(slow, 2)} times slower than real.` : 'The height of each curve is the lift at that point of the blade.'}`; dirty = true;
}

// ---- dimension lines -----------------------------------------------------------------------
const lines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#93a3b1', toneMapped: false })), tags = []; scene.add(lines);
function dims() {
  $('#labels').innerHTML = ''; tags.length = 0; const on = view === 'cut' && !boom && !alone && !lesson.focus; lines.visible = on; if (!on) return;
  const y = eng.motorTop + r.R * 0.16, k = r.R * 0.04, [A, B, , D] = eng.hubs, P = [], mm = (v) => `${sig(v * 1e3, 4)} mm`, tag = (p, t, by = '-50%') => { const el = document.createElement('div'); el.textContent = t; $('#labels').append(el); tags.push([new V(...p), el, by]); };
  const span = (p, q, t) => { P.push(p.x, y, p.z, q.x, y, q.z, p.x, y - k, p.z, p.x, y + k, p.z, q.x, y - k, q.z, q.x, y + k, q.z); tag([(p.x + q.x) / 2, y + k * 2.4, (p.z + q.z) / 2], t); };
  span(A, B, `${mm(A.distanceTo(B))} side to side`); const n = B.clone().setX(B.x - r.R), n2 = B.clone().setX(B.x + r.R); void n; void n2; void D; span(eng.hubs[2].clone().setX(eng.hubs[2].x - r.R), eng.hubs[2].clone().setX(eng.hubs[2].x + r.R), `Propeller ${mm(r.D)}`);
  lines.geometry.dispose(); lines.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
}
const tmp = new V(); function tagDraw() { const w = canvas.clientWidth, h = canvas.clientHeight, lo = free().x + 8; for (const [p, el, by] of tags) { tmp.copy(p).project(camera); const tw = el.offsetWidth, x = Math.max(lo, ((tmp.x + 1) / 2) * w + (tw * parseFloat(by)) / 100); el.style.transform = `translate(${x}px, ${((1 - tmp.y) / 2) * h}px) translateY(-50%)`; } }

// ---- flying --------------------------------------------------------------------------------------
const sim = new Flight(r), world = new THREE.Group(), discs = [], arrows = [], keys = new Set(), pads = { l: [0, 0], r: [0, 0] }; scene.add(world); world.visible = false; let snd = null, gust = 0, tele = 0, head = 0;
{ const g = new THREE.GridHelper(120, 120, '#33424f', '#17202a'), pad = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#141b22', roughness: 0.9 })), rim2 = new THREE.Mesh(new THREE.RingGeometry(0.93, 0.98, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#a6f04a' })); pad.position.y = 0.002; rim2.position.y = 0.004; g.name = 'grid'; pad.name = rim2.name = 'pad'; world.add(g, pad, rim2);
  // rings to fly through
  for (const [x, y, z, a] of [[0, 2, 8, 0], [4, 3, 15, 0.7], [-3, 2.4, 22, -0.5], [0, 4, 30, 0]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 10, 64), new THREE.MeshStandardMaterial({ color: '#a6f04a', emissive: '#a6f04a', emissiveIntensity: 0.5 })); t.userData = { at: [x, y, z] }; t.rotation.y = a; t.name = 'gate'; world.add(t); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 8), new THREE.MeshStandardMaterial({ color: '#26313c' })); p.name = 'pole'; p.userData = { at: [x, y, z] }; world.add(p); } }
/** Fit the world to the size of the drone, and give each propeller a blur disc and a thrust arrow. */
function dress() {
  const k = Math.max(0.5, eng.S * 3); for (const o of world.children) { if (o.name === 'pad') o.scale.setScalar(eng.S * 2.2); if (o.name === 'gate') { const [x, y, z] = o.userData.at; o.position.set(x * k, y * k, z * k); o.scale.setScalar(k * 0.9); } if (o.name === 'pole') { const [x, y, z] = o.userData.at, H = (y - 0.9) * k; o.position.set(x * k, H / 2, z * k); o.scale.set(k, H, k); } if (o.name === 'grid') o.scale.setScalar(Math.max(1, k / 1.2)); }
  discs.length = arrows.length = 0; eng.hubs.forEach((h) => { const o = new THREE.Mesh(new THREE.RingGeometry(r.R * 0.14, r.R, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c9d6df', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); o.position.set(h.x, eng.yProp, h.z); o.visible = false; eng.root.add(o); discs.push(o); const a = new THREE.ArrowHelper(new V(0, 1, 0), new V(h.x, eng.motorTop, h.z), 0.1, '#a6f04a'); a.visible = false; eng.root.add(a); arrows.push(a); });
}
function chase(ease) { const p = eng.root.position, s = eng.S + r.R; head = 0; const f = r.flies ? sim.yaw : 0, D = new V(-0.25, 0.42, -1).applyAxisAngle(new V(0, 1, 0), f); go(new THREE.Box3(new V(p.x - s, p.y - eng.legH, p.z - s), new V(p.x + s, p.y + s * 0.9, p.z + s)), D.toArray(), ease, 1.75); controls.maxDistance = s * 60; camera.far = s * 400; camera.updateProjectionMatrix(); head = sim.yaw; }
const say = (t) => { if ($('#step').textContent !== t) $('#step').textContent = t; };
function ground() { sim.reset(); sim.set(r); gust = 0; $('#lift').textContent = 'Take off'; $('#kill').textContent = 'Stop one motor'; $('#lift').disabled = !r.flies; say(r.flies ? 'Keys: W A S D to move, arrow up and down for height, left and right to turn.' : 'Too heavy to fly. Lighten it, or fit larger propellers.'); pose3(); shot(); }
function pose3() { const [w, x, y, z] = sim.q, on = view === 'fly'; if (on) { eng.root.position.set(sim.p[0], sim.p[1] - eng.bottom, sim.p[2]); eng.root.quaternion.set(x, y, z, w); } else { eng.root.position.set(0, 0, 0); eng.root.quaternion.identity(); } eng.root.updateMatrixWorld(true); }
$('#lift').onclick = () => { if (sim.crash) { ground(); frame(); } if (sim.on) { sim.land = true; say('Landing.'); $('#lift').textContent = 'Take off'; } else { sim.takeOff(); $('#lift').textContent = 'Land'; say('Taking off. The controller corrects every motor 1000 times a second.'); } $('#lift').blur(); dirty = true; };
$('#gust').onclick = () => { gust = 2; say('Side wind of 7 m/s for two seconds. The drone leans into it.'); $('#gust').blur(); };
$('#kill').onclick = () => { if (!sim.on) return say('Take off first.'); const off = sim.dead[0]; sim.dead[0] = !off; $('#kill').textContent = off ? 'Stop one motor' : 'Restart motor'; say(off ? 'Motor running again.' : 'One motor is off. Three cannot balance lift and turning at the same time.'); $('#kill').blur(); };
$('#home').onclick = () => { ground(); frame(); $('#home').blur(); };
function shot() { const h = Math.hypot(sim.v[0], sim.v[2]), left = r.flies && sim.P > 1 && sim.on ? (Math.max(0, sim.soc - 0.2) * r.wh * 60 * (3.8 / 3.7)) / sim.P : r.time.t / 60, dl = [['Height', `${sim.p[1].toFixed(1)} m`], ['Speed', `${h.toFixed(1)} m/s`], ['Lean', `${((sim.lean * 180) / Math.PI).toFixed(0)}°`], ['Power', `${sig(sim.P)} W`], ['Battery', `${(sim.soc * 100).toFixed(1)} %`], ['Time left', `${left.toFixed(1)} min`]]; $('#fly dl').innerHTML = dl.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); }
$('#sound').onclick = () => { const on = $('#sound').getAttribute('aria-pressed') !== 'true'; $('#sound').setAttribute('aria-pressed', on); if (!snd) { const c = new AudioContext(), g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2200; g.gain.value = 0; f.connect(g).connect(c.destination); snd = { c, g, os: [0, 1, 2, 3].map(() => { const o = c.createOscillator(), q = c.createGain(); o.type = 'sawtooth'; q.gain.value = 0.25; o.connect(q).connect(f); o.start(); return o; }) }; } snd.on = on; snd.c.resume(); $('#sound').blur(); };
for (const s of document.querySelectorAll('.stick')) { const k = s.dataset.s, dot = s.querySelector('i'), set = (x, y) => { pads[k] = [x, y]; dot.style.transform = `translate(${x * 29}px, ${-y * 29}px)`; }, mv = (e) => { const b = s.getBoundingClientRect(); let x = ((e.clientX - b.left) / b.width - 0.5) * 2.6, y = -((e.clientY - b.top) / b.height - 0.5) * 2.6; const n = Math.max(1, Math.hypot(x, y)); set(x / n, y / n); };
  s.onpointerdown = (e) => { s.setPointerCapture(e.pointerId); mv(e); }; s.onpointermove = (e) => { if (s.hasPointerCapture(e.pointerId)) mv(e); }; s.onpointerup = s.onpointercancel = () => set(0, 0); }
const FLYKEYS = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']);
addEventListener('keydown', (e) => { const k = e.key.toLowerCase(); if (view !== 'fly' || !FLYKEYS.has(k) || /^(INPUT|SELECT)$/.test(document.activeElement?.tagName) || e.ctrlKey || e.metaKey) return; e.preventDefault(); keys.add(k); }); addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
function fly1(dt) {
  const K = (a, b) => (keys.has(a) ? 1 : 0) - (keys.has(b) ? 1 : 0); sim.stick.z = clamp(K('w', 's') + pads.r[1], -1, 1); sim.stick.x = clamp(K('a', 'd') - pads.r[0], -1, 1); sim.stick.y = clamp(K('arrowup', 'arrowdown') + pads.l[1], -1, 1); sim.stick.yaw = clamp(K('arrowleft', 'arrowright') - pads.l[0], -1, 1);
  gust = Math.max(0, gust - dt); sim.wind = gust > 0 ? 7 : 0; const was = [...sim.p], wasOn = sim.on; sim.tick(dt); pose3();
  if (sim.crash && !$('#lift').textContent.startsWith('Try')) { $('#lift').textContent = 'Try again'; $('#kill').textContent = 'Stop one motor'; say('Crashed. A quadcopter cannot fly on three motors, or land hard or on its side.'); } else if (wasOn && !sim.on && !sim.crash) { $('#lift').textContent = 'Take off'; say(sim.soc < 0.06 ? 'The battery is empty.' : 'Landed.'); }
  // the camera flies along, and turns with the drone while it is upright
  const move = new V(sim.p[0] - was[0], sim.p[1] - was[1], sim.p[2] - was[2]); if (!fly) { camera.position.add(move); controls.target.add(move); if (!sim.crash) { const a = (sim.yaw - head) * (1 - Math.exp(-dt * 2.5)); head += a; const o = camera.position.clone().sub(controls.target).applyAxisAngle(new V(0, 1, 0), a); camera.position.copy(controls.target).add(o); } if (camera.position.y < 0.05) camera.position.y = 0.05; } else { fly.p.add(move); fly.t.add(move); }
  sim.om.forEach((o, i) => { eng.view.turn[i] += MOTORS[i].spin * Math.min(o * dt, 0.55); const k = clamp((o / r.hover.om - 0.25) / 0.5, 0, 1); discs[i].visible = k > 0; discs[i].material.opacity = k * 0.16; const T = sim.T?.[i] ?? 0; arrows[i].visible = T > 0.03 * r.W; if (arrows[i].visible) arrows[i].setLength(eng.S * 0.9 * (T / (r.W / 4)) * 0.7, eng.S * 0.12, eng.S * 0.07); });
  if (sim.om.some((o) => o > 1)) eng.apply(ROTOR); if (snd) { snd.g.gain.setTargetAtTime(snd.on && !sim.crash ? 0.05 * Math.min(1.5, sim.om.reduce((a, b) => a + b, 0) / 4 / r.hover.om) : 0, snd.c.currentTime, 0.05); snd.os.forEach((o, i) => o.frequency.setTargetAtTime(Math.max(20, (sim.om[i] / TAU) * r.d.blades), snd.c.currentTime, 0.02)); }
  if ((tele -= dt) <= 0) { tele = 0.1; shot(); } dirty = true;
}

// ---- controls ------------------------------------------------------------------------------
const f0 = (u) => (v) => `${sig(v)} ${u}`.trim(), MAIN = [['dia', 'Propeller diameter', 3, 24, 0, f0('in')], ['pitch', 'Propeller pitch', 2, 14, 0.1, f0('in')], ['blades', 'Blades on each propeller', 2, 4, 1, f0('')], ['kv', 'Motor Kv', 100, 3500, 0, f0('rpm/V')], ['cells', 'Battery cells in series', 2, 12, 1, (v) => `${v} (${sig(v * 3.7)} V)`], ['ah', 'Battery capacity', 0.4, 40, 0, f0('Ah')], ['load', 'Payload', 0, 5000, 10, f0('g')], ['km', 'Altitude', 0, 6, 0.1, f0('km')]];
const FINE = [['wh', 'Battery energy per mass', 100, 280, 5, f0('Wh/kg')], ['chord', 'Blade width', 0.6, 1.6, 0.05, (v) => `${Math.round(v * 100)} %`], ['armH', 'Arm height', 3, 14, 0.25, (v) => `${sig(v)} % of length`], ['armWall', 'Arm wall', 0.5, 3, 0.1, f0('mm')], ['band', 'Control speed', 4, 120, 1, f0('rad/s')]];
const dials = {};
for (const [host, list] of [['#main', MAIN], ['#fine', FINE]]) for (const [k, name, lo, hi, step, fmt] of list) {
  const el = document.createElement('label'); el.className = 'dial'; const log = step === 0; el.innerHTML = `<span>${name}</span><b></b><input type="range" min="${log ? 0 : lo}" max="${log ? 1 : hi}" step="${log ? 0.0025 : step}">`; const i = el.querySelector('input'), b = el.querySelector('b');
  const out = (v) => (log ? Number((lo * (hi / lo) ** v).toPrecision(3)) : +v), into = (v) => (log ? Math.log(v / lo) / Math.log(hi / lo) : v);
  dials[k] = { i, set() { i.value = into(d[k]); b.textContent = fmt(d[k]); i.setAttribute('aria-valuetext', b.textContent); } };
  i.oninput = () => { d[k] = out(i.value); dials[k].set(); change(); }; $(host).append(el);
}
$('#type').innerHTML = Object.entries({ racer: 'Racer', camera: 'Camera', cargo: 'Cargo' }).map(([k, n]) => `<button data-k="${k}">${n}</button>`).join('');
$('#type').onclick = (e) => { const k = e.target.dataset.k; if (k) load({ ...BASE, ...TYPES[k], type: k, km: d.km }); };
$('#reset').onclick = () => load({ ...BASE, ...TYPES[d.type], type: d.type });
function load(n) { d = { ...n }; sync(); change(true); }
function sync() { for (const q of Object.values(dials)) q.set(); for (const b of $('#type').children) b.setAttribute('aria-pressed', b.dataset.k === d.type); }
let wait; function change(now) { r = solve(d); results(); clearTimeout(wait); const all = () => { rebuild(); if (view === 'fly') ground(); else shot(); if (picked) pick(picked); study(true); if (now) frame(); }; if (now) all(); else wait = setTimeout(all, 90); dirty = true; }
function results() {
  const min = r.time.t / 60, it = [['Flying time', r.flies ? `${sig(min)} min` : 'cannot fly', r.flies ? '' : 'too heavy'], ['Take-off mass', r.M < 1 ? `${sig(r.M * 1e3)} g` : `${sig(r.M)} kg`], ['Thrust / weight', sig(r.tw), r.tw < 1.15 ? '' : r.tw < 1.8 ? 'little to spare' : ''], ['Hover power', `${sig(r.Phover)} W`], ['Battery at full throttle', `${sig(r.crate)} C`, r.crate > 120 ? 'too much' : ''], ['Phase margin', `${sig((r.pm * 180) / Math.PI)}°`, r.pm < Math.PI / 4 ? 'shaky' : '']];
  $('#results').innerHTML = it.map(([a, b, bad]) => `<div class="${bad ? 'over' : ''}"><span>${a}${bad ? `: ⚠ ${bad}` : ''}</span><b>${b}</b></div>`).join('');
}

// ---- lessons -------------------------------------------------------------------------------
$('#topics').innerHTML = LESSONS.map((l) => `<button data-id="${l.id}">${l.name}</button>`).join('');
$('#topics').onclick = (e) => { const l = LESSONS.find((q) => q.id === e.target.dataset.id); if (l) teach(l); };
function teach(l) { lesson = l; for (const b of $('#topics').children) b.setAttribute('aria-pressed', b.dataset.id === l.id); $(`#topics [data-id=${l.id}]`).scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (l.field) field = l.field; alone = ['control', 'sensors', 'radio'].includes(l.focus) ? FOCUS[l.focus] : null; pick(null); study(); setBoom(0); show(l.view); }
let simple = false;
function level(v) { simple = v; for (const b of $('#level').children) b.setAttribute('aria-pressed', !!b.dataset.easy === v); }
$('#level').onclick = (e) => { if (e.target.dataset.easy === undefined) return; level(!!e.target.dataset.easy); study(); };
function study(keep) {
  if (simple) { const host = $('#lesson'), y = host.scrollTop; marks = []; host.innerHTML = easyLessonHtml(lesson.id, r); host.scrollTop = keep ? y : 0; return; }
  const o = lesson.build(r), host = $('#lesson'), y = host.scrollTop; marks = [];
  host.innerHTML = `<p class="lead">${o.lead}</p>${o.top ?? ''}${o.text}<div class="charts"></div>${o.csv ? '<button class="csv">Download blade data (CSV)</button>' : ''}<section class="ask"><h3>Try it by hand</h3><p>${o.ask.q}</p><form><input inputmode="decimal" autocomplete="off" aria-label="Your answer in ${o.ask.unit}"><span>${o.ask.unit}</span><button>Check</button></form><output></output><button class="see" aria-expanded="false" style="margin-top:10px">Show working</button><div class="how" hidden>${o.ask.how.map(math).join('')}</div></section><p class="note"><b>Assumptions.</b> ${o.note}</p>`;
  for (const c of o.charts) { const q = line(c, (i) => probe(c.x[i] / 1e3)); host.querySelector('.charts').append(q.el); if (q.probe) marks.push((x) => q.probe(c.x.reduce((b, v, i) => (Math.abs(v - x * 1e3) < Math.abs(c.x[b] - x * 1e3) ? i : b), 0))); }
  if (marks.length) probe(probeX ?? 0.75 * r.R);
  host.querySelector('form').onsubmit = (e) => { e.preventDefault(); const v = parseFloat(host.querySelector('.ask input').value.replace(/,/g, '')), out = host.querySelector('.ask output'), q = v / o.ask.a; out.textContent = !Number.isFinite(v) ? 'Type a number first.' : Math.abs(q - 1) <= 0.02 ? `Correct. The exact value is ${sig(o.ask.a, 4)} ${o.ask.unit}.` : Math.abs(Math.log10(Math.abs(q)) - Math.round(Math.log10(Math.abs(q)))) < 0.01 && q > 0 ? 'The digits are right, but the size is off by a power of ten. Check your units.' : `Not yet. Your answer is ${q > 1 ? 'too high' : 'too low'}.`; };
  const see = host.querySelector('.see'), how = host.querySelector('.how'); see.onclick = () => { how.hidden = !how.hidden; see.textContent = how.hidden ? 'Show working' : 'Hide working'; see.setAttribute('aria-expanded', !how.hidden); };
  const csv = host.querySelector('.csv'); if (csv) csv.onclick = save; host.scrollTop = keep ? y : 0;
}
function save() {
  const text = [['radius_mm', 'chord_mm', 'blade_angle_deg', 'inflow_angle_deg', 'angle_of_attack_deg', 'reynolds', 'lift_coefficient', 'drag_coefficient', 'tip_loss', 'induced_speed_m_s', 'thrust_N_per_m', 'torque_Nm_per_m'], ...r.hover.st.map((s) => [s.r * 1e3, s.c * 1e3, (s.th * 180) / Math.PI, (s.ph * 180) / Math.PI, (s.al * 180) / Math.PI, s.Re, s.cl, s.cd, s.F, s.vi, s.dT, s.dQ].map((v) => +v.toPrecision(6)))].map((a) => a.join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = `propeller-${sig(d.dia)}x${sig(d.pitch)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---- views ---------------------------------------------------------------------------------
function show(v) {
  const making = v === 'build' || v === 'strip'; if (making && shop.busy) return; if (!making && shop.mode) shop.leave(); document.documentElement.classList.toggle('shop', making); view = v; if (making) alone = null; for (const b of $('#views').children) b.setAttribute('aria-pressed', b.dataset.view === v); $('#explodeBox').hidden = making || v === 'flow' || v === 'fly'; $('#fly').hidden = v !== 'fly'; $('#field').hidden = v !== 'flow'; if (making || v === 'flow' || v === 'fly') { alone = null; setBoom(0); pick(null); } rebuild(); world.visible = v === 'fly'; for (const q of [...discs, ...arrows]) q.visible = false; if (v === 'fly') ground(); else { sim.reset(); pose3(); if (snd) snd.g.gain.setTargetAtTime(0, snd.c.currentTime, 0.05); } paint(); gas(); dims(); if (v !== 'flow') ring.visible = false; size(); if (making) shop.enter(v); else frame();
}
const setBoom = (v) => { boom = v; $('#explode').value = v; if (eng) { place(); dims(); } };
$('#views').onclick = (e) => { const v = e.target.dataset.view; if (v) { alone = null; show(v); } };
$('#explode').oninput = (e) => { setBoom(+e.target.value); if (!alone) frame(false); };
$('#field .seg').innerHTML = Object.entries(FIELD).map(([k, f]) => `<button data-f="${k}">${f[0]}</button>`).join(''); $('#field .seg').onclick = (e) => { if (e.target.dataset.f) { field = e.target.dataset.f; gas(); frame(); } };
$('#shut').onclick = () => { alone = null; pick(null); dims(); }; $('#why').onclick = () => { const l = LESSONS.find((q) => q.id === PARTS[picked][3]); document.body.dataset.sheet = 'learn'; level(false); teach(l); };
$('#alone').onclick = () => { alone = alone ? null : [picked]; pick(picked); dims(); if (view === 'flow') probe(probeX ?? 0.75 * r.R); frame(); };
$('#sheet').onclick = (e) => { const k = e.target.dataset.sheet; if (!k) return; document.body.dataset.sheet = k; for (const b of $('#sheet').children) b.setAttribute('aria-pressed', b === e.target); }; document.body.dataset.sheet = 'learn';
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !shop.mode) $('#shut').click(); });

// ---- build and strip down ------------------------------------------------------------------
shop = workshop({ scene, camera, canvas, controls, engine: () => eng, design: () => r, go, redraw: () => { dirty = true; }, setView: show, lesson: (id, easy) => { level(!!easy); document.body.dataset.sheet = 'learn'; for (const b of $('#sheet').children) b.setAttribute('aria-pressed', b.dataset.sheet === 'learn'); teach(LESSONS.find((l) => l.id === id)); } });
const shut = () => { $('#intro').hidden = true; };
if (shop.hasSave()) { $('#begin').textContent = shop.isWhole() ? 'See your finished drone' : 'Continue your build'; $('#again').hidden = false; }
$('#begin').onclick = () => { const go1 = shop.hasSave(); shut(); show('build'); if (!go1) shop.begin(); };
$('#again').onclick = () => { shut(); show('build'); shop.begin(); };
$('#explore').onclick = shut;

// ---- loop ----------------------------------------------------------------------------------
let last = 0;
renderer.setAnimationLoop((t) => {
  const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
  if (fly) { fly.k = Math.min(1, fly.k + dt / 0.8); const e = 1 - (1 - fly.k) ** 3; camera.position.lerpVectors(fly.p0, fly.p, e); controls.target.lerpVectors(fly.t0, fly.t, e); if (fly.k >= 1) fly = null; dirty = true; }
  controls.update(); shop.tick(dt);
  if (view === 'flow' && !still) { stream(dt); dirty = true; }
  if (view === 'fly') fly1(dt);
  else if (view === 'flow' && !still) { eng.view.turn.forEach((_, i) => { eng.view.turn[i] += field === 'speed' ? (MOTORS[i].spin * r.hover.om * dt) / slow : 0; if (field !== 'speed') eng.view.turn[i] = 0; }); eng.apply(ROTOR); }
  else if (view === 'cut' && lesson.focus === 'motor' && !still) { eng.view.turn.forEach((_, i) => { eng.view.turn[i] = 0; }); }
  if (dirty) { dirty = false; if (tags.length) tagDraw(); renderer.render(scene, camera); }
});
if (location.hash === '#test') { window.errs = []; addEventListener('error', (e) => errs.push(e.message)); }
sync(); results(); size(); teach(lesson); frame(false);
$('#lede').textContent = `Put a camera drone together by hand, from a bare carbon plate to the first flight. ${eng.pieces.length - 1} pieces of ${eng.parts.length - 1} kinds, one mouse.`;
const asked = LESSONS.find((l) => l.name === new URLSearchParams(location.hash.slice(1)).get('lesson')); if (asked) { $('#explore').click(); teach(asked); } // a link to one lesson
if (import.meta.env.DEV || location.hash === '#test') window.lab = { shop, show, get r() { return r; }, get eng() { return eng; }, camera, controls, renderer, scene, frame, load, teach, LESSONS, sim, sight: (dir, box) => go(box, dir, false) };
