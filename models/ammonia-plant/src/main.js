import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { solve, BASE } from './physics.js';
import { build, ROTOR } from './build.js';
import { GROUP } from './assembly.js';
import { PARTS } from './parts.js';
import { cards } from './cards.js';
import { workshop } from './workshop.js';
import { LESSONS } from './lessons.js';
import { easyHtml, easyLessonHtml } from './easy.js';
import { line } from './charts.js';
import { Flow, Steam, ATOM } from './flow.js';
import { math, sig } from './mathml.js';

const $ = (s) => document.querySelector(s), V = THREE.Vector3, TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let shop; // build and strip-down modes, made once the page is ready
let d = { ...BASE }, r = solve(d), eng, lesson = LESSONS[0], view = 'whole', field = 'mol', picked = null, alone = null, boom = 0, dirty = true;

// ---- scene ---------------------------------------------------------------------------------
const canvas = $('#scene'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.01, 1000), controls = new OrbitControls(camera, canvas); scene.background = new THREE.Color('#070b10');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.75;
const key = new THREE.DirectionalLight('#ffffff', 2.2), rim = new THREE.DirectionalLight('#35d6c0', 1.6); key.position.set(-3, 5, 6); rim.position.set(4, 2, -6); scene.add(key, rim);
controls.enableDamping = true; controls.dampingFactor = 0.12; controls.addEventListener('change', () => { dirty = true; }); controls.addEventListener('start', () => { fly = null; });
const flow = new Flow(scene), steam = new Steam(scene);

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
  if (!ease || still) { fly = null; camera.position.copy(to.p); controls.target.copy(to.t); controls.update(); } else fly = { p0: camera.position.clone(), t0: controls.target.clone(), ...to, k: 0 };
  dirty = true;
}
const boxOf = (ids) => { const b = new THREE.Box3(); for (const p of eng.parts) if (p.node.visible && (!ids || ids.includes(p.id))) b.expandByObject(p.node); return b; };
function frame(ease = true) {
  if (!eng) return; eng.root.updateMatrixWorld(true); const f = lesson.focus;
  if (alone) return go(boxOf(alone), f === 'converter' ? [-0.12, 0.08, 1] : f === 'exchangers' ? [-0.15, 0.5, 1] : [-0.45, 0.3, 1], ease, 1.15);
  if (shop?.mode) return;
  if (view === 'flow' && f === 'converter') return go(boxOf(GROUP.converter), [-0.12, 0.08, 1], ease, 1.15);
  if (view === 'flow') return go(boxOf(eng.parts.map((p) => p.id).filter((i) => !GROUND.has(i))), [-0.18, 0.5, 1], ease, 0.95);
  go(boxOf(), view === 'whole' ? [-0.5, 0.5, 1] : [-0.3, 0.42, 1], ease, 0.96);
}

