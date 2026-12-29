// TERCER TOQUE · simulación (sin gráficos). Z arriba, local en y<0, metros y segundos.
import {separar,reunir,salto} from './espacio.js'
import {R,G,girar,normal,impacto,apoyar,comprimir,tocarRed} from './fisica.js'
import {Tejido} from './tejido.js'
export {G,R}
export const DT=1/240
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, hyp = Math.hypot;
export function azar(s) { let a = s >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
export const SEDES = {
  galpon: { n: 'El Galpón', w: 4.5, l: 9, red: 2.43, por: 6, rebote: .72, viento: [0, 0], local: 'GALPÓN', rival: 'DÁRSENA', bloqueToque: false, vel: 1, estilo: 'compromete' },
  playa: { n: 'La Restinga', w: 4, l: 8, red: 2.43, por: 2, rebote: .12, viento: [1.1, .4], local: 'RESTINGA', rival: 'MAREJADA', bloqueToque: true, vel: .92, estilo: 'espera', arena: 1 },
  terraza: { n: 'Terraza 21', w: 4.5, l: 9, red: 2.43, por: 6, rebote: .64, viento: [.35, 0], local: 'GALPÓN', rival: 'DÁRSENA', bloqueToque: false, vel: 1, estilo: 'compromete' },
  estadio: { n: 'Estadio Federal', w: 4.5, l: 9, red: 2.43, por: 6, rebote: .74, viento: [0, 0], local: 'GALPÓN', rival: 'ANDINA', bloqueToque: false, vel: 1.06, estilo: 'lee' }
};
export const NIVEL = [
  { n: 'Barrio', rec: .58, blq: .22, err: .27, vel: .76, reac: .42, vent: 1.5 },
  { n: 'Liga', rec: .73, blq: .42, err: .14, vel: .92, reac: .34, vent: 1.15 },
  { n: 'Federal', rec: .84, blq: .62, err: .08, vel: 1.04, reac: .27, vent: .9 }
];
export class Pelota {
  constructor() { this.p = [0, 0, 1]; this.v = [0, 0, 0]; this.w = [0, 0, 0]; this.q=[0,0,0,1]; this.reloj=0; this.viva = false; this.flota = 0; this.fase = 0; this.apl = 0; this.apln = [0, 0, 1] }
  acel(v, w, wind, t, out) {
    const x = v[0] - wind[0], y = v[1] - wind[1], z = v[2], s = hyp(x, y, z), cd = lerp(.47, .20, clamp((s - 11) / 6, 0, 1)), k = .0769 * cd * s, m = .0060;
    out[0] = -k * x + m * (w[1] * z - w[2] * y); out[1] = -k * y + m * (w[2] * x - w[0] * z); out[2] = -G - k * z + m * (w[0] * y - w[1] * x);
    if (this.flota && s > 7) { const a = this.flota * clamp((s - 7) / 6, 0, 1); out[0] += a * 1.7 * Math.sin(t * 7.3 + this.fase) * Math.sin(t * 3.1 + this.fase * 2); out[2] += a * 2.2 * Math.sin(t * 6.1 + this.fase * 1.7) }
    return out
  }
}
// Un único paso de punto medio para el juego, el tiro inverso y la ayuda.
// La fase del flotante avanza con la pelota, incluso en cámara lenta.
const _a=[0,0,0],_v=[0,0,0],_w=[0,0,0]
function volar(B,p,v,w,wind,t,h){
  B.acel(v,w,wind,t,_a)
  const k=Math.exp(-.057*h)
  for(let i=0;i<3;i++){
    _v[i]=v[i]+.5*h*_a[i]
    _w[i]=w[i]*k
  }
  B.acel(_v,_w,wind,t+h*.5,_a)
  for(let i=0;i<3;i++){
    p[i]+=h*_v[i]
    v[i]+=h*_a[i]
    w[i]*=k*k
  }
}
export function lanzar(B,a,b,T,w=[0,0,0],wind=[0,0]){
  const v=[(b[0]-a[0])/T,(b[1]-a[1])/T,(b[2]-a[2])/T+G*T/2]
  const n=Math.max(32,Math.ceil(T*75)),h=T/n
  for(let i=0;i<8;i++){
    const p=a.slice(),u=v.slice(),g=w.slice()
    for(let j=0;j<n;j++)volar(B,p,u,g,wind,B.reloj+j*h,h)
    let error=0
    for(let j=0;j<3;j++){
      const d=b[j]-p[j]
      v[j]+=d/T*1.08
      error+=d*d
    }
    if(error<.000004)break
  }
  return v
}
function cruce(B,eje,meta,wind,tope){
  const p=B.p.slice(),v=B.v.slice(),w=B.w.slice(),s=eje===2?1:Math.sign(p[1])
  let t=0
  while(t<tope){
    const h=Math.min(1/120,tope-t)
    const q=s*(p[eje]-meta)
    volar(B,p,v,w,wind,B.reloj+t,h)
    const d=s*(p[eje]-meta)
    if(d<=0&&s*v[eje]<0){
      const resto=q>0?h*(-d)/(q-d):0
      for(let i=0;i<3;i++){
        p[i]-=resto*(v[i]-.5*resto*_a[i])
        v[i]-=resto*_a[i]
      }
      if(q>0)p[eje]=meta
      return {t:t+h-resto,p,v,cruzo:true}
    }
    t+=h
    if(eje===1&&p[2]<0)break
  }
  return {t,p,v,cruzo:false}
}
export function predecir(B,z,wind,tope=4){return cruce(B,2,z,wind,tope)}
const arriba=[0,0,1]
const BASE6 = [[0, -6.4], [-3.0, -6.0], [3.0, -6.0], [-2.9, -2.4], [2.9, -2.4], [.6, -1.6]], BASE2 = [[-1.9, -5.0], [1.9, -5.0]];
export class Partido {
  constructor(o = {}) {
    this.o = { sede: 'galpon', nivel: 0, hasta: 15, sets: 1, ayuda: 1, zurdo: false, semilla: 1, lento: true, modo: 'partido', ...o }; this.S = SEDES[this.o.sede]; this.N = NIVEL[this.o.nivel]; this.r = azar(this.o.semilla); this.B = new Pelota(); this.t = 0; this.ts = 1; this.acu = 0; this.ev = []; this.pts = [0, 0]; this.sets = [0, 0]; this.nset = 1; this.saca = this.r() < .5 ? 0 : 1; this.turnoSaque = 0; this.frente = true; this.mem = []; this.est = { remates: 0, puntosRemate: 0, bloqueos: 0, saques: 0, recep: 0, recepBien: 0, defensas: 0, mejor: 0, armados: 0, racha: 0, mejorRacha: 0 };
    this.tejido=new Tejido(this.S.w+.25,this.S.red,this.S.arena?1.45:this.S.viento[0]?.72:0)
    this.anterior=[0,0,0]
    this.alt=this.S.arena?o.alt:null
    const n = this.S.por, bs = n === 2 ? BASE2 : BASE6; this.J = [];
    const loc = n === 2 ? ['vos', 'ibarra'] : ['vos', 'soler', 'ibarra', 'toro', 'paz', 'vera'];
    for (let e = 0; e < 2; e++) for (let i = 0; i < n; i++) { const s = e ? -1 : 1, b = bs[i]; this.J.push({ e, i, id: e ? 'r' + i : loc[i], b, x: b[0] * s, y: b[1] * s, z: 0, vx: 0, vy: 0, tx: b[0] * s, ty: b[1] * s, yaw: e ? 180 : 0, a: 'base', tc: -9, salto: 0, vel: 4.4, can: 0, hab: .85 + .3 * this.r(), hx: 0 }) }
    this.yo = this.J[0]; this.toques = 0; this.lado = 0; this.ult = null; this.cali = [0, 0, 0]; this.acc = null; this.plan = null; this.fase = 'espera'; this.tf = 0; this.fin = false; this.colgado = 0; this.vent = this.N.vent * [1.5, 1.1, .8][2 - this.o.ayuda]; this.duelo = null; this.excita = 0
  }
  e(k, d = {}) { this.ev.push({ k, t: this.t, ...d }) }
  eq(e) { return this.J.filter(j => j.e === e) }
  sg(e) { return e ? 1 : -1 } // signo de y del lado propio
  // -------------------------------------------------- comienzo de punto
  sacar() {
    if (this.fin) return
    this.B.apl=this.B.reloj=0
    this.entrada=null
    this.vuelo=false
    this.fase = 'saque'; this.tf = this.t; this.toques = 0; this.acc = null; this.plan = null; this.cali = [0, 0, 0]; this.ult = null; this.ts = 1; this.J.forEach(j => { j.a = 'base'; j.tc = -9; j.salto = 0; j.z = 0; j.vuelo = null; j.aterriza = -9; j.hx = 0; this.base(j) });
    const n = this.S.por, m = this.saca === 0 && (this.turnoSaque % 2 === 0 || this.o.modo === 'saque'); const q = this.saca === 0 ? (m ? this.yo : this.eq(0)[n === 2 ? 1 : 1 + this.turnoSaque % 3]) : this.eq(1)[this.turnoSaque % n];
    this.sacador = q; q.x = q.tx = this.sg(q.e) * -1.4 * (q.e ? 1 : 1); q.y = q.ty = this.sg(q.e) * (this.S.l + .55); this.B.viva = false; this.B.v = [0, 0, 0]; this.B.w = [0, 0, 0]; this.B.flota = 0;
    if (m) { this.acc = { k: 'saq', est: 'listo', t: Infinity, tipo: 0, x: 0 }; this.e('tuSaque') } else { this.plan = { k: 'saq', j: q, t: this.t + 1.5 }; q.a = 'saq'; q.tc = this.t + 1.5; this.e('silbato') }
    if (this.saca) this.yo.y = this.yo.ty = -5.9
    separar(this,0)
  }
  base(j) { const s = j.e ? -1 : 1, b = j.b; j.tx = b[0] * s; j.ty = b[1] * s }
  saqueVuela(j, obj, v, tipo) {
    const B = this.B, y = this.sg(j.e) * (this.S.l + .35), p0 = [j.x + (j.e ? -.25 : .25), y, tipo === 2 ? 2.95 : 2.35], d = hyp(obj[0] - p0[0], obj[1] - p0[1]); B.p = p0.slice(); B.reloj=0; B.flota = tipo === 0 ? 1 : 0; B.fase = this.r() * 6.28; const s = j.e ? -1 : 1; B.w = tipo === 0 ? [0, 0, 0] : [-s * (tipo === 2 ? 42 : 34), 0, 0];
    let T = d / v; for (let i = 0; i < 14; i++) { B.v = lanzar(B, p0, [obj[0], obj[1], R], T, B.w, this.S.viento); if (this.zEnRed() > this.S.red + .22) break; T *= 1.07 }
    B.viva = true; B.t0 = this.t; this.toque(j, 'saque', v / 18); this.toques = 0; this.lado = 1 - j.e; this.fase = 'juego'; this.decidir()
  }
  zEnRed(){
    const q=cruce(this.B,1,0,this.S.viento,4)
    return q.cruzo?q.p[2]:-1
  }
  terminarToque(){
    if(!this.entrada)return
    const B=this.B,v=B.v
    const dir=normal(v[0]-this.entrada[0],v[1]-this.entrada[1],v[2]-this.entrada[2])
    comprimir(B,dir,B.apl)
    this.entrada=null
  }
  toque(j, k, f = .5, q = 1) { if (j === this.yo && (k === 'remate' || k === 'saque')) this.mia = { k: k, n: 0 }; else if (j.e === 0 || k === 'saque') this.mia = null; else if (this.mia && k !== 'bloqueo') this.mia.n++; this.ult = j; this.e('toque', { j, kind: k, f, q, p: this.B.p.slice() }); this.B.apl = clamp(f, .15, 1)
    if(k==='saque')comprimir(this.B,normal(...this.B.v),this.B.apl)
    else if(k!=='bloqueo')this.entrada=this.B.v.slice()
     this.excita = Math.min(1, this.excita + .06) }
  // -------------------------------------------------- lectura del juego: quién va a la pelota
  decidir() {
    const B = this.B, e = this.lado, S = this.S, n = this.toques; this.plan = null; const al = predecir(B, R, S.viento); this.cae = al.p; const den = this.dentro(al.p);
    // salida clara: la dejan pasar
    const mrg = Math.max(Math.abs(al.p[0]) - S.w, Math.abs(al.p[1]) - S.l);
    if (n === 0 && mrg > .35 && this.ult && this.ult.e !== e) { this.eq(e).forEach(j => { j.a = 'mira' }); if (e === 0) this.acc = null; return }
    if (n === 0) this.recibir(e, al); else if (n === 1) this.armar(e); else this.rematar(e)
  }
  recibir(e, al) {
    const B = this.B, S = this.S, rap = hyp(...B.v), c = predecir(B, .82, S.viento), me = this.yo; let L = this.eq(e).filter(j => j !== (this.S.por === 6 ? this.eq(e)[5] : null)); const lleg = j => hyp(j.x - c.p[0], j.y - c.p[1]);
    L.sort((a, b) => lleg(a) - lleg(b)); let j = L[0]; if (e === 0) { const d = lleg(me), tope = 1.1 + 4.2 * Math.max(0, c.t - .18); if (d < tope && (j === me || this.r() < .62) && !(this.yoBloq)) j = me }
    this.yoBloq = false; const dist = lleg(j), alc = j.vel * Math.max(0, c.t - (e ? this.N.reac : .28)) + .95; j.can += .01;
    if (j === me) { const pl = dist > 2.0 && c.t < .75; const k = pl ? 'pla' : 'rec', q = predecir(B, pl ? .44 : 1.14, S.viento); this.acc = { k, t: this.t + q.t, p: q.p, v: rap, ini: this.t }; const back = k === 'rec' ? .60 : .66; j.tx = q.p[0]; j.ty = q.p[1] - back; j.vel = Math.max(4.6, hyp(j.x - j.tx, j.y - j.ty) / Math.max(.15, q.t - .12)); j.vel = Math.min(j.vel, 7.8); j.a = k; j.tc = this.t + q.t; this.plan = { k, j, t: this.t + q.t, yo: true }; this.e('tuya', { kind: k }) }
    else {
      const skill = (e ? this.N.rec : .84) * j.hab, dif = clamp((rap - 9) / 18, 0, 1) * (this.contacto === 'remate' ? .62 : .42) + clamp(dist / Math.max(alc, .1), 0, 1.6) * .22 + (B.flota ? .08 : 0), pr = dist > alc ? .04 : clamp(skill - dif + .22, .05, .97); const ok = this.r() < pr; const s = this.sg(e); j.tx = c.p[0]; j.ty = c.p[1] + s * .42; j.vel = clamp(dist / Math.max(.2, c.t - .15), 4.2, 6.6); j.a = dist > alc * .8 && c.t < .7 ? 'pla' : 'rec'; j.tc = this.t + c.t; this.plan = { k: 'rec', j, t: this.t + c.t, ok, q: ok ? clamp(pr * (.55 + .5 * this.r()), .2, 1) : 0 }
    }
    this.cubre(e, j)
  }
  cubre(e, sal) { this.eq(e).forEach(j => { if (j !== sal && j.a !== 'blo') { this.base(j); if (!['rec', 'pla'].includes(j.a)) j.a = 'base' } }); this.eq(1 - e).forEach(j => { if (j.a !== 'blo' && j.a !== 'rem') { this.base(j); j.a = 'listo' } }) }
  pase(j, q, ax = 0) { // de la recepción a la zona del armador
    const e = j.e, s = this.sg(e), er = (1 - q) * 2.6, B = this.B, des = [(e ? -.7 : .7) + ax * 2.6 + (this.r() - .5) * er, s * (1.15 + this.r() * er * .9), 2.15]; const T = 1.28 + .35 * this.r() + (1 - q) * .2; des[0] = clamp(des[0], -this.S.w - .6, this.S.w + .6); B.w = [this.r() * 4 - 2, this.r() * 4 - 2, 0]; B.flota = 0; B.v = lanzar(B, B.p, des, T, B.w, this.S.viento); this.toques++; this.cali[this.toques - 1] = q
  }
  armar(e) {
    const B = this.B, S = this.S, L = this.eq(e), me = this.yo, c = predecir(B, 2.12, S.viento), pr = this.ult; let j;
    if (S.por === 2) j = L.find(x => x !== pr); else { j = L[5]; if (j === pr || hyp(j.x - c.p[0], j.y - c.p[1]) > 4.6 * c.t + .8) j = L.filter(x => x !== pr).sort((a, b) => hyp(a.x - c.p[0], a.y - c.p[1]) - hyp(b.x - c.p[0], b.y - c.p[1]))[0]; if (e === 0 && pr !== me && this.r() < .42) j = me; if (e === 0 && this.o.modo === 'armado') j = me }
    const s = this.sg(e); j.tx = c.p[0]; j.ty = c.p[1] + s * (j === me ? .46 : .22); j.vel = clamp(hyp(j.x - j.tx, j.y - j.ty) / Math.max(.2, c.t - .15), 4, 7.5); j.a = 'arm'; j.tc = this.t + c.t;
    if (j === me) { this.acc = { k: 'arm', t: this.t + c.t, p: c.p, ini: this.t }; this.plan = { k: 'arm', j, t: this.t + c.t, yo: true }; this.e('tuya', { kind: 'arm' }); if (S.por === 6) { const T = L[3], I = L[2]; T.a = 'corre'; T.tx = -3.1; T.ty = -3.4; I.a = 'corre'; I.tx = 3.1; I.ty = -3.4 } else { const o = L.find(x => x !== j); o.tx = -1.6; o.ty = -3.2; o.a = 'corre' } }
    else { const q = clamp((e ? .78 + .08 * this.o.nivel : .86) * j.hab * (.6 + .4 * this.cali[0]) + (this.r() - .5) * .2, .3, 1); this.plan = { k: 'arm', j, t: this.t + c.t, q, ok: hyp(j.x - j.tx, j.y - j.ty) < j.vel * c.t + 1.1 }; if (e === 0 && pr !== me) { me.tx = -2.4; me.ty = -3.6 } }
  }
  arma(j, q, h, zona) { // vuela el segundo toque hacia el rematador
    const e = j.e, s = this.sg(e), B = this.B, er = (1 - q) * 1.0, zc = h === this.yo ? 2.80 : 3.02, x = clamp(zona + (this.r() - .5) * er, -this.S.w + .35, this.S.w - .35), y = s * (.78 + this.r() * er * .55), T = this.S.arena ? 1.35 : 1.18 + .16 * this.r(); B.flota=0; B.w = [0, 0, (this.r() - .5) * 5]; B.v = lanzar(B, B.p, [x, y, zc], T, B.w, this.S.viento); this.toques++; this.cali[1] = q; this.h = { j: h, x, y, z: zc, t: this.t + T }; this.rematar(e)
  }
  rematar(e) {
    const s = this.sg(e), me = this.yo, B = this.B; let h = this.h; this.h = null;
    if (!h) { const c = predecir(B, 1.9, this.S.viento), j = this.eq(e).filter(x => x !== this.ult).sort((a, b) => hyp(a.x - c.p[0], a.y - c.p[1]) - hyp(b.x - c.p[0], b.y - c.p[1]))[0]; h = { j, x: c.p[0], y: c.p[1], z: 1.9, t: this.t + c.t, libre: true } }
    const j = h.j, dt = h.t - this.t; j.a = h.libre ? 'arm' : 'rem'; j.tc = h.t; j.tx = h.x - (h.libre ? 0 : this.manoX(j)); j.ty = h.y + s * (j === me ? .74 : .50); j.salto = h.libre ? 0 : (this.S.arena ? .58 : .72); j.vel = clamp(hyp(j.x - j.tx, j.y - j.ty) / Math.max(.2, dt - .12), 3, 8);
    if (j === me) { this.acc = { k: h.libre ? 'lib' : 'rem', t: h.t, p: [h.x, h.y, h.z], ini: this.t }; this.plan = { k: 'rem', j, t: h.t, yo: true, h }; this.e('tuya', { kind: 'rem' }) }
    else this.plan = { k: 'rem', j, t: h.t, h };
    // cobertura y bloqueo rival
    const o = 1 - e, R_ = this.eq(o); if (!h.libre) {
      const N = this.N, lee = this.S.estilo, err = o ? lerp(.85, .18, N.blq) : .35, fr = this.S.por === 2 ? [R_[1]] : [R_[3], R_[4], R_[5]].sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x)).slice(0, 2); const habitual = o && this.mem.length > 3 ? this.mem.slice(-8).reduce((a, m) => a + m[0] - m[2], 0) / Math.min(8, this.mem.length) : 0;
      if (o && this.r() < (lee === 'espera' ? .35 : .12) * (1 - N.blq)) fr.pop();
      fr.forEach((b, i) => { const off = (i ? 1 : -1) * (fr.length > 1 ? .36 : 0) * Math.sign(b.x - h.x || 1); const sesgo = o && lee === 'lee' ? clamp(habitual * .16, -.4, .4) : 0; b.tx = clamp(h.x + (fr.length > 1 ? (b.x < h.x || (i && fr[0].x >= h.x && b === fr[1] && fr[0].x > b.x) ? -.40 : .40) : 0) + (this.r() - .5) * err + sesgo, -4.3, 4.3); b.ty = this.sg(o) * .42; b.a = 'blo'; b.vel = 4.6; const de = this.r() * .12 * (1.4 - N.blq); b.tc = h.t + .07 + de; b.salto = .60; b.hx = 0 });
      if (fr.length > 1 && Math.abs(fr[0].tx - fr[1].tx) < .5) { const m = (fr[0].tx + fr[1].tx) / 2, a = fr[0].x < fr[1].x ? 0 : 1; fr[a].tx = m - .38; fr[1 - a].tx = m + .38 }
      R_.forEach(d => { if (!fr.includes(d)) { d.a = 'listo'; const s2 = this.sg(o); if (this.S.por === 6) { const b = d.b, m = o ? -1 : 1; d.tx = b[0] * m * .95 + clamp(-h.x * .12, -.5, .5); d.ty = b[1] * m * (d.i === 0 ? 1.12 : .98); if (o && this.mem.length > 3) { const u = this.mem.slice(-6); d.tx = lerp(d.tx, u.reduce((a, q) => a + q[0], 0) / u.length, .18 * N.blq) } } else { d.tx = -h.x * .35; d.ty = s2 * 5 } } });
      if (o === 0) { // nos atacan: rol del jugador
        const bl = this.o.modo === 'bloqueo' || (this.S.por === 2 ? this.frente : this.frente && this.r() < .75); if (bl) { const vecino = fr[0]; fr.forEach(b => { if (b !== vecino) { b.salto=0; b.a = 'listo'; this.base(b) } }); if (vecino && vecino !== me) { if (this.S.por === 6) vecino.tx = clamp(h.x + (h.x > 0 ? -.88 : .88), -4, 4); else { vecino.a = 'listo'; this.base(vecino) } } me.tx = clamp(h.x + (this.S.por === 6 ? (h.x > 0 ? .12 : -.12) : 0), -4.2, 4.2); me.ty = -.75; me.vel = 6.2; me.a = 'blo'; me.salto = 0; me.tc = 9e9; this.acc = { k: 'blo', t: h.t + .08, p: [h.x, 0, 2.7], ini: this.t, at: h.j }; this.yoBloq = true; this.e('tuya', { kind: 'blo' }) }
        else if (me.a === 'blo') { me.a = 'listo'; this.base(me) }
      }
    }
  }
  manoX(j) { return (j.e ? -1 : 1) * .22 * (j === this.yo && this.o.zurdo ? -1 : 1) }
  // -------------------------------------------------- acciones del jugador humano
  /** resuelve el toque propio. u: {ok, dt, ax, ay, f, suave, tipo, giro} */
  humano(u) {
    const a = this.acc; if (!a) return; const me = this.yo, B = this.B, S = this.S, v = .17 * this.vent, q = clamp(1 - Math.max(0, Math.abs(u.dt) - v * .35) / (v * 1.9), 0, 1);
    if (a.k === 'saq') { this.acc = null; const ty = u.tipo | 0, f = clamp(u.f, 0, 1), err = (1 - u.q) * 2.2, x = clamp(u.ax, -1, 1) * 4.0 + (this.r() - .5) * err, y = lerp(3.2, 8.6, clamp(.62 + u.ay * .38, 0, 1)) + (f - .8) * 3.2 * (f > .92 ? 1.6 : .55) + (this.r() - .5) * err; me.a = 'saq'; me.tc = this.t; this.saqueVuela(me, [x, y], lerp(11, [17.5, 19.5, 24][ty], f), ty); return }
    if (!u.ok) { this.e('falla', { kind: a.k, dt: u.dt }); this.acc = null; if (this.plan && this.plan.yo) { this.plan = null } return }
    if (a.k === 'rec' || a.k === 'pla' || a.k === 'lib') {
      const imp = a.k === 'pla' ? .72 : 1, dir = 1 - clamp(Math.abs(u.ax) - .25, 0, 1) * .5, brusco = u.brusco || 0, Q = clamp(q * dir * imp * (1 - .55 * brusco), 0, 1); this.est.recep++; if (Q > .7) this.est.recepBien++; if (a.k === 'pla') this.est.defensas++;
      this.toque(me, a.k, clamp(hyp(...B.v) / 20, .2, 1), Q);
      if (a.k === 'lib') { B.w=[0,0,0]; B.flota=0; B.v = lanzar(B, B.p, [u.ax * 3.4, 5.5 + u.ay * 2, R], 1.55, [0, 0, 0], S.viento); this.toques++; this.cruza(); }
      else if (Q < .12) { B.v = [(this.r() - .5) * 9, -3 + this.r() * 6, 3 + this.r() * 4]; this.toques++; this.lado = 0; this.decidir() }
      else { this.pase(me, Q, u.ax * .8); this.decidir() }
      this.e('calidad', { q: Q, kind: a.k }); if (this.acc === a) this.acc = null; return
    }
    if (a.k === 'arm') {
      const Q = clamp(q * (1 - .5 * clamp(u.asim || 0, 0, 1)), 0, 1); this.est.armados++; this.toque(me, 'arm', .25, Q); const L = this.eq(0); let h, z; if (S.por === 2) { h = L[1]; z = clamp(u.ax * 3, -2.8, 2.8) } else if (u.ax < -.22) { h = L[3]; z = -3.05 } else if (u.ax > .22) { h = L[2]; z = 3.05 } else { h = L[1]; z = .4 }
      if (Math.abs(u.ax) > .22 && S.por === 6) z += (Math.abs(u.ax) - .6) * .6 * Math.sign(u.ax); this.acc = null; this.arma(me, Math.max(.2, Q), h, z); this.e('calidad', { q: Q, kind: 'arm', a: h.id }); return
    }
    if (a.k === 'rem') {
      this.acc = null; this.est.remates++; const f = clamp(u.f, .1, 1) * (.55 + .45 * q), su = u.suave; let x = clamp(u.ax, -1, 1) * 4.35 + (this.r() - .5) * (1 - q) * 2.6, y = su ? lerp(1.6, 4.2, clamp(.5 + u.ay * .5, 0, 1)) : lerp(3.6, 8.75, clamp(.55 + u.ay * .45, 0, 1)) + (this.r() - .5) * (1 - q) * 1.8;
      const sp = su ? 6.5 : lerp(12.5, 25, f) * S.vel; this.mem.push([x, y, a.p[0]]); if (this.mem.length > 24) this.mem.shift(); this.toque(me, su ? 'suave' : 'remate', f, q); this.ataca(me, [x, y], sp, su); const cal = (this.cali[0] + this.cali[1]) / 2, tot = Math.round(100 * (.45 * cal + .35 * q + .2 * f)); this.est.mejor = Math.max(this.est.mejor, tot); this.e('calidad', { q, kind: 'rem', f, v: hyp(...this.B.v) * 3.6, tot }); return
    }
  }
  ataca(j, obj, v, suave) {
    const B = this.B, s = j.e ? -1 : 1; B.flota = 0; B.w = suave ? [0, 0, 0] : [-s * 30, 0, 0]; const d = hyp(obj[0] - B.p[0], obj[1] - B.p[1], B.p[2]); let T = d / v;
    if (suave) T = clamp(d / v, .75, 1.1); let ok = false; const lim = this.S.red + R + .015, ay = j === this.yo ? [16, 10, 5][2 - this.o.ayuda] : 12;
    for (let i = 0; i < ay; i++) { B.v = lanzar(B, B.p, [obj[0], obj[1], R], T, B.w, this.S.viento); if (this.zEnRed() > lim + (suave ? .55 : 0)) { ok = true; break } T *= 1.055 } this.toques++; this.cruza()
  }
  cruza() { this.toques = 0; this.lado = this.ult ? 1 - this.ult.e : 1; this.plan = null; this.vuelo = true; this.J.filter(j => j.e === this.lado && j.a !== 'blo').forEach(j => j.a = 'listo') }
  // -------------------------------------------------- toques de la IA
  ejecuta(P) {
    const j = P.j, B = this.B, S = this.S;
    if (P.k === 'saq') { const e = j.e, s = this.sg(1 - e), N = this.N, ty = this.r() < .5 ? 0 : this.r() < .55 ? 1 : 2, me = this.yo; let x = (this.r() - .5) * 7, y = s * (4.2 + this.r() * 4); if (e && (this.r() < .55 || this.dirigido)) { x = me.x + (this.r() - .5) * 2.4; y = me.y + (this.r() - .5) * 2 } if (this.dirigido) { this.dirigido = 0 } else if (this.r() < (e ? N.err : .1) * .7) { x *= 1.7; y *= 1.22 } this.saqueVuela(j, [x, y], (e ? N.vel : .92) * [14.5, 16, 19.5][ty] * (.92 + .16 * this.r()), ty); return }
    if (P.k === 'rec') { if (!P.ok) { if (this.r() < .55) { this.toque(j, 'rec', .6, 0); B.v = [(this.r() - .5) * 12, (this.r() - .5) * 12, 2 + this.r() * 5]; this.toques++; this.plan = null; this.perdida = true } else this.plan = null; return } this.toque(j, j.a === 'pla' ? 'pla' : 'rec', clamp(hyp(...B.v) / 20, .2, 1), P.q); this.pase(j, P.q); this.decidir(); return }
    if (P.k === 'arm') {
      if (!P.ok) { this.plan = null; return } this.toque(j, 'arm', .22, P.q); const L = this.eq(j.e), me = this.yo; let h, z; const s = j.e ? -1 : 1;
      if (S.por === 2) { h = L.find(x => x !== j); z = clamp(h.x + (this.r() - .5), -2.8, 2.8) } else if (j.e === 0 && this.r() < (this.o.modo === 'armado' ? 0 : .72)) { h = me; z = this.r() < .6 ? -2.7 : this.r() < .5 ? 2.6 : .2 } else { const w = this.r(); h = L[w < .45 ? 3 : w < .78 ? 4 : 1]; if (h === j) h = L[2]; z = s * (w < .45 ? -3.0 : w < .78 ? 3.0 : .4) } if (h === me && j === me) h = L[3]; this.arma(j, P.q, h, z); return
    }
    if (P.k === 'rem') {
      const e = j.e, s = this.sg(1 - e), N = this.N, h = P.h; if (h.libre) { B.w=[0,0,0]; B.flota=0; this.toque(j, 'arm', .3, .5); B.v = lanzar(B, B.p, [(this.r() - .5) * 6, s * (4 + 3 * this.r()), R], 1.6, [0, 0, 0], S.viento); this.toques++; this.cruza(); return }
      const D = this.eq(1 - e).filter(d => d.a !== 'blo'), bl = this.eq(1 - e).filter(d => d.a === 'blo'); let mejor = null; for (let i = 0; i < 9; i++) { const c = [(this.r() - .5) * 2 * (S.w - .35), s * (2.4 + this.r() * (S.l - 3))], lib = Math.min(...D.map(d => hyp(d.x - c[0], d.y - c[1])), 6), xr = lerp(B.p[0], c[0], Math.abs(B.p[1]) / (Math.abs(B.p[1]) + Math.abs(c[1]))), tapa = bl.length ? Math.min(...bl.map(b => Math.abs(b.x - xr))) : 2, val = lib + clamp(tapa, 0, .9) * 2.6 + this.r() * (e ? 2.4 - this.o.nivel * .8 : 1.6); if (!mejor || val > mejor.v) mejor = { c, v: val } }
      let [x, y] = mejor.c; const er = e ? N.err : .1; if (this.r() < er * .8) { x *= 1.35; y *= 1.25 } const linea=e===1&&this.o.modo==='bloqueo'&&this.o.nivel===0
      // Práctica de Barrio alterna envíos por la línea y diagonales. El partido
      // conserva la búsqueda de huecos del atacante.
      if(linea)this.envios=(this.envios||0)+1
      if(linea&&this.envios%3!==0){
        const offset=.25*Math.sin(4.19*this.envios)
        x=clamp(this.B.p[0]*1.13+offset,-S.w+.27,S.w-.27);y=-6.64
      }
      const su = this.r() < .10&&!linea; this.toque(j, su ? 'suave' : 'remate', .8, .9); this.ataca(j, su ? [x * .7, s * 2.8] : [x, y], su ? 6 : (e ? N.vel : .95) * (17 + 5 * this.r()) * S.vel * (.7 + .3 * this.cali[1]), su)
    }
  }
  bloquear() { // manos sobre la red: contacto geométrico real
    const B = this.B, e = this.lado; for (const j of this.eq(e)) if (j.a === 'blo' && j.z > .12) {
      const alto = (j === this.yo ? 2.42 : 2.40) + j.z, cx = j.x + (j === this.yo ? j.hx : 0), dx = Math.abs(B.p[0] - cx); // Dos palmas y el radio de la pelota. No conceder el bloqueo si el
      // cuerpo no llegó a la red, aunque coincidan altura y posición lateral.
      const alcance=Math.abs(j.y)<=1.01
      const palma=Math.abs(dx-.145)
      if(alcance&&palma<R+.059&&B.p[2]<alto+.048&&B.p[2]>this.S.red-.1){
        // Palma inclinada hacia el campo atacante. Los dedos desvían hacia
        // arriba o hacia afuera. La velocidad de la mano pesa en el roce.
        const s=this.sg(e),v=B.v,pen=clamp((alto-B.p[2])/.27,0,1)
        const lateral=Math.sign(B.p[0]-cx)*Math.max(0,dx-.145)/(R+.059)
        const punta=1-clamp((alto-B.p[2]+.048)/.16,0,1)
        const n=normal(1.53*lateral**3,-s,1.38*punta**2-.26*pen)
        const vz=j.vuelo?G*(j.vuelo.apice-this.t):0
        const mano=[j.vx*.7,0,vz*.82]
        const f=impacto(B,n,.31+.2*pen,.28,mano)
        if(!f)continue
        this.toque(j,'bloqueo',clamp(f/22,.2,1))
        comprimir(B,n,f/22)
        this.acc=this.plan=null
        this.vuelo=false
        if(s*v[1]<0){
          // Restituir al lado incidente sin saltar un diámetro de pelota.
          B.p[1]=-s*Math.max(.0001,Math.abs(B.p[1]))
          this.lado=1-e
          this.toques=0
          this.reb={e:1-e,j}
          this.bloq=j
          this.postBloqueo(predecir(B,.5,this.S.viento))
        }else{
          this.toques=this.S.bloqueToque?1:0
          this.decidir()
        }
        return true
      }
    } return false
  }
  postBloqueo(c) { // cobertura del bloqueo: a veces la salvan
    const e = this.lado, L = this.eq(e).sort((a, b) => hyp(a.x - c.p[0], a.y - c.p[1]) - hyp(b.x - c.p[0], b.y - c.p[1])); this.ult = this.bloq; if (this.r() < .16 && c.t > .16) { const j = L[0] === this.yo ? L[1] : L[0]; j.a = 'pla'; j.tc = this.t + c.t; j.tx = c.p[0]; j.ty = c.p[1]; this.plan = { k: 'rec', j, t: this.t + c.t, ok: true, q: .45 } } else this.plan = null
  }
  dentro(p) { return Math.abs(p[0]) <= this.S.w + R * .8 && Math.abs(p[1]) <= this.S.l + R * .8 }
  punto(e, por) {
    if (this.fase !== 'juego') return; this.fase = 'punto'; this.tf = this.t; this.pts[e]++; const me = this.yo; let m = null; if (e === 0) { if (por === 'bloqueo' && this.bloq === me) { this.est.bloqueos++; m = 'bloqueo' } else if (this.mia && this.mia.n < 2) { m = this.mia.k; if (m === 'saque') this.est.saques++; else this.est.puntosRemate++ } this.est.racha++; this.est.mejorRacha = Math.max(this.est.mejorRacha, this.est.racha) } else this.est.racha = 0;
    if (this.saca !== e) { this.saca = e; this.turnoSaque++; if (e === 0) this.frente = !this.frente } else this.turnoSaque += 0; this.acc = null; this.plan = null; this.ts = 1; this.excita = e === 0 ? 1 : .55; this.bloq = null; this.e('punto', { e, por, m, limpio: !!this.mia && !this.mia.n }); this.mia = null; this.J.forEach(j => { j.salto = j.z > 0 ? j.salto : 0; j.a = j.e === e ? (this.r() < .75 ? 'fes' : 'base') : 'pena'; j.tc = this.t; if (j !== me && j.e === 0 && e === 0) { j.variante = Math.floor(this.r()*4) } else { j.tx = j.x; j.ty = j.y } });
    if (e===0) reunir(this)
    const [a, b] = this.pts, H = this.o.hasta; if (Math.max(a, b) >= H && Math.abs(a - b) >= 2 && this.o.modo === 'partido') { this.sets[a > b ? 0 : 1]++; const w = Math.ceil(this.o.sets / 2); if (Math.max(...this.sets) >= w) { this.fin = true; this.e('fin', { gana: this.sets[0] > this.sets[1] }) } else { this.e('set', { gana: a > b }); this.pts = [0, 0]; this.nset++ } }
  }
  // -------------------------------------------------- avance
  paso(dtReal) { this.acu += Math.min(dtReal, .1) * this.ts; let n = 0; while (this.acu >= DT && n++ < 60) { this.sub(DT); this.acu -= DT } this.terminarToque(); if (n >= 60) this.acu = 0; this.excita = Math.max(0, this.excita - dtReal * .16) }
  sub(h) {
    this.t += h; const B = this.B, S = this.S;
    this.terminarToque()
    this.tejido.paso(h)
    for (const j of this.J) { // desplazamiento con aceleración limitada
      const dx = j.tx - j.x, dy = j.ty - j.y, d = hyp(dx, dy), air = j.z > .02, vm = Math.min(j.vel, d * 7), ax = d > .01 ? dx / d * vm : 0, ay = d > .01 ? dy / d * vm : 0, k = air ? .24 : 11; j.vx += (ax - j.vx) * Math.min(1, k * h); j.vy += (ay - j.vy) * Math.min(1, k * h); j.x += j.vx * h; j.y += j.vy * h; const lim = j.e ? .34 : -.34; if (j.e ? j.y < lim : j.y > lim) { j.y = lim; j.vy = 0 }
      salto(this,j,G,h)
    }
    separar(this,h)
    if (this.fase === 'saque') { if (this.plan && this.t >= this.plan.t) { const P = this.plan; this.plan = null; this.ejecuta(P) } return }
    if (!B.viva) return
    const y0=B.p[1]
    for(let i=0;i<3;i++)this.anterior[i]=B.p[i]
    girar(B,h)
    volar(B,B.p,B.v,B.w,S.viento,B.reloj,h)
    B.reloj+=h
    B.apl*=Math.exp(-h*34)
    if(this.fase!=='juego'){this.reboteRed();this.suelo(false,h);return}
    const P = this.plan; if (P && !P.yo && this.t >= P.t) { this.plan = null; const j = P.j, z = B.p[2]; if (hyp(j.x - B.p[0], j.y - B.p[1]) < 1.9 || P.k === 'rem') this.ejecuta(P) }
    if (this.acc && this.acc.k !== 'saq' && this.t > this.acc.t + (this.acc.k === 'blo' ? .5 : .16 * this.vent)) { const a = this.acc; this.acc = null; if (a.k !== 'blo') { this.plan = null; this.e('falla', { kind: a.k, dt: 9 }) } }
    this.terminarToque()
    this.reboteRed()
    if ((B.p[1]>0)!==(y0>0)) {
      if (Math.abs(B.p[0]) > S.w + .02 && B.p[2] < S.red + .9) { this.punto(1 - this.ult.e, 'fuera'); return }
      const e = B.p[1] > 0 ? 1 : 0; if (this.lado === e || this.vuelo) { this.lado = e; this.vuelo = false; this.toques = 0; if (!this.bloquear()) this.decidir() } else { this.lado = e; this.toques = 0; this.decidir() }
    }
    this.suelo(true,h)
  }
  reboteRed(){
    const evento=tocarRed(this.B,this.tejido,this.anterior,DT)
    if(!evento)return false
    this.e('red',evento)
    if(this.fase==='juego'){
      // Cancelar el plan de recepción anterior. Reevaluar al cruzar o
      // permitir que el mismo equipo salve un primer o segundo toque.
      this.plan=this.acc=null
      if(!this.vuelo&&this.toques>0&&this.toques<3)this.decidir()
    }
    return true
  }
  suelo(vale,h){
    const B=this.B,S=this.S,p=B.p
    if(!this.alt&&p[2]>R)return
    const altura=this.alt?this.alt(p[0],p[1]):0
    if(p[2]>altura+R)return
    // Interpolar el primer instante de contacto antes de juzgar la línea.
    const q=this.anterior
    const d0=q[2]-R-(this.alt?this.alt(q[0],q[1]):0)
    const u=d0>0?d0/(d0+altura+R-p[2]):1
    const x=lerp(q[0],p[0],u),y=lerp(q[1],p[1],u)
    const z=R+(this.alt?this.alt(x,y):0)
    const n=this.alt?normal(this.alt(x-.04,y)-this.alt(x+.04,y),this.alt(x,y-.04)-this.alt(x,y+.04),.08):arriba
    const rap=hyp(...B.v),f=apoyar(B,S,n,h)
    const resto=(1-u)*h
    p[0]=x+resto*B.v[0]
    p[1]=y+resto*B.v[1]
    p[2]=Math.max(R+(this.alt?this.alt(p[0],p[1]):0),z+resto*B.v[2])
    if(!vale&&f<=.4)return
    const centro=[x,y,z],dentro=this.dentro(centro)
    if(f>.4)this.e('piso',{p:centro,f:rap,normal:f,in:dentro,deriva:B.v.slice()})
    if(vale){
      const e=y>0?1:0
      if(dentro)this.punto(1-e,this.bloq&&this.bloq.e!==e?'bloqueo':'piso')
      else this.punto(1-this.ult.e,'fuera')
    }
  }

}
/** pelotas de práctica: arma la situación pedida */
Partido.prototype.dar = function (k) {
  this.o.modo = k; this.sacar(); const B = this.B, me = this.yo, L = this.eq(0), R_ = this.eq(1);
  if (k === 'saque') { this.saca = 0; this.turnoSaque = 0; this.sacar(); return }
  if (k === 'recepcion') { this.saca = 1; this.turnoSaque++; this.sacar(); this.dirigido = 1; return }
  this.plan = null; this.acc = null; this.J.forEach(j => { this.base(j); j.x = j.tx; j.y = j.ty; j.a = 'base' }); this.fase = 'juego'; this.vuelo=false; B.apl=B.reloj=0; B.viva = true; B.w = [0, 0, 0]; B.v = [0, 0, 0]; B.flota = 0; this.contacto = 'rec';
  if (k === 'remate') { const v = L[L.length - 1]; me.x = -2.4 + this.r() * .6; me.y = -3.9; if (v === me) return; v.x = .6; v.y = -1.1; B.p = [.6, -.95, 2.15]; this.lado = 0; this.toques = 1; this.cali = [.9, .9, 0]; this.ult = v; v.a = 'arm'; v.tc = this.t; this.toque(v, 'arm', .22, .9); this.arma(v, .9, me, this.r() < .7 ? -2.5 : 2.4); return }
  if (k === 'armado') { const s = L[1]; B.p = [s.x, s.y + .4, .95]; this.lado = 0; this.toques = 0; this.toque(s, 'rec', .4, .9); this.pase(s, .92); this.decidir(); return }
  if (k === 'bloqueo') { const v = R_[R_.length - 1]; v.x = -.6; v.y = 1.1; B.p = [-.6, .95, 2.15]; this.lado = 1; this.toques = 1; this.cali = [.9, .9, 0]; this.toque(v, 'arm', .22, .9); v.a = 'arm'; v.tc = this.t; const h = R_.length > 2 ? R_[this.r() < .5 ? 3 : 4] : R_[0]; this.frente = true; this.arma(v, .9, h, (this.r() < .5 ? -1 : 1) * 2.8) }
};
Partido.prototype._toque = Partido.prototype.toque;
Partido.prototype.toque = function (j, k, f, q) { this.contacto = k; if (k !== 'bloqueo') this.bloq = null; return this._toque(j, k, f, q) };
