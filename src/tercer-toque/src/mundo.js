// Sedes, pelota, red, público, efectos y render.
import * as THREE from 'three';
import { SEDES, R as RB, clamp, lerp, azar } from './logica.js';
const V3 = THREE.Vector3;
export const COL = { gr: [.27, .010, .022], pet: [.012, .095, .105], cr: [.80, .70, .52] };
const tri = (P, uv) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g };
const LMG = `vec3 lmv(sampler2D t,vec2 u,float s){ vec3 q=texture2D(t,u).rgb; return q*q*s; }`;
export function materialPared(tx, lm, sc) { // paredes con textura en espacio de mundo y luz horneada
  const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tLad: { value: tx.ladrillo }, tYes: { value: tx.yeso }, tCha: { value: tx.chapa }, tCon: { value: tx.concreto }, tLm: { value: lm }, uS: { value: sc } }); s.vertexShader = 'attribute float aC; attribute vec2 aL; varying float vC; varying vec2 vL; varying vec3 vW; varying vec3 vN2;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvC=aC; vL=aL; vW=position; vN2=normal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tLad,tYes,tCha,tCon,tLm; uniform float uS; varying float vC; varying vec2 vL; varying vec3 vW; varying vec3 vN2;' + LMG + `vec3 tp(sampler2D t,float k){ vec3 a=abs(vN2); vec2 u=a.x>a.y&&a.x>a.z?vW.yz:a.y>a.z?vW.xz:vW.xy; return texture2D(t,u*k).rgb; }`).replace('#include <map_fragment>', `
int c=int(vC+.5); vec3 al; if(c==1) al=tp(tLad,1./2.4)*vec3(1.12,.97,.86); else if(c==2) al=tp(tYes,1./3.)*vec3(.055,.25,.26); else if(c==4) al=tp(tCha,1./2.2)*vec3(.42,.39,.36); else al=tp(tCon,1./3.)*vec3(.6,.58,.56); diffuseColor.rgb=al*(lmv(tLm,vL,uS)+vec3(.030,.026,.024));`)
  }; m.customProgramCacheKey = () => 'pared'; return m
}
export function materialChico(tx, sc) {
  const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); m.onBeforeCompile = s => { Object.assign(s.uniforms, { tTab: { value: tx.tabla }, uS: { value: sc } }); s.vertexShader = 'attribute float aK; attribute vec3 aCo; varying float vK; varying vec3 vCo; varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=aK; vCo=aCo; vW=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tTab; uniform float uS; varying float vK; varying vec3 vCo; varying vec3 vW;').replace('#include <map_fragment>', `vec3 q=vCo*vCo*uS; if(vK>2.5&&vK<3.5) q*=texture2D(tTab,vec2(vW.x*2.2+vW.z*3.,vW.y*.42)).rgb*vec3(.9,.72,.55); diffuseColor.rgb=q;`) }; m.customProgramCacheKey = () => 'chico'; return m
}
/** piso: líneas analíticas, parquet, luz horneada, sombras dinámicas y reflejo */
export function materialPiso(tx, o) {
  const m = new THREE.MeshStandardMaterial({ roughness: .5, metalness: 0 }); const u = { tPar: { value: tx.parquet }, tLm: { value: o.lm }, uS: { value: o.sc }, tRef: { value: null }, uRefM: { value: new THREE.Matrix4() }, uRefOn: { value: 0 }, uFr: { value: new THREE.Vector4(...o.fr) }, uCan: { value: new THREE.Vector2(o.w, o.l) }, cIn: { value: new V3(...o.cin) }, cOut: { value: new V3(...o.cout) }, uMad: { value: o.madera ? 1 : 0 }, uSolSuma: { value: o.sol ? 1 : 0 }, uBr: { value: o.brillo }, uCont: { value: Array.from({ length: 28 }, () => new THREE.Vector4(0, 0, 0, 0)) }, tEnv0: { value: null } }; m.userData.u = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = 'varying vec3 vW; varying vec4 vRf; uniform mat4 uRefM;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position; vRf=uRefM*vec4(position,1.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D tPar,tLm,tRef; uniform float uS,uRefOn,uMad,uSolSuma,uBr; uniform vec4 uFr; uniform vec2 uCan; uniform vec3 cIn,cOut; uniform vec4 uCont[28]; varying vec3 vW; varying vec4 vRf; float gRo;` + LMG + `
float hn(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5453);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hn(i),hn(i+vec2(1,0)),f.x),mix(hn(i+vec2(0,1)),hn(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){return vn(p)*.5+vn(p*2.1)*.25+vn(p*4.3)*.125+vn(p*8.7)*.0625;}
float ban(float x,float a,float b){float w=fwidth(x)*.75+1e-5;return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}`).replace('#include <color_fragment>', `
vec2 p=vW.xy; vec3 al=cOut; float inn=ban(p.x,-uCan.x,uCan.x)*ban(p.y,-uCan.y,uCan.y); float fbv=fb(p*1.3+7.); 
if(uMad>.5){ vec3 w=texture2D(tPar,vec2(p.y,p.x)*.5).rgb; w*=mix(.74,1.14,vn(p*.35)); float g=dot(w,vec3(.33)); vec3 pin=cOut*mix(.5,1.25,smoothstep(.03,.42,g)); pin=mix(pin,w,smoothstep(.70,.86,fb(p*2.3)+vn(p*31.)*.10)*.38); al=mix(pin,w,inn);} else { al=mix(cOut,cIn,inn)*mix(.62,1.3,fbv); }
float L=0.; float ax=abs(p.x),ay=abs(p.y); L=max(L,ban(ax,uCan.x-.05,uCan.x)*step(ay,uCan.y)); L=max(L,ban(ay,uCan.y-.05,uCan.y)*step(ax,uCan.x)); L=max(L,ban(p.y,-.025,.025)*step(ax,uCan.x)); L=max(L,ban(ay,3.,3.05)*step(ax,uCan.x)); L=max(L,ban(ay,3.,3.05)*step(uCan.x,ax)*step(ax,uCan.x+1.95)*ban(mod(ax-uCan.x-.2,.35),0.,.15)); al=mix(al,vec3(.80,.75,.62),L*(.9-.18*fbv)); gRo=mix(uBr*.7,uBr*1.8,smoothstep(.3,.7,fb(p*2.3+3.)))+L*.08; if(uMad>.5)gRo=clamp(.39+gRo*.42+.065*fbv,.43,.67); diffuseColor.rgb=al;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gRo,.05,1.);').replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>').replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
vec2 lu=vec2((vW.x-uFr.x)/(uFr.z-uFr.x),(vW.y-uFr.y)/(uFr.w-uFr.y)); vec3 lmx=lmv(tLm,vec2(lu.x,lu.y),uS)*3.14159; float ct=1.; for(int i=0;i<28;i++){ vec4 q=uCont[i]; if(q.w>0.){ vec2 d=vW.xy-q.xy; ct*=1.-q.w*exp(-dot(d,d)/(q.z*q.z)); } }
float sm=getShadowMask(); if(uSolSuma<.5){ reflectedLight.directDiffuse*=0.; reflectedLight.directSpecular*=0.; lmx*=mix(.42,1.,sm); } reflectedLight.indirectDiffuse=lmx*ct*diffuseColor.rgb*.31831;`).replace('#include <lights_fragment_end>', `
vec3 V=normalize(vViewPosition); float fr=.04+.96*pow(1.-saturate(dot(V,normal)),5.); 
if(uRefOn>.5){ vec2 r=vRf.xy/vRf.w; float ds=clamp(length(vViewPosition)*.012,.004,.05); vec3 a=vec3(0.); float wS=0.; float ig=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5; for(int i=0;i<13;i++){ float k=(float(i)-6.+ig)/6.; float w=exp(-k*k*2.2); vec2 o=vec2((fract(float(i)*.618+ig)-.5)*gRo*.030,k*gRo*.13); a+=clamp(texture2D(tRef,r+o).rgb,0.,24.)*w; wS+=w; } reflectedLight.indirectSpecular=a/wS*fr*mix(1.25,.55,gRo)*ct*mix(1.,.32,uMad); } else reflectedLight.indirectSpecular+=lmx*fr*mix(.18,.065,uMad);`)
  }; m.customProgramCacheKey = () => 'piso'; return m
}
export function pelotaGeo() {
  const n = 34, P = [], C = [], panel = [], X = []; const ax = [[[1, 0, 0], [0, 1, 0]], [[-1, 0, 0], [0, 1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0]], [[0, 0, -1], [1, 0, 0]]], col = [[.86, .80, .66], [.52, .025, .05], [.93, .52, .06]];
  ax.forEach(([d, u]) => { const w = new V3(...d).cross(new V3(...u)).toArray(), o = P.length / 3; for (let k = 0; k < 3; k++) { const o2 = P.length / 3, m = 13; for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) { const ga = -1 + (k + i / m) * 2 / 3, gb = -1 + j / n * 2, a = Math.tan(ga * Math.PI / 4), b = Math.tan(gb * Math.PI / 4), q = new V3(d[0] + a * u[0] + b * w[0], d[1] + a * u[1] + b * w[1], d[2] + a * u[2] + b * w[2]).normalize(); const s = Math.min(i / m * 2 / 3, (1 - i / m) * 2 / 3, 1 - Math.abs(gb)), dep = 1 - .030 * Math.exp(-((s / .045) ** 2)); P.push(q.x * RB * dep, q.y * RB * dep, q.z * RB * dep); panel.push(i/m,j/n); C.push(...col[k].map(c => c * (1 - .45 * Math.exp(-((s / .03) ** 2))))) } for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const q = o2 + i * (n + 1) + j; X.push(q, q + n + 1, q + n + 2, q, q + n + 2, q + 1) } } });
  const g = tri(new Float32Array(P)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3)); g.setAttribute('panel',new THREE.Float32BufferAttribute(panel,2));g.setIndex(X); g.computeVertexNormals(); return g
}
export function cueroPelota(){
 const mat=new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.51,sheen:.17,sheenColor:0xffefe7})
 mat.onBeforeCompile=s=>{
   s.vertexShader='attribute vec2 panel;varying vec2 stripUV;\n'+s.vertexShader.replace('#include <begin_vertex>','stripUV=panel;\n#include <begin_vertex>')
   s.fragmentShader='varying vec2 stripUV;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
     vec2 stipple=stripUV*vec2(25.,74.);
     float coverage=1.-smoothstep(.27,.96,length(fwidth(stipple)));
     stipple.x+=.5*mod(floor(stipple.y),2.);
     float grain=1.-smoothstep(.13,.45,length(fract(stipple)-.5));
     float thread=min(stripUV.x,1.-stripUV.x)*25.;
     float seam=(1.-smoothstep(.12,.32,abs(thread-.82)))*smoothstep(.12,.28,fract(stipple.y))*(1.-smoothstep(.71,.91,fract(stipple.y)));
     diffuseColor.rgb*=1.+coverage*(.22*grain-.079-.38*seam);
     float roughnessFactor=.5+coverage*(.16*seam-.13*grain);
   `)
 }
 return mat
}
export class Red {
  constructor(S, playa) {
    this.g = new THREE.Group(); const h = S.red, W = playa ? 4.25 : 4.75; this.W = W; this.h = h; this.u = { uGol: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uT: { value: 0 }, uAn: { value: 0 } }; this.i = 0; this.gol = [0, 0, 0, 0].map(() => ({ x: 0, z: 0, a: 0, t: 9 }));
    const def = `uniform vec4 uGol[4]; uniform float uT; uniform float uAn; vec3 mover(vec3 p){ float b=0.; for(int i=0;i<4;i++){ vec2 d=vec2(p.x-uGol[i].x,p.z-uGol[i].y); b+=uGol[i].z*exp(-dot(d,d)/uGol[i].w);} float k=1.-smoothstep(${(W - .5).toFixed(2)},${W.toFixed(2)},abs(p.x)); p.y+=b*k+uAn*sin(p.x*1.7+uT*2.1)*(${h.toFixed(2)}-p.z)*.05*k+.012*sin(p.x*1.3)*(${h.toFixed(2)}-p.z); p.z-=.022*(1.-p.x*p.x/${(W * W).toFixed(2)})+abs(b)*.12*k; return p;}`;
    const mod = (m, fr) => { m.onBeforeCompile = s => { Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;' + def).replace('#include <begin_vertex>', 'vQ=position; vec3 transformed=mover(position);'); if (fr) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <map_fragment>', fr) }; m.customProgramCacheKey = () => 'red' + W + (fr?fr.slice(0,45):'poste'); return m };
    const pg = new THREE.PlaneGeometry(W * 2, .96, 96, 14); pg.rotateX(Math.PI / 2); pg.translate(0, 0, h - .5); const malla = new THREE.Mesh(pg, mod(new THREE.MeshStandardMaterial({ color: playa ? 0x10202a : 0x07070a, roughness: .8, side: THREE.DoubleSide, transparent: true, depthWrite: false }), `vec2 g=vQ.xz*10.; vec2 f=abs(fract(g)-.5); vec2 w=fwidth(g); vec2 l=clamp((f-(.5-.017))/max(w,1e-4)+.5,0.,1.); vec2 cov=min(vec2(1.),.034/max(w,.034)); float a=max(l.x*mix(1.,cov.x,step(.034,w.x)),l.y*mix(1.,cov.y,step(.034,w.y))); diffuseColor.a*=a; if(a<.02) discard;`)); malla.renderOrder = 2; malla.frustumCulled = false; this.g.add(malla);
    const fj = (z0, z1, c) => { const b = new THREE.BoxGeometry(W * 2, .014, z1 - z0, 96, 1, 2); b.translate(0, 0, (z0 + z1) / 2); const x = new THREE.Mesh(b, mod(new THREE.MeshStandardMaterial({ color: new THREE.Color(...c), roughness: .75 }), `
      float s=abs(vQ.z-${((z0+z1)*.5).toFixed(4)});
      float border=${((z1-z0)*.5).toFixed(4)}-s;
      float aa=clamp(fwidth(s),.0001,.006);
      float hem=1.-smoothstep(.00051-aa,.00098+aa,abs(border-.005));
      float thread=sin(860.*vQ.x);
      float cloth=sin(1340.*vQ.x)*sin(1550.*vQ.z);
      float close=1.-smoothstep(.001,.006,fwidth(vQ.x));
      float crease=sin(16.*vQ.x+.4*sin(9.*vQ.x)+43.*s);
      diffuseColor.rgb*=.915+.049*crease+.034*cos(55.*vQ.x)-.134*hem;
      diffuseColor.rgb+=vec3(.072,.067,.064)*(close*cloth+hem*thread);
      diffuseColor.rgb*=.75+.25*smoothstep(.0,.003,border);
    `)); x.castShadow = true; x.frustumCulled = false; this.g.add(x) }; const cb = playa ? [.80, .33, .05] : [.80, .77, .70]; fj(h - .07, h, cb); fj(h - 1, h - .95, cb);
    const cil = (x, y, z0, z1, r, c, ro = .4, me = 0) => { const q = new THREE.CylinderGeometry(r, r, z1 - z0, 20); q.rotateX(Math.PI / 2); q.translate(x, y, (z0 + z1) / 2); const a = new THREE.Mesh(q, new THREE.MeshStandardMaterial({ color: new THREE.Color(...c), roughness: ro, metalness: me })); a.castShadow = a.receiveShadow = true; this.g.add(a) };
    for (const s of [-1, 1]) { const xl = s * S.w; const bt = new THREE.BoxGeometry(.05, .018, 1); bt.translate(xl, 0, h - .5); const a = new THREE.Mesh(bt, mod(new THREE.MeshStandardMaterial({ color: new THREE.Color(...cb), roughness: .75 }))); this.g.add(a); for (let i = 0; i < 18; i++) cil(xl + s * .012, .012, h - 1 + i * .1, h - .9 + i * .1, .005, i % 2 ? [.9, .9, .9] : [.75, .02, .03]); const xp = s * (playa ? 5 : 5); if (!playa) cil(xp, 0, 0, 1.95, .13, S.n === 'Estadio Federal' ? [.02, .02, .035] : [.16, .010, .024], .55); cil(xp, 0, 0, h + .04, .045, [.55, .56, .57], .3, 1); for (const z of [h - .03, h - .97]) { const q = new THREE.BoxGeometry(Math.abs(xp) - W, .008, .008); q.translate((xp + s * W) / 2, 0, z); this.g.add(new THREE.Mesh(q, new THREE.MeshStandardMaterial({ color: 0xa8a294 }))) } }
  }
  golpe(x, z, a) { this.gol[this.i++ % 4] = { x, z, a, t: 0 } }
  paso(dt) { this.u.uT.value += dt; this.gol.forEach((g, i) => { g.t += dt; const b = g.a * Math.exp(-g.t * 3.2) * Math.cos(g.t * 13) * Math.min(1, g.t * 22); this.u.uGol.value[i].set(g.x, g.z, b, .16 + g.t * .5) }) }
}
// Los binarios p_*.bin.gz miran hacia +Y. El orden de exportación
// difiere de la lista de poses de Blender. Conservar el apoyo al festejar.
const SENTADOS = [0, 1, 3, 4, 5], APLAUSO = [3, 4, 5]
const DE_PIE = [2, 9, 11], FESTEJO = [6, 7, 8, 10, 11]
/** malla liviana por agrupamiento de vértices, para gente lejana y reflejos */
function liviana(p, mt, ix, celda) {
  const n = p.length / 3, mapa = new Map(), a = new Uint32Array(n), P = [], M = [], c = []; for (let i = 0; i < n; i++) { const k = Math.round(p[i * 3] / celda) + ',' + Math.round(p[i * 3 + 1] / celda) + ',' + Math.round(p[i * 3 + 2] / celda) + ',' + mt[i]; let j = mapa.get(k); if (j === undefined) { j = c.length; mapa.set(k, j); P.push(0, 0, 0); M.push(mt[i]); c.push(0) } a[i] = j; for (let q = 0; q < 3; q++) P[j * 3 + q] += p[i * 3 + q]; c[j]++ }
  for (let j = 0; j < c.length; j++) for (let q = 0; q < 3; q++) P[j * 3 + q] /= c[j]; const I = [], ya = new Set(); for (let t = 0; t < ix.length; t += 3) { const x = a[ix[t]], y = a[ix[t + 1]], z = a[ix[t + 2]]; if (x === y || y === z || x === z) continue; const m = Math.min(x, y, z), k = m === x ? x + '_' + y + '_' + z : m === y ? y + '_' + z + '_' + x : z + '_' + x + '_' + y; if (ya.has(k)) continue; ya.add(k); I.push(x, y, z) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aMt', new THREE.BufferAttribute(new Float32Array(M), 1)); g.setIndex(I); g.computeVertexNormals(); return g
}
// Punta nasal (mm) e inclinación local en cada pose del público.
const ROSTROS=[[-1,308,1103,0],[0,342,1063,0],[-5,239,1575,-.07],[6,300,1088,.03],
 [2,292,1120,0],[1,300,1057,0],[-3,243,1583,-.05],[-37,179,1548,-.34],
 [26,270,1578,.22],[13,260,1580,.12],[-18,210,1563,-.13],[0,289,1614,0]]
export class Publico {
  constructor(lib, puntos, cols, r) { // puntos [x,y,z,giro,sentado]
    this.g = new THREE.Group(); this.u = { uT: { value: 0 }, uEx: { value: 0 }, uOnda: { value: 0 } }; const grupos = new Map()
    const elegir = lista => lista[Math.floor(r() * lista.length)]
    puntos.forEach(p => {
      const sentado = p[4], a = elegir(sentado ? SENTADOS : DE_PIE), b = elegir(sentado ? APLAUSO : FESTEJO)
      const ph = r(), c = elegir(cols), k = .75 + r() * .4, esc = .94 + r() * .13, um = .25 + r() * .75
      for (const [q, t] of [[a, 0], [b, 1]]) {
        const grupo = q + '_' + t
        if (!grupos.has(grupo)) grupos.set(grupo, [])
        grupos.get(grupo).push({p, ph, c:c.map(x=>x*k), esc, um})
      }
    })
    const mat = new THREE.MeshStandardMaterial({ roughness: .85 }); mat.onBeforeCompile = s => { Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aMt; attribute vec4 iA; attribute vec3 iC; uniform float uT,uEx,uOnda; uniform vec4 uNariz; uniform float uSuela; varying vec3 vCc,vCara;').replace('#include <begin_vertex>', `vec3 transformed=position;
      vec3 cara=position-uNariz.xyz;
      vCara=vec3(cara.x-cara.y*uNariz.w,cara.y+cara.x*uNariz.w,cara.z);
      float on=iA.y<.5?step(uEx,iA.z):1.-step(uEx,iA.z); float e=uEx; float tt=uT*(2.2+iA.x*1.6)+iA.x*40.; float loud=fract(iA.x*13.74);
      float wave=sin(tt*1.53+position.z*1.48);
      float sal=iA.w<.5&&iA.y>.5&&loud>.49?pow(max(0.,sin(tt*1.6)),1.8)*(.06+loud*.058):0.;
      float upper=smoothstep(.85,1.74,position.z);
      float hands=smoothstep(.19,.41,abs(position.x))*.6+smoothstep(1.73,2.04,position.z)*.4;
      float t=iA.x*3.14+uT*(4.+loud*8.);
      transformed.x+=sin(tt)*.025*transformed.z+upper*.02*cos(t*.4);
      transformed.y+=upper*(.035+.048*e)*wave;
      transformed.z+=sal+.021*upper*cos(tt*.8);
      if(iA.y>.5){
        transformed.x+=hands*.085*sin(t)*sign(position.x);
        transformed.y+=hands*.066*cos(t*.93);
        transformed.z+=hands*(.056*sin(t*1.04)-.087*(1.-loud));
      } transformed*=on;
      vec3 skin=mix(vec3(.18,.079,.042),vec3(.65,.39,.27),fract(8.815*iA.x));
      vCc=aMt<.5?skin:aMt<1.5?iC:aMt<2.5?vec3(.035,.045,.075):aMt<3.5?vec3(.5):mix(vec3(.012,.008,.006),vec3(.16,.08,.03),fract(iA.x*7.3));
      if(aMt<.5)vCc*=mix(.74,1.13,fract(iA.x*12.77));
      float ankle=position.z-uSuela;
      if(ankle<.105){
        vec3 shoe=mix(vec3(.019,.023,.031),iC*.46,fract(iA.x*9.33));
        vCc=mix(vec3(.48,.44,.39),shoe,smoothstep(.009,.033,ankle));
      }
      // Sombra de la tribuna sobre las piernas y de la cabeza sobre el cuello.
      float cutoff=mix(.77,.41,iA.w);
      vCc*=.52+.48*smoothstep(.06,cutoff,ankle);
      float neckShade=1.-smoothstep(.062,.156,length(vCara.xy));
      vCc*=1.-.36*neckShade*(1.-smoothstep(.016,.087,abs(vCara.z+.134)));
      if(aMt>.5&&aMt<1.5){
        float stripe=step(.62,loud)*(1.-smoothstep(.013,.017,abs(fract(position.z*2.45)-.45)));
        vCc=mix(vCc,vCc.gbr*.3+vec3(.39,.4,.44),.68*stripe);
        vCc*=.95+.07*sin(73.*position.z+19.*abs(position.x));
      }`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCc,vCara;').replace('#include <map_fragment>', `
        diffuseColor.rgb=vCc;
        float pixel=max(fwidth(vCara.x),fwidth(vCara.z));
        if(abs(vCara.z)<.11&&abs(vCara.x)<.092&&abs(vCara.y+.022)<.053&&pixel<.047){
          vec2 p=vec2(abs(vCara.x),vCara.z);
          vec2 orbit=(p-vec2(.032,.031))/vec2(.024,.017);
          float shadow=exp(-dot(orbit,orbit));
          float brow=abs(p.y-.047+.19*abs(p.x-.033));
          float eye=abs(p.y-.028);
          float width=.004+.35*pixel;
          float lids=(1.-smoothstep(.012,.023,abs(p.x-.032)))*
            (.52*exp(-eye/width)+.54*exp(-brow/width));
          float mouth=(1.-smoothstep(.014,.026,p.x))*exp(-abs(p.y+.030-.19*p.x)/width);
          float fade=(1.-smoothstep(.012,.047,pixel))*(1.-smoothstep(.038,.053,abs(vCara.y+.022)));
          diffuseColor.rgb*=1.-fade*min(vec3(.85),vec3(.41*shadow+lids)+vec3(.32,.55,.51)*mouth);
        }`); };
    this.L = []; for (const [k0, L0] of grupos) for (const lejos of [0, 1, 2]) { const k = k0, L = L0.filter(q => { const h = Math.hypot(q.p[0], q.p[1]); return (h > 24 ? 2 : h > 17 ? 1 : 0) === lejos }); if (!L.length) continue;
      const d = lib[+k.split('_')[0]], n = d.b.p.length / 3, p = new Float32Array(n * 3), t = +k.split('_')[1]; for (let i = 0; i < n * 3; i++) p[i] = d.meta.lo[i % 3] + d.b.p[i] / 65535 * (d.meta.hi[i % 3] - d.meta.lo[i % 3]); const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(d.b.n, 3, true)); g.setAttribute('aMt', new THREE.BufferAttribute(new Float32Array(d.b.m), 1)); g.setIndex(new THREE.BufferAttribute(d.b.i, 1)); const lv = li => { const x = new THREE.InstancedBufferGeometry(); for (const q of ['position', 'normal', 'aMt']) x.setAttribute(q, li.getAttribute(q)); x.setIndex(li.getIndex()); return x }, gl = lv(d.liv ??= liviana(p, d.b.m, d.b.i, .085)), gx = lv(d.lej ??= liviana(p, d.b.m, d.b.i, .125)); const A = new Float32Array(L.length * 4), C = new Float32Array(L.length * 3); L.forEach((q, i) => { A.set([q.ph, t, q.um, +q.p[4]], i * 4); C.set(q.c, i * 3) }); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 3)); for (const x of [gl, gx]) { x.setAttribute('iA', g.getAttribute('iA')); x.setAttribute('iC', g.getAttribute('iC')) } const m = mat.clone(); m.onBeforeCompile = shader => {
        mat.onBeforeCompile(shader)
        const [x,y,z,giro]=ROSTROS[+k.split('_')[0]]
        shader.uniforms.uSuela={value:d.meta.lo[2]}
        shader.uniforms.uNariz={value:new THREE.Vector4(x*.001,y*.001,z*.001,giro)}
      }; m.customProgramCacheKey = () => 'publico'; const im = new THREE.InstancedMesh(g, m, L.length); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Z = new V3(0, 0, 1);
      L.forEach(({p,ph,esc},i)=>{
        const [x,y,z,angulo]=p
        const rad=(angulo+(ph-.5)*15)*Math.PI/180
        Q.setFromAxisAngle(Z,rad)
        // Piso o reposapiés, medido hasta el vértice inferior del modelo.
        M.compose(new V3(x,y,z-d.meta.lo[2]*esc),Q,new V3(esc,esc,esc))
        im.setMatrixAt(i,M)
      })
      im.receiveShadow = true; im.frustumCulled = false; m.side = THREE.DoubleSide; im.geometry = [g, gl, gx][lejos]; this.L.push({ im, t, g: im.geometry, gl: gx }); this.g.add(im)
    }
  }
  paso(dt, ex) { this.u.uT.value += dt; this.u.uEx.value += (ex - this.u.uEx.value) * Math.min(1, dt * 5); const e = this.u.uEx.value; for (const q of this.L) q.im.visible = q.t ? e > .004 : e < .996 }
  reflejo(si) { for (const q of this.L) q.im.geometry = si ? q.gl : q.g }
}
export class Particulas {
  constructor(n = 900) { this.n = n; this.i = 0; this.P = new Float32Array(n * 3); this.V = new Float32Array(n * 3); this.C = new Float32Array(n * 4); this.L = new Float32Array(n * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); g.setAttribute('aC', new THREE.BufferAttribute(this.C, 4)); g.setAttribute('aS', new THREE.BufferAttribute(this.S = new Float32Array(n), 1)); this.u = { uH: { value: 900 } }; this.o = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: `attribute vec4 aC; attribute float aS; varying vec4 vC; uniform float uH; void main(){ vC=aC; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=aC.a<=0.?0.:clamp(aS*uH/-m.z,1.,60.); }`, fragmentShader: `varying vec4 vC; void main(){ vec2 p=gl_PointCoord-.5; float r=length(p); if(r>.5) discard; float s=1.-smoothstep(.30,.5,r); vec3 c=vC.rgb*(.75+.9*smoothstep(.25,.0,length(p-vec2(-.12,-.14)))); gl_FragColor=vec4(c,vC.a*s); }` })); this.o.frustumCulled = false; this.o.renderOrder = 5; this.G = new Float32Array(n) }
  echar(p, v, c, a, s, vida, grav = 9.8) { const i = this.i++ % this.n; this.P.set(p, i * 3); this.V.set(v, i * 3); this.C.set([...c, a], i * 4); this.L.set([vida, vida, a], i * 3); this.S[i] = s; this.G[i] = grav }
  rafaga(p, n, vel, c, s, vida, dir = [0, 0, 1], ab = 1, grav = 9.8, a = .9) { for (let k = 0; k < n; k++) { const q = [Math.random() - .5, Math.random() - .5, Math.random() - .5].map((x, i) => x * 2 * ab + dir[i]), l = Math.hypot(...q) || 1, m = vel * (.25 + Math.random()); this.echar(p, q.map(x => x / l * m), c, a, s * (.5 + Math.random()), vida * (.5 + Math.random() * .8), grav) } }
  paso(dt) { for (let i = 0; i < this.n; i++) { if (this.L[i * 3] <= 0) { this.C[i * 4 + 3] = 0; continue } this.L[i * 3] -= dt; const k = this.L[i * 3] / this.L[i * 3 + 1]; this.C[i * 4 + 3] = Math.max(0, Math.min(1, k * 2.2)) * this.L[i * 3 + 2]; const o = i * 3, dr = Math.exp(-dt * (this.G[i] < 3 ? 1.8 : .5)); this.V[o] *= dr; this.V[o + 1] *= dr; this.V[o + 2] = this.V[o + 2] * dr - this.G[i] * dt; for (let j = 0; j < 3; j++)this.P[o + j] += this.V[o + j] * dt; if (this.P[o + 2] < .01) { this.P[o + 2] = .01; this.V[o] *= .2; this.V[o + 1] *= .2; this.V[o + 2] = 0 } } const g = this.o.geometry.attributes; g.position.needsUpdate = g.aC.needsUpdate = g.aS.needsUpdate = true }
}
export class Confeti {
  constructor(n = 700) { this.n = n; const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(.022, .045)); const A = new Float32Array(n * 4), C = new Float32Array(n * 3), cs = [[.45, .02, .035], [.8, .72, .52], [.95, .52, .06], [.05, .35, .42]]; for (let i = 0; i < n; i++) { A.set([Math.random() * 14 - 7, Math.random() * 18 - 11, Math.random() * 9, Math.random()], i * 4); C.set(cs[i & 3], i * 3) } g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 3)); g.instanceCount = n; this.u = { uT: { value: 0 }, uK: { value: 0 } }; this.o = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.DoubleSide, transparent: true, vertexShader: `attribute vec4 iA; attribute vec3 iC; uniform float uT; varying vec3 vC; varying float vL; void main(){ float t=uT*(.55+iA.w*.5); float z=mod(iA.z-t*1.15,9.); vec3 p=position; float a=uT*(2.+iA.w*4.)+iA.w*30.,b=uT*(1.5+iA.x*.1)+iA.w*9.; mat3 r=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a))*mat3(1.,0.,0.,0.,cos(b),sin(b),0.,-sin(b),cos(b)); p=r*p; vL=.55+.75*abs(r[2].z); p+=vec3(iA.x+sin(uT+iA.w*20.)*.35,iA.y+cos(uT*.8+iA.w*11.)*.3,max(z,.01)); vC=iC; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`, fragmentShader: `varying vec3 vC; varying float vL; uniform float uK; void main(){ gl_FragColor=vec4(vC*vL*1.6,uK); }` })); this.o.frustumCulled = false; this.o.visible = false }
  paso(dt, on) { const u = this.u; u.uT.value += dt; u.uK.value = clamp(u.uK.value + (on ? dt * 2 : -dt), 0, 1); this.o.visible = u.uK.value > 0 }
}
// ------------------------------------------------- composición final
export class Imagen {
  constructor(r) {
    this.r = r; this.q = { ref: 1, esc: 1, som: 2048, bloom: 1 }; const o = { type: THREE.HalfFloatType, depthBuffer: true }; this.A = new THREE.WebGLRenderTarget(8, 8, { ...o, samples: 4 }); this.ref = new THREE.WebGLRenderTarget(8, 8, { ...o }); this.B = [0, 1, 2, 3, 4].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })); this.B2 = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })); this.esc = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.pl = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.esc.add(this.pl); const V = 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}'; const M = (f, un) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: 'varying vec2 u;\n' + f, uniforms: un, depthTest: false, depthWrite: false });
    this.baja = M(`uniform sampler2D t; uniform vec2 px; uniform float um; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.); vec3 q=texture2D(t,u+o*px).rgb; if(q.r>=0.&&q.g>=0.&&q.b>=0.) c+=min(q,vec3(24.)); } c*=.25; if(um>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(um,um*2.6,l); } gl_FragColor=vec4(c,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, um: { value: 0 } }); this.sube = M(`uniform sampler2D t,b; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){ float w=(i==0?2.:1.)*(j==0?2.:1.); c+=texture2D(t,u+vec2(float(i),float(j))*px).rgb*w; } gl_FragColor=vec4(c/16.+texture2D(b,u).rgb,1.); }`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() } });
    this.fin = M(`uniform sampler2D t,b; uniform float ex,bl,lento,T,rad,sat,asp,neg; uniform vec3 tin;
vec3 agx(vec3 v){ const mat3 a=mat3(.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859); v=a*v; v=clamp((log2(max(v,1e-10))+12.47393)/16.5,0.,1.); vec3 x2=v*v,x4=x2*x2; return 15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232; }
vec3 agxo(vec3 v){ const mat3 o=mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405); v=o*v; return pow(max(v,0.),vec3(2.2)); }
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);} void main(){ vec2 c=u-.5; float r=length(c*vec2(asp,1.))/length(vec2(asp,1.)*.5); vec3 a; if(rad>.001){ a=vec3(0.); float j=h(u*971.+T)*.5; for(int i=0;i<8;i++) a+=texture2D(t,.5+c*(1.-rad*(float(i)+j)*smoothstep(.45,1.1,r)*.012)).rgb; a*=.125; } else a=texture2D(t,u).rgb; a+=texture2D(b,u).rgb*bl; a*=ex*tin; a=agx(a); vec3 s=a*a*(3.-2.*a); a=mix(a,s,.42); float g=dot(a,vec3(.2126,.7152,.0722)); a=mix(vec3(g),a,sat*mix(1.,.72,lento*smoothstep(.2,1.,r))); a=agxo(a); a*=1.-(.34+.34*lento)*pow(max(r-.42,0.),1.6); a=mix(a*12.92,1.055*pow(max(a,0.),vec3(1./2.4))-.055,step(.0031308,a)); a+=(h(u*vec2(1931.,877.)+fract(T))-.5)*.022; gl_FragColor=vec4(a*neg,1.); }`, { t: { value: null }, b: { value: null }, ex: { value: 1 }, bl: { value: .10 }, lento: { value: 0 }, T: { value: 0 }, rad: { value: 0 }, sat: { value: 1.12 }, asp: { value: 1.7 }, neg: { value: 1 }, tin: { value: new V3(1, 1, 1) } }); this.vc = new THREE.PerspectiveCamera(); this.vc.up.set(0, 0, 1)
  }
  tam(w, h) { const e = this.q.esc; this.w = w; this.h = h; const W = Math.max(8, w * e | 0), H = Math.max(8, h * e | 0); if (this.A.width === W && this.A.height === H && this._r === this.q.ref) return; this._r = this.q.ref; this.A.setSize(W, H); this.ref.setSize(Math.max(8, W * .5 | 0), Math.max(8, H * .5 | 0)); this.B.forEach((b, i) => b.setSize(Math.max(2, W >> i + 1), Math.max(2, H >> i + 1))); this.B2.forEach((b, i) => b.setSize(Math.max(2, W >> i + 1), Math.max(2, H >> i + 1))) }
  pase(m, d) { this.pl.material = m; this.r.setRenderTarget(d); this.r.render(this.esc, this.cam) }
  dibujar(sc, cam, piso, ocultar, pub) {
    const r = this.r; if (piso && this.q.ref) { const u = piso.material.userData.u, v = this.vc, dir = new V3(); cam.updateMatrixWorld(); cam.getWorldDirection(dir); const p = cam.position, up = new V3(0, 1, 0).applyQuaternion(cam.quaternion); v.position.set(p.x, p.y, -p.z); v.up.set(up.x, up.y, -up.z); v.lookAt(p.x + dir.x, p.y + dir.y, -(p.z + dir.z)); v.projectionMatrix.copy(cam.projectionMatrix); v.projectionMatrixInverse.copy(cam.projectionMatrixInverse); v.updateMatrixWorld(); v.matrixWorldInverse.copy(v.matrixWorld).invert(); u.uRefM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse); const oc = [piso, ...ocultar]; const vi = oc.map(o => o.visible); oc.forEach(o => o.visible = false); u.uRefOn.value = 0; pub?.reflejo(true); const au = r.shadowMap.autoUpdate; r.setRenderTarget(this.ref); r.clear(); r.render(sc, v); r.shadowMap.autoUpdate = false; oc.forEach((o, i) => o.visible = vi[i]); pub?.reflejo(false); u.tRef.value = this.ref.texture; u.uRefOn.value = 1; r.setRenderTarget(this.A); r.clear(); r.render(sc, cam); r.shadowMap.autoUpdate = au } else { if (piso?.material.userData.u) piso.material.userData.u.uRefOn.value = 0; r.setRenderTarget(this.A); r.clear(); r.render(sc, cam) }
    const b = this.baja.uniforms, s = this.sube.uniforms, f = this.fin.uniforms; if (this.q.bloom) { let a = this.A; this.B.forEach((d, i) => { b.t.value = a.texture; b.px.value.set(.5 / a.width, .5 / a.height); b.um.value = i ? 0 : 1.1; this.pase(this.baja, d); a = d }); for (let i = 3; i >= 0; i--) { s.t.value = (i === 3 ? this.B[4] : this.B2[i + 1]).texture; s.b.value = this.B[i].texture; s.px.value.set(1 / this.B[i + 1].width, 1 / this.B[i + 1].height); this.pase(this.sube, this.B2[i]) } f.b.value = this.B2[0].texture } f.bl.value = this.q.bloom ? this.bl ?? .10 : 0; f.t.value = this.A.texture; f.asp.value = this.w / this.h; this.pase(this.fin, null)
  }
}