// ---- plant --------------------------------------------------------------------------------
let builtKey = '';
const sliced = () => view === 'cut' || view === 'flow' || view === 'run', keyOf = () => JSON.stringify([d, sliced()]);
function rebuild() {
  const k = keyOf(); if (k === builtKey) return; builtKey = k;
  if (eng) { scene.remove(eng.root); eng.root.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); }
  eng = build(r, { cut: sliced() }); scene.add(eng.root); if (picked && !eng.parts.some((p) => p.id === picked)) pick(null);
  if (alone && lesson.focus) alone = GROUP[lesson.focus]; place(); paint(); gas(); dims(); dirty = true;
}
const place = () => { eng.view.boom = boom; eng.apply(); dirty = true; };
/** Parts that stay solid while the gas flow is shown. The rest turn to glass. */
const GROUND = new Set(['slab', 'ventStack', 'cableTray', 'gasDetector', 'controlPanel', 'platform', 'ladder', 'handrail', 'insulation']), glassy = {};
const glass = (m) => (glassy[m.name] ??= Object.assign(m.clone(), { name: `${m.name}_glass`, transparent: true, opacity: m.name.startsWith('catalyst') ? 0.3 : 0.13, depthWrite: false }));
const lit = {};
function paint() {
  for (const p of eng.parts) { p.node.visible = alone ? alone.includes(p.id) : !(view === 'flow' && GROUND.has(p.id) && p.id !== 'slab'); for (const m of p.node.children) { m.userData.mat ??= m.material; const a = view === 'flow' && !GROUND.has(p.id) ? glass(m.userData.mat) : m.userData.mat; if (p.id !== picked) m.material = a; else { if (!lit[a.name]) { lit[a.name] = a.clone(); lit[a.name].emissive.set('#0f8f7e'); lit[a.name].emissiveIntensity = 0.55; } m.material = lit[a.name]; } } }
  dirty = true;
}
function pick(id) {
  picked = id; if (eng) paint(); $('#card').hidden = !id; $('#alone').setAttribute('aria-pressed', !!alone && alone.includes(id)); $('#field').hidden = view !== 'flow' || !!id; if (eng) dims(); if (!id) return;
  const [name, mat, does, , nums] = PARTS[id]; $('#card h2').textContent = name; $('#card .mat').textContent = mat; $('#card .does').textContent = does; $('#card dl').innerHTML = nums(r, eng.hw).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  $('#simple div').innerHTML = easyHtml(id, r, eng.hw);
  const list = cards(id, r, eng.hw), w = $('#worked'); w.hidden = !list.length; w.querySelector('div').innerHTML = list.map(([t, eq, sub, why]) => `<h4>${t}</h4>${eq ? math(eq) : ''}${sub ? math(sub) : ''}<p>${why}</p>`).join('');
}
let down = null; const ray = new THREE.Raycaster(), mouse = (e) => { const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), camera); };
canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', (e) => { if (shop?.mode || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return; mouse(e); const x = ray.intersectObjects(eng.parts.filter((p) => p.node.visible).map((p) => p.node))[0]; pick(x ? eng.hit(x)?.id ?? null : null); });
canvas.addEventListener('pointermove', (e) => { if (view !== 'flow' || e.buttons) return; const b = canvas.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top; let best = null, far = 26; for (const q of flow.dots) { tmp.copy(q.pos).project(camera); const s = Math.hypot(((tmp.x + 1) / 2) * b.width - mx, ((1 - tmp.y) / 2) * b.height - my); if (s < far) { far = s; best = q; } } probe(best); });

// ---- gas flow --------------------------------------------------------------------------------
const FIELD = { mol: ['Molecules'], T: ['Temperature'], y: ['Ammonia'] }, tmp = new V();
const RAMP = ['#35160a', '#8f3513', '#d95926', '#f2a077', '#ffe9da'].map((c) => new THREE.Color(c)), ramp = (t, out) => { const k = clamp(t, 0, 1) * (RAMP.length - 1), i = Math.min(RAMP.length - 2, Math.floor(k)); return out.copy(RAMP[i]).lerp(RAMP[i + 1], k - i); };
function gas() {
  const on = view === 'flow'; flow.group.visible = on; if (!on) return; flow.set(r, eng); flow.colour(field, ramp); const mol = field === 'mol', dot = (c, t) => `<span><i style="background:${c}"></i>${t}</span>`;
  $('#kinds').hidden = !mol; $('#scale').hidden = mol; $('#kinds').innerHTML = `${dot(ATOM.N, 'Nitrogen')}${dot(ATOM.H, 'Hydrogen')}${dot(`linear-gradient(90deg, ${ATOM.N} 50%, ${ATOM.H} 50%)`, 'Ammonia')}${dot(ATOM.X, 'Methane, argon')}`;
  const [a, b] = $('#scale').querySelectorAll('span'), hot = Math.max(...r.beds.map((q) => q.T)) - 273.15; a.textContent = field === 'T' ? `${sig(d.Tsep)} °C` : '0 %'; b.textContent = field === 'T' ? `${sig(hot)} °C` : '25 %';
  for (const q of $('#field .seg').children) q.setAttribute('aria-pressed', q.dataset.f === field); probe(null);
}
function probe(q) { $('#probe').innerHTML = q ? `<b>${flow.s[q.s].name}</b><br>${sig(q.T - 273.15)} °C, ${/product/.test(q.s) ? 'about 20' : sig(d.p)} bar, ${/liquid|product|sepDown/.test(q.s) ? 'liquid ammonia' : `${sig(q.y * 100)} % ammonia`}` : 'Point at the molecules to read the state of the gas there.<br>Each dot stands for a share of the gas. Sizes and speeds are not to scale.'; dirty = true; }

