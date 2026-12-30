import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BASE, PLANS, EXAMPLES, solve, looks, show as word, decode, data, exam } from './lab.js';
import { learn, run, loss, draw, D, H, L, V, CTX, FF } from './model.js';
import { build, FLOORS, TOP, lane } from './build.js';
import { PARTS } from './parts.js';
import { cards } from './cards.js';
import { workshop } from './workshop.js';
import { LESSONS } from './lessons.js';
import { easyHtml, easyLessonHtml } from './easy.js';
import { line } from './charts.js';
import { math, sig } from './mathml.js';

const $ = (s) => document.querySelector(s), V3 = THREE.Vector3, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), still = matchMedia('(prefers-reduced-motion: reduce)').matches, esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), pc = (v) => `${sig(v * 100, v > 0.995 ? 4 : 3)} %`, n0 = (v) => Math.round(v).toLocaleString('en-US');
const big = (v) => (v >= 1e18 ? `${sig(v / 1e18)} × 10¹⁸` : v >= 1e12 ? `${sig(v / 1e12)} trillion` : v >= 1e9 ? `${sig(v / 1e9)} billion` : v >= 1e6 ? `${sig(v / 1e6)} million` : n0(v)), bytes = (v) => (v >= 1e12 ? `${sig(v / 1e12)} TB` : v >= 1e9 ? `${sig(v / 1e9)} GB` : v >= 1e6 ? `${sig(v / 1e6)} MB` : `${sig(v / 1e3)} kB`);
const got = await fetch('weights.bin'); if (!got.ok) throw new Error('The weights file did not load'); const file = await got.arrayBuffer(); await document.fonts.load("600 20px 'Saira Variable'").catch(() => {});
let shop, d = { ...BASE, off: [], big: { ...BASE.big } }, own = null, taught = 0, r = solve(d, file), lesson = LESSONS[0], view = 'whole', picked = null, alone = null, boom = 0, dirty = true, level = 99, sel = null, at = { l: 1, h: 0 }, slopes = null;
const eng = build();

// ---- scene ---------------------------------------------------------------------------------
const canvas = $('#scene'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.01, 1000), controls = new OrbitControls(camera, canvas); scene.background = new THREE.Color('#07090f');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 1.15;
const key = new THREE.DirectionalLight('#ffffff', 2), rim = new THREE.DirectionalLight('#c9c2ff', 1.4); key.position.set(-3, 5, 6); rim.position.set(4, 2, -6); scene.add(key, rim, eng.root);
controls.enableDamping = true; controls.dampingFactor = 0.12; controls.addEventListener('change', () => { dirty = true; }); controls.addEventListener('start', () => { fly = null; });
const small = () => innerWidth < 900;
/** The part of the canvas that no panel covers, in canvas pixels. */
function free() { const w = canvas.clientWidth, h = canvas.clientHeight, p = $('#desk').hidden ? 0 : $('#desk').offsetHeight + 16; if (small()) return { w, h, x: 0, y: 46, fw: w, fh: Math.max(120, h - 46 - p) }; const c = getComputedStyle(document.documentElement), a = parseFloat(c.getPropertyValue('--left')), b = parseFloat(c.getPropertyValue('--right')), f = parseFloat(c.getPropertyValue('--foot')); return { w, h, x: a, y: 56, fw: w - a - b, fh: h - 56 - f - p }; }
function size() { const f = free(); renderer.setSize(f.w, f.h, false); camera.aspect = f.w / f.h; camera.setViewOffset(f.w, f.h, f.w / 2 - (f.x + f.fw / 2), f.h / 2 - (f.y + f.fh / 2), f.w, f.h); camera.updateProjectionMatrix(); dirty = true; }
new ResizeObserver(() => { size(); frame(false); }).observe(canvas);

