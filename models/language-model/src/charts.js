// Line and bar charts with hover values and a table view.
import { sig } from './mathml.js';
export const C1 = '#3987e5', C2 = '#d95926', C3 = '#199e70';
const W = 420, H = 158, M = { l: 48, r: 14, t: 10, b: 25 };
const ticks = (lo, hi, n = 4) => { const raw = (hi - lo) / n || 1, m = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].map((k) => k * m).find((k) => k >= raw * 0.999), o = []; for (let v = Math.ceil(lo / s - 1e-9) * s; v <= hi + s * 1e-6; v += s) o.push(Math.abs(v) < s * 1e-9 ? 0 : v); return o; };

/** c: { title, unit, xName, xUnit, x, series: [{ name, color, y }], zero, limits: [{ y, name }], mark (x), probe } */
export function line(c, onProbe) {
  const ys = c.series.flatMap((s) => s.y).concat((c.limits ?? []).map((l) => l.y)); let y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (c.zero !== false) y0 = Math.min(0, y0); const pad = (y1 - y0) * 0.07 || 1; y1 += pad; if (c.zero === false) y0 -= pad;
  const x0 = c.x[0], x1 = c.x.at(-1), X = (v) => M.l + ((v - x0) / (x1 - x0)) * (W - M.l - M.r), Y = (v) => H - M.b - ((v - y0) / (y1 - y0)) * (H - M.t - M.b), many = c.series.length > 1;
  const el = document.createElement('figure');
  el.innerHTML = `<figcaption>${c.title} <span>${c.unit}</span><button type="button" aria-expanded="false">Table</button></figcaption>${many ? `<div class="legend">${c.series.map((s) => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join('')}</div>` : ''}
    <div class="plot"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${c.title} against ${c.xName}">${ticks(y0, y1).map((v) => `<line class="grid" x1="${M.l}" x2="${W - M.r}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${M.l - 6}" y="${Y(v) + 4}" text-anchor="end">${sig(v, 4)}</text>`).join('')}
    ${ticks(x0, x1, 6).map((v) => `<text x="${X(v)}" y="${H - 8}" text-anchor="middle">${sig(v, 4)}</text>`).join('')}
    ${(c.limits ?? []).map((l) => `<line class="limit" x1="${M.l}" x2="${W - M.r}" y1="${Y(l.y)}" y2="${Y(l.y)}"/><text class="lim" x="${W - M.r}" y="${Y(l.y) - 5}" text-anchor="end">${l.name}</text>`).join('')}
    ${c.series.map((s) => `<path stroke="${s.color}" d="${s.y.map((v, i) => `${i ? 'L' : 'M'}${X(c.x[i]).toFixed(1)} ${Y(v).toFixed(1)}`).join('')}"/>`).join('')}
    <line class="cursor" y1="${M.t}" y2="${H - M.b}" x1="-9" x2="-9"/>${c.series.map((s) => `<circle r="4" cx="-9" cy="-9" fill="${s.color}"/>`).join('')}</svg><div class="tipbox" hidden></div></div><p class="xname">${c.xName}, ${c.xUnit}</p><div class="tbl" hidden></div>`;
  const svg = el.querySelector('svg'), cur = el.querySelector('.cursor'), dots = [...el.querySelectorAll('circle')], tip = el.querySelector('.tipbox');
  const near = (v) => c.x.reduce((b, x, i) => (Math.abs(x - v) < Math.abs(c.x[b] - v) ? i : b), 0);
  const mark = (i) => { cur.setAttribute('x1', X(c.x[i])); cur.setAttribute('x2', X(c.x[i])); dots.forEach((d, k) => { d.setAttribute('cx', X(c.x[i])); d.setAttribute('cy', Y(c.series[k].y[i])); }); };
  const rest = () => { tip.hidden = true; if (c.mark === undefined) return; // the design value usually falls between two calculated points
    const v = Math.min(x1, Math.max(x0, c.mark)), i = Math.max(1, c.x.findIndex((x) => x >= v - 1e-12)), f = (v - c.x[i - 1]) / (c.x[i] - c.x[i - 1]); cur.setAttribute('x1', X(v)); cur.setAttribute('x2', X(v)); dots.forEach((d, k) => { const y = c.series[k].y; d.setAttribute('cx', X(v)); d.setAttribute('cy', Y(y[i - 1] + (y[i] - y[i - 1]) * f)); }); };
  rest();
  svg.addEventListener('pointermove', (e) => {
    const b = svg.getBoundingClientRect(), i = near(x0 + (((e.clientX - b.left) / b.width * W - M.l) / (W - M.l - M.r)) * (x1 - x0)); mark(i);
    tip.hidden = false; tip.innerHTML = `<b>${sig(c.x[i], 4)} ${c.xUnit}</b>${c.series.map((s) => `<div><i style="background:${s.color}"></i>${many ? `${s.name} ` : ''}${sig(s.y[i], 4)} ${c.unit}</div>`).join('')}`;
    tip.style.left = `${X(c.x[i]) / W * 100}%`; tip.classList.toggle('flip', X(c.x[i]) > W * 0.58); if (c.probe) onProbe?.(i);
  });
  svg.addEventListener('pointerleave', () => { if (!c.probe) rest(); else tip.hidden = true; });
  const btn = el.querySelector('button'), tb = el.querySelector('.tbl');
  btn.onclick = () => { tb.hidden = !tb.hidden; btn.textContent = tb.hidden ? 'Table' : 'Hide table'; btn.setAttribute('aria-expanded', !tb.hidden); if (!tb.innerHTML) { const st = Math.max(1, Math.round(c.x.length / 26)); tb.innerHTML = `<table><tr><th>${c.xName}, ${c.xUnit}</th>${c.series.map((s) => `<th>${s.name}, ${c.unit}</th>`).join('')}</tr>${c.x.map((x, i) => (i % st ? '' : `<tr><td>${sig(x, 4)}</td>${c.series.map((s) => `<td>${sig(s.y[i], 4)}</td>`).join('')}</tr>`)).join('')}</table>`; } };
  return { el, probe: c.probe ? mark : null };
}
export function bars(title, unit, rows) { const top = Math.max(...rows.map((r) => r[1])); return `<figure class="bars"><figcaption>${title} <span>${unit}</span></figcaption>${rows.map(([n, v]) => `<div title="${n}: ${sig(v)} ${unit}"><span>${n}</span><i><b style="width:${Math.max(0.4, v / top * 100)}%"></b></i><em>${sig(v)}</em></div>`).join('')}</figure>`; }
