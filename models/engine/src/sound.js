// Every sound is generated: tools, interface and the running engine.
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

const CODE = `registerProcessor('motor', class extends AudioWorkletProcessor {
  static get parameterDescriptors(){ return [{name:'rpm',defaultValue:0},{name:'load',defaultValue:0},{name:'starter',defaultValue:0}]; }
  constructor(){ super(); this.p=0; this.n=0; this.e=0; this.lp=0; this.lp2=0; this.s=0; this.k=1; }
  process(_, o, P){ const c=o[0][0], rpm=P.rpm[0], load=P.load[0], st=P.starter[0], f=rpm/30/sampleRate;
    for(let i=0;i<c.length;i++){ this.p+=f; if(this.p>=1){ this.p-=1; this.n=(this.n+1)&3; this.k=0.82+0.1*Math.sin(this.n*2.4)+Math.random()*0.14; }
      const x=this.p, burst=Math.exp(-x*7)*Math.sin(x*21)*this.k, body=Math.sin(x*6.2832)*0.35+Math.sin(x*12.566+0.5)*0.2;
      const r=(Math.random()*2-1); this.lp+=(r-this.lp)*0.12; const air=this.lp*(0.12+load*0.5)*(0.5+Math.exp(-x*4));
      this.s+=(60+st*70)/sampleRate; const whine=st*((this.s%1)-0.5)*(0.4+0.3*Math.sin(this.s*0.5));
      const v=(rpm>30?(burst*(0.7+load*0.9)+body*(0.35+load*0.3)+air):0)+whine; const a=0.06+Math.min(0.3,rpm/20000)+load*0.12; this.lp2+=(v-this.lp2)*a; c[i]=Math.tanh(this.lp2*1.7)*0.5; }
    return true; } });`;
export async function startMotor() {
  if (!ctx || motor) return;
  const url = URL.createObjectURL(new Blob([CODE], { type: 'text/javascript' }));
  await ctx.audioWorklet.addModule(url); URL.revokeObjectURL(url);
  motor = new AudioWorkletNode(ctx, 'motor', { numberOfInputs: 0 }); motor.connect(out);
}
export function setMotor(rpm, load, starter = 0) {
  if (!motor) return;
  for (const [k, v] of Object.entries({ rpm, load, starter })) motor.parameters.get(k).setTargetAtTime(v, ctx.currentTime, 0.03);
}