// ---- camera --------------------------------------------------------------------------------
let fly = null;
function go(box, dir, ease = true, pad = 1.12) {
  const f = free(), c = box.getCenter(new V3()), E = new V3(...dir).normalize(), right = new V3(0, 1, 0).cross(E).normalize(), up = E.clone().cross(right), s = box.getSize(new V3()).multiplyScalar(0.5);
  const need = (a) => Math.abs(a.x) * s.x + Math.abs(a.y) * s.y + Math.abs(a.z) * s.z, t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / f.h, dist = pad * Math.max(need(up) / (t * f.fh), need(right) / (t * f.fw)) + need(E) * 0.6;
  const to = { p: c.clone().addScaledVector(E, dist), t: c }; camera.near = dist / 200; camera.far = dist * 40; camera.updateProjectionMatrix(); controls.minDistance = dist * 0.04; controls.maxDistance = dist * 4;
  if (!ease || still) { camera.position.copy(to.p); controls.target.copy(to.t); controls.update(); fly = null; } else fly = { p0: camera.position.clone(), t0: controls.target.clone(), ...to, k: 0 };
  dirty = true;
}
const boxOf = (ids) => { const b = new THREE.Box3(); for (const p of eng.parts) if (p.node.visible && (!ids || ids.includes(p.id))) b.expandByObject(p.node); return b; };
const floorBox = (i, pad = 0.05) => { const f = FLOORS[i]; return new THREE.Box3(new V3(-1.3, f.y - pad, -0.4), new V3(1.3, f.y + f.h + pad, i ? 0.6 : 1.1)); };
function frame(ease = true) {
  eng.root.updateMatrixWorld(true); if (alone) return go(boxOf(alone), [-0.45, 0.35, 1], ease, 1.2); if (shop?.mode) return; if (boom) return go(boxOf(), [-0.5, 0.25, 1], ease, 0.98);
  if (view === 'look') return go(new THREE.Box3(new V3(-1.27, FLOORS[1 + 2 * at.l].y, -0.4), new V3(1.27, FLOORS[1 + 2 * at.l].y + 0.4, 0.7)), [-0.12, 0.62, 1], ease, 0.95);
  if (view === 'run' && level < 99) return go(floorBox(Math.min(level, 7), level > 6 ? 0.12 : 0), [-0.16, level > 6 ? 0.03 : 0.62, 1], ease, 0.98);
  if (view === 'whole' && lesson.focus === 'input') return go(floorBox(0), [-0.3, 0.7, 1], ease, 1); if (view === 'whole' && lesson.focus === 'ff') return go(floorBox(2), [-0.25, 0.45, 1], ease, 1);
  go(new THREE.Box3(new V3(-1.62, -0.12, -0.7), new V3(small() ? 1.62 : 2.0, TOP + 0.26, 1.05)), [-0.42, 0.24, 1], ease, 0.93);
}

// ---- the machine ---------------------------------------------------------------------------------
const place = () => { eng.view.boom = boom; eng.apply(); dirty = true; };
const lit = {};
function paint() {
  for (const p of eng.parts) { p.node.visible = !alone || alone.includes(p.id); for (const m of p.node.children) { m.userData.mat ??= m.material; const a = m.userData.mat; if (p.id !== picked || !a.emissive) m.material = a; else { if (!lit[a.name]) { lit[a.name] = a.clone(); lit[a.name].emissive.set('#6a5cff'); lit[a.name].emissiveIntensity = 0.6; lit[a.name].clippingPlanes = cuts; } m.material = lit[a.name]; } } }
  dirty = true;
}
let shownW = null; function light() { const w = slopes ?? r.w; if (shownW !== w) { eng.weights(w); shownW = w; } eng.signals({ ...r.m, choice: sel === null || sel === r.T - 1 ? r.order : null }, view === 'run' ? level : 99, sel ?? r.T - 1, r.off); dirty = true; }
function pick(id) {
  picked = id; paint(); $('#card').hidden = !id; $('#alone').setAttribute('aria-pressed', !!alone && alone.includes(id)); $('#desk').hidden = !!id || !DESK.has(view); if (!id) return;
  const [name, mat, does, , nums] = PARTS[id]; $('#card h2').textContent = name; $('#card .mat').textContent = mat; $('#card .does').textContent = does; $('#card dl').innerHTML = nums(r, eng.hw).map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('');
  $('#simple div').innerHTML = easyHtml(id, r, eng.hw); const list = cards(id, r, eng.hw), w = $('#worked'); w.hidden = !list.length; w.querySelector('div').innerHTML = list.map(([t, eq, sub, why]) => `<h4>${t}</h4>${eq ? math(eq) : ''}${sub ? math(sub) : ''}<p>${esc(why)}</p>`).join('');
}
let down = null; const ray = new THREE.Raycaster(), mouse = (e) => { const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), camera); }, under = () => ray.intersectObjects(eng.parts.filter((p) => p.node.visible).map((p) => p.node))[0];
canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', (e) => { if (shop?.mode || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return; mouse(e); const x = under(); pick(x ? eng.hit(x)?.id ?? null : null); });
// the number under the mouse
const cell = document.createElement('div'); cell.id = 'cell'; cell.hidden = true; document.body.append(cell); const byMat = new Map(Object.values(eng.scr).flat(2).map((s) => [s.mat, s])); let hoverAt = 0;
canvas.addEventListener('pointermove', (e) => { if (shop?.mode || e.buttons || e.timeStamp - hoverAt < 40) return; hoverAt = e.timeStamp; mouse(e); const x = under(), p = x && eng.hit(x), s = x && byMat.get(x.object.userData.mat ?? x.object.material); cell.hidden = !p; if (!p) return; const name = PARTS[p.id][0], v = s?.read && x.uv ? s.read(clamp(Math.floor(x.uv.x * s.w), 0, s.w - 1), clamp(Math.floor((1 - x.uv.y) * s.h), 0, s.h - 1)) : null; cell.textContent = v === null ? name : `${name}: ${p.id === 'attGrid' ? pc(v) : sig(v)}`; cell.style.transform = `translate(${Math.min(e.clientX + 16, innerWidth - cell.offsetWidth - 8)}px, ${e.clientY + 16}px)`; });
canvas.addEventListener('pointerleave', () => { cell.hidden = true; });

