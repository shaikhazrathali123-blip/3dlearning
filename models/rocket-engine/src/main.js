import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { solve, BASE, DEFAULTS, REAL, likeReal, CU, COKING } from './physics.js';
import { FUELS } from './chem.js';
import { build, ROTOR } from './build.js';
import { PARTS } from './parts.js';
import { cards } from './cards.js';
import { workshop } from './workshop.js';
import { LESSONS, RANGE } from './lessons.js';
import { easyHtml, easyLessonHtml } from './easy.js';
import { line } from './charts.js';
import { Plume, jet } from './plume.js';
import { math, sig } from './mathml.js';

const $ = (s) => document.querySelector(s), V = THREE.Vector3, TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let shop; // build and strip-down modes, made once the page is ready
let d = { ...BASE }, r = solve(d), eng, lesson = LESSONS[0], view = 'whole', field = 'T', picked = null, alone = null, boom = 0, dirty = true;

// ---- scene ---------------------------------------------------------------------------------
const canvas = $('#scene'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.01, 1000), controls = new OrbitControls(camera, canvas); scene.background = new THREE.Color('#070b10');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.75;
const key = new THREE.DirectionalLight('#ffffff', 2.2), rim = new THREE.DirectionalLight('#8ecbff', 1.6), glow = new THREE.PointLight('#ff8a2b', 0); key.position.set(-3, 5, 6); rim.position.set(4, 2, -6); scene.add(key, rim, glow);
controls.enableDamping = true; controls.dampingFactor = 0.12; controls.addEventListener('change', () => { dirty = true; }); controls.addEventListener('start', () => { fly = null; });
const plume = new Plume(); scene.add(plume.mesh);

const small = () => innerWidth < 900;
/** The part of the canvas that no panel covers, in canvas pixels. */
function free() { const w = canvas.clientWidth, h = canvas.clientHeight; const p = ['#field', '#fire'].map($).find((q) => !q.hidden); if (small()) return { w, h, x: 0, y: 46, fw: w, fh: h - 46 - (p ? p.offsetHeight + 12 : 0) }; const c = getComputedStyle(document.documentElement), L = parseFloat(c.getPropertyValue('--left')), R = parseFloat(c.getPropertyValue('--right')); const B = parseFloat(c.getPropertyValue('--foot')); return { w, h, x: L, y: 56, fw: w - L - R, fh: h - 56 - B - (p ? p.offsetHeight + 16 : 0) }; }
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
function frame(ease = true) {
  if (!eng) return; eng.root.updateMatrixWorld(true); const g = r.geo, f = lesson.focus, box = (x0, x1, y0, y1, z = 0) => new THREE.Box3(new V(x0, y0, -z), new V(x1, y1, z));
  if (alone) return go(boxOf(alone), f === 'face' ? [0.12, -1, 0.45] : [-0.5, 0.35, 1], ease, 1.25);
  if (shop?.mode) return;
  if (view === 'fire') return go(box(-eng.Ro * 2, eng.pump.x + eng.s * 2, eng.bottom - g.Re * 6.5, eng.top), [-0.35, 0.08, 1], ease);
  if (view === 'flow') return go(box(-g.Re, g.Re, -g.Ln, g.Lc * 1.15), [0, 0, 1], ease, 1.3);
  if (view === 'cut' && f === 'throat') return go(box(-g.Rc, g.Rc, -g.Rc * 0.9, g.Rc * 1.1), [-0.12, 0.1, 1], ease);
  if (view === 'cut' && f === 'chamber') return go(box(-eng.Ro, eng.Ro, -g.Rt, g.Lc * 1.25), [-0.12, 0.1, 1], ease);
  if (view === 'cut' && f === 'pump') return go(box(eng.pump.x - eng.s * 1.4, eng.pump.x + eng.s * 1.7, eng.pump.y - eng.s * 1.7, eng.pump.y + eng.s * 2.7), [-0.1, 0.1, 1], ease);
  go(boxOf(), view === 'cut' ? [-0.12, 0.08, 1] : [-0.62, 0.22, 1], ease);
}