// ---- name labels -----------------------------------------------------------------------------
const tags = [];
function dims() {
  $('#labels').innerHTML = ''; tags.length = 0; if (!eng || shop?.mode || boom || picked || small()) return; const tag = (p, t, side = -50) => { const el = document.createElement('div'); el.textContent = t; $('#labels').append(el); tags.push([p, el, side]); };
  if (!alone) for (const [n, p] of eng.names) tag(p, n);
  else if (alone === GROUP.converter && sliced()) { const x = eng.Ro * 1.5; eng.tops.forEach(([a, b], i) => tag(new V(x, (a + b) / 2, 0), `Bed ${i + 1}: ${sig(r.beds[i].T0 - 273.15)} → ${sig(r.beds[i].T - 273.15)} °C`, 0)); tag(new V(x, eng.yb + 0.5 * eng.u, 0), 'Internal heat exchanger', 0); tag(new V(-x * 1.05, (eng.yT + eng.yb) / 2, 0), 'Cool gas along the wall', -100); }
}
function tagDraw() { const w = canvas.clientWidth, h = canvas.clientHeight, a = free(); const put = tags.map(([p, el, side]) => { tmp.copy(p).project(camera); const tw = el.offsetWidth; const X = ((tmp.x + 1) / 2) * w; el.hidden = X < a.x - 10 || X > a.x + a.fw + 10; return { el, tw, x: clamp(((tmp.x + 1) / 2) * w + (tw * side) / 100, a.x + 8, a.x + a.fw - tw - 8), y: ((1 - tmp.y) / 2) * h }; }).sort((q, s) => s.y - q.y), done = [];
  for (const q of put) { if (q.el.hidden) continue; for (let i = 0; i < 12 && done.some((s) => Math.abs(s.y - q.y) < 17 && q.x < s.x + s.tw + 8 && s.x < q.x + q.tw + 8); i++) q.y -= 6; done.push(q); q.el.style.transform = `translate(${q.x}px, ${q.y}px) translateY(-50%)`; } // labels that would overlap move up
  }

// ---- start-up --------------------------------------------------------------------------------
const STEPS = [[0, 'Nitrogen sweeps the air out of the pipes.'], [2, 'The compressor fills the loop. The pressure climbs.'], [6, 'The circulator turns. A gas-fired heater, not drawn here, warms the catalyst.'], [11, 'The iron catalyst wakes up. The reaction starts and makes its own heat.'], [15, 'The heater goes off. Quench gas holds the beds steady.'], [18, 'Full output. One second here is one hour in the plant.']];
let fire = { on: false, t: 0, k: 0, p: 0, T: 25, made: 0 }, snd = null, spin = 0; const ease = (t, a, b) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
function shot() { const T = r.beds.map((b) => 25 + (b.T - 298.15) * 1), bed = (i) => `${sig(fire.on || fire.T > 26 ? 25 + (Math.min(fire.T, d.Tin) - 25) + Math.max(0, T[i] - d.Tin) * fire.k : 25)} °C`, dl = [['Loop pressure', `${sig(fire.p * d.p)} bar`], ['Bed 1 outlet', bed(0)], ['Bed 3 outlet', bed(2)], ['Ammonia after converter', `${sig(fire.k * r.yOut[2] * 100)} %`], ['Steam', `${sig(fire.k * r.heat.steam * 3.6)} t/h`], ['Ammonia made', `${sig(fire.made)} t`]]; $('#fire dl').innerHTML = dl.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); }
$('#ignite').onclick = () => { fire.on = !fire.on; if (fire.on) { fire.t = 0; fire.made = 0; } $('#ignite').textContent = fire.on ? 'Shut down' : 'Start up'; $('#step').textContent = fire.on ? STEPS[0][1] : 'The compressor stops. The loop cools and is swept with nitrogen.'; dirty = true; };
$('#sound').onclick = () => { const on = $('#sound').getAttribute('aria-pressed') !== 'true'; $('#sound').setAttribute('aria-pressed', on);
  if (!snd) { const c = new AudioContext(), b = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), a = b.getChannelData(0); let l = 0; for (let i = 0; i < a.length; i++) { const beat = 0.55 + 0.45 * Math.sin((i / c.sampleRate) * TAU * 7); l = l * 0.985 + (Math.random() * 2 - 1) * 0.12; a[i] = l * beat + (Math.random() * 2 - 1) * 0.03; } const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), og = c.createGain(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0; o.type = 'triangle'; o.frequency.value = 100; og.gain.value = 0.06; o.connect(og).connect(g); s.connect(f).connect(g).connect(c.destination); s.start(); o.start(); snd = { c, g }; } snd.on = on; snd.c.resume(); };
