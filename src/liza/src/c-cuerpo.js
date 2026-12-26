/* ---------- Modelos de armas: empuñadura en el origen, hoja hacia +Y, filo hacia ±X ---------- */
function bladeGeo(y0, y1, prof, th) { // prof: [t, xFilo, xLomo]
  const v = [], idx = [];
  // Sección biselada y canal vaciado que se desvanece al acercarse a la punta.
  // Secciones intermedias para la flexión transversal, sin cambiar los biseles.
  prof=prof.flatMap((p,i)=>{
    if(!i)return [p]
    const a=prof[i-1], steps=Math.ceil((p[0]-a[0])*12)
    return Array.from({length:steps},(_,k)=>p.map((x,j)=>lerp(a[j],x,(k+1)/steps)))
  })
  const section=[[1,0],[.91,.34],[.27,1],[.18,.78],[0,.67],[-.18,.78],[-.27,1],[-.91,.34]]
  const stride=section.length*2
  for(const [t,a,b] of prof){
    const y=lerp(y0,y1,t), m=(a+b)*.5, k=th*clamp((a-b)/.035,.06,1)
    const end=smooth((t-.48)/.29)
    for(const sign of [1,-1]) for(const [x,z] of section)
      v.push(m+sign*x*(a-b)*.5,y,sign*k*lerp(z,1-Math.abs(x),end))
  }
  for(let i=0;i<prof.length-1;i++) for(let j=0;j<stride;j++){
    const p=i*stride+j,q=i*stride+(j+1)%stride
    idx.push(p,p+stride,q,q,p+stride,q+stride)
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(v.flatMap((_, i) => i % 3 ? [] : [v[i] * 6, v[i + 1] * 2]), 2)); g.setIndex(idx); const n = g.toNonIndexed(); n.computeVertexNormals(); return n;
}
// Los ejes ya se convirtieron al exportar desde Blender. Una misma guarnición
// se ajusta al ancho de la guarda y a la longitud real de cada empuñadura.
const forjadas=new Map()
function vestirEspada(group,id,two){
  const pack=Pack.bin.forja
  const span=two ? .25 : id==='bracamarte' ? .13 : .19
  const delta=two ? .112 : 0, key=span+'-'+delta
  if(!forjadas.has(key)){
    const byMaterial=new Map()
    for(const item of pack.h.groups){
      const geom=new THREE.BufferGeometry(),p=Float32Array.from(Pack.arr(pack,item.p),v=>v/pack.h.scale)
      const n=Float32Array.from(Pack.arr(pack,item.n),v=>v/32767)
      geom.setAttribute('position',new THREE.BufferAttribute(p,3))
      geom.setAttribute('normal',new THREE.BufferAttribute(n,3))
      // Una vuelta exacta del mapa en el cuero oval. M.puno multiplica UV por 3.
      const period=1/3
      const uv=new Float32Array(p.length/3*2)
      for(let i=0;i<p.length/3;i++){
        const x=p[3*i],y=p[3*i+1],z=p[3*i+2]
        uv[i*2]=item.material==='leather' ? Math.atan2(z*1.22,x)*period/(2*Math.PI) : x
        uv[i*2+1]=item.material==='leather' ? (y-.068)*(1+delta/.134)*period/(Math.PI*.026) : y
      }
      geom.setAttribute('uv',new THREE.BufferAttribute(uv,2))
      geom.setIndex(new THREE.BufferAttribute(Pack.arr(pack,item.i),1))
      if(item.material==='leather'){
        const expanded=geom.toNonIndexed(),a=expanded.getAttribute('uv')
        for(let i=0;i<a.count;i+=3){
          const u=[a.getX(i),a.getX(i+1),a.getX(i+2)]
          if(Math.max(...u)-Math.min(...u)>period/2)u.forEach((v,k)=>{if(v<0)a.setX(i+k,v+period)})
        }
        geom.copy(expanded)
        geom.setIndex(Array.from({length:a.count},(_,i)=>i))
      }
      if(item.section==='10_pomo')geom.translate(0,-delta,0)
      if(item.section==='20_puno' && delta)geom.translate(0,-.068,0).scale(1,1+delta/.134,1).translate(0,.068,0)
      if(item.section==='30_cruz')geom.scale(span/.19,1,1)
      if(!byMaterial.has(item.material)) byMaterial.set(item.material,[])
      byMaterial.get(item.material).push(geom)
    }
    forjadas.set(key,[...byMaterial].map(([mat,geos])=>{
      const g=THREE.mergeGeometries(geos)
      g.userData.forja=true
      return [g,mat]
    }))
  }
  for(const [geo,mat] of forjadas.get(key)) group.add(mesh(geo,mat==='leather'?M.puno:mat==='steel2'?M.aceroForjado:M[mat]))
}
function buildWeapon(id) {
  const w = WEAPONS[id], g = new THREE.Group(), L = w.len, uS = { value: 0 }, flex={value:0}, metal = pbr({ tipo: 'acero', metal: 1, tono: id === 'mellada' ? 0xa79c8e : 0xd6dade, env: 1.56, doble: true, oxido: id === 'mellada' ? .55 : .1, key: 'hoja' + (id === 'mellada'), un: { uSg: uS, uFlex:flex, uLargo:{value:L} },
    vert: v=>v.replace('#include <common>', '#include <common>\nuniform float uFlex,uLargo;')
      .replace('vR=position;', 'float qFlex=clamp((position.y-.072)/(uLargo-.072),0.,1.); transformed.z+=uFlex*sin(qFlex*3.14159265); vR=position;'),
    frag: f => f.replace('uniform float uT,uMoja;', 'uniform float uT,uMoja,uSg,uLargo;').replace('float moj=', `{float h=vR.y;float e=fb(vR*vec3(90.,26.,90.));float altura=h/uLargo;
 float veta=n3(vec3(vR.x*470.,vR.y*9.,vR.z*365.));
 float filo=smoothstep(.006,.021,abs(vR.x));
 float carga=e*.76+veta*.56+altura*.28+filo*.26+uSg*.37;
 gSan=smoothstep(1.09,1.24,carga)*smoothstep(.08,.14,h)*smoothstep(.0,.14,uSg);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.142,.002,.003)*(.44+.65*e),gSan);
 gRug=mix(gRug,.19,gSan);}
 diffuseColor.rgb*=.86+.14*n3(vR*vec3(700.,60.,700.));gRug*=${id === 'mellada' ? '1.25' : '.72'};
 float moj=`).replace('#include <opaque_fragment>',`
    // El bisel captura una franja de cielo bajo iluminación difusa.
    float borde=smoothstep(.12,.54,abs(vRn.x));
    float fr=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);
    // El filo pulido toma una luz fría y el plano opuesto refleja la tierra.
    float canto=smoothstep(.09,.54,abs(vRn.x));
    float lado=smoothstep(-.21,.21,vRn.x);
    outgoingLight*=1.-.26*canto*(1.-lado);
    outgoingLight+=vec3(.66,.79,1.)*(.062+.112*uMoja)*borde*(.49+fr)*(.34+.95*lado);
    if(gSan>0.){
      vec3 reflejo=outgoingLight;
      vec3 pelicula=vec3(.115,.0008,.002)*(.40+.86*n3(vR*vec3(192.,23.,220.)));
      float luz=dot(reflejo,vec3(.3,.55,.15));
      outgoingLight=mix(reflejo,pelicula*(.58+min(1.25,luz*1.6))+reflejo*(.065+fr*.18),gSan);
    }
    #include <opaque_fragment>`) }); g.userData.flex=flex; g.userData.sangre = uS; g.userData.metal = metal;
  const grip = (l, y = 0) => { const q = mesh(new THREE.CylinderGeometry(.0135, .0155, l, 10), M.leather, 0, y, 0); q.scale.z = .8; g.add(q); };
  if (id === 'garrote') {
    g.add(lathe([[0,-.12],[.02,-.115],[.016,.1],[.022,.35],[.036,L*.8],[.04,L*.95],[.028,L],[0,L]],M.wood,18))
    // Los dos aros siguen el ensanchamiento del roble. Todas las puntas nacen en un aro.
    const hierro=[],tachas=[],vueltas=[]
    for (const [y,r] of [[L*.746,.034],[L*.921,.040]]) {
      hierro.push(lathe([[r-.004,y-.017],[r+.002,y-.016],[r+.004,y-.013],
        [r+.005,y+.013],[r+.003,y+.016],[r-.002,y+.017]],M.dark,32).geometry)
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6+y*4, punta=i%3===0
        const pieza=punta?new THREE.ConeGeometry(.008,.023,8):new THREE.SphereGeometry(.0036,8,6)
        pieza.rotateX(Math.PI/2).translate(0,y,r+(punta?.015:.004)).rotateY(a)
        if(punta)hierro.push(pieza)
        else tachas.push(pieza)
      }
    }
    for(let i=0;i<22;i++){
      const r=.0177-i*.00014
      vueltas.push(new THREE.CylinderGeometry(r,r+.0004,.0098,18,1,true).rotateX(.075).translate(0,-.103+.0104*i,0))
    }
    for(const [piezas,mat] of [[hierro,M.dark],[tachas,M.steel],[vueltas,M.leather]]){
      g.add(mesh(THREE.mergeGeometries(piezas),mat))
      for(const pieza of piezas) pieza.dispose()
    }
  }
  else if (id === 'maza') { const q = Mundo.modelo('maza').children[0]; const b = q.geometry.clone(); b.computeBoundingBox(); const bb = b.boundingBox, s = V().subVectors(bb.max, bb.min), ax = s.y >= s.x && s.y >= s.z ? 1 : s.x > s.z ? 0 : 2, m = new THREE.Matrix4(); if (ax === 0) m.makeRotationZ(Math.PI / 2); if (ax === 2) m.makeRotationX(-Math.PI / 2); b.applyMatrix4(m); b.computeBoundingBox(); const c = b.boundingBox, k = (L + .17) / (c.max.y - c.min.y), cx = (c.max.x + c.min.x) / 2, cz = (c.max.z + c.min.z) / 2; b.translate(-cx, -c.min.y, -cz); b.scale(k, k, k); const wide = y => { const p = b.attributes.position; let w = 0; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - y) < .06) w = Math.max(w, Math.hypot(p.getX(i), p.getZ(i))); return w; }; if (wide(.08) > wide(L + .08)) b.rotateX(Math.PI).translate(0, L + .17, 0); b.translate(0, -.17, 0); q.material.envMapIntensity=1.55
    g.add(mesh(b, q.material)); }
  else {
    const two=w.two,gy=.072
    vestirEspada(g,id,two)
    let pr = two ? [[0, .024, -.024], [.8, .013, -.013], [.95, .008, -.008], [1, .0008, -.0008]] : [[0, .026, -.026], [.75, .017, -.017], [.92, .011, -.011], [1, .0008, -.0008]];
    if (id === 'bracamarte') pr = [[0, .02, -.016], [.4, .024, -.016], [.72, .034, -.015], [.86, .036, -.016], [.95, .026, -.02], [1, -.018, -.0195]];
    if (id === 'mellada') { pr = []; const nk = { 7: 1, 13: -1, 15: 1, 21: -1, 27: 1 }; for (let i = 0; i <= 30; i++) { const t = i / 31.5, k = lerp(.026, .015, t), c = nk[i]; if (c) { pr.push([t - .006, k, -k], [t, k - (c > 0 ? .007 : 0), -k + (c < 0 ? .006 : 0)], [t + .006, k, -k]); } else pr.push([t, k, -k]); } pr.push([1, .001, -.001]); metal.color.set(0xa99c8c); metal.roughness = .55; }
    g.add(mesh(bladeGeo(gy, L, pr, .0052), metal));
  }
  return g;
}

