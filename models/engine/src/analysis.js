// Analysis view: live graphs, governing equations, design sliders and the force arrows on the running engine.
import { easyLessonHtml } from './easy.js';
import * as THREE from 'three';
import { BASE, solve, sweep, shake, motion } from './physics.js';
import { math, sig } from './mathml.js';
import { G, slider } from './motion.js';

const D = Math.PI / 180, $ = (s) => document.querySelector(s), S1 = '#e8692a', S2 = '#3f8fd6', S3 = '#1f9e78', INK = '#e4f1f6';
export const design = { ...BASE, rpm: 3000, load: 1 };
export const state = { on: false, topic: 'motion', easy: false, forces: true };
let R = solve(design), curve = null, topicDirty = true, charts = [];
export const result = () => R;
/** Opens a topic by its name. False if there is none. */
export function openTopic(name) { const hit = Object.entries(TOPICS).find(([, t]) => t.name === name); if (hit) { state.topic = hit[0]; topicDirty = true; } return !!hit; }
export function recalc() { R = solve(design); curve = null; topicDirty = true; }

// ---- line charts ----------------------------------------------------------------------------
const W0 = 420, H0 = 150, M = { l: 46, r: 12, t: 10, b: 24 };
function ticks(lo, hi, n = 4) { const raw = (hi - lo) / n, m = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].map((k) => k * m).find((k) => k >= raw), o = []; for (let v = Math.ceil(lo / s - 1e-9) * s; v <= hi + s * 1e-6; v += s) o.push(Math.abs(v) < s * 1e-6 ? 0 : v); return o; }
/** c: { title, unit, xName, xUnit, x[], series: [{ name, color, y[], x? }], xTicks?, cursor?: (deg) => x, at?: [x, y] } */
function chart(c) {
  const xs = c.series.flatMap((s) => [...(s.x ?? c.x)]), ys = c.series.flatMap((s) => [...s.y]);
  let y0 = Math.min(0, ...ys), y1 = Math.max(0, ...ys); const pad = (y1 - y0) * 0.06; if (y0 < 0) y0 -= pad; y1 += pad;
  const x0 = Math.min(...xs), x1 = Math.max(...xs), X = (v) => M.l + ((v - x0) / (x1 - x0)) * (W0 - M.l - M.r), Y = (v) => H0 - M.b - ((v - y0) / (y1 - y0)) * (H0 - M.t - M.b);
  const el = document.createElement('figure'), many = c.series.length > 1;
  const path = (s) => { const x = s.x ?? c.x; let d = ''; for (let i = 0; i < s.y.length; i++) d += `${i ? 'L' : 'M'}${X(x[i]).toFixed(1)} ${Y(s.y[i]).toFixed(1)}`; return `<path d="${d}" stroke="${s.color}"/>`; };
  el.innerHTML = `<figcaption>${c.title} <span>${c.unit}</span><button type="button">Table</button></figcaption>${many ? `<div class="legend">${c.series.map((s) => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join('')}</div>` : ''}
    <div class="plot"><svg viewBox="0 0 ${W0} ${H0}" role="img" aria-label="${c.title}">${ticks(y0, y1).map((v) => `<line class="${v === 0 ? 'zero' : 'grid'}" x1="${M.l}" x2="${W0 - M.r}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${M.l - 6}" y="${Y(v) + 4}" text-anchor="end">${sig(v)}</text>`).join('')}
    ${(c.xTicks ?? ticks(x0, x1, 6)).map((v) => `<text x="${X(v)}" y="${H0 - 8}" text-anchor="middle">${sig(v, 4)}</text>`).join('')}
    <g class="series">${c.series.map(path).join('')}</g><line class="cursor" y1="${M.t}" y2="${H0 - M.b}" x1="-9" x2="-9"/>${c.series.map((s) => `<circle r="4" cx="-9" cy="-9" fill="${s.color}"/>`).join('')}</svg><div class="tipbox" hidden></div></div><p class="xname">${c.xName}, ${c.xUnit}</p><div class="tbl" hidden></div>`;
  const line = el.querySelector('.cursor'), dots = [...el.querySelectorAll('circle')], tip = el.querySelector('.tipbox'), svg = el.querySelector('svg');
  const at = (v) => { const n = c.x.length - 1; let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c.x[m] <= v) lo = m; else hi = m; } return v - c.x[lo] < c.x[hi] - v ? lo : hi; };
  const mark = (i) => { if (!c.loop) { line.setAttribute('x1', X(c.x[i])); line.setAttribute('x2', X(c.x[i])); } dots.forEach((d, k) => { const s = c.series[k]; d.setAttribute('cx', X((s.x ?? c.x)[i])); d.setAttribute('cy', Y(s.y[i])); }); };
  const api = { el, c, over: false, set(deg) { if (!api.over && c.cursor) mark(c.cursor(deg)); } };
  if (c.fixed !== undefined) mark(at(c.fixed));
  svg.addEventListener('pointermove', (e) => {
    const b = svg.getBoundingClientRect(), px = ((e.clientX - b.left) / b.width) * W0, v = x0 + ((px - M.l) / (W0 - M.l - M.r)) * (x1 - x0); if (c.loop) return;
    const i = at(Math.min(x1, Math.max(x0, v))); api.over = true; mark(i); tip.hidden = false; tip.textContent = '';
    const h = document.createElement('b'); h.textContent = `${sig(c.x[i], 4)} ${c.xUnit}`; tip.append(h);
    for (const s of c.series) { const p = document.createElement('div'); p.innerHTML = `<i style="background:${s.color}"></i>${many ? s.name + ' ' : ''}${sig(s.y[i])} ${c.unit}`; tip.append(p); }
    tip.style.left = `${(X(c.x[i]) / W0) * 100}%`; tip.classList.toggle('flip', X(c.x[i]) > W0 * 0.6);
    if (e.buttons && c.scrub) api.scrub?.(c.x[i]);
  });
  svg.addEventListener('pointerdown', () => { if (c.scrub) api.scrub?.(c.x[at(+line.getAttribute('x1') > 0 ? x0 + ((+line.getAttribute('x1') - M.l) / (W0 - M.l - M.r)) * (x1 - x0) : x0)]); });
  svg.addEventListener('pointerleave', () => { api.over = false; tip.hidden = true; if (c.fixed !== undefined) mark(at(c.fixed)); });
  const btn = el.querySelector('button'), tb = el.querySelector('.tbl');
  btn.onclick = () => { tb.hidden = !tb.hidden; btn.textContent = tb.hidden ? 'Table' : 'Hide table'; if (tb.hidden || tb.firstChild) return; const n = c.x.length, st = Math.max(1, Math.round((n - 1) / 24)); let h = `<table><tr><th>${c.xName}, ${c.xUnit}</th>${c.series.map((s) => `<th>${s.name}, ${c.unit}</th>`).join('')}</tr>`; for (let i = 0; i < n; i += st) h += `<tr><td>${sig((c.series[0].x ?? c.x)[i], 4)}</td>${c.series.map((s) => `<td>${sig(s.y[i])}</td>`).join('')}</tr>`; tb.innerHTML = h + '</table>'; };
  return api;
}
const eq = (title, formula, now, why) => `<div class="eq"><h4>${title}</h4>${math(formula)}${now ? `<div class="now">${math(now)}</div>` : ''}<p>${why}</p></div>`;
const cyc = (deg) => Math.round(((deg % 720) + 720) % 720), k = (a, f = 1) => Array.from(a, (v) => v * f);