const hotCat = { m: null };
function burn(dt) {
  if (fire.on) { fire.t += dt; fire.p = Math.max(ease(fire.t, 2, 10), fire.p - dt); fire.T = Math.max(25 + (d.Tin - 25) * ease(fire.t, 6, 13), fire.T - 60 * dt); fire.k = Math.min(ease(fire.t, 11, 18), fire.k + dt); fire.made += (d.cap / 24) * fire.k * dt; const s = STEPS.findLast(([t]) => fire.t >= t)[1]; if ($('#step').textContent !== s) $('#step').textContent = s; } else { fire.k = Math.max(0, fire.k - dt / 1.5); fire.p = Math.max(0, fire.p - dt / 5); fire.T = Math.max(25, fire.T - dt * 70); }
  const cat = eng.byId.catalyst; for (const o of cat.node.children) { o.userData.mat ??= o.material; if (!hotCat[o.userData.mat.name]) { hotCat[o.userData.mat.name] = o.userData.mat.clone(); hotCat[o.userData.mat.name].emissive.set('#ff5a1a'); } if (view === 'run') { o.material = hotCat[o.userData.mat.name]; o.material.emissiveIntensity = 0.06 * ease(fire.T, 200, 450) + 0.24 * fire.k; } }
  steam.step(still ? 0 : dt, eng.steam, eng.u, view === 'run' ? fire.k : 0, canvas.clientHeight);
  if (snd) snd.g.gain.setTargetAtTime(snd.on && view === 'run' ? (fire.on ? 0.12 + 0.3 * fire.p : fire.p * 0.2) : 0, snd.c.currentTime, 0.15); shot();
}

// ---- controls ------------------------------------------------------------------------------
const f0 = (u) => (v) => `${sig(v)} ${u}`.trim(), MAIN = [['cap', 'Ammonia per day', 30, 600, 0, f0('t')], ['p', 'Loop pressure', 120, 300, 5, f0('bar')], ['Tin', 'Gas into each bed', 370, 460, 2, f0('°C')], ['Tsep', 'Separator temperature', -25, 30, 1, f0('°C')], ['ghsv', 'Gas flow per m³', 5000, 25000, 0, f0('m³/h')]];
const FINE = [['inert', 'Methane and argon in fresh gas', 0.2, 2.5, 0.1, f0('%')], ['purge', 'Purge from the recycle', 1.5, 12, 0.5, f0('%')], ['act', 'Catalyst activity', 40, 100, 1, f0('% of new')], ['Tq', 'Quench gas temperature', 150, 250, 5, f0('°C')], ['ld', 'Bed height to width', 3, 8, 0.1, f0('')]];
const dials = {};
for (const [host, list] of [['#main', MAIN], ['#fine', FINE]]) for (const [k, name, lo, hi, step, fmt] of list) {
  const el = document.createElement('label'); el.className = 'dial'; const log = step === 0; el.innerHTML = `<span>${name}</span><b></b><input type="range" min="${log ? 0 : lo}" max="${log ? 1 : hi}" step="${log ? 0.0025 : step}">`; const i = el.querySelector('input'), b = el.querySelector('b');
  const out = (v) => (log ? Number((lo * (hi / lo) ** v).toPrecision(3)) : +v), into = (v) => (log ? Math.log(v / lo) / Math.log(hi / lo) : v);
  dials[k] = { i, set() { i.value = into(d[k]); b.textContent = fmt(d[k]); i.setAttribute('aria-valuetext', b.textContent); } };
  i.oninput = () => { d[k] = out(i.value); dials[k].set(); change(); }; $(host).append(el);
}
$('#reset').onclick = () => load({ ...BASE });
function load(n) { d = { ...n }; sync(); change(true); }
function sync() { for (const q of Object.values(dials)) q.set(); }
let wait; function change(now) { r = solve(d); results(); shot(); clearTimeout(wait); const all = () => { rebuild(); if (picked) pick(picked); study(true); if (now) frame(); }; if (now) all(); else wait = setTimeout(all, 90); dirty = true; }
function results() {
  const h = r.heat, cold = r.Tc - (d.Tin + 273.15) < 12 || h.Tout - h.Tq < 20, hot = r.beds[0].T > 530 + 273.15 + 30, it = [['Ammonia after converter', `${sig(r.yOut[2] * 100)} %`], ['Turned into ammonia each pass', `${sig(r.conv * 100)} %`], ['Fresh gas used', `${sig(r.use * 100)} %`], ['Hottest gas', `${sig(Math.max(...r.beds.map((b) => b.T)) - 273.15)} °C`, cold ? 'too cool to keep going' : hot ? 'ages the catalyst' : ''], ['Catalyst', `${sig(r.catT)} t`], ['Steam', `${sig(h.steam * 3.6)} t/h`], ['Electric power', `${sig(r.perT * 1000)} kWh/t`]];
  $('#results').innerHTML = it.map(([a, b, bad]) => `<div class="${bad ? 'over' : ''}"><span>${a}${bad ? `: ⚠ ${bad}` : ''}</span><b>${b}</b></div>`).join('');
}