/* ---------- Hoja física: dos masas (mano y punta) unidas ---------- */
class Blade {
  constructor(id, o = {}) { this.id = id; this.w = WEAPONS[id]; this.L = this.w.len; this.h = o.h || V(); this.t = o.t || V(0, this.L, 0); this.vh = o.vh || V(); this.vt = o.vt || V(); this.mh = o.mh || 2.2; this.mt = this.w.mass; this.edge = V(1, 0, 0); this.model = buildWeapon(id); this.bloody = 0; this.flex=0;this.flexV=0; }
  apoyoIzquierdo() { return this.w.two ? -.135 : -.089 }
  point(s, out) { return out.copy(this.h).lerp(this.t, s); }
  vel(s, out) { return out.copy(this.vh).lerp(this.vt, s); }
  inv(s) { return (1 - s) * (1 - s) / this.mh + s * s / this.mt; }
  impulse(s, J) { this.vh.addScaledVector(J, (1 - s) / this.mh); this.vt.addScaledVector(J, s / this.mt); }
  shift(s, d) { this.h.addScaledVector(d, (1 - s) * .5); this.t.addScaledVector(d, s); }
  dir(out) { return out.copy(this.t).sub(this.h).normalize(); }
  vibrar(s,J) {
    if(this.id==='maza'||this.id==='garrote')return
    const normal=_e.crossVectors(this.edge,this.dir(_d))
    this.flexV=clamp(this.flexV+J.dot(normal)*Math.sin(Math.PI*s)*.27,-1,1)
  }
  integrate(dt) {
    if(this.flexV||this.flex){
      // Oscilador amortiguado, solución exacta entre dos subpasos.
      const w=105/this.L, decay=Math.exp(-15*dt), c=Math.cos(w*dt), s=Math.sin(w*dt)
      const x=this.flex, v=this.flexV+15*x
      this.flex=decay*(x*c+v*s/w)
      this.flexV=decay*(v*c-x*w*s)-15*this.flex
      if(Math.abs(this.flex)<1e-5&&Math.abs(this.flexV)<.001)this.flex=this.flexV=0
    }
    this.h.addScaledVector(this.vh, dt); this.t.addScaledVector(this.vt, dt);
    const d = _a.copy(this.t).sub(this.h), l = d.length() || 1e-6; d.multiplyScalar(1 / l); const wh = 1 / this.mh, wt = 1 / this.mt, k = (l - this.L) / (wh + wt);
    this.h.addScaledVector(d, k * wh); this.t.addScaledVector(d, -k * wt);
    const rv = (_b.copy(this.vt).sub(this.vh).dot(d)) / (wh + wt); this.vh.addScaledVector(d, rv * wh); this.vt.addScaledVector(d, -rv * wt);
  }
  /* el filo busca la dirección del tajo, pero tarda en girar: los cambios bruscos pegan de plano */
  orient(dt, fwd) {
    const d = this.dir(_a), v = _b.copy(this.vt).sub(_c.copy(this.vh).multiplyScalar(.3)); v.addScaledVector(d, -v.dot(d)); const sp = v.length();
    if (sp < 2.2) v.copy(fwd).addScaledVector(d, -fwd.dot(d)); if (v.lengthSq() < 1e-6) return; v.normalize(); if (v.dot(this.edge) < 0 && this.id !== 'bracamarte') v.negate();
    this.edge.lerp(v, 1 - Math.exp(-(sp < 2.2 ? 5 : 16) * dt)); this.edge.addScaledVector(d, -this.edge.dot(d)); if (this.edge.lengthSq() < 1e-4) this.edge.copy(v); this.edge.normalize();
  }
  draw() { this.model.userData.flex.value=this.flex; const y = this.dir(_a), x = _b.copy(this.edge).addScaledVector(y, -this.edge.dot(y)).normalize(), z = _c.crossVectors(x, y); _m.makeBasis(x, y, z); this.model.quaternion.setFromRotationMatrix(_m); this.model.position.copy(this.h); }
  stain(k) { if (!Opc.sangre) return; this.bloody = Math.min(1, this.bloody + k); this.model.userData.sangre.value = this.bloody; }
}
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _f = V(), _g = V(), _h = V(), _m = new THREE.Matrix4(), _col = new THREE.Color();