// The floors above the one that is being looked at are cut away. In the Attention view, so are those below.
const top0 = new THREE.Plane(new V3(0, -1, 0), 0), low = new THREE.Plane(new V3(0, 1, 0), 0), mats = new Set(eng.parts.flatMap((p) => p.node.children.map((m) => m.material))); renderer.localClippingEnabled = true; let cuts = null;
function cut() {
  const on = alone ? null : view === 'look' ? 1 + 2 * at.l : view === 'run' && level < 7 ? level : null; if (on !== null) { const f = FLOORS[on]; top0.constant = f.y + f.h - 0.045; low.constant = view === 'look' ? 0.03 - f.y : 9; }
  const c = on === null ? null : [top0, low]; if (!!c !== !!cuts) { cuts = c; for (const m of mats) { m.clippingPlanes = c; m.needsUpdate = true; } for (const m of Object.values(lit)) { m.clippingPlanes = c; m.needsUpdate = true; } } eng.byId.ribbon.node.visible = !c && (!alone || alone.includes('ribbon')); dirty = true;
}

// ---- floor names, look-back arcs, and the light that climbs ------------------------------------------
const tags = []; for (const f of FLOORS) { const el = document.createElement('div'); el.textContent = f.kind === 'input' ? 'Words to numbers' : f.kind === 'out' ? 'Next word' : `Layer ${f.layer + 1}: ${f.kind === 'att' ? 'attention' : 'feed-forward'}`; $('#labels').append(el); tags.push([f, el]); }
const tmp = new V3(); function names() { const on = !shop?.mode && !alone && !small() && (view !== 'look') && !(view === 'run' && level < 99) && !(view === 'whole' && lesson.focus && lesson.focus !== 'rails' && !boom); const w = canvas.clientWidth, h = canvas.clientHeight, f0 = free(); for (const [f, el] of tags) { tmp.set(1.66 + boom * 0.6, f.y + f.h / 2 + boom * eng.lift(f.i), 0.3).project(camera); const x = ((tmp.x + 1) / 2) * w, y = ((1 - tmp.y) / 2) * h; el.style.display = on && x < f0.x + f0.fw - 40 ? '' : 'none'; el.style.transform = `translate(${Math.min(x, f0.x + f0.fw - el.offsetWidth - 6)}px, ${y}px) translateY(-50%)`; } }
const arcs = new THREE.Group(); scene.add(arcs); const arcMat = new THREE.MeshBasicMaterial({ color: '#c9c2ff', toneMapped: false, transparent: true, opacity: 0.9 });
function arch() { // one curve from the chosen token to each token it looks at; thickness shows the share
  arcs.children.forEach((o) => o.geometry.dispose()); arcs.clear(); cut(); arcs.visible = view === 'look' && !alone; if (!arcs.visible) return; const t = sel ?? r.T - 1, y = eng.ringY(2 * at.l + 1) + 0.005, row = looks(r, at.l, at.h, t);
  for (const [u, a] of row) { if (a < 0.01) continue; const x0 = lane(t), x1 = lane(u), w = Math.abs(x0 - x1), rad = 0.002 + 0.016 * a, z = 0.5; const c = u === t ? new THREE.CatmullRomCurve3([new V3(x0 - 0.015, y, z), new V3(x0 - 0.03, y + 0.06, z + 0.06), new V3(x0 + 0.03, y + 0.06, z + 0.06), new V3(x0 + 0.015, y, z)]) : new THREE.CubicBezierCurve3(new V3(x0, y, z), new V3(x0, y + 0.03 + w * 0.05, z + 0.1 + w * 0.3), new V3(x1, y + 0.03 + w * 0.05, z + 0.1 + w * 0.3), new V3(x1, y, z)); arcs.add(new THREE.Mesh(new THREE.TubeGeometry(c, 40, rad, 8), arcMat)); }
}
const beam = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.006, 1.2), new THREE.MeshBasicMaterial({ color: '#a99cff', transparent: true, opacity: 0.13, toneMapped: false, depthWrite: false })); beam.visible = false; scene.add(beam);

