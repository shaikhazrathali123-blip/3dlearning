// Tool and interface sounds, all generated. The same set as the car engine.
let ctx = null, out = null, noise = null, motor = null, muted = false;
export function unlock() {
  if (ctx) { ctx.resume(); return; }
  ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = muted ? 0 : 0.8; out.connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export function mute(m) { muted = m; if (out) out.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.03); }
function tone(f, len, { to = f, type = 'sine', vol = 0.1, at = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02);
}
function hit(f, len, vol, q = 2, at = 0, type = 'bandpass') {
  if (!ctx) return;
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02);
}
export const sound = {
  hover: () => tone(2100, 0.03, { vol: 0.012 }),
  tap: () => { tone(1250, 0.05, { to: 1700, vol: 0.045 }); },
  pick: () => { tone(520, 0.12, { to: 1050, vol: 0.05 }); hit(3200, 0.06, 0.05); },
  lock: () => tone(1480, 0.07, { vol: 0.05, type: 'triangle' }),
  seat: (size = 1) => { const f = 1900 / (1 + size * 0.7); hit(f, 0.12, 0.32, 5); hit(f * 2.7, 0.09, 0.12, 12); tone(150 / (0.6 + size * 0.2), 0.16, { to: 55, vol: 0.2 }); },
  click: () => { hit(4200, 0.022, 0.16, 6); },
  torque: () => { hit(2600, 0.05, 0.4, 7); tone(1900, 0.12, { type: 'triangle', vol: 0.07, at: 0.05 }); tone(2540, 0.18, { type: 'triangle', vol: 0.06, at: 0.11 }); },
  refuse: () => { tone(210, 0.14, { to: 150, type: 'square', vol: 0.035 }); tone(160, 0.18, { to: 110, type: 'square', vol: 0.035, at: 0.12 }); },
  sweep: () => { hit(900, 1.4, 0.05, 1); tone(110, 1.6, { to: 420, vol: 0.05, type: 'sawtooth' }); },
  stage: () => [523, 784, 1047, 1568].forEach((f, i) => tone(f, 0.4, { at: i * 0.09, type: 'triangle', vol: 0.06 })),
  hydraulic: () => { hit(420, 1.1, 0.07, 1.4); tone(70, 1.1, { to: 95, type: 'sawtooth', vol: 0.025 }); },
};