// ---- engine --------------------------------------------------------------------------------
let builtKey = '';
const keyOf = () => JSON.stringify([{ ...d, alt: 0 }, view === 'cut' || view === 'flow']);
function rebuild() {
  const k = keyOf(); if (k === builtKey) return; builtKey = k;
  if (eng) { scene.remove(eng.root); eng.root.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); }
  eng = build(r, { cut: view === 'cut' || view === 'flow' }); scene.add(eng.root); if (picked && !eng.parts.some((p) => p.id === picked)) pick(null);
  place(); paint(); gas(); dims(); plume.set(r); dirty = true;
}
const place = () => { eng.view.boom = boom; eng.apply(); dirty = true; };
const lit = {};
function paint() {
  for (const p of eng.parts) { p.node.visible = !alone || alone.includes(p.id); for (const m of p.node.children) { m.userData.mat ??= m.material; const a = m.userData.mat; if (p.id !== picked) m.material = a; else { if (!lit[a.name]) { lit[a.name] = a.clone(); lit[a.name].emissive.set('#1d6fb0'); lit[a.name].emissiveIntensity = 0.55; } m.material = lit[a.name]; } } }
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
canvas.addEventListener('pointermove', (e) => { if (view !== 'flow' || e.buttons) return; mouse(e); const p = ray.ray.intersectPlane(new THREE.Plane(new V(0, 0, 1), 0), new V()); if (!p) return; const x = -p.y; if (x < -r.geo.Lc || x > r.geo.Ln) return; const s = near(x); if (Math.abs(p.x) <= s.r) probe(x); });

// ---- gas on the cut plane ------------------------------------------------------------------
const FIELD = { T: ['Temperature', 'K', (s) => s.T], p: ['Pressure', 'bar', (s) => s.p / 1e5], Ma: ['Mach', '', (s) => s.Ma], v: ['Speed', 'm/s', (s) => s.v] };
const RAMP = ['#35160a', '#8f3513', '#d95926', '#f2a077', '#ffe9da'].map((c) => new THREE.Color(c)), ramp = (t, out) => { const k = clamp(t, 0, 1) * (RAMP.length - 1), i = Math.min(RAMP.length - 2, Math.floor(k)); return out.copy(RAMP[i]).lerp(RAMP[i + 1], k - i); };
const near = (x) => r.st.reduce((b, s) => (Math.abs(s.x - x) < Math.abs(b.x - x) ? s : b));
const sheet = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false })), NS = 320, streaks = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, toneMapped: false })), ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 96 }, (_, i) => new V(Math.cos((i / 96) * TAU), 0, Math.sin((i / 96) * TAU)))), new THREE.LineBasicMaterial({ color: '#8ecbff', toneMapped: false }));
streaks.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 6), 3)); streaks.frustumCulled = false; scene.add(sheet, streaks, ring);
const bits = Array.from({ length: NS }, () => ({ f: (Math.random() * 2 - 1) * 0.96, u: Math.random() }));
let slow = 1, probeX = null, marks = [], path = [];
function gas() {
  const on = view === 'flow'; sheet.visible = streaks.visible = on; if (!on) return; const get = FIELD[field][2], vals = r.st.map(get), lo = Math.min(...vals), hi = Math.max(...vals), pos = [], col = [], idx = [], c = new THREE.Color();
  r.st.forEach((s, i) => { ramp((vals[i] - lo) / (hi - lo), c); for (const k of [-1, 1]) { pos.push(k * s.r, -s.x, -0.002 * r.geo.Rt); col.push(c.r, c.g, c.b); } if (i) { const b = i * 2; idx.push(b - 2, b - 1, b, b - 1, b + 1, b); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); sheet.geometry.dispose(); sheet.geometry = g;
  const [a, b] = $('#scale').querySelectorAll('span'), u = FIELD[field][1]; a.textContent = `${sig(lo)} ${u}`; b.textContent = `${sig(hi)} ${u}`; $('#scale i').setAttribute('aria-label', FIELD[field][0]);
  for (const q of $('#field .seg').children) q.setAttribute('aria-pressed', q.dataset.f === field);
  path = [0]; for (let i = 1; i < r.st.length; i++) path.push(path[i - 1] + (r.st[i].x - r.st[i - 1].x) / ((r.st[i].v + r.st[i - 1].v) / 2)); slow = 5 / path.at(-1); // real transit time, stretched to five seconds
  probe(probeX ?? 0);
}
const at = (t) => { let a = 0, b = path.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (path[m] > t) b = m; else a = m; } const f = clamp((t - path[a]) / (path[b] - path[a]), 0, 1), p = r.st[a], q = r.st[b]; return [p.x + (q.x - p.x) * f, p.r + (q.r - p.r) * f]; };
function stream(dt) { const T = path.at(-1), P = streaks.geometry.attributes.position, tail = T * 0.012; bits.forEach((b, i) => { b.u += dt / 5; if (b.u > 1) { b.u = Math.random() * 0.02; b.f = (Math.random() * 2 - 1) * 0.96; } const t = b.u * T, [x, q] = at(t), [x2, q2] = at(Math.max(0, t - tail)); P.setXYZ(i * 2, b.f * q, -x, 0.001); P.setXYZ(i * 2 + 1, b.f * q2, -x2, 0.001); }); P.needsUpdate = true; }
function probe(x) {
  probeX = x; const s = near(x), show = (view === 'flow' || (view === 'cut' && lesson.id === 'cooling')) && !alone; ring.visible = show; ring.position.y = -s.x; ring.scale.set(s.r * 0.998, 1, s.r * 0.998);
  for (const m of marks) m(x); $('#probe').innerHTML = `${Math.abs(s.x) < 1e-6 ? 'At the throat' : `${sig(Math.abs(s.x) * 1e3)} mm ${s.x < 0 ? 'before' : 'after'} the throat`}: ${sig(s.T, 4)} K, ${sig(s.p / 1e5)} bar, Mach ${sig(s.Ma)}, ${sig(s.v, 4)} m/s<br>Particles move ${sig(slow, 2)} times slower than real.`; dirty = true;
}

// ---- dimension lines -----------------------------------------------------------------------
const lines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#93a3b1', toneMapped: false })), tags = []; scene.add(lines);
function dims() {
  $('#labels').innerHTML = ''; tags.length = 0; const on = (view === 'cut' || view === 'flow') && !boom && !alone && lesson.focus !== 'pump'; lines.visible = on; if (!on) return;
  const g = r.geo, z = 0.004 * g.Rt, k = g.Re * 0.05, y = -g.Ln - g.Re * 0.14, X = -Math.max(g.Re, eng.Ro * 1.2) - g.Re * 0.16, P = [], seg = (...a) => P.push(...a), mm = (v) => `${sig(v * 1e3, 4)} mm`, tag = (p, t, by = '-50%') => { const el = document.createElement('div'); el.textContent = t; $('#labels').append(el); tags.push([new V(...p), el, by]); };
  seg(-g.Re, y, z, g.Re, y, z, -g.Re, y - k, z, -g.Re, y + k, z, g.Re, y - k, z, g.Re, y + k, z); tag([0, y - k * 2.6, z], `Exit ${mm(2 * g.Re)}`);
  seg(-g.Rt, 0, z, g.Rt, 0, z); tag([0, g.Rt * 0.22, z], `Throat ${mm(2 * g.Rt)}`);
  seg(X, -g.Ln, z, X, g.Lc, z, X - k, -g.Ln, z, X + k, -g.Ln, z, X - k, g.Lc, z, X + k, g.Lc, z, X - k, 0, z, X + k, 0, z); if (!small()) tag([X - k, -g.Ln / 2, z], `Nozzle ${mm(g.Ln)}`, '-100%'); if (!small()) tag([X - k, g.Lc / 2, z], `Chamber ${mm(g.Lc)}`, '-100%');
  lines.geometry.dispose(); lines.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
}
const tmp = new V(); function tagDraw() { const w = canvas.clientWidth, h = canvas.clientHeight, lo = free().x + 8; for (const [p, el, by] of tags) { tmp.copy(p).project(camera); const tw = el.offsetWidth, x = Math.max(lo, ((tmp.x + 1) / 2) * w + (tw * parseFloat(by)) / 100); el.style.transform = `translate(${x}px, ${((1 - tmp.y) / 2) * h}px) translateY(-50%)`; } }

// ---- firing --------------------------------------------------------------------------------
const STEPS = [[0, 'Igniter lights. The turbopump starts to turn.'], [1, 'Oxygen valve opens. Fuel fills the cooling channels.'], [2.2, 'Fuel reaches the injector. The chamber lights.'], [3.4, 'Pressure climbs as the pumps speed up.'], [5, 'Full power.']];
let fire = { on: false, t: 0, k: 0, used: 0 }, snd = null, spin = 0;
const rise = (t) => clamp((t - 2.2) / 2.8, 0, 1) ** 2 * (3 - 2 * clamp((t - 2.2) / 2.8, 0, 1)), kg = (v) => (v < 1e4 ? `${sig(v)} kg` : `${sig(v / 1e3)} t`), kN = (v) => (v < 9995e3 ? `${sig(v / 1e3, 4)} kN` : `${sig(v / 1e6, 4)} MN`);
function shot() { const j = jet(r), dl = [['Chamber pressure', `${sig(fire.k * d.pc)} bar`], ['Thrust', fire.k > 0.995 ? kN(r.now.F) : fire.on ? 'building' : 'off'], ['Propellant used', kg(fire.used)], ['Exit / air pressure', r.now.pa < 1 ? 'near vacuum' : sig(j.ratio)], ['Jet Mach number', sig(j.Mj)], ['Shock spacing', j.sep ? 'separated' : j.cell > 200 ? 'none' : `${sig(j.cell)} m`]]; $('#fire dl').innerHTML = dl.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); }
$('#ignite').onclick = () => { fire.on = !fire.on; if (fire.on) { fire.t = 0; fire.used = 0; } $('#ignite').textContent = fire.on ? 'Shut down' : 'Ignite'; $('#step').textContent = fire.on ? STEPS[0][1] : 'Fuel valve closes, then oxygen. The engine cools down.'; dirty = true; };
$('#sound').onclick = () => { const on = $('#sound').getAttribute('aria-pressed') !== 'true'; $('#sound').setAttribute('aria-pressed', on);
  if (!snd) { const c = new AudioContext(), b = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), a = b.getChannelData(0); let l = 0; for (let i = 0; i < a.length; i++) { l = l * 0.985 + (Math.random() * 2 - 1) * 0.12; a[i] = l + (Math.random() * 2 - 1) * 0.05; } const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0; s.connect(f).connect(g).connect(c.destination); s.start(); snd = { c, g }; } snd.on = on; snd.c.resume(); };