// ---- running, looking and teaching ------------------------------------------------------------------------
const DESK = new Set(['run', 'look', 'train']); let playing = 0, writing = 0, clock = 0;
const say = (t) => { if ($('#step').innerHTML !== t) $('#step').innerHTML = t; }, q = (i) => `<b>${esc(word(i))}</b>`;
function story() { // what happens on the floor that was just reached
  const lastT = r.ids[r.T - 1]; if (level === 99) return `Best guess: ${q(r.order[0][0])}, ${pc(r.order[0][1])}. Press "Next floor" to follow the numbers from the start.`;
  if (level === 0) return `${r.T} tokens, counting the start token. Each one gets ${D} numbers for the word, plus ${D} for its place.${r.lost ? ` ${r.lost} older tokens no longer fit.` : ''}`;
  if (level <= 2 * L) { const l = (level - 1) >> 1; if (level % 2) { let b = null; for (let h = 0; h < H; h++) { if (r.off.has(`${l}.${h}`)) continue; const x = looks(r, l, h).find(([u]) => u < r.T - 1 && u > 0); if (x && (!b || x[1] > b[1])) b = [...x, h]; } return `Layer ${l + 1}, attention. ${b ? `${q(lastT)} looks back. Among earlier words, the strongest look goes to ${q(r.ids[b[0]])}: ${pc(b[1])}, in head ${b[2] + 1}.` : 'Nothing to look back at.'}`; } const a = r.m.blocks[l].act; let n = 0; for (let i = 0; i < FF; i++) n += a[(r.T - 1) * FF + i] > 0.1; return `Layer ${l + 1}, feed-forward. ${q(lastT)} opens ${n} of ${FF} gates, and their notes are added to its rail.`; }
  if (level === 2 * L + 1) return `The top of the last rail is compared with the table of all ${V} tokens. ${q(r.order[0][0])} fits best.`;
  return `Scores become chances: ${r.order.slice(0, 3).map(([i, p]) => `${q(i)} ${pc(p)}`).join(', ')}. Now one can be drawn.`;
}
function desk() {
  const c = $('#chips'); c.innerHTML = r.ids.map((i, t) => `<button data-t="${t}" aria-pressed="${t === (sel ?? r.T - 1)}">${esc(word(i))}</button>`).join(''); if ($('#text') !== document.activeElement) $('#text').value = d.text;
  for (const b of document.querySelectorAll('#desk [data-for]')) b.hidden = b.dataset.for !== view; $('#up').textContent = level === 8 ? 'Draw the next word' : 'Next floor'; $('#play').textContent = playing ? 'Stop' : 'Run through'; $('#ten').textContent = writing ? 'Stop' : 'Write 10';
  for (const b of $('#layers').children) b.setAttribute('aria-pressed', +b.dataset.l === at.l); for (const b of $('#headSeg').children) b.setAttribute('aria-pressed', +b.dataset.h === at.h); $('#slopes').setAttribute('aria-pressed', !!slopes); $('#forget').disabled = !own; $('#teach').disabled = $('#teach10').disabled = r.T < 2;
  if (view === 'run') say(story()); if (view === 'look') { const t = sel ?? r.T - 1; say(`${q(r.ids[t])} looks at ${looks(r, at.l, at.h, t).slice(0, 3).map(([u, a]) => `${q(r.ids[u])} ${pc(a)}`).join(', ')}. Choose another word above.${r.off.has(`${at.l}.${at.h}`) ? ' This head is switched off, so its message is not used.' : ''}`); }
  if (view === 'train') say(slopes ? 'Colours show the slopes: which numbers this text wants to change most, plate by plate.' : `Loss on your text: <b>${r.own === null ? '–' : sig(r.own)}</b>. On unseen pages: <b>${sig(r.test)}</b>. ${taught ? `Taught ${taught} step${taught > 1 ? 's' : ''}.` : 'Type a sentence and teach it.'}`);
}
function reach(n, cam = true) { level = n; cut(); light(); desk(); beam.visible = view === 'run' && n < 99; if (cam) frame(); }
function append() { const [first] = r.top.length ? [draw(r.top, Math.random())] : [0]; if (!first) { writing = 0; return say('The machine chose to end the text here.'); } const base = d.text.endsWith(' ') ? d.text.trimEnd() : d.text; d.text = base + decode([first]); sel = null; change(false); }
$('#up').onclick = () => { playing = writing = 0; if (level === 8) { append(); reach(99); } else reach(level === 99 ? 0 : level + 1); $('#up').blur(); };
$('#play').onclick = () => { writing = 0; playing = playing ? 0 : 1; clock = 0; if (playing) { level = 99; frame(); reach(0, false); } else reach(99); desk(); };
$('#add').onclick = () => { playing = writing = 0; append(); reach(99); }; $('#ten').onclick = () => { playing = 0; writing = writing ? 0 : 10; clock = 1; if (level !== 99) reach(99); desk(); };
$('#layers').innerHTML = Array.from({ length: L }, (_, l) => `<button data-l="${l}">Layer ${l + 1}</button>`).join(''); $('#headSeg').innerHTML = Array.from({ length: H }, (_, h) => `<button data-h="${h}">Head ${h + 1}</button>`).join('');
$('#layers').onclick = (e) => { if (e.target.dataset.l) { at.l = +e.target.dataset.l; arch(); desk(); frame(); } }; $('#headSeg').onclick = (e) => { if (e.target.dataset.h) { at.h = +e.target.dataset.h; arch(); desk(); dirty = true; } };
$('#chips').onclick = (e) => { if (e.target.dataset.t === undefined) return; sel = +e.target.dataset.t; if (sel === r.T - 1) sel = null; light(); arch(); desk(); };
let typing; $('#text').oninput = () => { clearTimeout(typing); playing = writing = 0; typing = setTimeout(() => { d.text = $('#text').value; sel = null; level = 99; change(false); }, 120); }; $('#text').onkeydown = (e) => { if (e.key === 'Enter' && view === 'run') $('#add').click(); e.stopPropagation(); };
function teach(n) { slopes = null; let w = own ?? r.raw; for (let i = 0; i < n; i++) w = learn(w, r.ids, 0.05).w; own = w; taught += n; change(false); }
$('#teach').onclick = () => teach(1); $('#teach10').onclick = () => teach(10); $('#forget').onclick = () => { own = null; taught = 0; slopes = null; change(false); };
$('#slopes').onclick = () => { if (slopes) slopes = null; else { slopes = learn(own ?? r.raw, r.ids).g; slopes.slope = true; } light(); desk(); };

