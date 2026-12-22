/* ---------- Sonido: síntesis física, posición en el espacio, reverberación y música adaptativa ---------- */
const Snd = {
  ctx: null, on: true, last: {},
  init() {
    if (this.ctx) { this.ctx.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.ctx = new C();
    this.out = c.createGain(); this.out.gain.value = this.on ? Opc.vol : 0; const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 9; lim.attack.value = .002; lim.release.value = .16; this.out.connect(lim); lim.connect(c.destination); this.an = c.createAnalyser(); lim.connect(this.an);
    this.sfx = c.createGain(); this.sfx.gain.value = 1.4; this.sfx.connect(this.out); this.mus = c.createGain(); this.mus.gain.value = .5; this.mus.connect(this.out); this.amb = c.createGain(); this.amb.gain.value = .62; this.amb.connect(this.out);
    const n = c.sampleRate * 2, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // campo abierto con rebote de muralla: reflexiones tempranas, eco a 170 ms y cola corta
    const L = c.sampleRate * 1.5 | 0, ir = c.createBuffer(2, L, c.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < L; i++) { const t = i / c.sampleRate; q[i] = (Math.random() * 2 - 1) * Math.exp(-t * 5.2) * .16; } for (const [t, a] of [[.013, .5], [.021, .36], [.034, .28], [.17, .34], [.184, .25], [.33, .12]]) { const o = (t + k * .0021) * c.sampleRate | 0; for (let i = 0; i < 260; i++) q[o + i] += a * (Math.random() * 2 - 1) * Math.exp(-i / 60); } } this.rev = c.createConvolver(); this.rev.buffer = ir; this.rg = c.createGain(); this.rg.gain.value = .42; this.rev.connect(this.rg); this.rg.connect(this.out);
    this.crowd = c.createGain(); this.crowd.gain.value = .03; this.vox = []; for (const [f, q, x] of [[330, 2.2, -5], [390, 2.4, 5], [520, 2.6, 6], [610, 2.6, -6], [760, 2.8, -4], [1050, 3, 6], [1500, 3.2, -6], [1720, 3.2, 1]]) { const s = this.src(true), bp = this.flt('bandpass', f, q), am = c.createGain(), l = c.createOscillator(), lg = c.createGain(), l2 = c.createOscillator(), g2 = c.createGain(), p = this.pan(x, 1.5, -1.5 + Math.abs(x) * .2); l.frequency.value = rand(.3, .9); lg.gain.value = f * .3; l.connect(lg); lg.connect(bp.frequency); l.start(); l2.frequency.value = rand(3.2, 5.4); g2.gain.value = .35; am.gain.value = .65; l2.connect(g2); g2.connect(am.gain); l2.start(); s.connect(bp); bp.connect(am); am.connect(p); p.connect(this.crowd); s.start(0, rand(1)); this.vox.push({ bp, f }); } this.crowd.connect(this.amb); this.crowd.connect(this.rev);
    this.bed = {}; const bed = (k, t, f, q) => { const x = this.flt(t, f, q), g = c.createGain(); x.channelCount = 2; x.channelCountMode = 'explicit'; g.gain.value = 0; for (const [l, o] of [[-.9, 0], [.9, .5]]) { const s = this.src(true), sp = c.createStereoPanner(); sp.pan.value = l; s.connect(sp); sp.connect(x); s.start(0, o + rand(.4)); } x.connect(g); g.connect(this.amb); this.bed[k] = { g, x }; }; bed('viento', 'bandpass', 320, .7); bed('lluvia', 'highpass', 2600, .3); bed('lluvia2', 'bandpass', 620, .5); bed('fuego', 'bandpass', 900, .8);
    const w = this.src(true); this.wf = this.flt('bandpass', 500, 1.4); this.wg = c.createGain(); this.wg.gain.value = 0; w.connect(this.wf); this.wf.connect(this.wg); this.wg.connect(this.sfx); w.start(); const br = this.src(true); this.bf = this.flt('bandpass', 900, 1.1); this.bg = c.createGain(); this.bg.gain.value = 0; br.connect(this.bf); this.bf.connect(this.bg); this.bg.connect(this.sfx); br.start();
    this.lat = c.baseLatency || 0; if (this.pa) this.ambiente(this.pa); this.musica();
  },
  src(l) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = !!l; s.playbackRate.value = rand(.94, 1.06); return s; }, flt(t, f, q = 1) { const x = this.ctx.createBiquadFilter(); x.type = t; x.frequency.value = f; x.Q.value = q; return x; },
  pan(x, y, z) { const p = this.ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 1.6; p.rolloffFactor = .9; p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; return p; },
  oir(c) { if (!this.ctx) return; const l = this.ctx.listener, e = c.matrixWorld.elements; if (l.positionX) { const t = this.ctx.currentTime; l.positionX.setTargetAtTime(e[12], t, .02); l.positionY.setTargetAtTime(e[13], t, .02); l.positionZ.setTargetAtTime(e[14], t, .02); l.forwardX.setTargetAtTime(-e[8], t, .02); l.forwardY.setTargetAtTime(-e[9], t, .02); l.forwardZ.setTargetAtTime(-e[10], t, .02); } },
  bus(p, w = 1) { if (!p) return this.sfx; const q = this.pan(p.x, p.y, p.z); q.connect(this.sfx); const g = this.ctx.createGain(); g.gain.value = w; q.connect(g); g.connect(this.rev); setTimeout(() => { q.disconnect(); g.disconnect(); }, 2600); return q; },
  env(g, a, d, to) { const t = this.ctx.currentTime, e = this.ctx.createGain(); e.gain.setValueAtTime(.0001, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(.0001, t + a + d); e.connect(to || this.sfx); return e; },
  tone(ty, f, g, d, f2, to, a = .002) { const t = this.ctx.currentTime, o = this.ctx.createOscillator(); o.type = ty; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); const e = this.env(g, a, d, to); o.connect(e); o.start(t); o.stop(t + a + d + .05); },
  burst(ty, f, q, g, d, to, a = .002, f2) { const s = this.src(), x = this.flt(ty, f, q), e = this.env(g, a, d, to); if (f2) x.frequency.exponentialRampToValueAtTime(f2, this.ctx.currentTime + d); s.connect(x); x.connect(e); s.start(0, rand(1.5)); s.stop(this.ctx.currentTime + a + d + .05); },
  libre(k, ms) { const n = performance.now(); if (n - (this.last[k] || 0) < ms) return false; this.last[k] = n; return true; },
  clang(v, wood, p, s=.5, t=.5, la=1, lb=.92) {
    if(!this.ctx||!this.libre('c',35))return
    const B=this.bus(p,.74), g=clamp(Math.sqrt(v/14),.17,1)*.18
    // El talón vibra poco. Hacia la punta se escucha la resonancia de ambas hojas.
    if(wood){
      this.burst('bandpass',740,1.2,g*2.1,.128,B,.001,300)
      this.tone('triangle',340,g*.69,.11,148,B)
      this.tone('sine',164,g,.14,80,B)
      this.burst('highpass',2100,.55,g,.042,B)
      return
    }
    const modes=[1,2.71,5.13,8.23,11.74]
    for(let i=0;i<2;i++){
      const pos=i?t:s, len=i?lb:la
      const root=(i?532:479)/Math.pow(clamp(len,.68,1.38),1.45)
      for(let j=0;j<modes.length;j++){
        const f=root*modes[j],amp=.3+.7*Math.abs(Math.sin((j+.5)*Math.PI*pos))
        this.tone('sine',f,g*amp*(j===1?.92:.56)/(1+.24*j),(.42+pos*1.18)/(1+j*.24),f*.997,B)
      }
    }
    this.burst('highpass',3800,.72,g*1.85,.048,B,.0008)
    this.burst('bandpass',5400,3.1,g*1.4,.235,B,.005,3650)
    this.burst('bandpass',2750,2.7,g*1.45,.14,B,.002,1210)
    this.tone('sine',180,g*.93,.12,65,B)
  },
  roce(v,p,wood) {
    if(!this.ctx||v<1.2||!this.libre('r',76))return
    const g=clamp(v/8,0,1)*.052,B=this.bus(p,.45)
    this.burst('bandpass',wood?950:2350+g*39000,wood?1.8:5,g,.145,B,.012,wood?610:1670)
    if(!wood)this.burst('highpass',3100,.6,g*.47,.082,B,.007)
  },
  meat(v, cut, p) { if (!this.ctx) return; const B = this.bus(p, .4), g = clamp(v / 14, .15, 1); this.tone('sine', rand(105, 145), g * .75, .13, 40, B); this.burst('lowpass', cut ? 1300 : 520, 1, g * .6, cut ? .15 : .085, B); if (cut) { this.burst('bandpass', rand(1900, 2800), 3, g * .20, .10, B, .012); this.burst('bandpass', 700, 5, g * .16, .22, B, .03, 300); } else this.burst('bandpass', 1700, 2, g * .12, .03, B); },
  tela(v, p) { if (!this.ctx || !this.libre('t', 60)) return; this.burst('lowpass', 900, .7, clamp(v / 14, .1, 1) * .3, .1, this.bus(p, .3)); },
  malla(v, p) { if (!this.ctx) return; const B = this.bus(p, .3); for (let i = 0; i < 6; i++) this.tone('triangle', rand(3200, 7600), clamp(v / 14, .1, 1) * .025, rand(.02, .06), 0, B, rand(.001, .03)); },
  cuerpo(p, v) { if (!this.ctx) return; const B = this.bus(p, .4), g = clamp(v / 5, .3, 1); this.tone('sine', 78, g * .9, .24, 32, B); this.burst('lowpass', 380, 1, g * .8, .2, B); this.burst('bandpass', 1100, 1, g * .28, .3, B, .02, 420); if (Mundo.uMoja.value > .3) this.burst('bandpass', 1900, 1.2, g * .2, .26, B, .03, 800); },
  paso(p, sp, yo) { if (!this.ctx || !this.libre('p' + !!yo, 90)) return; const w = Mundo.uMoja.value, n = Mundo.uG.uNie.value, B = yo ? this.sfx : this.bus(p, .2), g = (yo ? .05 : .12) * clamp(.5 + sp * .5, .4, 1.2); this.tone('sine', rand(70, 95), g * 1.1, .07, 45, B); this.burst('lowpass', 480, 1, g * .8, .06, B); if (n) this.burst('bandpass', rand(2100, 2900), 1.4, g * .8, .13, B, .02); else { this.burst('bandpass', rand(700, 1200), 1.6, g * (.4 + w), .10 + w * .08, B, .012, 480); if (w > .4) this.burst('bandpass', rand(1500, 2300), 3, g * .5 * w, .09, B, .05, 900); } },
  grunt(p = 1, pos) { if (!this.ctx || !this.libre('g', 120)) return; const c = this.ctx, t = c.currentTime, B = this.bus(pos, .5), o = c.createOscillator(), o2 = c.createOscillator(); o.type = o2.type = 'sawtooth'; const f = rand(98, 132) * p, d = rand(.2, .34); for (const [q, k] of [[o, 1], [o2, 1.011]]) { q.frequency.setValueAtTime(f * k * .95, t); q.frequency.linearRampToValueAtTime(f * k * 1.32, t + d * .25); q.frequency.exponentialRampToValueAtTime(f * k * .68, t + d); } const e = this.env(.36, .018, d, B), s = this.src(), sg = c.createGain(); sg.gain.value = .25; s.connect(sg); s.start(0, rand(1)); s.stop(t + d + .1); const w = Math.sqrt(p); for (const [ff, q, a] of [[640 * w, 7, 1], [1090 * w, 9, .7], [2500 * w, 9, .3]]) { const x = this.flt('bandpass', ff, q), g = c.createGain(); g.gain.value = a; o.connect(x); o2.connect(x); sg.connect(x); x.frequency.linearRampToValueAtTime(ff * .82, t + d); x.connect(g); g.connect(e); } for (const q of [o, o2]) { q.start(t); q.stop(t + d + .1); } },
  drum(g = .7) { if (!this.ctx) return; this.tone('sine', 92, g, .5, 38, this.mus); this.tone('sine', 150, g * .3, .12, 70, this.mus); this.burst('lowpass', 900, 1, g * .4, .05, this.mus); this.burst('lowpass', 260, 1, g * .3, .25, this.rev); }, heart() { if (!this.ctx) return; this.tone('sine', 58, .55, .12, 40); setTimeout(() => this.ctx && this.tone('sine', 52, .4, .12, 38), 170); },
  cheer(a) { if (!this.ctx) return; const g = this.crowd.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(Math.max(.001, g.value), t); g.linearRampToValueAtTime(.05 + a * .55, t + .18); g.setTargetAtTime(.032, t + .5 + a * 1.4, .7); for (const v of this.vox) { v.bp.frequency.setTargetAtTime(v.f * (1 + a * .45), t, .12); v.bp.frequency.setTargetAtTime(v.f, t + 1, .8); } const n = a * 7 | 0; for (let i = 0; i < n; i++) setTimeout(() => this.ctx && this.grito(), rand(60, 900)); },
  grito() { const a = rand(6.28), c = this.ctx, t = c.currentTime, B = this.bus({ x: Math.cos(a) * 7, y: 1.6, z: Math.sin(a) * 7 }, .6), o = c.createOscillator(); o.type = 'sawtooth'; const f = rand(150, 340), d = rand(.25, .7); o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * rand(1.2, 1.6), t + d * .4); o.frequency.linearRampToValueAtTime(f * .9, t + d); const e = this.env(.16, .05, d, B); for (const [ff, q] of [[rand(500, 850), 5], [rand(1100, 1700), 7]]) { const x = this.flt('bandpass', ff, q); o.connect(x); x.connect(e); } o.start(t); o.stop(t + d + .1); },
  murmullo() { if (this.ctx) { this.burst('bandpass', 420, 1.2, .22, .8, this.crowd, .12, 260); } },
  ui(k) { if (!this.ctx) return; if (k) { this.tone('sine', 210, .12, .09, 120); this.burst('bandpass', 2600, 4, .05, .03); } else this.burst('bandpass', 1700, 5, .03, .025); },
  whoosh(v, x = 0) { if (!this.ctx) return; const t = this.ctx.currentTime, a = clamp((v - 4) / 16, 0, 1); this.wg.gain.setTargetAtTime(a * a * .6, t, .02); this.wf.frequency.setTargetAtTime(300 + v * 62, t, .025); },
  aliento(k, t) { if (!this.ctx) return; const c = this.ctx.currentTime, a = clamp((.75 - k) / .75, 0, 1), s = Math.sin(t * (2.2 + a * 3)); this.bg.gain.setTargetAtTime(Math.max(0, s) * a * .075 + Math.max(0, -s) * a * .045, c, .05); this.bf.frequency.setTargetAtTime(s > 0 ? 1250 : 720, c, .08); },
  ambiente(n) { this.pa = n; if (!this.ctx) return; const a = AMBIENTES[n], t = this.ctx.currentTime, B = this.bed; B.viento.g.gain.setTargetAtTime(n === 'niebla' ? .02 : n === 'nieve' ? .10 : .055, t, .5); B.lluvia.g.gain.setTargetAtTime(a.lluvia ? .085 : 0, t, .5); B.lluvia2.g.gain.setTargetAtTime(a.lluvia ? .07 : 0, t, .5); B.fuego.g.gain.setTargetAtTime(n === 'noche' ? .03 : .008, t, .5); this.rg.gain.value = n === 'nieve' ? .22 : n === 'niebla' ? .55 : .42; },
  /* tambor de marcha y bordón: se aprietan con la tensión del duelo */
  musica() { const c = this.ctx, B = this.dr = c.createGain(); B.gain.value = 0; B.connect(this.mus); B.connect(this.rev); for (const [f, g] of [[73.4, .20], [110, .12], [146.8, .06]]) for (const de of [.997, 1.004]) { const o = c.createOscillator(), x = this.flt('lowpass', 420, .8), q = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f * de; q.gain.value = g; o.connect(x); x.connect(q); q.connect(B); o.start(); } this.bt = 0; this.nt = c.currentTime + .1; },
  pulso(ten, on) { if (!this.ctx) return; const t = this.ctx.currentTime; this.dr.gain.setTargetAtTime(on ? .10 + ten * .30 : .05, t, .6); if (!on) { this.nt = t + .2; return; } if (t > this.nt) { const b = this.bt++ % 16, P = 'x...x.x.x...x.xx', Q = 'x.x.x.xxx.x.xxxx', s = ten > .55 ? Q : P; if (s[b] === 'x') this.drum((b % 4 ? .10 : .22) * (.5 + ten)); this.nt = t + lerp(.25, .185, ten); } },
  toggle() { this.on = !this.on; if (this.ctx) this.out.gain.value = this.on ? Opc.vol : 0; return this.on; }
};