// ---- topics ---------------------------------------------------------------------------------
const deg720 = Array.from({ length: 721 }, (_, i) => i), T720 = [0, 180, 360, 540, 720];
const crankChart = (o) => ({ x: deg720, xName: 'Crank angle of cylinder 1', xUnit: '°', xTicks: T720, cursor: cyc, scrub: true, ...o });
const TOPICS = {
  motion: { name: 'Motion', build() { const { c, g } = R; return { charts: [
    crankChart({ title: 'Piston position, down from the top', unit: 'mm', series: [{ name: 'Position', color: S1, y: k(c.x, 1e3) }] }),
    crankChart({ title: 'Piston speed', unit: 'm/s', series: [{ name: 'Speed', color: S1, y: c.v }] }),
    crankChart({ title: 'Piston acceleration', unit: 'km/s²', series: [{ name: 'Acceleration', color: S1, y: k(c.a, 1e-3) }] })],
    text: eq('Position', 'x = r + l - r cos θ - \\sqrt{l^2 - r^2 sin^2 θ}', '', 'r is half the stroke and l is the rod length. The square root is the effect of the leaning rod.') +
      eq('Speed', 'v = \\frac{dx}{dt} ≈ r ω (sin θ + \\frac{r}{2 l} sin 2 θ)', `v_{max} = ${sig(Math.max(...c.v))}" m/s,  mean "${sig(g.sp)}" m/s"`, 'The piston is fastest before half stroke, when rod and crank are at right angles.') +
      eq('Acceleration', 'a ≈ r ω^2 (cos θ + \\frac{r}{l} cos 2 θ)', `a_{max} = ${sig(c.a[0])}" m/s"^2 = ${sig(c.a[0] / 9.81)} g`, `It grows with speed squared: double the rpm and it is four times as large. It is stronger at the top than at the bottom because r/l = ${sig(g.ratio)}. The graphs use the exact formula, not these approximations.`) }; } },
  pressure: { name: 'Pressure', build() { const { c, p } = R; return { charts: [
    crankChart({ title: 'Cylinder pressure', unit: 'bar', series: [{ name: 'Pressure', color: S1, y: k(c.P, 1e-5) }] }),
    { title: 'Pressure against volume', unit: 'bar', x: k(c.V, 1e6), xName: 'Volume above the piston', xUnit: 'cm³', loop: true, cursor: cyc, series: [{ name: 'Pressure', color: S1, y: k(c.P, 1e-5) }] },
    crankChart({ title: 'Gas temperature', unit: 'K', series: [{ name: 'Temperature', color: S1, y: c.T }] })],
    text: eq('Energy balance (first law)', '\\frac{dp}{dθ} = \\frac{γ - 1}{V} (\\frac{dQ_b}{dθ} - \\frac{dQ_w}{dθ}) - \\frac{γ p}{V} \\frac{dV}{dθ}', `Q_b = ${sig(R.heat)}" J burnt,  "Q_w = ${sig(R.lost)}" J to the walls"`, 'Solved step by step while both valves are shut. Pressure rises from burning and from squeezing, and falls with heat loss.') +
      eq('Work from the loop', 'W = ∮ p dV', `W = ${sig(R.work)}" J from each cylinder, each cycle"`, 'The area inside the pressure-volume loop is the work done. The thin lower loop is work lost pumping gas in and out.') +
      eq('Burning (Wiebe)', 'x_b = 1 - exp[-5 (\\frac{θ - θ_0}{Δθ})^3]', `θ_0 = ${sig(R.start)}°,  Δθ = ${sig(R.burn)}°`, `Peak pressure is ${sig(R.peak.P / 1e5)} bar, ${sig(Math.abs(R.peak.deg))}° ${R.peak.deg < 0 ? 'before' : 'after'} top dead centre.`) +
      eq('Ideal efficiency (Otto)', 'η = 1 - r_c^{1 - γ}', `η = 1 - ${sig(p.cr)}^{-0.4} = ${sig(R.etaOtto * 100)}" %"`, `The model gives ${sig(R.etaI * 100)} % inside the cylinder.`) }; } },
  forces: { name: 'Forces', build() { const { c } = R; return { charts: [
    crankChart({ title: 'Forces on the piston, downwards', unit: 'kN', series: [{ name: 'Gas', color: S1, y: k(c.gas, 1e-3) }, { name: 'Inertia', color: S2, y: k(c.inertia, 1e-3) }, { name: 'Total', color: INK, y: k(c.net, 1e-3) }] }),
    crankChart({ title: 'Side thrust on the cylinder wall', unit: 'kN', series: [{ name: 'Side thrust', color: S3, y: k(c.side, 1e-3) }] }),
    crankChart({ title: 'Torque on the crankshaft, before friction', unit: 'N·m', series: [{ name: 'Cylinder 1', color: S1, y: c.torque }, { name: 'All four', color: INK, y: k(c.total) }] })],
    text: '<p class="key"><span><i style="background:#e8692a"></i>Gas</span><span><i style="background:#3f8fd6"></i>Inertia</span><span><i style="background:#1f9e78"></i>Side thrust</span><span><i style="background:#e4f1f6"></i>Rod</span> Arrows on the engine show these forces to scale.</p>' +
      eq('On the piston', 'F = (p - p_0) A - m_{rec} a', `F_{gas,max} = ${sig(Math.max(...c.gas) / 1e3)}" kN,  "F_{inertia,max} = ${sig(Math.max(...c.inertia.map(Math.abs)) / 1e3)}" kN"`, 'At low speed gas force rules. At high speed inertia pulls back at the top and softens the peak.') +
      eq('Through the rod', 'F_{rod} = \\frac{F}{cos φ},  F_{side} = F tan φ', `F_{side,max} = ${sig(Math.max(...c.side.map(Math.abs)) / 1e3)}" kN"`, 'φ is the lean of the rod.') +
      eq('At the crank', 'T = F r \\frac{sin(θ + φ)}{cos φ}', `T_{max} = ${sig(Math.max(...c.torque))}" N·m,  "T_{mean} = ${sig(R.imep * R.g.total / 4 / Math.PI)}" N·m for all four"`, 'Below zero, the crank is pushing the piston: during compression, for example. The flywheel carries it through.') }; } },
  balance: { name: 'Balance', build() { const p = R.p, s = deg720.map((d) => shake(p, d * D)), q = s[0]; return { charts: [
    crankChart({ title: 'Shaking force, upwards', unit: 'kN', series: [{ name: 'Cylinder 1 alone', color: S2, y: s.map((v) => v.one / 1e3) }, { name: 'All four together', color: S1, y: s.map((v) => v.exact / 1e3) }] }),
    crankChart({ title: 'All four, split by order', unit: 'kN', series: [{ name: 'First order (once per turn)', color: S3, y: s.map((v) => Math.round(v.first) / 1e3) }, { name: 'Second order (twice per turn)', color: S1, y: s.map((v) => v.second / 1e3) }] })],
    text: eq('One piston', 'F = m_{rec} r ω^2 (cos θ + \\frac{r}{l} cos 2 θ)', `m_{rec} r ω^2 = ${sig(q.size / 1e3)}" kN"`, 'The moving mass is the piston plus about a third of the rod.') +
      eq('First order cancels', 'cos θ + cos(θ + π) + cos(θ + π) + cos θ = 0', '', 'Two pistons go up while two go down.') +
      eq('Second order adds up', 'F_2 = 4 m_{rec} r ω^2 \\frac{r}{l} cos 2 θ', `F_{2,max} = ${sig(q.second / 1e3)}" kN at "${sig(p.rpm / 30)}" Hz"`, 'All four rods lean at the same moments, so this part cannot cancel. It is the buzz of a four-cylinder engine. Larger ones add two balance shafts turning at twice crank speed. A longer rod also reduces it.') }; } },
  power: { name: 'Power', build() { curve ??= sweep(design); const rpm = curve.map((o) => o.rpm), F = R.mFuel * 44e6 * 4, xs = { x: rpm, xName: 'Engine speed', xUnit: 'rpm', xTicks: [1000, 2000, 3000, 4000, 5000, 6000], fixed: design.rpm };
    const work = R.bmep * R.g.total, rub = R.fmep * R.g.total, wall = R.lost * 4, un = F * 0.04, ex = F - work - rub - wall - un;
    const parts = [['Work at the crank', work], ['Friction', rub], ['Cylinder walls', wall], ['Exhaust', ex], ['Not burnt', un]], top = Math.max(...parts.map((q) => Math.abs(q[1])));
    return { charts: [ { title: 'Torque', unit: 'N·m', ...xs, series: [{ name: 'Torque', color: S1, y: curve.map((o) => o.torque) }] }, { title: 'Power', unit: 'kW', ...xs, series: [{ name: 'Power', color: S1, y: curve.map((o) => o.power / 1e3) }] }],
    text: `<div class="bars"><h4>Where the fuel energy goes</h4>${parts.map(([n, v]) => `<div><span>${n}</span><i><b style="width:${Math.max(0, (v / top) * 100)}%"></b></i><em>${sig((v / F) * 100, 2)} %</em></div>`).join('')}</div>` +
      eq('Mean effective pressure', '"bmep" = \\frac{W}{V_s} - "fmep"', `${sig(R.imep / 1e5)} - ${sig(R.fmep / 1e5)} = ${sig(R.bmep / 1e5)}" bar"`, 'Work divided by engine size, so engines of any size can be compared. Good naturally aspirated petrol engines reach 11 to 13 bar.') +
      eq('Torque', 'T = \\frac{"bmep" V_d}{4 π}', `T = ${sig(R.torque)}" N·m"`, 'Four π, because a four-stroke cycle takes two turns.') +
      eq('Power', 'P = T ω', `P = ${sig(R.torque)} × ${sig(R.g.w)} = ${sig(R.power / 1e3)}" kW"`, 'Torque falls at high speed as breathing gets harder and friction grows, but power can still rise.') +
      eq('Fuel used for each unit of work', '"bsfc" = \\frac{m_f}{P}', Number.isFinite(R.bsfc) ? `"bsfc" = ${sig(R.bsfc)}" g/kWh"` : '', `Efficiency at the crank is ${sig(Math.max(0, R.etaB) * 100)} %. Close the throttle and watch it fall.`) }; } },
};
const ASSUME = 'A teaching model, not a design tool. Assumed: the breathing curve, friction (Chen-Flynn), wall heat loss (Hohenberg), burning rate, exact fuel mixture, a 0.40 kg piston and a 0.55 kg rod. It does not predict knock, which limits compression and early spark in a real engine. The 3D engine keeps its shape when you change the design, and some of its bolts are drawn slimmer than the size calculated.';

