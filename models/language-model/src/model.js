// The language model itself, in plain JavaScript: forward (run), backward (learn), and fewer bits. The same sums as PyTorch does in tools/train.py.
import { data } from './token.js';
export const { d: D, h: H, L, ctx: CTX } = data, V = data.vocab.length, HD = D / H, FF = 4 * D, EPS = 1e-5;
const { sqrt, exp, log, tanh, max, abs, round, PI } = Math;

/** Where each table of numbers sits in the long list of weights. */
export const LAYOUT = (() => { let at = 0; return Object.fromEntries(data.params.map(([name, shape]) => { const n = shape.reduce((a, b) => a * b, 1), x = { name, shape, at, n }; at += n; return [name, x]; })); })();
export const SIZE = Object.values(LAYOUT).reduce((s, x) => s + x.n, 0);
const half = (h) => { const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, f = h & 1023; return e === 0 ? s * 2 ** -14 * (f / 1024) : s * 2 ** (e - 15) * (1 + f / 1024); };
/** The file holds every checkpoint, one after the other, as 16-bit numbers. */
export const unpack = (buffer, k) => Float32Array.from(new Uint16Array(buffer, k * SIZE * 2, SIZE), half);
export const table = (w, name) => { const q = LAYOUT[name]; return w.subarray(q.at, q.at + q.n); };

/** Rounds every row of every table to a few bits. The largest number in a row sets the size of one step. */
export function quantise(w, bits) {
  if (bits >= 16) return w; const out = new Float32Array(w), top = 2 ** (bits - 1) - 1;
  for (const { shape, at, n } of Object.values(LAYOUT)) { if (shape.length < 2) continue; const m = shape[1]; for (let i = at; i < at + n; i += m) { let hi = 0; for (let j = 0; j < m; j++) hi = max(hi, abs(w[i + j])); const s = hi / top || 1; for (let j = 0; j < m; j++) out[i + j] = round(w[i + j] / s) * s; } }
  return out;
}
export const gelu = (x) => 0.5 * x * (1 + tanh(sqrt(2 / PI) * (x + 0.044715 * x ** 3)));
const dgelu = (x) => { const c = sqrt(2 / PI), u = c * (x + 0.044715 * x ** 3), t = tanh(u); return 0.5 * (1 + t) + 0.5 * x * (1 - t * t) * c * (1 + 0.134145 * x * x); };
/** Chances from scores. Temperature t divides the scores first. */
export function softmax(z, t = 1) { let hi = -Infinity; for (const v of z) hi = max(hi, v); let s = 0; const p = Float32Array.from(z, (v) => { const e = exp((v - hi) / t); s += e; return e; }); for (let i = 0; i < p.length; i++) p[i] /= s; return p; }

/** y = x W for every row; W is stored output first, as [out, in]. */
function mul(x, W, T, n, m) { const y = new Float32Array(T * m); for (let t = 0; t < T; t++) for (let j = 0; j < m; j++) { let s = 0; const r = j * n, a = t * n; for (let i = 0; i < n; i++) s += x[a + i] * W[r + i]; y[t * m + j] = s; } return y; }
function norm(x, g, b, T) { const y = new Float32Array(T * D), mean = new Float32Array(T), sd = new Float32Array(T); for (let t = 0; t < T; t++) { let m = 0, v = 0; for (let i = 0; i < D; i++) m += x[t * D + i]; m /= D; for (let i = 0; i < D; i++) v += (x[t * D + i] - m) ** 2; const s = sqrt(v / D + EPS); mean[t] = m; sd[t] = s; for (let i = 0; i < D; i++) y[t * D + i] = ((x[t * D + i] - m) / s) * g[i] + b[i]; } return { y, mean, sd }; }
const sum = (a, b) => a.map((v, i) => v + b[i]);