/* segmento contra segmento (Ericson) */
const CL = { s: 0, t: 0, a: V(), b: V(), n: V(), d: 0 };
const _d1 = V(), _d2 = V(), _r = V();
function closest(p1, q1, p2, q2) {
  const d1 = _d1.subVectors(q1, p1), d2 = _d2.subVectors(q2, p2), r = _r.subVectors(p1, p2), a = Math.max(1e-9, d1.dot(d1)), e = Math.max(1e-9, d2.dot(d2)), f = d2.dot(r), c = d1.dot(r), b = d1.dot(d2), den = a * e - b * b;
  let s = den > 1e-9 ? clamp((b * f - c * e) / den, 0, 1) : .5, t = (b * s + f) / e;
  if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
  CL.s = s; CL.t = t; CL.a.copy(p1).addScaledVector(d1, s); CL.b.copy(p2).addScaledVector(d2, t); CL.n.subVectors(CL.a, CL.b); CL.d = CL.n.length(); if (CL.d > 1e-6) CL.n.multiplyScalar(1 / CL.d); else CL.n.set(0, 1, 0); return CL;
}
function elbow(a, b, l1, l2, pole, out) { // b se acorta si no llega
  const d = _d.subVectors(b, a); let l = d.length(); const mx = l1 + l2 - .012; if (l > mx) { b.copy(a).addScaledVector(d, mx / l); l = mx; } d.normalize();
  const q = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - q * q)), p = _e.copy(pole).addScaledVector(d, -pole.dot(d)); if (p.lengthSq() < 1e-6) p.set(0, -1, 0); p.normalize();
  return out.copy(a).addScaledVector(d, q).addScaledVector(p, h);
}
function setBone(g, a, b, fwd) { const y = _a.subVectors(b, a).normalize(), z = _b.copy(fwd).addScaledVector(y, -fwd.dot(y)); if (z.lengthSq() < 1e-5) z.set(0, 0, 1).addScaledVector(y, -y.z); z.normalize(); _m.makeBasis(_c.crossVectors(y, z), y, z); g.quaternion.setFromRotationMatrix(_m); g.position.copy(a); }

