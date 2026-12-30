// The page of a maths lab: picture in the middle, numbers on the left, lesson on the right.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Draw, V, clamp } from './draw.js';
import { start as fresh, pickers } from './lesson.js';
import { math, sig } from './mathml.js';
import './style.css';

export function start({ title, LESSONS }) {
  document.title = title;
  document.body.innerHTML = `<canvas id="scene" aria-label="3D picture of the lesson. Drag to turn, scroll to zoom, drag a ringed point to change it."></canvas><div id="labels" aria-hidden="true"></div>
<header><h1>${title}</h1><button id="view">Reset view</button></header>
<aside id="design" aria-label="Numbers to change"><h2>Change the numbers</h2><div id="dials"></div><button id="again" hidden>Try again</button><button id="reset">Start numbers</button><p id="hint" hidden>Or drag the point with a ring in the picture.</p></aside>
<aside id="learn" aria-label="Lessons"><nav id="topics" aria-label="Lesson">${LESSONS.map((l, i) => `<button data-i="${i}">${l.name}</button>`).join('')}</nav><div id="level" class="seg" role="group" aria-label="How hard"><button data-easy="">Full lesson</button><button data-easy="1">Easy</button></div><div id="lesson" tabindex="0"></div></aside>
<section id="desk"><p id="step" aria-live="polite"></p><div><button id="back" aria-label="Step back">Back</button><button id="next" class="go">Build it step by step</button><button id="play">Play</button></div></section>
<footer id="results" aria-label="Results"></footer><nav id="sheet" aria-label="Panel"><button data-sheet="learn">Learn</button><button data-sheet="design">Numbers</button></nav>`;
  const $ = (s) => document.querySelector(s), canvas = $('#scene'), still = matchMedia('(prefers-reduced-motion: reduce)').matches, small = () => innerWidth < 900;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: location.hash === '#test' }); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.05, 400), controls = new OrbitControls(camera, canvas), root = new THREE.Group(), g = new Draw(root); scene.background = new THREE.Color('#07090f'); scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.4;
  const sun = new THREE.DirectionalLight('#ffffff', 1.3), rim = new THREE.DirectionalLight('#f2b8ff', 0.6); sun.position.set(-4, 7, 9); rim.position.set(6, 3, -6); scene.add(root, sun, rim); controls.enableDamping = true; controls.dampingFactor = 0.12;
  let l = LESSONS[0], v = fresh(l), step = 99, easy = false, playing = null, dirty = true, shown = null, fly = null, held = null, ask = null;
  /** A real minus sign in front of numbers. */
  const minus = (s) => String(s).replace(/(^|[\s(=:±])-(?=[\d.])/g, '$1−').replace(/ - (?=\d)/g, ' − ');
  const ctl = (k) => l.ctl.find((c) => c[0] === k), last = () => l.steps.length - 1;

  // ---- camera ----
  function free() { const w = canvas.clientWidth, h = canvas.clientHeight, p = $('#desk').offsetHeight + 14; if (small()) return { w, h, x: 0, y: 6, fw: w, fh: Math.max(90, h - p - 6) }; const c = getComputedStyle(document.documentElement), a = parseFloat(c.getPropertyValue('--left')), b = parseFloat(c.getPropertyValue('--right')); return { w, h, x: a, y: 56, fw: w - a - b, fh: h - 56 - 76 - p }; }
  function size() { const f = free(); if (!f.w || !f.h) return; renderer.setSize(f.w, f.h, false); camera.aspect = f.w / f.h; camera.setViewOffset(f.w, f.h, f.w / 2 - (f.x + f.fw / 2), f.h / 2 - (f.y + f.fh / 2), f.w, f.h); camera.updateProjectionMatrix(); dirty = true; }
  function frame(ease = true) {
    if (g.box.isEmpty()) return; const f = free(), box = shown = g.box.clone(), c = box.getCenter(V()), s = box.getSize(V()).multiplyScalar(0.5).addScalar(0.35), E = V(...l.dir).normalize(), right = V(0, 1, 0).cross(E).normalize(), up = E.clone().cross(right), need = (a) => Math.abs(a.x) * s.x + Math.abs(a.y) * s.y + Math.abs(a.z) * s.z, t = Math.tan((camera.fov * Math.PI) / 360) / f.h, dist = 1.06 * Math.max(need(up) / (t * f.fh), need(right) / (t * f.fw)) + need(E) * 0.7, to = { p: c.clone().addScaledVector(E, dist), t: c }; controls.minDistance = dist * 0.15; controls.maxDistance = dist * 3;
    if (!ease || still) { camera.position.copy(to.p); controls.target.copy(to.t); controls.update(); fly = null; } else fly = { p0: camera.position.clone(), t0: controls.target.clone(), ...to, k: 0 }; dirty = true;
  }
  new ResizeObserver(() => { size(); frame(false); }).observe(canvas); controls.addEventListener('change', () => { dirty = true; }); controls.addEventListener('start', () => { fly = null; });

  // ---- picture ----
  const host = $('#labels'), pool = [];
  function paint() {
    g.begin(step); l.draw(g, v, step); while (pool.length < g.labels.length) { const e = document.createElement('div'); host.append(e); pool.push(e); }
    pool.forEach((e, i) => { const q = g.labels[i]; e.hidden = !q; if (q) { const t = minus(q.text); if (e.textContent !== t) e.textContent = t; e.className = q.kind; } });
    if (shown && !held && !playing) { const a = shown.getSize(V()), b = g.box.getSize(V()), over = V().copy(g.box.max).sub(shown.max).max(shown.min.clone().sub(g.box.min)); if (Math.max(over.x, over.y, over.z) > 0.12 * a.length() || (step >= last() && b.length() < 0.5 * a.length())) frame(); }
    dirty = true;
  }
  function names() { const w = canvas.clientWidth, h = canvas.clientHeight, q = V(); g.labels.forEach((b, i) => { q.copy(b.p).project(camera); pool[i].style.transform = `translate(${(((q.x + 1) / 2) * w).toFixed(1)}px, ${(((1 - q.y) / 2) * h).toFixed(1)}px) translate(${/end/.test(b.kind) ? '-100%' : /start/.test(b.kind) ? '0' : '-50%'}, -50%)`; }); }
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(), aim = (e) => { const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), camera); };
  const near = (e) => { const b = canvas.getBoundingClientRect(), q = V(); let best = -1, d = e.pointerType === 'touch' ? 34 : 20; g.handles.forEach((o, i) => { q.copy(o.p).project(camera); const r = Math.hypot(((q.x + 1) / 2) * b.width - (e.clientX - b.left), ((1 - q.y) / 2) * b.height - (e.clientY - b.top)); if (r < d) { d = r; best = i; } }); return best; };
  canvas.addEventListener('pointerdown', (e) => { const i = near(e); if (i < 0) return; held = i; stop(); controls.enabled = false; canvas.setPointerCapture(e.pointerId); }, true);
  canvas.addEventListener('pointermove', (e) => { if (held === null) { if (!e.buttons) canvas.classList.toggle('hand', near(e) >= 0); return; } const o = g.handles[held]; if (!o) return; aim(e); plane.setFromNormalAndCoplanarPoint(o.ground ? V(0, 1, 0) : V(0, 0, 1), o.p); const p = ray.ray.intersectPlane(plane, V()); if (!p) return; for (const [k, x] of Object.entries(o.move(p))) if (Number.isFinite(x)) set(k, x); change(); });
  const drop = () => { if (held !== null) { held = null; controls.enabled = true; paint(); } }; canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);

  // ---- numbers ----
  const set = (k, x) => { const [, , lo, hi, st] = ctl(k); v[k] = clamp(Number((lo + Math.round((x - lo) / st) * st).toFixed(8)), lo, hi); };
  const show = ([k, , , , , , u]) => (typeof u === 'function' ? u(v[k], v) : `${sig(v[k], 4)}${u ? (u === '%' || u === '°' ? '' : ' ') + u : ''}`);
  function dials() { $('#dials').innerHTML = l.ctl.map(([k, n, lo, hi, st]) => `<label class="dial"><span>${n}</span><b></b><input type="range" data-k="${k}" min="${lo}" max="${hi}" step="${st}"></label>`).join(''); }
  function numbers() { for (const i of $('#dials').querySelectorAll('input')) { const c = ctl(i.dataset.k), t = minus(show(c)); if (+i.value !== v[c[0]]) i.value = v[c[0]]; i.parentElement.querySelector('b').textContent = t; i.setAttribute('aria-valuetext', t); } }
  $('#dials').oninput = (e) => { stop(); v[e.target.dataset.k] = +e.target.value; change(); };
  function change() { paint(); numbers(); $('#results').innerHTML = l.out(v).map(([a, b]) => `<div><span>${a}</span><b>${minus(b)}</b></div>`).join(''); desk(); live(); }
  $('#reset').onclick = () => { stop(); v = fresh(l); change(); frame(); }; $('#again').onclick = () => { v.seed++; change(); }; $('#view').onclick = () => frame();

  // ---- step by step, and play ----
  const text = (s) => minus(typeof s === 'function' ? s(v) : s);
  function desk() { const s = Math.min(step, last()), open = step > last(); $('#step').innerHTML = `<b>${open ? 'The whole picture.' : `Step ${s + 1} of ${last() + 1}.`}</b> ${text(l.steps[s])}`; $('#next').textContent = open ? 'Build it step by step' : s === last() ? 'Done' : 'Next step'; $('#back').hidden = open; $('#back').disabled = s === 0; $('#play').textContent = playing ? 'Stop' : 'Play'; for (const b of document.querySelectorAll('.build button')) b.setAttribute('aria-current', !open && +b.dataset.s === s ? 'step' : 'false'); }
  const go = (s) => { stop(); step = s; paint(); desk(); }; $('#next').onclick = () => go(step > last() ? 0 : step === last() ? 99 : step + 1); $('#back').onclick = () => go(Math.max(0, step - 1));
  function stop() { if (playing) { playing = null; desk(); } }
  $('#play').onclick = () => { if (playing) return stop(); const k = l.play ?? l.ctl[0][0], [, , lo, hi] = ctl(k); playing = { k, x: v[k] >= hi - (hi - lo) * 0.02 ? lo : v[k], dir: 1, turn: 0 }; if (step <= last()) { step = 99; } change(); };

  // ---- lesson ----
  const lines = (s) => s.split('; ').map(math).join(''); // "; " starts a new line
  const eqs = () => l.eq(v).map(([t, rule, now, why]) => `<div class="eq"><h4>${t}</h4>${rule ? lines(rule) : ''}${now ? `<div class="now">${lines(now)}</div>` : ''}${why ? `<p>${why}</p>` : ''}</div>`).join('');
  function live() { if (easy) return; const a = $('#lesson .eqs'); if (a) a.innerHTML = eqs(); document.querySelectorAll('.build button').forEach((b, i) => { b.innerHTML = text(l.steps[i]); }); }
  function study() {
    const h = $('#lesson'); for (const b of $('#level').children) b.setAttribute('aria-pressed', !!b.dataset.easy === easy); h.scrollTop = 0;
    if (easy) { const e = l.easy; h.innerHTML = `<div class="easy"><p class="lead">${e.lead}</p>${e.bits.map(([a, b]) => `<h3>${a}</h3><p>${b}</p>`).join('')}<section class="ask"><h3>Try this</h3><p>${e.go}</p></section><h3>Hard words</h3><dl>${e.words.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl></div>`; return; }
    h.innerHTML = `<p class="lead">${l.lead}</p><h3>How the picture is built</h3><ol class="build">${l.steps.map((s, i) => `<li><button data-s="${i}">${text(s)}</button></li>`).join('')}</ol><div class="eqs">${eqs()}</div><h3>Where it is used</h3><p>${l.use}</p><section class="ask"></section><p class="note"><b>Good to know.</b> ${l.note}</p>`; question(); desk();
  }
  $('#lesson').onclick = (e) => { const b = e.target.closest('.build button'); if (b) go(+b.dataset.s); };
  function question() {
    ask = l.ask(pickers(Math.random)); const box = $('#lesson .ask'); box.innerHTML = `<h3>Try it by hand</h3><p>${ask.q}</p><form><input inputmode="decimal" autocomplete="off" aria-label="Your answer in ${ask.unit || 'numbers'}"><span>${ask.unit}</span><button>Check</button></form><output></output><div class="row"><button class="see" aria-expanded="false">Show working</button><button class="new">New numbers</button></div><div class="how" hidden>${ask.how.map(math).join('')}</div>`;
    box.querySelector('form').onsubmit = (e) => { e.preventDefault(); const x = parseFloat(box.querySelector('input').value.replace(/[, ]/g, '').replace('−', '-')), ok = Math.abs(x - ask.a) <= Math.max(0.02 * Math.abs(ask.a), 1e-9); box.querySelector('output').textContent = !Number.isFinite(x) ? 'Type a number first.' : ok ? `Correct. The answer is ${minus(sig(ask.a, 4))}${ask.unit ? ` ${ask.unit}` : ''}.` : x * ask.a < 0 ? 'Look at the sign: above or below zero?' : `Not yet. Your answer is ${x > ask.a ? 'too high' : 'too low'}.`; };
    const see = box.querySelector('.see'), how = box.querySelector('.how'); see.onclick = () => { how.hidden = !how.hidden; see.textContent = how.hidden ? 'Show working' : 'Hide working'; see.setAttribute('aria-expanded', !how.hidden); }; box.querySelector('.new').onclick = question;
  }
  $('#level').onclick = (e) => { if (e.target.dataset.easy !== undefined) { easy = !!e.target.dataset.easy; study(); } };
  function open(i) { l = LESSONS[i]; v = fresh(l); step = 99; playing = null; held = null; [...$('#topics').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); $('#topics').children[i].scrollIntoView({ block: 'nearest', inline: 'nearest' }); dials(); $('#again').hidden = !l.again; shown = null; study(); change(); $('#hint').hidden = !g.handles.length; size(); frame(false); }
  $('#topics').onclick = (e) => { if (e.target.dataset.i) open(+e.target.dataset.i); };
  const sheet = (k) => { document.body.dataset.sheet = k; for (const b of $('#sheet').children) b.setAttribute('aria-pressed', b.dataset.sheet === k); }; $('#sheet').onclick = (e) => { if (e.target.dataset.sheet) sheet(e.target.dataset.sheet); }; sheet('learn');

  let was = 0;
  renderer.setAnimationLoop((t) => {
    const dt = Math.min(0.05, (t - was) / 1000 || 0); was = t;
    if (playing) { const [, , lo, hi, st] = ctl(playing.k), secs = l.secs ?? 6; playing.x += (playing.dir * (hi - lo) * dt) / secs; if (playing.x >= hi) { playing.x = hi; if (++playing.turn > 1 || l.once) { v[playing.k] = hi; playing = null; } else playing.dir = -1; } else if (playing.x <= lo && playing.dir < 0) { playing.x = lo; playing.dir = 1; } if (playing) { const x = st >= (hi - lo) / 60 ? lo + Math.round((playing.x - lo) / st) * st : playing.x; if (x !== v[playing.k]) { v[playing.k] = Number(x.toFixed(6)); change(); } } else change(); }
    if (fly) { fly.k = Math.min(1, fly.k + dt / 0.6); const e = 1 - (1 - fly.k) ** 3; camera.position.lerpVectors(fly.p0, fly.p, e); controls.target.lerpVectors(fly.t0, fly.t, e); if (fly.k >= 1) fly = null; dirty = true; }
    controls.update(); if (dirty) { dirty = false; renderer.render(scene, camera); names(); }
  });
  document.fonts.ready.then(() => { size(); frame(false); });
  const i = LESSONS.findIndex((x) => x.name === new URLSearchParams(location.hash.slice(1)).get('lesson')); open(Math.max(0, i));
  if (location.hash === '#test') { window.errs = []; addEventListener('error', (e) => window.errs.push(e.message)); window.lab = { open, LESSONS, renderer, scene, camera, controls, frame, g, go, get v() { return v; }, change, size }; }
}