function burn(dt) {
  if (fire.on) { fire.t += dt; const want = rise(fire.t); fire.k = Math.max(want, fire.k - dt); if (fire.k > want) fire.k = want; fire.used += r.total * fire.k * dt; const s = STEPS.findLast(([t]) => fire.t >= t)[1]; if ($('#step').textContent !== s) $('#step').textContent = s; } else fire.k = Math.max(0, fire.k - dt / 0.8);
  plume.u.k.value = fire.k; plume.u.t.value += still ? 0 : dt; plume.mesh.visible = view === 'fire' && fire.k > 0.001; const Re = r.geo.Re; glow.color.copy(plume.color ?? glow.color); glow.position.set(0, -r.geo.Ln - Re * 1.5, Re); glow.intensity = view === 'fire' ? fire.k * plume.power * 60 * Re * Re : 0; glow.distance = Re * 14;
  if (snd) snd.g.gain.setTargetAtTime(snd.on && view === 'fire' ? fire.k * 0.5 * Math.max(0.04, Math.min(1, r.now.pa / 101325)) : 0, snd.c.currentTime, 0.1); shot();
}

// ---- controls ------------------------------------------------------------------------------
const f0 = (u) => (v) => `${sig(v)} ${u}`.trim(), MAIN = [['pc', 'Chamber pressure', 30, 200, 1, f0('bar')], ['mr', 'Mixture ratio O/F', 0, 0, 0.02, (v) => v.toFixed(2)], ['thrust', 'Thrust in vacuum', 50, 8000, 0, (v) => `${sig(v)} kN`], ['eps', 'Area ratio', 5, 100, 0, f0('')], ['alt', 'Altitude', 0, 40, 0.5, f0('km')]];
const FINE = [['cv', 'Coolant speed at throat', 20, 300, 1, f0('m/s')], ['wall', 'Hot wall thickness', 0.4, 1.6, 0.05, f0('mm')], ['pitch', 'Channel spacing at throat', 1.2, 4, 0.1, f0('mm')], ['stiff', 'Injector pressure drop', 0.08, 0.35, 0.01, (v) => `${Math.round(v * 100)} % of pc`], ['bell', 'Bell length', 0.6, 1, 0.01, (v) => `${Math.round(v * 100)} % of cone`], ['cr', 'Chamber / throat area', 1.6, 4, 0.1, f0('')], ['lstar', 'Characteristic length L*', 0.6, 1.6, 0.05, f0('m')]];
const dials = {};
for (const [host, list] of [['#main', MAIN], ['#fine', FINE]]) for (const [k, name, lo, hi, step, fmt] of list) {
  const el = document.createElement('label'); el.className = 'dial'; const log = step === 0; el.innerHTML = `<span>${name}</span><b></b><input type="range" min="${log ? 0 : lo}" max="${log ? 1 : hi}" step="${log ? 0.0025 : step}">`; const i = el.querySelector('input'), b = el.querySelector('b');
  const out = (v) => (log ? Number((lo * (hi / lo) ** v).toPrecision(3)) : +v), into = (v) => (log ? Math.log(v / lo) / Math.log(hi / lo) : v);
  dials[k] = { i, set() { if (k === 'mr') [i.min, i.max] = RANGE[d.fuel]; i.value = into(d[k]); b.textContent = fmt(d[k]); i.setAttribute('aria-valuetext', b.textContent); } };
  i.oninput = () => { d[k] = out(i.value); dials[k].set(); change(); }; $(host).append(el);
}
$('#fuel').innerHTML = Object.entries({ rp1: 'Kerosene', ch4: 'Methane', lh2: 'Hydrogen' }).map(([k, n]) => `<button data-k="${k}">${n}</button>`).join('');
$('#fuel').onclick = (e) => { const k = e.target.dataset.k; if (k) load({ ...d, fuel: k, ...DEFAULTS[k] }); };
$('#shifting').onchange = (e) => { d.shifting = e.target.checked; change(); };
$('#reset').onclick = () => load({ ...BASE, fuel: d.fuel, ...DEFAULTS[d.fuel] });
function load(n) { d = { ...n }; sync(); change(true); }
function sync() { for (const q of Object.values(dials)) q.set(); $('#shifting').checked = d.shifting; for (const b of $('#fuel').children) b.setAttribute('aria-pressed', b.dataset.k === d.fuel); }
let wait; function change(now) { r = solve(d); results(); shot(); clearTimeout(wait); const all = () => { rebuild(); plume.set(r); if (picked) pick(picked); study(true); if (now) frame(); }; if (now) all(); else wait = setTimeout(all, 90); dirty = true; }
function results() {
  const rp = d.fuel === 'rp1', w = r.cool.worst.Twg, c = r.cool.wetWorst, sep = r.now.sep, it = [['Thrust here', kN(r.now.F), sep ? 'flow separates' : ''], ['Specific impulse here', `${sig(r.now.isp, 4)} s`], ['In vacuum', `${sig(r.vac.isp, 4)} s`], ['Propellant flow', `${sig(r.total)} kg/s`], ['Chamber gas', `${sig(r.flow.c.T, 4)} K`], ['Hottest wall', `${sig(w, 4)} K`, w > CU.limit ? 'too hot' : rp && c > COKING ? 'fuel cokes' : '']];
  $('#results').innerHTML = it.map(([a, b, bad]) => `<div class="${bad ? 'over' : ''}"><span>${a}${bad ? `: ⚠ ${bad}` : ''}</span><b>${b}</b></div>`).join('');
}

