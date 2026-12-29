// Cuerpos: cinemática inversa por pose (portada del generador de las capturas) y malla con esqueleto.
import * as THREE from 'three';
import {atarZapatillas} from './zapatillas.js'
import {ajustarMedias,ajustarRodilleras} from './indumentaria.js'
import {vestirCara,ribete} from './plantel.js'
import {gnmRetarget} from '../../gnm/gestos.js'
const S3 = Math.sqrt, RAD = Math.PI / 180;
const I = () => [1, 0, 0, 0, 1, 0, 0, 0, 1];
export const mul = (a, b) => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o };
export const mv = (a, v) => [a[0] * v[0] + a[1] * v[1] + a[2] * v[2], a[3] * v[0] + a[4] * v[1] + a[5] * v[2], a[6] * v[0] + a[7] * v[1] + a[8] * v[2]];
const T = a => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], esc = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => S3(dot(a, a)), nz = a => { const l = len(a) || 1e-9; return [a[0] / l, a[1] / l, a[2] / l] };
export const eje = (a, t) => { a = nz(a); const c = Math.cos(t), s = Math.sin(t), k = 1 - c, [x, y, z] = a; return [c + x * x * k, x * y * k - z * s, x * z * k + y * s, y * x * k + z * s, c + y * y * k, y * z * k - x * s, z * x * k - y * s, z * y * k + x * s, c + z * z * k] };
const rotvec = R => { const c = Math.max(-1, Math.min(1, (R[0] + R[4] + R[8] - 1) / 2)), t = Math.acos(c); if (t < 1e-6) return [0, 0, 0]; if (t > Math.PI - 1e-3) { const d = [R[0], R[4], R[8]], i = d.indexOf(Math.max(...d)), a = [0, 1, 2].map(j => (R[j * 3 + i] + (i === j ? 1 : 0)) / 2); return esc(nz(a), t) } const k = t / (2 * Math.sin(t)); return [k * (R[7] - R[5]), k * (R[2] - R[6]), k * (R[3] - R[1])] };
const rv = v => { const t = len(v); return t < 1e-9 ? I() : eje(v, t) };
const slerp = (A, B, k) => mul(A, rv(esc(rotvec(mul(T(A), B)), k)));
const marco = (d, n) => { d = nz(d); n = nz(sub(n, esc(d, dot(n, d)))); const c = cruz(d, n); return [d[0], n[0], c[0], d[1], n[1], c[1], d[2], n[2], c[2]] };
const entre = (a, b) => { a = nz(a); b = nz(b); const c = cruz(a, b), s = len(c); return s < 1e-8 ? I() : eje(c, Math.atan2(s, dot(a, b))) };
const Lc = p => [-p[0], -p[1], p[2]]; // (derecha, frente, arriba) -> malla
const eul = (a, b, c) => mul(mul(eje([0, 0, 1], c * RAD), eje([0, 1, 0], -b * RAD)), eje([1, 0, 0], a * RAD));
const cl = (x, a, b) => x < a ? a : x > b ? b : x;
// ------------------------------------------------- vector de pose
// 0 pelvis3 3 pelvisRot3 6 pechoRot3 9 mira3 | manos 12 y 32: pos3 dedos3 palma3 codo3 curva5 abre1 pulgar2 | pies 52 y 57: pos3 giro punta
export const NP = 62, MI = 12, MD = 32, PI_ = 52, PD = 57;
export function aVector(P, def) {
  const v = def ? def.slice() : new Float32Array(NP), s = (o, a) => a && a.forEach((x, i) => v[o + i] = x); if (!def) v[2] = .965; s(0, P.pelvis); s(3, P.pelvis_rot); s(6, P.chest_rot); s(9, P.look);
  for (const [o, k] of [[MI, 'handL'], [MD, 'handR']]) { const h = P[k]; if (!h) continue; s(o, h.pos); s(o + 3, h.fing); s(o + 6, h.palm); s(o + 9, h.pole || [k === 'handL' ? -.5 : .5, -.7, -.5]); s(o + 12, h.curl || [12, 14, 16, 18, 22]); v[o + 17] = h.spread || 0; s(o + 18, h.thumb || [0, 0]) }
  for (const [o, k] of [[PI_, 'footL'], [PD, 'footR']]) { const h = P[k]; if (h) { s(o, h.pos); v[o + 3] = h.yaw || 0; v[o + 4] = h.pitch || 0 } } return v
}
// Los grupos 5 y 6 son la capellada. El borde que toca el piso es el 7.
// Conservar la envolvente inferior en el plano de flexión de cada botín.
// El pivote de la puntera queda en el metatarso y no en el extremo de goma.
export function perfilSuela(geo,sk) {
  const {aM,position:p}=geo.attributes
  const lados={L:[],R:[]}
  for(let i=0;i<p.count;i++)if(aM.getX(i)===7){
    const s=p.getX(i)>0?'L':'R'
    lados[s].push([p.getY(i)-sk.h[sk.ix['toe2-1.'+s]][1],p.getZ(i)])
  }
  for(const s of 'LR'){
    const puntos=lados[s].sort((a,b)=>a[0]-b[0]||a[1]-b[1]),borde=[]
    for(const p of puntos){
      if(borde.length&&borde.at(-1)[0]===p[0])continue
      while(borde.length>1){
        const a=borde.at(-2),b=borde.at(-1)
        if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0]))break
        borde.pop()
      }
      borde.push(p)
    }
    lados[s]=borde
  }
  return lados
}
export class Esqueleto {
  constructor(HU, meta) {
    this.B = HU.bones; this.par = HU.parent; this.ix = Object.fromEntries(this.B.map((b, i) => [b, i])); this.h = meta.joints; this.k = meta.height / 1.92; this.n = this.B.length; this.sole = meta.sole; this.eye0 = meta.eye; this.Rg = this.B.map(I); this.H = this.h.map(x => x.slice()); this.mat = new Float32Array(this.n * 16); this.loc = this.h.map((x, i) => this.par[i] < 0 ? x : sub(x, this.h[this.par[i]]));
    const h = b => this.h[this.ix[b]]; this.c = {};
    for (const S of 'LR') {
      const sg = S === 'L' ? 1 : -1, ia = h('upperarm01.' + S), ie = h('lowerarm01.' + S), iw = h('wrist.' + S), u0 = sub(ie, ia), f0 = sub(iw, ie); let hg = cruz(nz(u0), nz(f0)); if (len(hg) < .03) hg = cruz(u0, [0, -1, 0]); const fd = nz(sub(h('finger3-1.' + S), iw)), lat = nz(sub(h('finger2-1.' + S), h('finger5-1.' + S))), // El vector de meñique a índice y la dirección de los dedos fijan la
      // palma, incluyendo el cambio de lado. La malla ya tiene media flexión.
      n0 = esc(nz(cruz(fd, lat)), sg);
      const D = {}; for (let k = 1; k < 6; k++) { const dk = nz(sub(h(`finger${k}-2.${S}`), h(`finger${k}-1.${S}`))); D[k] = k === 1 ? nz(add(esc(cruz(dk, n0), .55), esc(cruz(dk, lat), -.2))) : nz(cruz(dk, n0)) }
      const ih = h('upperleg01.' + S), ik = h('lowerleg01.' + S), an = h('foot.' + S), ball = h('toe2-1.' + S); this.c[S] = { sg, u0, f0, l1: len(u0), l2: len(f0), Mu: T(marco(u0, hg)), Mf: T(marco(f0, hg)), Mh: T(marco(fd, n0)), ax: nz(f0), n0, fd, D, tu: sub(ik, ih), tf: sub(an, ik), t1: len(sub(ik, ih)), t2: len(sub(an, ik)), Tu: T(marco(sub(ik, ih), [0, -1, 0])), Tl: T(marco(sub(an, ik), [0, -1, 0])), ank: an[2], piv: [ball[0] - an[0], ball[1] - an[1], 0] }
    }
  }
  // Altura máxima de la pelvis con ambos pies apoyados. Dos personas de
  // la misma estatura pueden tener fémur y tibia de distintos largos.
  alturaDePie(v){
    const pel=eul(v[3],v[4],v[5])
    let altura=Infinity
    for(const s of 'LR'){
      const p=s==='L'?PI_:PD,c=this.c[s],i=this.ix['upperleg01.'+s]
      const o=mv(pel,sub(this.h[i],this.h[this.ix.root]))
      const dx=(v[0]-v[p])*this.k-o[0],dy=(v[1]-v[p+1])*this.k-o[1]
      const z=Math.sqrt(Math.max(0,((c.t1+c.t2)*.992)**2-dx*dx-dy*dy))
      altura=Math.min(altura,(c.ank+z-o[2])/this.k)
    }
    return altura
  }
  /** resuelve la pose (vector) en espacio local. mira: punto local opcional */
  pose(v) {
    const { ix, h, Rg, H, loc, par, k } = this, g = (o, n = 3) => [v[o], v[o + 1], v[o + 2]], L = o => esc(Lc(g(o)), k), D = o => Lc(g(o)); const set = {}; const root = ix.root; const pel = eul(v[3], v[4], v[5]), che = eul(v[6], v[7], v[8]); H[root] = L(0); Rg[root] = pel; this.B.forEach((b, i) => { this._d ??= []; this._d[i] = 0 }); this._d[root] = 1;
    ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'].forEach((n, i) => set[n] = slerp(pel, che, (i + 1) / 5));
    const fk = i => { if (this._d[i]) return; const p = par[i]; fk(p); H[i] = add(H[p], mv(Rg[p], loc[i])); Rg[i] = set[this.B[i]] || Rg[p]; this._d[i] = 1 };
    const sp = ix.spine01; fk(sp); const nk = add(H[sp], mv(che, sub(h[ix.neck01], h[sp]))); const eye = add(nk, mv(che, sub([0, this.eye0[1], this.eye0[2]], h[ix.neck01]))); const d = nz(sub(L(9), eye)); let hd = mul(marco(d, [0, 0, 1]), T(marco([0, -1, 0], [0, 0, 1])));
    // límite del cuello
    const rel = rotvec(mul(T(che), hd)), a = len(rel); if (a > 1.25) hd = mul(che, rv(esc(rel, 1.25 / a))); set.neck01 = slerp(che, hd, .3); set.neck03 = slerp(che, hd, .68); set.head = hd;
    for (const S of 'LR') {
      const c = this.c[S], sg = c.sg, o = S === 'L' ? MI : MD, ia = ix['upperarm01.' + S], shp = add(H[sp], mv(che, sub(h[ia], h[sp]))), tg = L(o), dl = mv(T(che), nz(sub(tg, shp))), up = cl((dl[2] + .35) / 1.35, 0, 1), fw = cl(-dl[1], 0, 1), al = c.l1 + c.l2, re = cl(len(sub(tg, shp)) / al, 0, 1); const clv = mul(mul(che, eje([0, 1, 0], -sg * up * 34 * RAD)), eje([0, 0, 1], -sg * fw * (1 - up) * 22 * RAD * re)); const Rc = slerp(che, clv, .75); set['clavicle.' + S] = Rc; set['shoulder01.' + S] = clv; const ic = ix['clavicle.' + S], is = ix['shoulder01.' + S], pc = add(H[sp], mv(che, sub(h[ic], h[sp]))), ps = add(pc, mv(Rc, sub(h[is], h[ic]))), sh = add(ps, mv(clv, sub(h[ia], h[is]))); const dd = sub(tg, sh), di = Math.max(.12, Math.min(len(dd), al * .9985)), Dn = nz(dd); let po = D(o + 9); po = nz(sub(po, esc(Dn, dot(po, Dn)))); const ca = (c.l1 * c.l1 + di * di - c.l2 * c.l2) / (2 * c.l1 * di), sa = S3(Math.max(0, 1 - ca * ca)), el = add(add(sh, esc(Dn, c.l1 * ca)), esc(po, c.l1 * sa)), wr = add(sh, esc(Dn, di)); let hg = cruz(sub(el, sh), sub(wr, el)); if (len(hg) < 1e-4) hg = cruz(Dn, esc(po, -1));
      const Ru = mul(marco(sub(el, sh), hg), c.Mu), Rf = mul(marco(sub(wr, el), hg), c.Mf), Rs = mul(entre(mv(clv, c.u0), sub(el, sh)), clv); set['upperarm01.' + S] = slerp(Rs, Ru, .5); set['upperarm02.' + S] = Ru; const Rh = mul(marco(D(o + 3), D(o + 6)), c.Mh); const q = mul(T(Rf), Rh), w = S3(Math.max(0, 1 + q[0] + q[4] + q[8])) / 2, m = 4 * Math.max(w, 1e-6), vv = [(q[7] - q[5]) / m, (q[2] - q[6]) / m, (q[3] - q[1]) / m]; let tw = 2 * Math.atan2(dot(vv, c.ax), w); tw = ((tw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; set['lowerarm01.' + S] = mul(Rf, eje(c.ax, tw * .3)); set['lowerarm02.' + S] = mul(Rf, eje(c.ax, tw * .75)); set['wrist.' + S] = Rh;
      for (let f = 1; f < 6; f++) { const cu = cl(v[o + 11 + f] - (f===1?6:9),-10,f===1?31:70); let R = f === 1 ? mul(mul(Rh, eje(c.n0, sg * v[o + 18] * RAD)), eje(c.fd, sg * v[o + 19] * RAD)) : mul(Rh, eje(c.n0, -sg * v[o + 17] * (f - 3.4) * RAD)); [1, 1.15, .7].forEach((e, j) => { R = mul(R, eje(c.D[f], cu * e * RAD)); set[`finger${f}-${j + 1}.${S}`] = R }) }
      // pierna
      const p = S === 'L' ? PI_ : PD, ih = ix['upperleg01.' + S], hp = add(H[root], mv(pel, sub(h[ih], h[root]))), yw = -v[p + 3] * sg * RAD, Ry = eje([0, 0, 1], yw), Rt = mul(Ry, eje([1, 0, 0], v[p + 4] * RAD)); let an = add(add(L(p), mv(Ry, c.piv)), mv(Rt, [-c.piv[0], -c.piv[1], c.ank]));
      const perfil=this.perfil?.[S]
      if(perfil?.length&&v[p+2]<.085){
        const sen=Rt[7],cos=Rt[8]
        let bajo=Infinity
        for(let i=0;i<perfil.length;i++)bajo=Math.min(bajo,perfil[i][0]*sen+perfil[i][1]*cos)
        // Liberar la corrección al recoger la pierna durante el vuelo.
        an[2]-=(bajo+this.sole)*cl(1-v[p+2]/.085,0,1)
      }
      const ld = sub(an, hp), ll = Math.min(len(ld), (c.t1 + c.t2) * .998), ln = nz(ld); let kp = mv(Ry, [sg * .08, -1, 0]); if (v[3] > 60) kp = [sg * .5, -.1, -.6]; kp = nz(sub(kp, esc(ln, dot(kp, ln)))); const c2 = (c.t1 * c.t1 + ll * ll - c.t2 * c.t2) / (2 * c.t1 * ll), s2 = S3(Math.max(0, 1 - c2 * c2)), kn = add(add(hp, esc(ln, c.t1 * c2)), esc(kp, c.t1 * s2)); an = add(hp, esc(ln, ll)); const Tu = mul(marco(sub(kn, hp), kp), c.Tu), Tl = mul(marco(sub(an, kn), kp), c.Tl), Tw = mul(entre(mv(pel, c.tu), sub(kn, hp)), pel); set['upperleg01.' + S] = slerp(Tw, Tu, .6); set['upperleg02.' + S] = Tu; set['lowerleg01.' + S] = Tl; set['foot.' + S] = Rt
    }
    for (let i = 0; i < this.n; i++) fk(i);
    const M = this.mat; for (let i = 0; i < this.n; i++) { const R = Rg[i], t = sub(H[i], mv(R, h[i])), o = i * 16; M[o] = R[0]; M[o + 1] = R[3]; M[o + 2] = R[6]; M[o + 3] = 0; M[o + 4] = R[1]; M[o + 5] = R[4]; M[o + 6] = R[7]; M[o + 7] = 0; M[o + 8] = R[2]; M[o + 9] = R[5]; M[o + 10] = R[8]; M[o + 11] = 0; M[o + 12] = t[0]; M[o + 13] = t[1]; M[o + 14] = t[2] + this.sole; M[o + 15] = 1 }
    this.ojo = add(H[ix.head], mv(Rg[ix.head], sub(this.eye0, h[ix.head]))); this.ojo[2] += this.sole; return this
  }
  hueso(n) { const p = this.H[this.ix[n]]; return [p[0], p[1], p[2] + this.sole] }
}
// ------------------------------------------------- mallas
import {luzDinamica} from './luces.js'
const RUIDO = /*glsl*/`
uniform vec4 uTela; uniform sampler2D tDet; uniform vec4 pal[16]; uniform sampler2D tCam; uniform sampler2D tOjo; uniform float uSudor; uniform vec3 uPelo; uniform float uGolpe; uniform vec3 uGolpeP;
varying vec3 vMa; varying vec3 vRe; varying vec2 vU2; float gH; float gR;
vec4 det(vec3 p,vec3 n,float k){ vec3 w=abs(n);w/=(w.x+w.y+w.z); return texture2D(tDet,p.yz*k)*w.x+texture2D(tDet,p.xz*k)*w.y+texture2D(tDet,p.xy*k)*w.z; }`;
export function materialCuerpo(comun, u, pov=false) {
  const m = new THREE.MeshStandardMaterial({ roughness: .6, metalness: 0, color: 0xffffff, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, comun, u); s.vertexShader = 'uniform vec4 uTela; uniform float uAltura; attribute vec3 aM; varying vec3 vMa; varying vec3 vRe; varying vec2 vU2;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMa=aM; vRe=position; vU2=aUv;').replace('#include <common>', '#include <common>\nattribute vec2 aUv;');
    // El borde inferior queda libre. La costura del hombro sigue al hueso.
    s.vertexShader=s.vertexShader.replace('vU2=aUv;',`
      vU2=aUv;
      if(aM.x==1.){
        float alto=position.z/uAltura;
        float libre=1.-smoothstep(.48,.68,alto);
        float pliegue=sin(40.*position.x+17.*position.y+uTela.w*2.+position.z*13.);
        float soplo=max(0.,dot(normal.xy,uTela.xy));
        float fuelle=(.003+.003*pliegue)*(.4+length(uTela.xyz));
        transformed+=normal*libre*(fuelle+.012*soplo);
        transformed.z+=libre*(uTela.z*.013+.002*pliegue);
      }`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + RUIDO).replace('#include <color_fragment>', `
int id=int(vMa.x+.5); vec4 P=pal[id]; vec3 cc=P.rgb; gR=P.a; vec3 gn=normalize(cross(dFdx(vRe),dFdy(vRe))); vec4 d1=det(vRe,gn,7.); vec4 d2=det(vRe,gn,26.); gH=0.;
if(id==0){ cc*=mix(vec3(.80,.72,.70),vec3(1.12,1.12,1.10),smoothstep(.3,.7,d1.r)); float red=clamp(vMa.y+uGolpe*(1.-smoothstep(.02,.11,distance(vRe,uGolpeP))),0.,1.); cc=mix(cc,P.rgb*vec3(1.02,.52,.46),red); cc=mix(cc,P.rgb*vec3(.86,.42,.42),vU2.y); float pz=smoothstep(.2,.75,vU2.x); cc=mix(cc,uPelo*.7,pz*.92); gR=mix(.56,.36,uSudor)+(d1.g-.5)*.22; gH=(d2.b-.5)*.00012+(d1.b-.5)*.00025+(d1.r-.5)*.00092; }
else if(id==1){
  cc=texture2D(tCam,vU2).rgb;
  vec2 q=vRe.xz*900.;
  float side=smoothstep(.09,.21,abs(vRe.x));
  float pull=sin(58.*vRe.z+17.*abs(vRe.x)+8.*vRe.y+cos(29.*vRe.x));
  float ondula=uTela.x*sign(vRe.x)+uTela.y*sign(vRe.y)+.65*uTela.z;
  float fold=sin(vRe.z*108.+32.*vRe.x+2.43*pull+2.1*ondula);
  float tuck=pow(.5+.5*fold,4.)*(.11+.89*side);
  float shade=smoothstep(.07,.19,abs(vRe.y))*.06;
  float fabric=sin(q.x+q.y)*sin(q.x-q.y)*(1.-smoothstep(.8,3.2,length(fwidth(q))));
  gH=fabric*.00012+(d1.r-.5)*.0038+.0031*tuck;
  cc*=(.9+.16*d1.g+.054*pull-.19*tuck+shade);
  gR=.69+.14*d2.g;
}
else if(id==11){
  float strip=sin(1652.*(vRe.x-vRe.y+.51*vRe.z));
  gH=.00034*strip+.00039*(d2.g-.5);
  cc*=.93+.07*strip+.16*(d1.r-.5);
}
else if(id==15){
  float u=vU2.x*6.2831853,v=vU2.y;
  float seam=1.-smoothstep(.0,.045,abs(v-.63));
  float edge=1.-smoothstep(.04,.11,abs(v-.44));
  float rib=sin(139.*u);
  cc=mix(cc,vec3(.83,.78,.65),.75*edge);
  cc*=.87+.11*rib-.23*seam+.14*d1.r;
  gH=.00051*rib-.001*seam;
}
else if(id==8){ cc=texture2D(tOjo,vU2).rgb; gR=.12; }
else if(id==4){
  float a=vU2.y+.003*sin(26.*vU2.x);
  float cuff=smoothstep(.81,.84,a);
  float freq=1190.*vRe.x+620.*vRe.y;
  float rib=cos(freq)*(1.-smoothstep(.8,3.7,fwidth(freq)));
  float line=smoothstep(.006,.012,abs(a-.835));
  float fold=sin(63.*a+5.*sin(42.*vRe.y+3.*vRe.x));
  cc*=mix(.58,1.,smoothstep(.35,.67,a))*(.85+.088*line+.066*fold*(1.-cuff)+.105*cuff*rib+.18*(d1.b-.5));
  gH=.00029*rib+.00084*line+.0011*fold*(1.-cuff);
}
else if(id==3){
  float t=vU2.y;
  vec2 d=(vU2-vec2(.5,.49))*vec2(2.53,3.21);
  float front=smoothstep(.13,.57,vMa.y);
  float edge=min(t,1.-t);
  float cup=pow(pow(abs(d.x),2.8)+pow(abs(d.y),2.8),.357);
  float cushion=front*(1.-smoothstep(.91,1.,cup));
  float seam=max(1.-smoothstep(.012,.032,abs(edge-.126)),
     front*(1.-smoothstep(.016,.049,abs(cup-.96))));
  float gusset=front*cushion*abs(d.x)*(1.-smoothstep(.016,.064,abs(abs(d.y)-.326-.221*d.x*d.x)));
  float band=1.-smoothstep(.075,.09,edge);
  float freq=1300.*vRe.x+700.*vRe.y;
  float rib=sin(freq)*(1.-smoothstep(.6,3.,fwidth(freq)));
  float fold=sin(t*89.+3.6*cos(vRe.x*37.))*(1.-front);
  cc*=vec3(1.21,1.33,1.56)*(1.+.26*cushion+.29*band-.52*seam-.66*gusset+
      .23*(d2.b-.5)+.34*d1.g+.17*band*rib+.12*fold);
  cc+=vec3(.038,.042,.045)*front*cushion*d2.g*smoothstep(.24,.84,d1.b);
  gR=.79-.15*cushion+.13*seam;
  gH=.0026*cushion-.0019*seam-.0027*gusset+.00024*rib+.0013*fold+.0004*d2.g;
}
else if(id==5||id==6||id==7||id==14){
  float y=(vU2.y-.37)/.31, x=abs((vU2.x-.5)*.20), z=vRe.z;
  float h=clamp(.081-.034*y,.032,.094);
  float aa=clamp(fwidth(z),.0005,.006);
  vec3 base=pal[5].rgb;
  vec3 detalle=pal[6].rgb;
  float dust=mix(.78,1.,smoothstep(-.024,.047,z+.026*(d1.b-.5)));
  float s=.088-.18*x-.038*y;
  if(id==7){
    float ent=.35+.65*smoothstep(-.017,-.014,z);
    float rim=smoothstep(.001,.0027,abs(z+.005+.003*sin(y*2.6)));
    float tooth=sin(196.*y);
    cc=mix(P.rgb,detalle*.54,.16*(1.-rim))*ent*(.69+.24*rim+.12*d1.g+.035*tooth);
    gH=.0004*tooth+.00113*rim+.0013*d1.g;
    gR=.72;
  }else if(id==14&&vMa.y>.5){
    cc=vec3(.845,.802,.722)*(.84+.28*d2.g);
    gH=.0003*d2.b;gR=.69;
  }else{
    float slit=1.-smoothstep(.014,.022+aa,x);
    float zone=smoothstep(-.09,.03,y)*(1.-smoothstep(.98,1.12,y));
    float tongue=slit*zone*smoothstep(s-.018,s-.008,z);
    float heel=1.-smoothstep(-.77,-.73,y-.34*z);
    float toe=smoothstep(1.605,1.644,y+z*1.52);
    float wing=smoothstep(.26,.36,y+.39*sin(44.*z))*(1.-smoothstep(.66,.74,y+.39*sin(44.*z)));
    float lateral=smoothstep(.025,.035,x)*(1.-smoothstep(.002,.006,z-h+.013));
    float lining=1.-smoothstep(.029,.036,length(vec2(x,(y+.331)*.079)));
    float top=smoothstep(.057,.078,z);
    float panel=max(heel,toe)+.87*lateral*wing;
    vec2 grid=vec2(x*169.+y*4.4,y*16.-z*120.);
    float dots=1.-smoothstep(.112,.245,length(fract(grid)-.5));
    float holes=dots*(1.-smoothstep(.64,1.,fwidth(grid.y)))*(1.-min(1.,panel));
    vec2 eye=vec2(x-.017,(fract(y*5.+.5)-.5)*.018);
    float eyelet=(1.-smoothstep(.002,.0036+aa,length(eye)))*zone*smoothstep(s-.015,s-.003,z);
    float stitchline=min(abs(y+.694-.34*z),abs(y-1.56+z*1.52));
    float stitch=(1.-smoothstep(.009,.025,stitchline))*smoothstep(.1,.4,fract((z+.65*x)*171.));
    cc=mix(base,detalle,clamp(panel,0.,1.))*(.89+.17*d2.b-.38*holes-.46*tongue);
    cc*=1.-.59*eyelet-.46*stitch;
    cc=mix(cc,vec3(.043,.038,.034),top*lining*.96);
    gH=.0017*panel-.0014*eyelet-.00084*stitch-.00064*holes+.00039*d1.r;
    gR=.57+.184*holes-.12*panel;
  }
  cc*=dust;
}
else if(id==2||id==12||id==13){ gH=(d2.a-.5)*.0016+(d1.r-.5)*.003; cc*=.88+.24*d1.g; }
else { gH=(d2.a-.5)*.0009; cc*=.93+.14*d1.g; }
diffuseColor.rgb=cc;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <normal_fragment_maps>', `
{ vec3 vp=-vViewPosition; vec3 sx=dFdx(vp),sy=dFdy(vp); vec3 r1=cross(sy,normal),r2=cross(normal,sx); float dt=dot(sx,r1); vec2 dh=vec2(dFdx(gH),dFdy(gH)); vec3 g=sign(dt)*(dh.x*r1+dh.y*r2); normal=normalize(abs(dt)*normal-g); }`).replace('#include <aomap_fragment>', `
float oc=mix(.35,1.,vMa.z); reflectedLight.indirectDiffuse*=oc; reflectedLight.indirectSpecular*=oc*oc;
if(id==0)reflectedLight.directDiffuse*=vec3(.91,.89,.89);`)
    luzDinamica(s,'jugador')
    // En un antebrazo a 30 cm se distinguen las 17 bandas del PCF discreto.
    // Interpolar la cobertura entre texeles sólo en la malla de primera persona.
    if(pov)s.fragmentShader=s.fragmentShader.replace('#include <shadowmap_pars_fragment>',`
#if defined(SHADOWMAP_TYPE_PCF)
  #undef SHADOWMAP_TYPE_PCF
  #define SHADOWMAP_TYPE_PCF_SOFT
#endif
#include <shadowmap_pars_fragment>`)
  }; m.customProgramCacheKey = () => pov?'cuerpo-pov':'cuerpo2'; return m
}
export function materialPelo(comun, u) {
  const m = new THREE.MeshStandardMaterial({ roughness: .42, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, comun, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aL; varying vec2 vL; varying vec3 vRe; uniform vec3 uCola;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=aL; vRe=position; transformed+=uCola*aL.y*aL.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vL; varying vec3 vRe; uniform vec3 uPelo; uniform vec3 uCab; uniform float uRiz; float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}`).replace('#include <color_fragment>', `
vec3 dr=normalize(vRe-uCab); vec2 an=vec2(atan(dr.x,-dr.y),asin(dr.z)); float hh; if(uRiz>.5){ vec2 c=an*13.; c+=vec2(sin(c.y*2.3),cos(c.x*2.1))*.6; hh=.5+.5*sin(c.x*2.6)*cos(c.y*2.9); hh=mix(hh,h2(floor(an*70.)),.45);} else { hh=h2(floor(an*vec2(95.,120.))); }
if(vL.x>.02&&hh<vL.x*.98) discard; float ray=h2(vec2(floor(an.x*160.),3.)); diffuseColor.rgb=uPelo*mix(.45,1.25,vL.x)*(.7+.6*ray)*(vL.y>0.?.75+.5*h2(vec2(floor(vRe.x*900.),1.)):1.);`)
  }; m.customProgramCacheKey = () => 'pelo2'; return m
}
export function geoCuerpo(d) {
  const { meta, b } = d, g = new THREE.BufferGeometry(), n = meta.verts, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = meta.lo[i % 3] + b.p[i] / 65535 * (meta.hi[i % 3] - meta.lo[i % 3]);
  const m = new Float32Array(n * 3); for (let i = 0; i < n; i++) { m[i * 3] = b.m[i * 3]; m[i * 3 + 1] = b.m[i * 3 + 1] / 255; m[i * 3 + 2] = b.m[i * 3 + 2] / 255 } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(b.n, 3, true)); g.setAttribute('aUv', new THREE.BufferAttribute(b.t, 2, true)); g.setAttribute('aM', new THREE.BufferAttribute(m, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(b.j, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(b.w, 4, true)); g.setIndex(new THREE.BufferAttribute(b.i, 1)); return g
}
export function geoPelo(d) {
  const { meta, b } = d, H = meta.hair; if (!H) return null; const g = new THREE.BufferGeometry(), n = b.hp.length / 3, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = H.lo[i % 3] + b.hp[i] / 65535 * (H.hi[i % 3] - H.lo[i % 3]); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(b.hn, 3, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(b.hj, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(b.hw, 4, true)); g.setAttribute('aL', new THREE.BufferAttribute(b.hl, 2, true)); g.setIndex(new THREE.BufferAttribute(b.hi, 1)); return g
}
import {limites} from './visibilidad.js'
export class Cuerpo {
  constructor(d, HU, comun, o, pov=false) { // o: {piel, camiseta(textura), short, zapa, zapa2, rod, pelo, vincha}
    this.sk = new Esqueleto(HU, d.meta); this.d = d; this.g = new THREE.Group(); const P = Array.from({ length: 16 }, () => new THREE.Vector4(.5, .5, .5, .6)), c = (i, r, a) => P[i].set(r[0], r[1], r[2], a);
    c(0, o.piel, .45); c(2, o.short, .72); c(3, o.rod || [.02, .02, .022], .85); c(4, [.80, .78, .74], .9); c(5, o.zapa || [.80, .78, .72], .5); c(6, o.zapa2 || [.35, .01, .03], .4); c(7, [.72, .68, .6], .55); c(9, [.72, .66, .56], .25); c(10, o.pelo.map(x => x * .7), .6); c(11, [.86, .84, .78], .8); c(12, [.30, .012, .025], .95); c(13, o.vincha || [.27, .01, .022], .8); c(14, [.9, .88, .84], .7);
    this.tela=new THREE.Vector3()
    this.u = { uAltura:{value:d.meta.height}, uTela:{value:new THREE.Vector4(0,0,0,0)},pal: { value: P }, tCam: { value: o.camiseta }, uSudor: { value: .3 }, uPelo: { value: new THREE.Vector3(...o.pelo) }, uGolpe: { value: 0 }, uGolpeP: { value: new THREE.Vector3() }, uCola: { value: new THREE.Vector3() }, uCab: { value: new THREE.Vector3(0, d.meta.eye[1] + .1, d.meta.eye[2] + .03) }, uRiz: { value: d.meta.hair?.style === 'rulos' ? 1 : 0 } };
    const bones = HU.bones.map(() => new THREE.Bone()); this.esq = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())); this.esq.boneMatrices = new Float32Array(this.sk.n * 16); this.esq.computeBoneTexture(); this.esq.update = () => { }; const mk = (g, m) => { const s = new THREE.SkinnedMesh(g, m); s.bindMode = 'detached'; s.bind(this.esq, new THREE.Matrix4()); s.frustumCulled = false; s.castShadow = true; s.receiveShadow = true; this.g.add(s); return s };
    if(!d.geo){
      d.geo=geoCuerpo(d)
      ajustarMedias(d.geo,this.sk)
      ajustarRodilleras(d.geo,this.sk)
      atarZapatillas(d.geo,this.sk)
    }
    this.sk.perfil=d.perfil??=perfilSuela(d.geo,this.sk)
    if(!pov){
      const scale=d.meta.height/1.92
      gnmRetarget(d.geo,d.meta.eye,[scale,scale],[['focus',.7],['breath',.48]],
        {zUp:true,skin:i=>d.geo.attributes.aM.getX(i)===0})
    }
    this.malla = mk(d.geo, materialCuerpo(comun, this.u, pov));
    d.gp ??= geoPelo(d); if (d.gp) { this.pelo = mk(d.gp, materialPelo(comun, this.u)); this.pelo.castShadow = false }
    if(!pov&&o.detalle){
      this.cara=vestirCara(this,o)
      c(15,new THREE.Color(o.borde).toArray(),.74)
      d.ribete??=ribete(this)
      this.cuello=mk(d.ribete,this.malla.material)
    }
    if(!pov)this.actualizarLimites=limites(this)
    this.v = new Float32Array(NP); this.cola = [0, 0, 0]; this.fase = Math.random() * 6; this.yaw = 0
  }
  moverTela(dt,vx,vy,vz,t){
    const u=this.u.uTela.value,a=this.tela
    const pasos=Math.max(1,Math.ceil(dt*120)),h=dt/pasos
    // Resortes amortiguados en el marco local del torso. Se guarda sólo
    // la respuesta que utiliza el material, sin avanzar durante un replay.
    const x=Math.tanh(vx*.28),y=Math.tanh(vy*.28),z=-Math.tanh(vz*.35)
    for(let i=0;i<pasos;i++){
      a.x+=h*(276*(x-u.x)-19*a.x)
      a.y+=h*(276*(y-u.y)-19*a.y)
      a.z+=h*(343*(z-u.z)-21*a.z)
      u.x+=a.x*h;u.y+=a.y*h;u.z+=a.z*h
    }
    u.w=t+this.j.i*1.47
  }
  aplicar(time=0,accion=this.j?.a) {
    this.cara?.posar(time,accion)
    const face=this.malla.morphTargetInfluences
    if(face&&!this.cara){
      face[0]=Math.min(1,.45+.35*this.u.uSudor.value+Math.abs(this.v[2])*.5)
      face[1]=(.23+.55*this.u.uSudor.value)*(.6+.4*Math.sin(time*2.2+this.fase))
    }
    this.sk.pose(this.v); this.actualizarLimites?.(); this.esq.boneMatrices.set(this.sk.mat); this.esq.boneTexture.needsUpdate = true }
  poner(x, y, z, yaw) { this.g.position.set(x, y, z); this.g.rotation.z = Math.PI + yaw; this.yaw = yaw }
  mundo(p) { const a = Math.PI + this.yaw, c = Math.cos(a), s = Math.sin(a), g = this.g.position; return [g.x + p[0] * c - p[1] * s, g.y + p[0] * s + p[1] * c, g.z + p[2]] }
}