/** One pass through the machine. Returns every number on the way, so that the lab can show it. `off` holds switched-off parts: "0.2" is head 3 of layer 1, "m1" the feed-forward part of layer 2. */
export function run(w, ids, off) {
  const T = ids.length, W = (n) => table(w, n), tok = W('tok.weight'), pos = W('pos.weight'); if (T > CTX || !T) throw new Error(`The model reads 1 to ${CTX} tokens`);
  const te = new Float32Array(T * D), x0 = new Float32Array(T * D); for (let t = 0; t < T; t++) for (let i = 0; i < D; i++) { te[t * D + i] = tok[ids[t] * D + i]; x0[t * D + i] = te[t * D + i] + pos[t * D + i]; }
  let x = x0; const blocks = [];
  for (let l = 0; l < L; l++) {
    const B = `blocks.${l}.`, n1 = norm(x, W(`${B}n1.weight`), W(`${B}n1.bias`), T), [q, k, v] = ['q', 'k', 'v'].map((c) => mul(n1.y, W(`${B}${c}.weight`), T, D, D));
    const score = new Float32Array(H * T * T), att = new Float32Array(H * T * T), z = new Float32Array(T * D);
    for (let h = 0; h < H; h++) for (let t = 0; t < T; t++) {
      let hi = -Infinity; const at = (h * T + t) * T; for (let u = 0; u <= t; u++) { let s = 0; for (let i = h * HD; i < (h + 1) * HD; i++) s += q[t * D + i] * k[u * D + i]; score[at + u] = s / sqrt(HD); hi = max(hi, score[at + u]); }
      let s = 0; for (let u = 0; u <= t; u++) s += att[at + u] = exp(score[at + u] - hi); for (let u = 0; u <= t; u++) att[at + u] /= s;
      if (!off?.has(`${l}.${h}`)) for (let u = 0; u <= t; u++) for (let i = h * HD; i < (h + 1) * HD; i++) z[t * D + i] += att[at + u] * v[u * D + i];
    }
    const o = mul(z, W(`${B}o.weight`), T, D, D), mid = sum(x, o), n2 = norm(mid, W(`${B}n2.weight`), W(`${B}n2.bias`), T), up = mul(n2.y, W(`${B}up.weight`), T, D, FF), ub = W(`${B}up.bias`); for (let i = 0; i < up.length; i++) up[i] += ub[i % FF];
    const act = up.map(gelu), down = mul(act, W(`${B}down.weight`), T, FF, D), db = W(`${B}down.bias`); for (let i = 0; i < down.length; i++) down[i] = off?.has(`m${l}`) ? 0 : down[i] + db[i % D];
    const out = sum(mid, down); blocks.push({ x, n1, q, k, v, score, att, z, o, mid, n2, up, act, down, out }); x = out;
  }
  const nf = norm(x, W('nf.weight'), W('nf.bias'), T), logits = mul(nf.y, tok, T, D, V); return { ids, T, te, x0, blocks, nf, logits, last: logits.subarray((T - 1) * V) };
}
/** Mean surprise per token, in nats: minus the log of the chance given to the token that really came next. */
export function loss(r) { let s = 0; for (let t = 0; t + 1 < r.T; t++) s -= log(max(1e-12, softmax(r.logits.subarray(t * V, (t + 1) * V))[r.ids[t + 1]])); return s / max(1, r.T - 1); }