/* ---------- Daño, igual para ambos ---------- */
class Body {
  constructor(gear) { this.gear = gear; this.vit = 100; this.bleed = 0; this.shock = 0; this.z = {}; for (const k in ZONES) this.z[k] = ZONES[k].hp; }
  // El espasmo cede en menos de un segundo. La limitación persiste hasta
  // recuperar vida de esa zona, incluso si se ocultan los efectos de sangre.
  movilidad={brazoD:0,brazoI:0,piernaD:0,piernaI:0,cabeza:0,cuello:0,pecho:0,vientre:0,
    tronco:0,aturdido:0,carga:0}
  perdidas=0
  espasmo={}
  actualizarMovilidad(dt){
    const m=this.movilidad
    for(const zona in this.z){
      const perdida=1-this.frac(zona)
      const dolor=this.espasmo[zona]||0
      const objetivo=Math.min(1,perdida+dolor*.54)
      m[zona]=damp(m[zona],objetivo,objetivo>m[zona]?16:6,dt)
      if(dolor>0)this.espasmo[zona]=Math.max(0,dolor-dt*1.85)
    }
    m.tronco=Math.min(1,m.pecho*.74+m.vientre*.88)
    m.aturdido=Math.min(1,m.cabeza+m.cuello*.7)
    m.carga=m.piernaI-m.piernaD
  }
  esfuerzo(dos){
    const m=this.movilidad
    return Math.min(1,m.brazoD*(dos?.78:1)+(dos?m.brazoI*.55:0)+m.tronco*.21)
  }
  frac(k) { return clamp(this.z[k] / ZONES[k].hp, 0, 1); }
  /* v: velocidad relativa, s: punto de la hoja, edge: 0..1 alineación de filo, thrust: 0..1 */
  hit(zone, w, v, s, edge, thrust, half, mult) {
    const mat = MATS[armorAt(this.gear, zone)], m = .22 + w.mass * (.35 + .65 * s), E = .5 * m * v * v * 1.35;
    const cut = E * w.cut * (1 - thrust) * Math.pow(edge, 1.5) * mat.cut * (s > .3 ? 1 : .4);
    const prc = E * w.pierce * thrust * 1.3 * Math.min(1, mat.pierce * (half ? (mat.metal ? 3.6 : 1.25) : 1));
    const bl = E * w.blunt * (1 - thrust * .8) * mat.blunt + E * .12 * (1 - thrust) * (1 - edge) * mat.blunt;
    const k = mult, C = Math.min(cut, 75) * k, P = Math.min(prc, 75) * k, B = Math.min(bl, 60) * k, tot = C + P + B, vt = ZONES[zone].vital;
    this.espasmo[zone]=Math.max(this.espasmo[zone]||0,clamp((tot-2)/27,0,1))
    this.z[zone] -= tot; this.vit -= (C * .62 + P * .8 + B * .5) * vt; this.bleed += (C * .035 + P * .05) * Math.min(1.4, vt); this.shock = Math.min(130, this.shock + (B * 1.5 + C * .55 + P * .6) * (zone === 'cabeza' ? 1.7 : .8));
    return { C, P, B, tot, mat, kind: P > C && P > B ? 'punta' : C > B ? 'filo' : 'golpe', edge };
  }
  tick(dt) { this.actualizarMovilidad(dt); this.vit -= this.bleed * dt; this.bleed = Math.max(0, this.bleed - dt * (.05 + this.bleed * .05)); this.shock = Math.max(0, this.shock - dt * 16); }
}