// ---- lessons -------------------------------------------------------------------------------
$('#topics').innerHTML = LESSONS.map((l) => `<button data-id="${l.id}">${l.name}</button>`).join('');
$('#topics').onclick = (e) => { const l = LESSONS.find((q) => q.id === e.target.dataset.id); if (l) teach(l); };
function teach(l) { lesson = l; for (const b of $('#topics').children) b.setAttribute('aria-pressed', b.dataset.id === l.id); $(`#topics [data-id=${l.id}]`).scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (l.field) field = l.field; alone = l.focus && l.view !== 'flow' ? GROUP[l.focus] : null; pick(null); study(); setBoom(0); show(l.view); }
let simple = false;
function level(v) { simple = v; for (const b of $('#level').children) b.setAttribute('aria-pressed', !!b.dataset.easy === v); }
$('#level').onclick = (e) => { if (e.target.dataset.easy === undefined) return; level(!!e.target.dataset.easy); study(); };
function study(keep) {
  if (simple) { const host = $('#lesson'), y = host.scrollTop; host.innerHTML = easyLessonHtml(lesson.id, r); host.scrollTop = keep ? y : 0; return; }
  const o = lesson.build(r), host = $('#lesson'), y = host.scrollTop;
  host.innerHTML = `<p class="lead">${o.lead}</p>${o.top ?? ''}${o.text}<div class="charts"></div>${o.csv ? '<button class="csv">Download converter data (CSV)</button>' : ''}<section class="ask"><h3>Try it by hand</h3><p>${o.ask.q}</p><form><input inputmode="decimal" autocomplete="off" aria-label="Your answer in ${o.ask.unit}"><span>${o.ask.unit}</span><button>Check</button></form><output></output><button class="see" aria-expanded="false" style="margin-top:10px">Show working</button><div class="how" hidden>${o.ask.how.map(math).join('')}</div></section><p class="note"><b>Assumptions.</b> ${o.note}</p>`;
  for (const c of o.charts) { const q = line(c, () => {}); host.querySelector('.charts').append(q.el); }
  host.querySelector('form').onsubmit = (e) => { e.preventDefault(); const v = parseFloat(host.querySelector('.ask input').value.replace(/,/g, '')), out = host.querySelector('.ask output'), q = v / o.ask.a; out.textContent = !Number.isFinite(v) ? 'Type a number first.' : Math.abs(q - 1) <= 0.02 ? `Correct. The exact value is ${sig(o.ask.a, 4)} ${o.ask.unit}.` : Math.abs(Math.log10(Math.abs(q)) - Math.round(Math.log10(Math.abs(q)))) < 0.01 && q > 0 ? 'The digits are right, but the size is off by a power of ten. Check your units.' : `Not yet. Your answer is ${q > 1 ? 'too high' : 'too low'}.`; };
  const see = host.querySelector('.see'), how = host.querySelector('.how'); see.onclick = () => { how.hidden = !how.hidden; see.textContent = how.hidden ? 'Show working' : 'Hide working'; see.setAttribute('aria-expanded', !how.hidden); };
  const csv = host.querySelector('.csv'); if (csv) csv.onclick = save; host.scrollTop = keep ? y : 0;
}
function save() {
  const row = ['bed', 'catalyst_m3', 'temperature_C', 'N2', 'H2', 'NH3', 'CH4', 'Ar', 'gas_kmol_h', 'rate_kmol_m3_h'], text = [row, ...r.beds.flatMap((b) => b.rows.map((q) => [b.i + 1, q.v, q.T - 273.15, ...q.y, q.n, q.r].map((v) => +v.toPrecision(6))))].map((a) => a.join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = `ammonia-converter-${d.p}bar.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---- views ---------------------------------------------------------------------------------
function show(v) {
  const making = v === 'build' || v === 'strip'; if (making && shop.busy) return; if (!making && shop.mode) shop.leave(); document.documentElement.classList.toggle('shop', making); view = v; if (making) alone = null; for (const b of $('#views').children) b.setAttribute('aria-pressed', b.dataset.view === v); $('#explodeBox').hidden = making || v === 'flow' || v === 'run'; $('#fire').hidden = v !== 'run'; $('#field').hidden = v !== 'flow'; if (making || v === 'flow' || v === 'run') { alone = null; setBoom(0); pick(null); } if (v !== 'run' && fire.on) $('#ignite').click(); steam.points.visible = false; rebuild(); eng.view.turn = 0; place(); paint(); gas(); if (making) { size(); shop.enter(v); dims(); } else { dims(); shot(); size(); frame(); }
}
const setBoom = (v) => { boom = v; $('#explode').value = v; if (eng) { place(); dims(); } };
$('#views').onclick = (e) => { const v = e.target.dataset.view; if (v) { alone = null; show(v); } };
$('#explode').oninput = (e) => { setBoom(+e.target.value); if (!alone) frame(false); };
$('#field .seg').innerHTML = Object.entries(FIELD).map(([k, f]) => `<button data-f="${k}">${f[0]}</button>`).join(''); $('#field .seg').onclick = (e) => { if (e.target.dataset.f) { field = e.target.dataset.f; gas(); } };
$('#shut').onclick = () => { alone = null; pick(null); dims(); }; $('#why').onclick = () => { const l = LESSONS.find((q) => q.id === PARTS[picked][3]); document.body.dataset.sheet = 'learn'; level(false); teach(l); };
$('#alone').onclick = () => { alone = alone ? null : [picked]; pick(picked); dims(); frame(); };
$('#sheet').onclick = (e) => { const k = e.target.dataset.sheet; if (!k) return; document.body.dataset.sheet = k; for (const b of $('#sheet').children) b.setAttribute('aria-pressed', b === e.target); }; document.body.dataset.sheet = 'learn';
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !shop.mode) $('#shut').click(); });

// ---- build and strip down ------------------------------------------------------------------
shop = workshop({ scene, camera, canvas, controls, engine: () => eng, design: () => r, go, redraw: () => { dirty = true; }, setView: show, lesson: (id, easy) => { level(!!easy); document.body.dataset.sheet = 'learn'; for (const b of $('#sheet').children) b.setAttribute('aria-pressed', b.dataset.sheet === 'learn'); teach(LESSONS.find((l) => l.id === id)); } });
const shut = () => { $('#intro').hidden = true; };
if (shop.hasSave()) { $('#begin').textContent = shop.isWhole() ? 'See your finished plant' : 'Continue your build'; $('#again').hidden = false; }
$('#begin').onclick = () => { const go1 = shop.hasSave(); shut(); show('build'); if (!go1) shop.begin(); };
$('#again').onclick = () => { shut(); show('build'); shop.begin(); };
$('#explore').onclick = shut;

// ---- loop ----------------------------------------------------------------------------------
let last = 0;
renderer.setAnimationLoop((t) => {
  const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
  if (fly) { fly.k = Math.min(1, fly.k + dt / 0.8); const e = 1 - (1 - fly.k) ** 3; camera.position.lerpVectors(fly.p0, fly.p, e); controls.target.lerpVectors(fly.t0, fly.t, e); if (fly.k >= 1) fly = null; dirty = true; }
  controls.update(); shop.tick(dt);
  if (view === 'flow' && !still) { flow.step(dt); flow.draw(); dirty = true; }
  if (view === 'run' && (fire.on || fire.k > 0 || fire.p > 0 || fire.T > 25)) { burn(dt); dirty = true; }
  const turn = still ? 0 : view === 'run' ? Math.min(1, fire.p * 3) * 5 : view === 'cut' && lesson.focus === 'compressor' ? 2.2 : 0; if (turn) { spin += dt * turn; eng.view.turn = spin; eng.apply(ROTOR); dirty = true; }
  if (dirty) { dirty = false; if (tags.length) tagDraw(); renderer.render(scene, camera); }
});
if (location.hash === '#test') { window.errs = []; addEventListener('error', (e) => errs.push(e.message)); }
sync(); results(); size(); teach(lesson); frame(false);
$('#lede').textContent = `Put a whole chemical plant together by hand, from the bare concrete to the first tonne of ammonia. ${eng.pieces.length - 1} pieces of ${eng.parts.length - 1} kinds, one mouse.`;
const asked = LESSONS.find((l) => l.name === new URLSearchParams(location.hash.slice(1)).get('lesson')); if (asked) { $('#explore').click(); teach(asked); } // a link to one lesson
if (import.meta.env.DEV || location.hash === '#test') window.lab = { shop, show, get r() { return r; }, get eng() { return eng; }, camera, controls, renderer, scene, frame, load, teach, LESSONS, flow, fire, GROUP };