// ---- controls ------------------------------------------------------------------------------
const f0 = (u = '') => (v) => `${sig(v)} ${u}`.trim(), TOPS = [1, 2, 3, 5, 10, 20, 50, 100, V], BITS = [2, 3, 4, 5, 6, 8, 16];
const MAIN = [['heat', 'Temperature', 0.1, 3, 0.05, f0()], ['top', 'Guesses let through (top-k)', TOPS, (v) => (v === V ? 'all' : `${v}`)], ['bits', 'Bits for each number', BITS, (v) => `${v}`], ['stage', 'Training so far', data.steps.map((_, i) => i), (v) => `${n0(data.steps[v])} steps`]];
const PLAN = [['layers', 'Layers', 1, 126, 0, f0()], ['width', 'Width', 48, 16384, 0, f0()], ['vocab', 'Tokens it knows', 512, 200000, 0, n0], ['ctx', 'Tokens in view', 24, 1000000, 0, n0], ['bits', 'Bits for each number', BITS, (v) => `${v}`], ['words', 'Training text, tokens', 1e6, 2e13, 0, big]];
const dials = [];
for (const [host, list, get] of [['#main', MAIN, () => d], ['#fine', PLAN, () => d.big]]) for (const [k, name, lo, ...more] of list) {
  const steps = Array.isArray(lo) ? lo : null, [hi, step, fmt] = steps ? [0, 0, more[0]] : more, log = !steps && step === 0, el = document.createElement('label'); el.className = 'dial'; el.innerHTML = `<span>${name}</span><b></b><input type="range" min="${steps || log ? 0 : lo}" max="${steps ? steps.length - 1 : log ? 1 : hi}" step="${steps ? 1 : log ? 0.0025 : step}">`; const i = el.querySelector('input'), b = el.querySelector('b');
  const out = (v) => (steps ? steps[+v] : log ? Math.round(Number((lo * (hi / lo) ** v).toPrecision(3))) : +v), into = (v) => (steps ? Math.max(0, steps.indexOf(v)) : log ? Math.log(v / lo) / Math.log(hi / lo) : v);
  const set = () => { const v = get()[k]; i.value = into(v); b.textContent = fmt(v); i.setAttribute('aria-valuetext', b.textContent); }; dials.push(set);
  i.oninput = () => { get()[k] = out(i.value); if (k === 'stage') { own = null; taught = 0; slopes = null; } set(); change(); }; $(host).append(el);
}
$('#examples').innerHTML = `<option value="">Your own text</option>${EXAMPLES.map((t) => `<option>${t}</option>`).join('')}`; $('#examples').onchange = (e) => { if (e.target.value) { d.text = e.target.value; sel = null; playing = writing = 0; level = 99; change(true); } };
$('#heads').innerHTML = Array.from({ length: L }, (_, l) => `<span>Layer ${l + 1}</span>${Array.from({ length: H }, (_, h) => `<button data-k="${l}.${h}" title="Layer ${l + 1}, head ${h + 1}" aria-label="Layer ${l + 1}, head ${h + 1}">${h + 1}</button>`).join('')}<button data-k="m${l}" aria-label="Layer ${l + 1}, feed-forward" title="Layer ${l + 1}, feed-forward">Feed</button>`).join('');
$('#heads').onclick = (e) => { const k = e.target.dataset.k; if (!k) return; d.off = d.off.includes(k) ? d.off.filter((x) => x !== k) : [...d.off, k]; change(false); };
$('#plans').innerHTML = Object.entries(PLANS).map(([k, [n]]) => `<button data-k="${k}">${n}</button>`).join(''); $('#plans').onclick = (e) => { const p = PLANS[e.target.dataset.k]; if (p) { d.big = { ...p[1] }; change(true); } };
$('#reset').onclick = () => { d = { ...BASE, off: [], big: { ...BASE.big } }; own = null; taught = 0; slopes = null; sel = null; level = 99; change(true); };
function sync() { for (const s of dials) s(); for (const b of $('#heads').querySelectorAll('button')) b.setAttribute('aria-pressed', !d.off.includes(b.dataset.k)); $('#examples').value = EXAMPLES.includes(d.text) ? d.text : ''; for (const b of $('#plans').children) b.setAttribute('aria-pressed', JSON.stringify(PLANS[b.dataset.k][1]) === JSON.stringify(d.big)); const s = r.size; $('#plan').innerHTML = [['Learned numbers', big(s.params)], ['Memory for them', bytes(s.bytes)], ['Sums for each new token', big(s.flops)], ['Sums to train it', big(s.train)]].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); }
let wait; function change(later = true) { const all = () => { r = solve(d, file, own); sync(); results(); light(); arch(); desk(); if (picked) pick(picked); study(true); }; clearTimeout(wait); if (later) wait = setTimeout(all, 60); else all(); }
function results() {
  const it = [['Best guess', word(r.order[0][0])], ['Its chance', pc(r.order[0][1])], ['Choosing between about', r.guesses < 1.05 ? '1 token' : `${sig(r.guesses, 2)} tokens`], ['Loss on unseen pages', sig(r.test), r.test > 1.6 ? 'high' : ''], ['Size', bytes(r.here.bytes)]];
  $('#results').innerHTML = it.map(([a, b, bad]) => `<div class="${bad ? 'over' : ''}"><span>${a}${bad ? `: ⚠ ${bad}` : ''}</span><b>${esc(b)}</b></div>`).join('');
}