/* ---------- Rival: ragdoll activo ---------- */
const P = { pel: 0, che: 1, nec: 2, hea: 3, sL: 4, eL: 5, hL: 6, sR: 7, eR: 8, hR: 9, iL: 10, kL: 11, fL: 12, iR: 13, kR: 14, fR: 15, tip: 16 };
const MASS = [12, 12, 3, 4.5, 3, 2, 1.6, 3, 2, 1.8, 6, 4, 2.4, 6, 4, 2.4, .5];
const TONE = [420, 420, 420, 380, 420, 260, 460, 420, 260, 560, 420, 300, 800, 420, 300, 800, 460];
const LINKS = [[0, 1], [1, 2], [2, 3], [1, 4], [1, 7], [4, 7], [0, 4], [0, 7], [2, 4], [2, 7], [10, 13], [0, 10], [0, 13], [1, 10], [1, 13], [4, 13], [7, 10], [4, 5], [5, 6], [7, 8], [8, 9], [10, 11], [11, 12], [13, 14], [14, 15]];
const MINS = [[4, 6, .2], [7, 9, .2], [10, 12, .34], [13, 15, .34], [3, 4, .2], [3, 7, .2], [1, 3, .22], [11, 14, .12], [12, 15, .12], [0, 11, .3], [0, 14, .3], [5, 1, .22], [8, 1, .22], [6, 0, .2]];
const BONES = [ // a, b, radio, zona, desplazamiento de extremos
  { a: 2, b: 3, r: .108, z: 'cabeza', u: .82, w: 1.34, h: 4 }, { a: 2, b: 3, r: .062, z: 'cuello', u: -.1, w: .42, h: 3 }, { a: 0, b: 1, r: .165, z: 'pecho', u: .55, w: 1.02, h: 2 }, { a: 4, b: 7, r: .085, z: 'pecho', u: .05, w: .95, h: 2 }, { a: 0, b: 1, r: .155, z: 'vientre', u: -.08, w: .45, h: 0 },
  { a: 7, b: 8, r: .056, z: 'brazoD', u: .1, w: 1, h: 11 }, { a: 8, b: 9, r: .046, z: 'brazoD', u: 0, w: .95, h: 12 }, { a: 4, b: 5, r: .056, z: 'brazoI', u: .1, w: 1, h: 6 }, { a: 5, b: 6, r: .046, z: 'brazoI', u: 0, w: 1.1, h: 7 },
  { a: 13, b: 14, r: .082, z: 'piernaD', u: .1, w: 1, h: 18 }, { a: 14, b: 15, r: .058, z: 'piernaD', u: 0, w: 1.05, h: 19 }, { a: 10, b: 11, r: .082, z: 'piernaI', u: .1, w: 1, h: 15 }, { a: 11, b: 12, r: .058, z: 'piernaI', u: 0, w: 1.05, h: 16 } ];