// ---- panels ---------------------------------------------------------------------------------
const SL = [['bore', 'Bore', 'mm', 70, 100, 1, 1e3], ['stroke', 'Stroke', 'mm', 65, 105, 1, 1e3], ['rod', 'Rod length', 'mm', 120, 180, 1, 1e3], ['cr', 'Compression ratio', ': 1', 8, 14, 0.1, 1], ['spark', 'Spark earlier', '°', -20, 20, 1, 1], ['mPiston', 'Piston mass', 'g', 250, 600, 10, 1e3]];
let onScrub = () => {};
export function initAnalysis(scrub) {
  onScrub = scrub;
  const tabs = $('#topics');
  for (const [id, t] of Object.entries(TOPICS)) { const b = document.createElement('button'); b.textContent = t.name; b.dataset.t = id; b.onclick = () => { state.topic = id; topicDirty = true; $('#topic').scrollTop = 0; }; tabs.append(b); }
  $('#level').onclick = (e) => { if (e.target.dataset.easy === undefined) return; state.easy = !!e.target.dataset.easy; for (const b of $('#level').children) b.setAttribute('aria-pressed', !!b.dataset.easy === state.easy); topicDirty = true; $('#topic').scrollTop = 0; };
  const box = $('#design');
  for (const [key, name, unit, lo, hi, st, f] of SL) {
    const l = document.createElement('label'); l.innerHTML = `<span>${name}</span><b></b><input type="range" min="${lo}" max="${hi}" step="${st}">`; const inp = l.querySelector('input'), out = l.querySelector('b');
    const show = () => { inp.value = design[key] * f; out.textContent = `${sig(design[key] * f)} ${unit}`; }; l.show = show; show();
    inp.oninput = () => { design[key] = +inp.value / f; out.textContent = `${sig(+inp.value)} ${unit}`; recalc(); }; box.append(l);
  }
  const res = document.createElement('dl'); res.id = 'sums'; box.append(res);
  const b = document.createElement('button'); b.textContent = 'Reset the design'; b.onclick = () => { for (const s of SL) design[s[0]] = BASE[s[0]]; box.querySelectorAll('label').forEach((l) => l.show()); recalc(); }; box.append(b);
  const n = document.createElement('p'); n.className = 'assume'; n.textContent = ASSUME; box.append(n);
}
let last = 0;
const sums = () => { $('#sums').innerHTML = [['Engine size', `${sig(R.g.total * 1e6, 4)} cm³`], ['Torque', `${sig(R.torque)} N·m`], ['Power', `${sig(R.power / 1e3)} kW`], ['Efficiency', `${sig(Math.max(0, R.etaB) * 100)} %`], ['Mean piston speed', `${sig(R.g.sp)} m/s`]].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); };
/** Called every frame while the Run view is open. */
export function updateAnalysis(crankDeg, now) {
  if (!state.on) return;
  if (topicDirty && now - last > 0.12) {
    last = now; topicDirty = false;
    document.querySelectorAll('#topics button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === state.topic));
    if (state.easy) { charts = []; $('#topic').innerHTML = `<div class="easy">${easyLessonHtml(state.topic, R)}</div>`; sums(); return; }
    const t = TOPICS[state.topic].build(), box = $('#topic'), y = box.scrollTop, open = charts.map((c) => c.id === state.topic && !c.el.querySelector('.tbl').hidden); box.textContent = '';
    charts = t.charts.map((c, i) => { const a = chart(c); a.id = state.topic; a.scrub = onScrub; box.append(a.el); if (open[i]) a.el.querySelector('button').click(); return a; });
    const d = document.createElement('div'); d.innerHTML = t.text;
    // Each graph is followed by the equation behind it; whatever is left goes at the end.
    const bits = [...d.children], lead = bits.filter((e) => !e.matches('.eq')), eqs = bits.filter((e) => e.matches('.eq'));
    charts.forEach((c, i) => { if (eqs[i]) c.el.after(eqs[i]); }); eqs.slice(charts.length).forEach((e) => box.append(e));
    for (const e of lead) e.matches('.key') ? box.prepend(e) : charts.at(-1).el.before(e);
    box.scrollTop = y;
    sums();
  }
  for (const c of charts) c.set(crankDeg);
}

// ---- force arrows ---------------------------------------------------------------------------
const UP = new THREE.Vector3(0, 1, 0), arrows = [];
export function makeArrows(root, homes) {
  const shaft = new THREE.CylinderGeometry(0.035, 0.035, 1, 12).translate(0, 0.5, 0), head = new THREE.ConeGeometry(0.095, 0.2, 16).translate(0, 0.1, 0);
  const mk = (color) => { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, toneMapped: false }), a = new THREE.Mesh(shaft, m), b = new THREE.Mesh(head, m); a.renderOrder = b.renderOrder = 20; g.add(a, b); g.visible = false; root.add(g); return { set(at, dir, len) { g.visible = len > 0.05; if (!g.visible) return; g.position.copy(at); g.quaternion.setFromUnitVectors(UP, dir); a.scale.y = len; b.position.y = len; }, hide() { g.visible = false; } }; };
  homes.forEach((x, i) => arrows.push({ x, i, gas: mk(S1), inertia: mk(S2), side: mk(S3), rod: mk(INK) }));
}
const at = new THREE.Vector3(), dir = new THREE.Vector3();
export function updateArrows(crank) {
  const show = state.on && state.topic === 'forces', c = R.c, scale = 1.1 / Math.max(1, ...c.gas.map(Math.abs), Math.max(...c.inertia.map(Math.abs)));
  for (const a of arrows) {
    if (!show) { a.gas.hide(); a.inertia.hide(); a.side.hide(); a.rod.hide(); continue; }
    const d = cyc(crank / D - G.fire[a.i]), s = slider(a.i, crank), v = (o, x, y, z, f, dx, dy, dz) => { const n = Math.abs(f) * scale; dir.set(dx, dy, dz).multiplyScalar(Math.sign(f) || 1).normalize(); o.set(at.set(x, y, z), dir, n); };
    v(a.gas, a.x - 0.12, s.wristY + 0.24, 0, c.gas[d], 0, -1, 0);
    v(a.inertia, a.x + 0.12, s.wristY + 0.1, 0, c.inertia[d], 0, -1, 0);
    v(a.side, a.x, s.wristY, 0, c.side[d], 0, 0, -1);
    v(a.rod, a.x, s.pinY, s.pinZ, c.rod[d], 0, s.pinY - s.wristY, s.pinZ);
  }
}
export const hideArrows = () => { for (const a of arrows) for (const k of ['gas', 'inertia', 'side', 'rod']) a[k].hide(); };