// ---- lessons -------------------------------------------------------------------------------
$('#topics').innerHTML = LESSONS.map((l) => `<button data-id="${l.id}">${l.name}</button>`).join('');
$('#topics').onclick = (e) => { const l = LESSONS.find((x) => x.id === e.target.dataset.id); if (l) open(l); };
function open(l) { lesson = l; for (const b of $('#topics').children) b.setAttribute('aria-pressed', b.dataset.id === l.id); $(`#topics [data-id=${l.id}]`).scrollIntoView({ block: 'nearest', inline: 'nearest' }); alone = null; pick(null); study(); setBoom(0); level = 99; show(l.view); }
let simple = false; function hard(v) { simple = v; for (const b of $('#level').children) b.setAttribute('aria-pressed', !!b.dataset.easy === v); }
$('#level').onclick = (e) => { if (e.target.dataset.easy === undefined) return; hard(!!e.target.dataset.easy); study(); };
function study(keep) {
  const host = $('#lesson'), y = host.scrollTop; if (simple) { host.innerHTML = easyLessonHtml(lesson.id, r); host.scrollTop = keep ? y : 0; return; }
  const typed = keep ? host.querySelector('.ask input')?.value : '', o = lesson.build(r);
  host.innerHTML = `<p class="lead">${o.lead}</p>${o.text}<div class="charts"></div><section class="ask"><h3>Try it by hand</h3><p>${o.ask.q}</p><form><input inputmode="decimal" autocomplete="off" aria-label="Your answer in ${o.ask.unit}"><span>${o.ask.unit}</span><button>Check</button></form><output></output><button class="see" aria-expanded="false" style="margin-top:10px">Show working</button><div class="how" hidden>${o.ask.how.map(math).join('')}</div></section><p class="note"><b>Good to know.</b> ${o.note}</p>`;
  for (const c of o.charts) host.querySelector('.charts').append(line(c).el); if (typed) host.querySelector('.ask input').value = typed;
  host.querySelector('form').onsubmit = (e) => { e.preventDefault(); const v = parseFloat(host.querySelector('.ask input').value.replace(/[, ]/g, '')), out = host.querySelector('.ask output'), x = v / o.ask.a; out.textContent = !Number.isFinite(v) ? 'Type a number first.' : Math.abs(x - 1) <= 0.02 ? `Correct. The exact value is ${sig(o.ask.a, 4)} ${o.ask.unit}.` : x > 0 && Math.abs(Math.log10(x) - Math.round(Math.log10(x))) < 0.01 ? 'The digits are right, but the size is off by a power of ten.' : `Not yet. Your answer is ${x > 1 ? 'too high' : 'too low'}.`; };
  const see = host.querySelector('.see'), how = host.querySelector('.how'); see.onclick = () => { how.hidden = !how.hidden; see.textContent = how.hidden ? 'Show working' : 'Hide working'; see.setAttribute('aria-expanded', !how.hidden); }; host.scrollTop = keep ? y : 0;
}