const ATK = {
  alto:    { aim: 'head', wind: [[.18, 1.84, .06], [.15, .8, -.55]], hit: [.02, 1.44, .5], end: [[-.12, .98, .42], [-.3, -.6, .7]], tw: [-.3, .35], name: 'por arriba' },
  derecha: { aim: 'neck', wind: [[.44, 1.52, .0], [.75, .5, -.4]], hit: [.08, 1.34, .5], end: [[-.36, 1.1, .32], [-.9, -.2, .3]], tw: [-.75, .6], name: 'por su derecha' },
  reves:   { aim: 'chest', wind: [[-.26, 1.38, .12], [-.8, .45, -.3]], hit: [.08, 1.28, .5], end: [[.5, 1.2, .3], [.9, -.05, .35]], tw: [.65, -.5], name: 'de revés' },
  pierna:  { aim: 'leg', wind: [[.42, 1.3, .02], [.8, .35, -.3]], hit: [.12, .98, .48], end: [[-.3, .85, .35], [-.9, -.1, .4]], tw: [-.6, .5], name: 'abajo' },
  estoque: { aim: 'chest', wind: [[.28, 1.16, -.04], [-.08, .1, 1]], hit: [.05, 1.36, .62], end: [[.05, 1.34, .6], [0, 0, 1]], tw: [-.5, .4], name: 'de punta', thrust: true },
};

