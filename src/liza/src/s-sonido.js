/* ---------- Sonido: síntesis física, posición en el espacio, reverberación y música adaptativa ---------- */
const Snd = {
  ctx: null, on: true, last: {},
  // Separar las variaciones de interpretación del azar del combate.
  semilla: 712975,
  azar(a,b){
    this.semilla=(Math.imul(1664525,this.semilla)+1013904223)>>>0
    const x=this.semilla/4294967296
    return b===undefined?x*a:a+(b-a)*x
  },
  volumen(){
    if(this.ctx)this.out.gain.setTargetAtTime(this.on?Opc.vol:0,this.ctx.currentTime,.009)
  },
  init() {
    if (this.ctx) { this.ctx.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.ctx = new C();
    const gain=(value,to)=>{
      const g=c.createGain()
      g.gain.value=value
      if(to)g.connect(to)
      return g
    }
    // El limitador y el volumen son comunes a los auriculares y al video.
    const graves=this.flt('highpass',34,.69),picos=c.createWaveShaper()
    const lim=this.master=c.createDynamicsCompressor()
    lim.threshold.value=-11;lim.knee.value=10;lim.ratio.value=3.6
    lim.attack.value=.003;lim.release.value=.12
    picos.curve=Float32Array.from({length:2049},(_,i)=>{
      const x=i/1024-1,a=Math.abs(x)
      return a<.64?x:Math.sign(x)*(.64+.32*Math.tanh((a-.64)/.32))
    })
    this.out=gain(this.on?Opc.vol:0,graves)
    graves.connect(picos);picos.connect(lim);lim.connect(c.destination)
    this.an=c.createAnalyser();lim.connect(this.an)
    const presencia=this.flt('peaking',3900,.88)
    presencia.gain.value=-2.4;presencia.connect(this.out)
    this.sfx=gain(1.58,presencia)
    this.fondo=gain(1,this.out)
    this.mus=gain(.46,this.fondo)
    this.amb=gain(.64,this.fondo)
    const n = c.sampleRate * 2, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = this.azar(1) * 2 - 1;
    // campo abierto con rebote de muralla: reflexiones tempranas, eco a 170 ms y cola corta
    const L = c.sampleRate * 1.5 | 0, ir = c.createBuffer(2, L, c.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < L; i++) { const t = i / c.sampleRate; q[i] = (this.azar(1) * 2 - 1) * Math.exp(-t * 5.2) * .16; } for (const [t, a] of [[.013, .5], [.021, .36], [.034, .28], [.17, .34], [.184, .25], [.33, .12]]) { const o = (t + k * .0021) * c.sampleRate | 0; for (let i = 0; i < 260; i++) q[o + i] += a * (this.azar(1) * 2 - 1) * Math.exp(-i / 60); } } this.rev = c.createConvolver(); this.rev.buffer = ir; this.rg = c.createGain(); this.rg.gain.value = .42; this.rev.connect(this.rg); this.rg.connect(this.out);
    this.crowd = c.createGain(); this.crowd.gain.value = .03; this.vox = []; for (const [f, q, x] of [[330, 2.2, -5], [390, 2.4, 5], [520, 2.6, 6], [610, 2.6, -6], [760, 2.8, -4], [1050, 3, 6], [1500, 3.2, -6], [1720, 3.2, 1]]) { const s = this.src(true), bp = this.flt('bandpass', f, q), am = c.createGain(), l = c.createOscillator(), lg = c.createGain(), l2 = c.createOscillator(), g2 = c.createGain(), p = this.pan(x, 1.5, -1.5 + Math.abs(x) * .2); l.frequency.value = this.azar(.3, .9); lg.gain.value = f * .3; l.connect(lg); lg.connect(bp.frequency); l.start(); l2.frequency.value = this.azar(3.2, 5.4); g2.gain.value = .35; am.gain.value = .65; l2.connect(g2); g2.connect(am.gain); l2.start(); s.connect(bp); bp.connect(am); am.connect(p); p.connect(this.crowd); s.start(0, this.azar(1)); this.vox.push({ bp, f }); } this.crowd.connect(this.amb); this.crowd.connect(gain(.35,this.rev));
    this.bed = {}; const bed = (k, t, f, q) => { const x = this.flt(t, f, q), g = c.createGain(); x.channelCount = 2; x.channelCountMode = 'explicit'; g.gain.value = 0; for (const [l, o] of [[-.9, 0], [.9, .5]]) { const s = this.src(true), sp = c.createStereoPanner(); sp.pan.value = l; s.connect(sp); sp.connect(x); s.start(0, o + this.azar(.4)); } x.connect(g); g.connect(this.amb); this.bed[k] = { g, x }; }; bed('viento', 'bandpass', 320, .7); bed('lluvia', 'bandpass', 4600, .64); bed('lluvia2', 'bandpass', 620, .5); bed('fuego', 'bandpass', 900, .8);
    // Dos corrientes independientes. La propia se oye cerca de la cabeza,
    // la contraria se localiza en el último tercio del arma.
    this.aire=[0,1].map(i=>{
      const bp=this.flt('bandpass',540,1.05),silbo=this.flt('bandpass',1450,2.3)
      const salida=i?this.pan(0,1,-1):c.createStereoPanner()
      const nivel=gain(0,salida),detalle=gain(.32,nivel)
      salida.connect(this.sfx)
      const a=this.src(true),b=this.src(true)
      a.connect(bp);bp.connect(nivel);b.connect(silbo);silbo.connect(detalle)
      a.start(0,this.azar(1));b.start(0,this.azar(1))
      return {bp,silbo,salida,nivel}
    })
    const br = this.src(true); this.bf = this.flt('bandpass', 900, 1.1); this.bg = c.createGain(); this.bg.gain.value = 0; br.connect(this.bf); this.bf.connect(this.bg); this.bg.connect(this.sfx); br.start();
    this.lat = c.baseLatency || 0; if (this.pa) this.ambiente(this.pa); this.musica();
  },
  src(l) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = !!l; s.playbackRate.value = this.azar(.94, 1.06); return s; }, flt(t, f, q = 1) { const x = this.ctx.createBiquadFilter(); x.type = t; x.frequency.value = f; x.Q.value = q; return x; },
  pan(x, y, z) { const p = this.ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 1.6; p.rolloffFactor = .9; p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; return p; },
  oir(c) { if (!this.ctx) return; const l = this.ctx.listener, e = c.matrixWorld.elements; if (l.positionX) { const t = this.ctx.currentTime; l.positionX.setTargetAtTime(e[12], t, .02); l.positionY.setTargetAtTime(e[13], t, .02); l.positionZ.setTargetAtTime(e[14], t, .02); l.forwardX.setTargetAtTime(-e[8], t, .02); l.forwardY.setTargetAtTime(-e[9], t, .02); l.forwardZ.setTargetAtTime(-e[10], t, .02); l.upX.setTargetAtTime(e[4],t,.02); l.upY.setTargetAtTime(e[5],t,.02); l.upZ.setTargetAtTime(e[6],t,.02); } },
  bus(p, w = 1) { if (!p) return this.sfx; const q = this.pan(p.x, p.y, p.z); q.connect(this.sfx); const g = this.ctx.createGain(); g.gain.value = w; q.connect(g); g.connect(this.rev); setTimeout(() => { q.disconnect(); g.disconnect(); }, 2600); return q; },
  env(g,a,d,to,t=this.ctx.currentTime){
    const e=this.ctx.createGain()
    e.gain.setValueAtTime(0,t)
    e.gain.linearRampToValueAtTime(g,t+a)
    e.gain.exponentialRampToValueAtTime(Math.max(.00001,g*.001),t+a+d)
    e.gain.linearRampToValueAtTime(0,t+a+d+.006)
    e.connect(to||this.sfx)
    return e
  },
  tone(ty,f,g,d,f2,to,a=.002,delay=0){
    const t=this.ctx.currentTime+delay,o=this.ctx.createOscillator()
    o.type=ty;o.frequency.setValueAtTime(f,t)
    if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d)
    o.connect(this.env(g,a,d,to,t));o.start(t);o.stop(t+a+d+.01)
  },
  burst(ty,f,q,g,d,to,a=.002,f2,delay=0){
    const t=this.ctx.currentTime+delay,s=this.src(d+a>1.65),x=this.flt(ty,f,q)
    if(f2){x.frequency.setValueAtTime(f,t);x.frequency.exponentialRampToValueAtTime(f2,t+d)}
    s.connect(x);x.connect(this.env(g,a,d,to,t))
    s.start(t,this.azar(Math.max(.02,1.91-(a+d)*1.06)));s.stop(t+a+d+.01)
  },
  prioridad(intensidad){
    const t=this.ctx.currentTime,g=this.fondo.gain
    const minimo=Math.min(g.value,1-.48*clamp(intensidad,0,1))
    g.cancelScheduledValues(t)
    g.setValueAtTime(g.value,t)
    g.linearRampToValueAtTime(minimo,t+.014)
    g.setTargetAtTime(1,t+.115,.17)
  },
  libre(k, ms) { const n = this.ctx.currentTime * 1000; if (n - (this.last[k] ?? -Infinity) < ms) return false; this.last[k] = n; return true; },
  clang(v,wood,p,s=.5,t=.5,la=1,lb=.92){
    if(!this.ctx||!this.libre('c',34))return
    const B=this.bus(p,wood?.32:.57),fuerza=clamp(Math.sqrt(v/14),.15,1)
    this.prioridad(fuerza)
    const g=fuerza*.21
    if(wood){
      // Golpe seco, flexión del mango y crujido de la veta.
      const f=this.azar(296,375)
      this.burst('bandpass',1200,.83,g*2.3,.135,B,.0006,410)
      this.tone('sine',f,g*.75,.123,f*.77,B)
      this.tone('sine',151,g*.85,.15,89,B)
      this.burst('bandpass',2470,1.1,g*1.48,.104,B,.001,1630,.006)
      this.burst('bandpass',470,.92,g*1.3,.19,B,.007,280,.027)
      if(v>3.25)for(let i=0;i<3;i++){
        const k=this.azar(1500,4500)
        this.burst('bandpass',k,1.7,g*.8,.039,B,.001,k*.65,.013+.013*i+this.azar(.009))
      }
      return
    }
    // Ataque ancho y cuerpo corto, después la vibración libre de cada hoja.
    const brillo=this.azar(.92,1.07)
    this.burst('bandpass',3270*brillo,.68,g*2.45,.093,B,.00065,1860)
    this.burst('highpass',5800,.64,g*1.08,.053,B,.0006)
    this.burst('bandpass',880,.86,g*2.15,.113,B,.002,395)
    this.tone('sine',202,g*.79,.103,82,B)
    const modos=[1,2.71,5.13,8.23,11.74]
    for(let i=0;i<2;i++){
      const pos=clamp(i?t:s,0,1),largo=clamp(i?lb:la,.68,1.38)
      const raiz=(i?437:379)*this.azar(.985,1.015)/Math.pow(largo,1.38)
      for(let j=0;j<modos.length;j++){
        const f=raiz*modos[j]*this.azar(.99,1.01)
        const amp=.23+.77*Math.abs(Math.sin((j+.5)*Math.PI*pos))
        const cola=(.39+.86*pos)*this.azar(.8,1.2)/(1+.15*j)
        this.tone('sine',f,g*amp*[.29,.38,.34,.25,.16][j],cola,f*.998,B,.0015,.002+i*.004)
      }
    }
    this.burst('bandpass',4800*brillo,2.8,g*1.1,.34,B,.006,2750,.009)
    // El filo desliza tras el contacto y se separa con un último chasquido.
    const arrastre=clamp(.12+.21*(s+t)*.5,.12,.34)
    this.burst('bandpass',2850*brillo,7.5,g*.94,arrastre,B,.022,4650,.037)
    this.burst('bandpass',1780*brillo,1.3,g*.91,.07,B,.002,1240,.069)
    this.burst('bandpass',2050,3.5,g*1.06,.135,B,.002,3560,.013)
  },
  placa(v,p){
    if(!this.ctx||!this.libre('placa',38))return
    const B=this.bus(p,.46),g=.21*clamp(Math.sqrt(v/15),.2,1),k=this.azar(.91,1.09)
    this.prioridad(g*4)
    this.burst('bandpass',2480,.85,2.4*g,.085,B,.0007,980)
    this.burst('bandpass',540,.66,2*g,.19,B,.002,220)
    for(const [f,a,d] of [[203,.78,.18],[423,.47,.25],[744,.39,.28],[1110,.28,.21],[1987,.31,.2],[3322,.16,.14]]){
      this.tone('sine',f*k,a*g,d,f*k*.97,B,.001,this.azar(.004))
    }
    this.burst('bandpass',3170,2,g,.24,B,.006,1650,.027)
    this.tone('sine',2480*k,g*.17,.32,2430*k,B,.004,.018)
  },
  roce(v,p,wood) {
    if(!this.ctx||v<1.2||!this.libre('r',76))return
    const g=clamp(v/8,0,1)*.052,B=this.bus(p,.45)
    this.burst('bandpass',wood?950:2350+g*39000,wood?1.8:5,g,.145,B,.012,wood?610:1670)
    if(!wood)this.burst('highpass',3100,.6,g*.47,.082,B,.007)
  },
  meat(v, cut, p) { if (!this.ctx) return; const B = this.bus(p, .4), g = clamp(v / 14, .15, 1); this.tone('sine', this.azar(105, 145), g * .35, .16, 49, B); this.burst('lowpass', cut ? 1300 : 520, 1, g * .6, cut ? .15 : .085, B); if (cut) { this.burst('bandpass', this.azar(1900, 2800), 3, g * .20, .10, B, .012); this.burst('bandpass', 700, 5, g * .16, .22, B, .03, 300); } else this.burst('bandpass', 1700, 2, g * .12, .03, B); },
  tela(v,p){
    if(!this.ctx||!this.libre('t',62))return
    const B=this.bus(p,.18),g=clamp(v/14,.13,1)
    this.burst('lowpass',770,.66,g*.57,.17,B,.002,260)
    this.burst('bandpass',1820,.84,g*.15,.19,B,.008,1040,.012)
  },
  malla(v,p){
    if(!this.ctx||!this.libre('malla',54))return
    const B=this.bus(p,.34),g=clamp(v/14,.12,1)
    this.burst('bandpass',1040,.8,g*.35,.13,B,.002,410)
    for(let i=0;i<7;i++){
      const f=this.azar(2100,7300),delay=i*.025+this.azar(.021)
      this.burst('bandpass',f,3.2,g*.186,.102,B,.001,f*.84,delay)
      this.tone('sine',f,g*.046,.157,f*.986,B,.001,delay)
    }
  },
  cuerpo(p,v){
    if(!this.ctx||!this.libre('caida',86))return
    const B=this.bus(p,.29),g=clamp(v/5,.28,1)
    this.prioridad(.56*g)
    this.tone('sine',102,g*.27,.21,45,B)
    this.burst('lowpass',460,.88,g*.79,.28,B,.003,190)
    this.burst('bandpass',1140,1,g*.25,.28,B,.017,550,.031)
    this.burst('lowpass',320,.83,g*.49,.24,B,.004,165,.083)
    if(Mundo.uMoja.value>.3)this.burst('bandpass',1910,1.22,g*.24,.31,B,.032,760,.015)
  },
  paso(p,sp,yo){
    if(!this.ctx||!this.libre('p'+!!yo,93))return
    const w=Mundo.uMoja.value,n=Mundo.uG.uNie.value
    const B=yo?this.ctx.createStereoPanner():this.bus(p,.17)
    if(yo){
      this.pie=!this.pie
      B.pan.value=this.pie?-.19:.19
      B.connect(this.sfx)
    }
    const g=(yo?.094:.14)*clamp(.5+sp*.45,.48,1.24)*this.azar(.86,1.11)
    const suela=this.azar(.034,.076)
    this.tone('sine',this.azar(91,122),g*.75,.115,54,B)
    this.burst('lowpass',534,.83,g*1.32,.141,B,.003,273)
    this.burst('bandpass',713,1.15,g*.79,.1,B,.008,410,suela)
    if(n){
      this.burst('bandpass',this.azar(1860,2710),1.2,g*1.47,.24,B,.018,1210)
    }else if(w>.4){
      this.burst('bandpass',1560,.92,g*1.53,.19,B,.005,670)
      this.burst('bandpass',2950,1.3,g*.91,.237,B,.011,1830,suela)
      this.burst('bandpass',570,2,g*.94,.126,B,.005,950,suela+.04)
    }else{
      this.burst('bandpass',1610,1.3,g*.68,.185,B,.012,740,suela)
      this.burst('highpass',this.azar(3000,4300),.66,g*.25,.085,B,.004,0,suela+.016)
    }
  },
  grunt(p = 1, pos) { if (!this.ctx || !this.libre('g', 120)) return; const c = this.ctx, t = c.currentTime, B = this.bus(pos, .5), o = c.createOscillator(), o2 = c.createOscillator(); o.type = o2.type = 'sawtooth'; const f = this.azar(98, 132) * p, d = this.azar(.2, .34); for (const [q, k] of [[o, 1], [o2, 1.011]]) { q.frequency.setValueAtTime(f * k * .95, t); q.frequency.linearRampToValueAtTime(f * k * 1.32, t + d * .25); q.frequency.exponentialRampToValueAtTime(f * k * .68, t + d); } const e = this.env(.31, .014, d*1.24, B), s = this.src(), sg = c.createGain(); sg.gain.value = .45; s.connect(sg); s.start(0, this.azar(1)); s.stop(t + d + .13)
    this.burst('bandpass',580*p,1.26,.15,.23,B,.01,340*p)
    this.burst('bandpass',1270*p,1.8,.083,.31,B,.04,790*p,d*.35)
    const w = Math.sqrt(p); for (const [ff, q, a] of [[640 * w, 7, 1], [1090 * w, 9, .7], [2500 * w, 9, .3]]) { const x = this.flt('bandpass', ff, q), g = c.createGain(); g.gain.value = a; o.connect(x); o2.connect(x); sg.connect(x); x.frequency.linearRampToValueAtTime(ff * .82, t + d); x.connect(g); g.connect(e); } for (const q of [o, o2]) { q.start(t); q.stop(t + d + .1); } },
  drum(g = .7) { if (!this.ctx) return; this.tone('sine', 92, g, .5, 38, this.mus); this.tone('sine', 150, g * .3, .12, 70, this.mus); this.burst('lowpass', 900, 1, g * .4, .05, this.mus); this.burst('lowpass', 260, 1, g * .3, .25, this.rev); }, heart() { if (!this.ctx) return; this.tone('sine', 58, .38, .12, 40); this.tone('sine',52,.27,.12,38,this.sfx,.002,.17); },
  cheer(a) { if (!this.ctx) return; const g = this.crowd.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(Math.max(.001, g.value), t); g.linearRampToValueAtTime(.042 + a * .40, t + .18); g.setTargetAtTime(.032, t + .5 + a * 1.4, .7); for (const v of this.vox) { v.bp.frequency.setTargetAtTime(v.f * (1 + a * .45), t, .12); v.bp.frequency.setTargetAtTime(v.f, t + 1, .8); } const n = a * 7 | 0; for (let i = 0; i < n; i++) setTimeout(() => this.ctx && this.grito(), this.azar(60, 900)); },
  grito() { const a = this.azar(6.28), c = this.ctx, t = c.currentTime, B = this.bus({ x: Math.cos(a) * 7, y: 1.6, z: Math.sin(a) * 7 }, .6), o = c.createOscillator(); o.type = 'sawtooth'; const f = this.azar(150, 340), d = this.azar(.25, .7); o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * this.azar(1.2, 1.6), t + d * .4); o.frequency.linearRampToValueAtTime(f * .9, t + d); const e = this.env(.074, .072, d, B); for (const [ff, q] of [[this.azar(500, 850), 5], [this.azar(1100, 1700), 7]]) { const x = this.flt('bandpass', ff, q); o.connect(x); x.connect(e); } o.start(t); o.stop(t + d + .1); },
  murmullo() { if (this.ctx) { this.burst('bandpass', 420, 1.2, .22, .8, this.crowd, .12, 260); } },
  ui(k) { if (!this.ctx) return; if (k) { this.tone('sine', 210, .12, .09, 120); this.burst('bandpass', 2600, 4, .05, .03); } else this.burst('bandpass', 1700, 5, .03, .025); },
  whoosh(v,x=0,rival){
    if(!this.ctx)return
    const t=this.ctx.currentTime
    for(let i=0;i<2;i++){
      const {nivel,salida,bp,silbo}=this.aire[i]
      const hoja=i&&rival?.armed?rival.blade:null
      const speed=i?(hoja?hoja.vt.length():0):v
      const a=clamp((speed-3.4)/14,0,1)
      nivel.gain.setTargetAtTime(a*a*(i?.40:.31),t,a>.22?.012:.034)
      if(a<=0)continue
      const f=Math.min(speed,32)
      bp.frequency.setTargetAtTime(230+51*f,t,.019)
      silbo.frequency.setTargetAtTime(810+104*f,t,.015)
      if(i){
        for(const k of 'XYZ'){
          const ax=k.toLowerCase()
          salida['position'+k].setTargetAtTime(lerp(hoja.h[ax],hoja.t[ax],.71),t,.018)
        }
      }else salida.pan.setTargetAtTime(clamp(x,-.9,.9),t,.015)
    }
  },
  espadas(pl,en){
    if(!this.ctx)return
    const {h,t,vt}=pl.blade,e=pl.eye,r=pl.right
    const x=(lerp(h.x,t.x,.72)-e.x)*r.x+(lerp(h.z,t.z,.72)-e.z)*r.z
    this.whoosh(pl.alive?vt.length():0,x*1.35,en)
  },
  reposo(){
    if(!this.ctx)return
    this.whoosh(0)
    this.bg.gain.setTargetAtTime(0,this.ctx.currentTime,.03)
    this.pulso(0,false)
    this.apagarTrueno()
  },
  apagarTrueno(){
    if(this.truenoBus){
      this.truenoBus.gain.setTargetAtTime(0,this.ctx.currentTime,.045)
      this.truenoBus=null
    }
  },
  relampago(energia){
    const encendido=energia>.025
    if(encendido&&!this.rayoPrevio&&this.ctx&&this.pa==='lluvia'&&this.libre('trueno',4200))this.trueno()
    this.rayoPrevio=encendido
  },
  trueno(){
    if(!this.ctx)return
    this.apagarTrueno()
    const c=this.ctx,bus=this.truenoBus=c.createGain()
    bus.connect(this.amb)
    // La descarga llega desde las torres, detrás de la tribuna izquierda.
    const retardo=this.azar(.54,.83)
    for(const [lado,desfase,k] of [[-.52,0,1],[.42,.118,.71]]){
      const p=c.createStereoPanner()
      p.pan.value=lado;p.connect(bus)
      const d=retardo+desfase
      this.burst('bandpass',620,.67,.24*k,.43,p,.008,153,d)
      this.burst('lowpass',332,.84,.68*k,1.81,p,.033,91,d+.039)
      this.burst('bandpass',93,1.28,.81*k,2.65,p,.12,52,d+.12)
      for(let j=0;j<4;j++){
        const eco=.25+j*.31+this.azar(.21)
        this.burst('lowpass',this.azar(135,256),.78,.61*k/(1+j*.45),1.41,p,.057,72,d+eco)
      }
    }
  },
  aliento(k, t) { if (!this.ctx) return; const c = this.ctx.currentTime, a = clamp((.75 - k) / .75, 0, 1), s = Math.sin(t * (2.2 + a * 3)); this.bg.gain.setTargetAtTime(Math.max(0, s) * a * .075 + Math.max(0, -s) * a * .045, c, .05); this.bf.frequency.setTargetAtTime(s > 0 ? 1250 : 720, c, .08); },
  ambiente(n) { this.apagarTrueno(); this.rayoPrevio=false; this.pa = n; if (!this.ctx) return; const a = AMBIENTES[n], t = this.ctx.currentTime, B = this.bed; B.viento.g.gain.setTargetAtTime(n === 'niebla' ? .02 : n === 'nieve' ? .10 : .055, t, .5); B.lluvia.g.gain.setTargetAtTime(a.lluvia ? .036 : 0, t, .5); B.lluvia2.g.gain.setTargetAtTime(a.lluvia ? .064 : 0, t, .5); B.fuego.g.gain.setTargetAtTime(n === 'noche' ? .03 : .008, t, .5); this.rg.gain.value = n === 'nieve' ? .22 : n === 'niebla' ? .55 : .42; },
  /* tambor de marcha y bordón: se aprietan con la tensión del duelo */
  musica() { const c = this.ctx, B = this.dr = c.createGain(); B.gain.value = 0; B.connect(this.mus); B.connect(this.rev); for (const [f, g] of [[73.4, .20], [110, .12], [146.8, .06]]) for (const de of [.997, 1.004]) { const o = c.createOscillator(), x = this.flt('lowpass', 420, .8), q = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f * de; q.gain.value = g; o.connect(x); x.connect(q); q.connect(B); o.start(); } this.bt = 0; this.nt = c.currentTime + .1; },
  pulso(ten, on) { if (!this.ctx) return; const t = this.ctx.currentTime; this.dr.gain.setTargetAtTime(on ? .10 + ten * .30 : .05, t, .6); if (!on) { this.nt = t + .2; return; } if (t > this.nt) { const b = this.bt++ % 16, P = 'x...x.x.x...x.xx', Q = 'x.x.x.xxx.x.xxxx', s = ten > .55 ? Q : P; if (s[b] === 'x') this.drum((b % 4 ? .10 : .22) * (.5 + ten)); this.nt = t + lerp(.25, .185, ten); } },
  toggle() { this.on = !this.on; this.volumen(); return this.on; }
};