// ---- views ---------------------------------------------------------------------------------
function show(v) {
  const making = v === 'build' || v === 'strip'; if (making && shop.busy) return; if (!making && shop.mode) shop.leave(); document.documentElement.classList.toggle('shop', making); view = v; playing = writing = 0; if (v !== 'run') level = 99; if (v !== 'train') slopes = null; if (making) alone = null;
  for (const b of $('#views').children) b.setAttribute('aria-pressed', b.dataset.view === v); $('#explodeBox').hidden = v !== 'whole'; $('#desk').hidden = !DESK.has(v); $('#desk').dataset.view = v; if (v !== 'whole') { alone = null; setBoom(0); pick(null); } cell.hidden = true; paint(); cut(); light(); arch(); desk(); beam.visible = v === 'run' && level < 99; size(); if (making) shop.enter(v); else frame();
}
const setBoom = (v) => { boom = v; $('#explode').value = v; place(); };
$('#views').onclick = (e) => { const v = e.target.dataset.view; if (v) { alone = null; show(v); } };
$('#explode').oninput = (e) => { setBoom(+e.target.value); frame(false); };
$('#shut').onclick = () => { const was = alone; alone = null; pick(null); if (was) frame(); }; $('#why').onclick = () => { const l = LESSONS.find((x) => x.id === PARTS[picked][3]); sheet('learn'); hard(false); open(l); };
$('#alone').onclick = () => { alone = alone ? null : [picked]; pick(picked); cut(); arch(); frame(); };
const sheet = (k) => { document.body.dataset.sheet = k; for (const b of $('#sheet').children) b.setAttribute('aria-pressed', b.dataset.sheet === k); }; $('#sheet').onclick = (e) => { if (e.target.dataset.sheet) sheet(e.target.dataset.sheet); }; sheet('learn');
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !shop.mode && picked) $('#shut').click(); });