/** Backpropagation: how the loss changes with every single weight. */
export function backward(w, r) {
  const { T, ids, blocks, nf } = r, g = new Float32Array(SIZE), W = (n) => table(w, n), G = (n) => table(g, n), N = T - 1, tok = W('tok.weight'), gt = G('tok.weight');
  // y = x W: passes dy back to x and adds to the slope of W
  const back = (dy, x, name, n, m) => { const A = W(name), gA = G(name), dx = new Float32Array(T * n); for (let t = 0; t < T; t++) for (let j = 0; j < m; j++) { const e = dy[t * m + j]; if (!e) continue; const a = j * n, b = t * n; for (let i = 0; i < n; i++) { gA[a + i] += e * x[b + i]; dx[b + i] += e * A[a + i]; } } return dx; };
  const unnorm = (dy, x, q, name) => { const a = W(`${name}.weight`), ga = G(`${name}.weight`), gb = G(`${name}.bias`), dx = new Float32Array(T * D); for (let t = 0; t < T; t++) { let m = 0, c = 0; const e = new Float32Array(D), h = new Float32Array(D); for (let i = 0; i < D; i++) { const j = t * D + i; h[i] = (x[j] - q.mean[t]) / q.sd[t]; ga[i] += dy[j] * h[i]; gb[i] += dy[j]; e[i] = dy[j] * a[i]; m += e[i] / D; c += (e[i] * h[i]) / D; } for (let i = 0; i < D; i++) dx[t * D + i] = (e[i] - m - h[i] * c) / q.sd[t]; } return dx; };
  const dz = new Float32Array(T * V); for (let t = 0; t < N; t++) { const p = softmax(r.logits.subarray(t * V, (t + 1) * V)); p[ids[t + 1]] -= 1; for (let i = 0; i < V; i++) dz[t * V + i] = p[i] / N; }
  let dx = unnorm(back(dz, nf.y, 'tok.weight', D, V), blocks[L - 1].out, nf, 'nf');
  for (let l = L - 1; l >= 0; l--) {
    const b = blocks[l], B = `blocks.${l}.`, bias = (dy, name, m) => { const q = G(name); for (let i = 0; i < dy.length; i++) q[i % m] += dy[i]; };
    bias(dx, `${B}down.bias`, D); const da = back(dx, b.act, `${B}down.weight`, FF, D).map((v, i) => v * dgelu(b.up[i])); bias(da, `${B}up.bias`, FF); dx = sum(dx, unnorm(back(da, b.n2.y, `${B}up.weight`, D, FF), b.mid, b.n2, `${B}n2`));
    const dzz = back(dx, b.z, `${B}o.weight`, D, D), dq = new Float32Array(T * D), dk = new Float32Array(T * D), dv = new Float32Array(T * D);
    for (let h = 0; h < H; h++) for (let t = 0; t < T; t++) { const at = (h * T + t) * T, s = new Float32Array(t + 1); let m = 0; for (let u = 0; u <= t; u++) { for (let i = h * HD; i < (h + 1) * HD; i++) { s[u] += dzz[t * D + i] * b.v[u * D + i]; dv[u * D + i] += b.att[at + u] * dzz[t * D + i]; } m += s[u] * b.att[at + u]; } for (let u = 0; u <= t; u++) { const e = (b.att[at + u] * (s[u] - m)) / sqrt(HD); for (let i = h * HD; i < (h + 1) * HD; i++) { dq[t * D + i] += e * b.k[u * D + i]; dk[u * D + i] += e * b.q[t * D + i]; } } }
    let dn = back(dq, b.n1.y, `${B}q.weight`, D, D); dn = sum(dn, back(dk, b.n1.y, `${B}k.weight`, D, D)); dn = sum(dn, back(dv, b.n1.y, `${B}v.weight`, D, D)); dx = sum(dx, unnorm(dn, b.x, b.n1, `${B}n1`));
  }
  const gp = G('pos.weight'); for (let t = 0; t < T; t++) for (let i = 0; i < D; i++) { gt[ids[t] * D + i] += dx[t * D + i]; gp[t * D + i] += dx[t * D + i]; }
  return g;
}
/** One small step downhill. The step is shortened when the slope is steep, as in training. */
export function learn(w, ids, rate = 0.1) { const r = run(w, ids), g = backward(w, r); let n = 0; for (const v of g) n += v * v; n = sqrt(n); const k = rate * Math.min(1, 1 / n); return { w: w.map((v, i) => v - k * g[i]), g, norm: n, loss: loss(r) }; }

/** The tokens that may be chosen, best first: the `k` most likely, with their chances shared out again. */
export function choices(z, t, k) { const p = softmax(z, max(t, 1e-3)), all = [...p].map((v, i) => [i, v]).sort((a, b) => b[1] - a[1]), top = all.slice(0, k), s = top.reduce((a, q) => a + q[1], 0); return { all, top: top.map(([i, v]) => [i, v / s]) }; }
export const draw = (top, u) => { for (const [i, p] of top) if ((u -= p) < 0) return i; return top.at(-1)[0]; };

// ---- sizes: the same layout at any scale ----------------------------------------------------------
export function sizing({ layers, width, heads, vocab, ctx, bits, words }) {
  const parts = { 'Token table': vocab * width, 'Position table': ctx * width, Attention: layers * 4 * width ** 2, 'Feed-forward': layers * (8 * width ** 2 + 5 * width), Levelling: layers * 4 * width + 2 * width }, params = Object.values(parts).reduce((a, b) => a + b);
  const flops = 2 * (layers * 12 * width ** 2 + vocab * width) + 4 * layers * width * ctx; // multiply and add for one new token, with the keys and values of earlier tokens kept
  return { parts, params, bytes: (params * bits) / 8, cache: 2 * layers * width * ctx * 2, flops, train: 6 * params * words, headWidth: width / heads };
}
export const THIS = { layers: L, width: D, heads: H, vocab: V, ctx: CTX, bits: 16 };