// ---- lessons -------------------------------------------------------------------------------
$('#topics').innerHTML = LESSONS.map((l) => `<button data-id="${l.id}">${l.name}</button>`).join('');
$('#topics').onclick = (e) => { const l = LESSONS.find((q) => q.id === e.target.dataset.id); if (l) teach(l); };
function teach(l) { lesson = l; for (const b of $('#topics').children) b.setAttribute('aria-pressed', b.dataset.id === l.id); $(`#topics [data-id=${l.id}]`).scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (l.field) field = l.field; alone = l.focus === 'face' ? ['injector', 'injRing', 'baffleHub', 'baffleBlade'] : null; pick(null); study(); setBoom(0); show(l.view); }
let simple = false;
function level(v) { simple = v; for (const b of $('#level').children) b.setAttribute('aria-pressed', !!b.dataset.easy === v); }
$('#level').onclick = (e) => { if (e.target.dataset.easy === undefined) return; level(!!e.target.dataset.easy); study(); };
function study(keep) {
  if (simple) { const host = $('#lesson'), y = host.scrollTop; marks = []; host.innerHTML = easyLessonHtml(lesson.id, r); host.scrollTop = keep ? y : 0; return; }
  const o = lesson.build(r), host = $('#lesson'), y = host.scrollTop; marks = [];
  host.innerHTML = `<p class="lead">${o.lead}</p>${o.top ?? ''}${o.text}<div class="charts"></div>${o.csv ? '<button class="csv">Download station data (CSV)</button>' : ''}<section class="ask"><h3>Try it by hand</h3><p>${o.ask.q}</p><form><input inputmode="decimal" autocomplete="off" aria-label="Your answer in ${o.ask.unit}"><span>${o.ask.unit}</span><button>Check</button></form><output></output><button class="see" aria-expanded="false" style="margin-top:10px">Show working</button><div class="how" hidden>${o.ask.how.map(math).join('')}</div></section><p class="note"><b>Assumptions.</b> ${o.note}</p>`;
  for (const c of o.charts) { const q = line(c, (i) => probe(c.x[i] / 1e3)); host.querySelector('.charts').append(q.el); if (q.probe) marks.push((x) => q.probe(c.x.reduce((b, v, i) => (Math.abs(v - x * 1e3) < Math.abs(c.x[b] - x * 1e3) ? i : b), 0))); }
  if (marks.length) probe(probeX ?? 0);
  host.querySelector('form').onsubmit = (e) => { e.preventDefault(); const v = parseFloat(host.querySelector('.ask input').value.replace(/,/g, '')), out = host.querySelector('.ask output'), q = v / o.ask.a; out.textContent = !Number.isFinite(v) ? 'Type a number first.' : Math.abs(q - 1) <= 0.02 ? `Correct. The exact value is ${sig(o.ask.a, 4)} ${o.ask.unit}.` : Math.abs(Math.log10(Math.abs(q)) - Math.round(Math.log10(Math.abs(q)))) < 0.01 && q > 0 ? 'The digits are right, but the size is off by a power of ten. Check your units.' : `Not yet. Your answer is ${q > 1 ? 'too high' : 'too low'}.`; };
  const see = host.querySelector('.see'), how = host.querySelector('.how'); see.onclick = () => { how.hidden = !how.hidden; see.textContent = how.hidden ? 'Show working' : 'Hide working'; see.setAttribute('aria-expanded', !how.hidden); };
  host.querySelectorAll('[data-real]').forEach((b) => { b.onclick = () => load(likeReal(REAL[b.dataset.real])); }); const csv = host.querySelector('.csv'); if (csv) csv.onclick = save; host.scrollTop = keep ? y : 0;
}
function save() {
  const row = ['x_mm', 'radius_mm', 'area_ratio', 'mach', 'pressure_bar', 'temperature_K', 'speed_m_s', 'density_kg_m3', 'molar_mass_kg_kmol', 'gamma', 'heat_flux_MW_m2', 'gas_side_wall_K', 'coolant_side_wall_K', 'coolant_K', 'coolant_bar'], cool = new Map(r.cool.rows.map((q) => [q.x.toFixed(9), q]));
  const text = [row, ...r.st.map((s) => { const q = cool.get(s.x.toFixed(9)); return [s.x * 1e3, s.r * 1e3, (s.r / r.geo.Rt) ** 2, s.Ma, s.p / 1e5, s.T, s.v, s.rho, s.M, s.gam, ...(q ? [q.q / 1e6, q.Twg, q.Twc, q.T, q.p / 1e5] : ['', '', '', '', ''])].map((v) => (typeof v === 'number' ? +v.toPrecision(6) : v)); })].map((a) => a.join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = `rocket-${d.fuel}-${d.pc}bar.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---- views ---------------------------------------------------------------------------------
function show(v) {
  const making = v === 'build' || v === 'strip'; if (making && shop.busy) return; if (!making && shop.mode) shop.leave(); document.documentElement.classList.toggle('shop', making); view = v; if (making) alone = null; for (const b of $('#views').children) b.setAttribute('aria-pressed', b.dataset.view === v); $('#explodeBox').hidden = making || v === 'flow' || v === 'fire'; $('#fire').hidden = v !== 'fire'; $('#field').hidden = v !== 'flow'; if (making || v === 'flow' || v === 'fire') { alone = null; setBoom(0); pick(null); } if (v !== 'fire' && fire.on) $('#ignite').click(); rebuild(); paint(); gas(); dims(); if (v !== 'flow') probe(probeX ?? 0); shot(); size(); if (making) shop.enter(v); else frame();
}
const setBoom = (v) => { boom = v; $('#explode').value = v; if (eng) { place(); dims(); } };
$('#views').onclick = (e) => { const v = e.target.dataset.view; if (v) { alone = null; show(v); } };
$('#explode').oninput = (e) => { setBoom(+e.target.value); if (!alone) frame(false); };
$('#field .seg').innerHTML = Object.entries(FIELD).map(([k, f]) => `<button data-f="${k}">${f[0]}</button>`).join(''); $('#field .seg').onclick = (e) => { if (e.target.dataset.f) { field = e.target.dataset.f; gas(); } };
$('#shut').onclick = () => { alone = null; pick(null); dims(); }; $('#why').onclick = () => { const l = LESSONS.find((q) => q.id === PARTS[picked][3]); document.body.dataset.sheet = 'learn'; level(false); teach(l); };
$('#alone').onclick = () => { alone = alone ? null : [picked]; pick(picked); dims(); probe(probeX ?? 0); frame(); };
$('#sheet').onclick = (e) => { const k = e.target.dataset.sheet; if (!k) return; document.body.dataset.sheet = k; for (const b of $('#sheet').children) b.setAttribute('aria-pressed', b === e.target); }; document.body.dataset.sheet = 'learn';
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !shop.mode) $('#shut').click(); });

// ---- build and strip down ------------------------------------------------------------------
shop = workshop({ scene, camera, canvas, controls, engine: () => eng, design: () => r, go, redraw: () => { dirty = true; }, setView: show, lesson: (id, easy) => { level(!!easy); document.body.dataset.sheet = 'learn'; for (const b of $('#sheet').children) b.setAttribute('aria-pressed', b.dataset.sheet === 'learn'); teach(LESSONS.find((l) => l.id === id)); } });
const shut = () => { $('#intro').hidden = true; };
if (shop.hasSave()) { $('#begin').textContent = shop.isWhole() ? 'See your finished engine' : 'Continue your build'; $('#again').hidden = false; }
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
  if (view === 'fire' && (fire.on || fire.k > 0)) { burn(dt); dirty = true; } else if (glow.intensity || plume.mesh.visible) { fire.k = 0; burn(0); dirty = true; }
  const turn = still ? 0 : view === 'fire' ? fire.k * 14 : view === 'cut' && lesson.focus === 'pump' ? 1.6 : 0; if (turn) { spin += dt * turn; eng.view.turn = spin; eng.apply(ROTOR); dirty = true; }
  if (dirty) { dirty = false; if (tags.length) tagDraw(); renderer.render(scene, camera); }
});
if (location.hash === '#test') { window.errs = []; addEventListener('error', (e) => errs.push(e.message)); }
sync(); results(); size(); teach(lesson); frame(false);
$('#lede').textContent = `Put a liquid rocket engine together by hand, from the bare chamber to the first firing. ${eng.pieces.length - 1} pieces of ${eng.parts.length - 1} kinds, one mouse.`;
const asked = LESSONS.find((l) => l.name === new URLSearchParams(location.hash.slice(1)).get('lesson')); if (asked) { $('#explore').click(); teach(asked); } // a link to one lesson
if (import.meta.env.DEV || location.hash === '#test') window.lab = { shop, show, get r() { return r; }, get eng() { return eng; }, camera, controls, renderer, scene, frame, load, teach, LESSONS, plume, fire };
