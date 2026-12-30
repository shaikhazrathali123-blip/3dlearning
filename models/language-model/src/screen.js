// Small pictures of numbers: one coloured cell for each number. They cover the plates, rails and screens of the machine.
import * as THREE from 'three';
const lerp = (a, b, t) => a + (b - a) * t, hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const NEG = [hex('#0d1117'), hex('#2a6cc0'), hex('#a5cdfb')], POS = [hex('#0d1117'), hex('#c4511f'), hex('#ffc3a3')], SEQ = [hex('#0d1117'), hex('#5146b8'), hex('#a99cff'), hex('#ffffff')], OFF = hex('#0d1117');
const along = (stops, t) => { const k = Math.min(1, Math.max(0, t)) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(k)); return stops[i].map((v, j) => lerp(v, stops[i + 1][j], k - i)); };
/** Blue below zero, orange above it, dark at zero. */
export const signed = (v) => along(v < 0 ? NEG : POS, Math.abs(v));
/** Dark to white, for shares from 0 to 1. */
export const share = (v) => along(SEQ, Math.sqrt(Math.max(0, v)));
export class Screen {
  constructor(w, h, name) { this.w = w; this.h = h; this.data = new Uint8Array(w * h * 4).fill(255); this.tex = new THREE.DataTexture(this.data, w, h); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.magFilter = THREE.NearestFilter; this.tex.minFilter = THREE.LinearFilter; this.mat = new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false }); this.mat.name = name; this.off(); }
  /** value(x, y) with y counted from the top; colour turns it into [r, g, b]. */
  paint(value, colour = signed) { const { w, h, data } = this; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = colour(value(x, y)), i = ((h - 1 - y) * w + x) * 4; data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; } this.tex.needsUpdate = true; }
  off() { this.paint(() => 0, () => OFF); }
}
/** The size that fills the colour range: three times the usual size of a number. */
export const scaleOf = (a) => { let s = 0; for (const v of a) s += v * v; return 3 * Math.sqrt(s / a.length) || 1; };
/** A sign with words, drawn sharp. Left empty outside a browser. */
export class Sign {
  constructor(w, h, name, upright) { this.w = w; this.h = h; this.upright = upright; this.canvas = typeof document === 'undefined' ? null : Object.assign(document.createElement('canvas'), { width: w, height: h }); this.tex = this.canvas ? new THREE.CanvasTexture(this.canvas) : null; if (this.tex) { this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8; } this.mat = new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false }); this.mat.name = name; this.write(''); }
  write(text, { fill = '#151a24', ink = '#ffffff', align = 'center' } = {}) {
    const key = `${text}|${fill}|${ink}`; if (!this.canvas || key === this.key) return; this.key = key; const { w, h } = this, g = this.canvas.getContext('2d'); g.fillStyle = fill; g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, h / 2); const [L, H] = this.upright ? [h, w] : [w, h]; if (this.upright) g.rotate(-Math.PI / 2);
    let px = H * 0.66; g.font = `600 ${px}px 'Saira Variable', sans-serif`; const m = g.measureText(text).width; if (m > L * 0.9) { px *= (L * 0.9) / m; g.font = `600 ${px}px 'Saira Variable', sans-serif`; } g.fillStyle = ink; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(text, align === 'center' ? 0 : align === 'right' ? L * 0.45 : -L * 0.45, px * 0.04); g.restore(); this.tex.needsUpdate = true;
  }
}