// ---- build and strip down ------------------------------------------------------------------
shop = workshop({ scene, camera, canvas, controls, engine: () => eng, design: () => r, go, redraw: () => { dirty = true; }, setView: show, lesson: (id, easy) => { hard(!!easy); sheet('learn'); open(LESSONS.find((l) => l.id === id)); } });
const shut = () => { $('#intro').hidden = true; };
if (shop.hasSave()) { $('#begin').textContent = shop.isWhole() ? 'See your finished machine' : 'Continue your build'; $('#again').hidden = false; }
$('#begin').onclick = () => { const saved = shop.hasSave(); shut(); show('build'); if (!saved) shop.begin(); }; $('#again').onclick = () => { shut(); show('build'); shop.begin(); }; $('#explore').onclick = () => { shut(); show('run'); };

// ---- loop ----------------------------------------------------------------------------------
let last = 0;
renderer.setAnimationLoop((t) => {
  const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
  if (fly) { fly.k = Math.min(1, fly.k + dt / 0.8); const e = 1 - (1 - fly.k) ** 3; camera.position.lerpVectors(fly.p0, fly.p, e); controls.target.lerpVectors(fly.t0, fly.t, e); if (fly.k >= 1) fly = null; dirty = true; }
  controls.update(); shop.tick(dt); clock += dt;
  if (playing && clock > (level === 0 ? 1.6 : 1.3)) { clock = 0; if (level >= 8) { playing = 0; reach(99, false); } else reach(level + 1, false); }
  if (writing && clock > 0.55) { clock = 0; writing--; append(); desk(); }
  if (beam.visible) { const f = FLOORS[Math.min(level, 7)], y = level > 7 ? TOP - 0.02 : f.y + f.h - 0.03; if (Math.abs(beam.position.y - y) > 0.001) { beam.position.y += (y - beam.position.y) * (still ? 1 : 1 - Math.exp(-dt * 5)); dirty = true; } }
  if (dirty) { dirty = false; names(); renderer.render(scene, camera); }
});
if (location.hash === '#test') { window.errs = []; addEventListener('error', (e) => errs.push(e.message)); }
sync(); results(); size(); open(lesson); frame(false);
$('#lede').textContent = `Put together a machine that guesses the next word, then type to it. ${n0(eng.pieces.length - 1)} pieces, and every coloured cell is a real number from a small model that was trained for this lab.`;
const asked = LESSONS.find((l) => l.name === new URLSearchParams(location.hash.slice(1)).get('lesson')); if (asked) { shut(); open(asked); } // a link to one lesson
if (import.meta.env.DEV || location.hash === '#test') window.lab = { shop, show, get r() { return r; }, eng, camera, controls, renderer, scene, frame, open, LESSONS, go, exam, run, loss };
