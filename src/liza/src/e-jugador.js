/* ---------- Jugador en primera persona ---------- */
/* El guante de la espada se ajusta una vez en la pose de reposo.
   Las marcas de cuero viajan con la malla al rotar la muñeca. */
function guanteDeEspada(C,cap){
  const geo=C.geo('guantes')
  const cuero={t:'cuero',esc:6,tono:0x9c7a58,tipo:'cuero',pliegue:1,g:C.un}
  // En el modelo jugador, el pulgar tiene 122 vértices y seis aros de
  // transición hacia la palma. No aplicar estos índices a otro modelo.
  const p=geo.attributes.position
  if(p.count!==3421)return C.add('guantes',pbr(cuero),{...cap,geo})
  const base=C.R[HI.haR],inv=base.clone().invert()
  const marcas=new THREE.BufferAttribute(new Float32Array(p.count*4),4)
  const v=V(),original=geo.attributes.normal.clone()
  const eje=V(1,0,0)
  const curva=(y,a,b,c,d)=>lerp(lerp(d,c,smooth((y+34)/22)),lerp(b,a,smooth((y-10)/22)),smooth((y+12)/22))
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).multiplyScalar(C.S).applyMatrix4(inv).multiplyScalar(1000/C.S)
    const {x,y,z}=v
    if(v.lengthSq()>130*130)continue
    const pulgar=(i>=768&&i<890)||(i>=1490&&i<1550)
    marcas.setXYZW(i,x,y,z,pulgar?2:1)
    if(pulgar){
      // Oposición del pulgar. La falange distal cruza por encima del
      // índice y el mayor, mientras la base queda anclada al carpo.
      const raiz=smooth((z+26)/22),punta=smooth((z+8)/39)
      v.y-=22;v.z+=8
      v.applyAxisAngle(eje,(.48+.24*punta)*raiz)
      v.y+=22;v.z-=8
      v.x+=raiz*(2+3.8*Math.exp(-((z-8)**2)/280))
      v.z+=5.2*punta
    }else if(z>-34){
      // Gradiente continuo también en los puentes entre las falanges.
      const lado=smooth((x+5)/20)*smooth((z+34)/21)
      const presion=smooth((z+22)/33)*lado
      v.y+=presion*curva(y,3.4,1.1,-1,.9)
      v.z+=lado*curva(y,1.9,.15,1.1,2.3)
      v.x+=presion*curva(y,1.3,.3,-.5,-.95)
    }else continue
    v.multiplyScalar(.001*C.S).applyMatrix4(base).multiplyScalar(1/C.S)
    p.setXYZ(i,v.x,v.y,v.z)
  }
  geo.computeVertexNormals()
  const normal=geo.attributes.normal
  for(let i=0;i<p.count;i++)if(!marcas.getW(i)||marcas.getZ(i)<-34){
    normal.setXYZ(i,original.getX(i),original.getY(i),original.getZ(i))
  }
  geo.setAttribute('corte',marcas)
  const mat=pbr({...cuero,key:'guanteEspada',
    vert:s=>s.replace('#include <common>','#include <common>\nattribute vec4 corte; varying vec4 vCorte;')
      .replace('vR=position;', 'vCorte=corte; vR=position;'),
    frag:s=>s.replace('#include <common>','#include <common>\nvarying vec4 vCorte;')
      .replace('float moj=',`
        // Medidas del patrón de cuero en mm. Costura curva del refuerzo
        // del pulgar, pliegues de flexión y sombra bajo el apoyo.
        vec3 h=vCorte.xyz;
        float der=step(.5,vCorte.w);
        float pulgar=smoothstep(1.02,1.89,vCorte.w);
        float palma=der*(1.-pulgar);
        float fino=1.-smoothstep(.75,2.1,length(fwidth(h)));
        float cara=smoothstep(7.,18.,h.x);
        float curva=h.y-12.-.19*h.z-.006*h.z*h.z;
        float parche=length((h.yz-vec2(20.,-3.))*vec2(1.05,.66))-30.;
        float d=mix(parche,curva,pulgar)+.25*sin(.77*h.z);
        float tramo=mix(.96*h.y-.28*h.z,h.z,pulgar);
        float tapado=mix(smoothstep(21.,47.,-h.z),smoothstep(-7.,7.,h.z),pulgar);
        float borde=tapado*cara*der*(1.-smoothstep(28.,34.,h.z));
        float surco=borde*exp(-d*d*.62);
        float labio=borde*exp(-pow(abs(d-1.5),2.)*2.3);
        float hilo=labio*smoothstep(-.65,.03,sin(tramo*1.78))*(.15+.85*fino);
        float techo=palma*cara*(1.-smoothstep(13.,27.,abs(h.y-9.+h.z*.56)))*(1.-smoothstep(20.,36.,abs(h.z)));
        float pinza=pulgar*smoothstep(-11.,7.,h.z)*(1.-smoothstep(16.,29.,h.x));
        float junta=h.z-10.+.24*(h.y-20.)+.18*(h.x-34.);
        float arruga=pulgar*cara*exp(-.018*junta*junta)*(.5+.5*cos(junta*1.48+.36*sin(h.y*.41)));
        float doblez=h.z-14.+.15*h.y+1.6*sin(h.y*.255)+1.2*sin(h.x*.28);
        float falange=palma*cara*smoothstep(-24.,4.,h.z);
        float raya=exp(-.054*doblez*doblez)*pow(.5+.5*cos(doblez*1.56),3.);
        arruga=arruga*.58+falange*raya*.65;
        float ocl=1.-.41*techo-.40*pinza;
        cav*=ocl;
        diffuseColor.rgb*=ocl*(1.-.05*der+.15*pulgar-.47*surco-.22*arruga+.27*labio);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.22,.098),hilo*.64);
        gRug=mix(gRug,clamp(gRug+surco*.18-.085*pulgar*cara,.22,.86),der);
        float moj=`)
      .replace('float desgaste=fb(vR*85.);',`
        normal=mix(normal,bmp(normal,.00032*labio+.00019*hilo-.00045*surco-.00036*arruga),der);
        float desgaste=fb(vR*85.);`)
  })
  return C.add('guantes',mat,{...cap,geo})
}

class Player {
  constructor(gear, weapon) {
    this.gear = gear; this.body = new Body(gear); this.blade = new Blade(weapon, { mh: 2.4 }); this.x = 0; this.zz = 2.9; this.yaw = Math.PI; this.eye = V(0, 1.64, 2.9); this.alive = true; this.breath = 100; this.Ht = V(); this.Tt = V(); this.H0 = V(); this.T0 = V(); this.lunge = 0; this.kick = V(); this.kv = V(); this.fall = 0; this.t = 0; this.fwd = V(0, 0, -1); this.right = V(1, 0, 0); this.pitch = -.06; this.apoyos = new Apoyos(); this.pa = Array.from({ length: 16 }, () => V()); this.group = new THREE.Group(); this.build(); this.group.add(this.blade.model); scene.add(this.group); this.targets(); this.blade.h.copy(this.Ht); this.blade.t.copy(this.Tt); this.H0.copy(this.Ht); this.T0.copy(this.Tt);
  }
  dispose() { scene.remove(this.group); this.cu.dispose(); }
  build() { // brazos con anatomía real, manga y guante según el equipo
    const g = this.gear, C = this.cu = new Cuerpo('jugador', 1.03, { sucio: .55 }), cap = { sombra: false }, G = C.un; if (g.body === 'camisa') { C.piel(cap); } const t = { camisa: 'camisa', gambeson: 'gambeson', coraza: 'gambeson', malla: 'malla' }[g.body];
    G.uFlexion={value:new THREE.Vector2()}
    const mt = { camisa: { t: 'lino', esc: 6, tono: 0xcdbd98, tipo: 'tela', pliegue: 1, manga:true }, gambeson: { t: 'lino', esc: 7, tono: 0x8a7652, tipo: 'acolchado', pliegue: 1, manga:true }, malla: { tipo: 'malla', metal: .92, tono: 0xb4b8bc, env: 1.25 } }; if (t === 'malla') C.add('gambeson', pbr({ ...mt.gambeson, tono: 0x7d6f58, g: G }), cap); C.add(t, pbr({ ...mt[t], g: G, doble:true }), cap); if(g.body!=='camisa'){
      if(g.arms==='guanteletes')C.add('guantes',pbr({t:'cuero',esc:6,tono:0x9c7a58,tipo:'cuero',pliegue:1,g:G}),cap)
      else guanteDeEspada(C,cap)
    }
    if (g.arms === 'guanteletes') { const f = { cu: C, spec: { gear: g } }, Rg = (b, ...o) => { const q = new THREE.Group(); q.add(...o); q.traverse(m => { m.frustumCulled = false; m.castShadow = false; }); return C.rigido(HI[b], q); }; for (const s of ['L','R']) Enemy.prototype.manopla.call(f,s,Rg); }
    if(g.arms!=='guanteletes')C.punos(g.body==='camisa')
    C.g.traverse(o => { o.castShadow = false; }); this.group.add(C.g); // sombra propia: un cuerpo simple que sólo se ve en el suelo
    const inv = this.som = new THREE.Group(), sm = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); for (const [r, h, y, x] of [[.17, .42, 1.16, 0], [.10, .10, 1.62, 0], [.10, .70, .48, .11], [.10, .70, .48, -.11]]) { const q = mesh(new THREE.CapsuleGeometry(r, h, 4, 10), sm, x, y, 0); q.receiveShadow = false; q.layers.set(1); inv.add(q); } this.group.add(inv);
  }
  temblor(k) { if (Opc.estable) k *= .15; this.kv.add(_b.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(k)); }
  aim(k, out) { const e = this.eye; return k === 'head' ? out.copy(e) : k === 'neck' ? out.set(e.x, e.y - .14, e.z) : k === 'leg' ? out.set(this.x, .55, this.zz) : out.set(e.x, e.y - .4, e.z); }
  world(l, out, dir) { out.set(0, l.y, 0).addScaledVector(this.right, l.x).addScaledVector(this.fwd, l.z); return dir ? out : out.add(this.eye); }
  targets() {
    const m=this.body.movilidad,k=this.body.esfuerzo(input.half||this.blade.w.two||input.two)
    this.world(input.h,this.Ht)
    this.Ht.addScaledVector(this.fwd,-input.h.z*k*.24)
    this.Ht.y=Math.max(.08,this.Ht.y-k*(.15+.23*Math.max(0,input.h.y+.36)))
    this.world(input.d,_c,true)
    if(k>0||m.aturdido>0){
      _c.y-=(.29*k+.11*m.aturdido)*(.25+.75*(1-Math.abs(_c.y)))
      _c.normalize()
    }
    this.Tt.copy(this.Ht).addScaledVector(_c,this.blade.L)
  }
  update(dt, foe) {
    if(this.body.z.brazoI<=0)input.half=input.two=false
    this.t += dt; const B = this.body; if (this.alive) B.tick(dt); const m=B.movilidad,legs = Math.min(B.frac('piernaD'), B.frac('piernaI'));
    if (this.alive && (B.vit <= 0 || B.z.cabeza <= 0 || B.z.cuello <= 0)) { this.alive = false; this.blade.vh.y -= 1; Snd.grunt(.7); }
    const want = Math.atan2(foe.p[1].x - this.x, foe.p[1].z - this.zz); let da = want - this.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); if (this.alive) this.yaw += da * Math.min(1, dt * 5*(1-.4*m.aturdido-.18*m.tronco)); this.fwd.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); this.right.set(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    if (this.alive) {
      const sp = 1.75 * (.4 + .6 * legs) * (.7 + .3 * this.breath / 100)*(1-.22*m.tronco), mz = clamp(input.mvz + input.adv, -1, 1), dist = Math.hypot(foe.p[1].x - this.x, foe.p[1].z - this.zz); this.lunge = damp(this.lunge, clamp((input.swing - 1.3) / 2.2, 0, 1) + input.th * .6, 9, dt); const reach = this.blade.L + .30, ln = dist > reach && dist < reach + 1.0 ? this.lunge * 1.9*(1-.6*m.piernaD-.23*m.tronco) : 0;
      const lateral=input.mvx*(1-.44*(input.mvx>0?m.piernaI:m.piernaD))
      this.vx = damp(this.vx || 0, (this.right.x * lateral + this.fwd.x * (mz + ln)) * sp, 10, dt); this.vz = damp(this.vz || 0, (this.right.z * lateral + this.fwd.z * (mz + ln)) * sp, 10, dt); this.x += this.vx * dt; this.zz += this.vz * dt; const r = Math.hypot(this.x, this.zz), mr = RING - .3; if (r > mr) { this.x *= mr / r; this.zz *= mr / r; }
      if (dist < .7) { this.x -= this.fwd.x * (.7 - dist); this.zz -= this.fwd.z * (.7 - dist); }
      const ts = this.blade.vt.length(); this.breath = clamp(this.breath + (ts > 6 ? -(ts - 5) * 3.3*(1+.48*m.tronco) : 14*(1-.68*m.tronco)) * dt, 0, 100); this.peso = clamp((this.peso ?? 1) + (ts > 5 ? -2.4 : 3.2*(1-.45*m.brazoD-.29*m.tronco)) * dt, 0, 1); // un tajo necesita preparación: agitar sin parar deja el golpe sin cuerpo detrás
    } else this.fall = Math.min(1, this.fall + dt * 1.15);
    const zancada=.62-.18*(this.pie?m.piernaI:m.piernaD),vv = Math.hypot(this.vx || 0, this.vz || 0); this.sd = (this.sd || 0) + vv * dt; if (this.alive && this.sd > zancada) { this.sd = 0; this.pie = !this.pie; const o = this.pie ? .12 : -.12; Mundo.pisar(this.x + this.right.x * o, this.zz + this.right.z * o, Math.PI - this.yaw + Math.PI, .8); Snd.paso(this.eye, vv, true); }
    // golpe de cámara (resorte)
    this.kv.addScaledVector(this.kick, -170 * dt).multiplyScalar(Math.exp(-11 * dt)); this.kick.addScaledVector(this.kv, dt);
    const es = Opc.estable ? .15 : 1, mv = vv, bob = Math.sin(this.sd / zancada * Math.PI) * .020 * Math.min(1, mv) * es, dz = B.shock * .0011 * es, f = smooth(this.fall), ey = lerp(1.64 - input.duck * .42 - (1 - legs) * .1 - m.vientre*.075 - m.pecho*.035 + bob + Math.sin(this.t * 1.7) * .004, .2, f * f);
    this.eye.set(this.x, ey, this.zz).addScaledVector(this.right, input.lean * .3*(1-.45*m.tronco) + f * .3 + m.carga*.055).addScaledVector(this.fwd, -.02);
    const look = Math.atan2(foe.p[2].y - .22 - ey, Math.max(.8, Math.hypot(foe.p[1].x - this.eye.x, foe.p[1].z - this.eye.z))); this.pitch = damp(this.pitch, clamp(look, -.75, .3), 5, dt);
    camera.position.copy(this.eye); camera.rotation.set(lerp(this.pitch, .15, f) + this.kick.x * es + Math.sin(this.t * 1.1) * dz, this.yaw + Math.PI + this.kick.y * es + Math.sin(this.t * .8) * dz * 1.4, -input.lean * .09 * es + this.kick.z * es + (this.pie ? 1 : -1) * Math.sin(this.sd / zancada * Math.PI) * .004 * Math.min(1, mv) * es + Math.sin(this.t * .7) * dz * 2 - f * 1.25);
    this.apoyos.avanzar(this, dt); this.H0.copy(this.Ht); this.T0.copy(this.Tt); this.targets(); this.idt = 1 / Math.max(dt, .002);
  }
  step(dt, a) {
    const b = this.blade; if (!this.alive) { b.vh.y -= 9.8 * dt; b.vt.y -= 9.8 * dt; b.integrate(dt); for (const [q, u] of [[b.h, b.vh], [b.t, b.vt]]) if (q.y < .03) { q.y = .03; u.multiplyScalar(.6); u.y = 0; } return; }
    const m=this.body.movilidad,dos=b.w.two||input.half||input.two,control=1-.41*this.body.esfuerzo(dos)-.17*m.aturdido
    const s = (.45 + .55 * this.body.frac('brazoD')) * (.3 + .7 * Math.min(1, this.breath / 40)) * (1 - this.body.shock * .003), grip = dos?(input.half?1.7:1.25)*(1-.55*m.brazoI):1, kh = 950 * s, kt = b.w.quick * b.w.quick * s * grip, ch = 2 * Math.sqrt(kh) * .9, ct = 2 * Math.sqrt(kt) * .82, iv = this.idt;
    for (const c of ['x', 'y', 'z']) { b.vh[c] += ((lerp(this.H0[c], this.Ht[c], a) - b.h[c]) * kh + ((this.Ht[c] - this.H0[c]) * iv * control - b.vh[c]) * ch) * dt; b.vt[c] += ((lerp(this.T0[c], this.Tt[c], a) - b.t[c]) * kt + ((this.Tt[c] - this.T0[c]) * iv * .95 * control - b.vt[c]) * ct) * dt; }
    b.integrate(dt); if (b.t.y < .02) { b.t.y = .02; b.vt.y = Math.abs(b.vt.y) * .1; }
  }
  draw(dt) {
    const b = this.blade; b.orient(dt, V().copy(this.fwd).addScaledVector(this.right, .8)); b.draw(); const d = b.dir(this._d || (this._d = V())), C = this.cu, r = C.rest, p = this.pa, l1 = r[4].distanceTo(r[5]), l2 = r[5].distanceTo(r[6]); const show = this.alive && this.body.z.brazoI>0 && (input.half || b.w.two || input.two); this.sw = damp(this.sw || 0, show ? 1 : 0, 12, dt);
    const apoyo=b.apoyoIzquierdo()
    this.gripS = damp(this.gripS ?? apoyo, input.half ? b.L * .5 : apoyo, 12, dt); const lib = _g.set(0, 0, 0).copy(this.eye).addScaledVector(this.right, -.24).addScaledVector(this.fwd, .30); lib.y -= .66 + .21*this.body.movilidad.brazoI + Math.sin(this.t * 1.7) * .008; const guardia=input.guardia*(1-this.body.movilidad.brazoI)
    if(guardia>.001){
      const mano=this.world(input.libre,_a)
      const hombro=_b.copy(this.eye).addScaledVector(this.right,-.205).addScaledVector(this.fwd,-.11)
      hombro.y-=.275
      mano.sub(hombro).clampLength(.18,l1+l2-.025).add(hombro)
      lib.lerp(mano,guardia)
    }
    p[6].copy(b.h).addScaledVector(d, this.gripS).lerp(lib, 1 - this.sw); p[9].copy(b.h);
    for (const s of [1, -1]) { const S = p[s > 0 ? 7 : 4], E = p[s > 0 ? 8 : 5], H = p[s > 0 ? 9 : 6]; S.copy(this.eye).addScaledVector(this.right, .205 * s).addScaledVector(this.fwd, -.11); S.y -= .275+.055*(s>0?this.body.movilidad.brazoD:this.body.movilidad.brazoI); const v = _h.subVectors(H, S), l = v.length(), mx = l1 + l2 - .03; if (l > mx) S.addScaledVector(v, (l - mx) / l);
      _w.set(0, -1, 0).addScaledVector(this.right, s*(.55+.24*clamp(H.y-S.y+.12,0,.55))).addScaledVector(this.fwd,-.18*clamp(l/mx,0,1))
      guiarCodo(this,s,_w,dt)
      elbow(S,_f.copy(H),l1,l2,_w,E)
    }
    p[2].copy(this.eye); p[2].y -= .14; p[3].copy(this.eye)
    const v = C.vivo; v.fwd.copy(this.fwd); v.head.copy(this.fwd); v.dR.copy(d); v.dL.copy(d).lerp(_w.copy(this.fwd).multiplyScalar(.35).addScaledVector(UP, .9).addScaledVector(this.right, .25).normalize(), 1 - this.sw).normalize(); if(guardia>.001)v.dL.lerp(this.world(input.palma,_a,true),guardia*(1-this.sw)).normalize()
    v.foL.copy(this.fwd); v.foR.copy(this.fwd); C.pose(p); C.mover(); C.g.visible = this.alive;
    this.apoyos.pies.forEach((foot,i)=>Mundo.apoyo(2+i,foot.p,foot.yaw+(i?-.5:.12),this.apoyos.ankle))
    this.som.position.set(this.x, 0, this.zz); this.som.rotation.y = this.yaw; this.som.visible = this.alive; C.up.uSudor.value = damp(C.up.uSudor.value, 1 - this.breath / 100, .5, dt);
  }
}

/* ---------- Choques ---------- */
const Combat = {
  time: 0, bb: { on: false, last: -9, sep: V(), inside: false, far: true }, gcd: -9, cam: 0, lig: 0,
  pa: V(), pb: V(), va: V(), vb: V(), d: V(), J: V(),
  step(dt, pl, en) {
    this.time += dt; if (pl.alive) this.steel(pl, en); this.mine(pl, en, dt);
    if (pl.alive && en.armed) {
      this.theirs(pl, en)
      limitarHoja(en.blade, pl.pa[0], pl.pa[1], .176, dt)
      en.seguirPuño()
    }
    if (pl.alive) limitarHoja(pl.blade, en.p[0], en.p[1], .17, dt)
  },
  steel(pl, en) { // hoja contra hoja
    if (!en.armed || en.st === 'suelo' || en.st === 'muerto') return; const A = pl.blade, B = en.blade, S = this.bb, atk = en.st === 'golpe' || en.st === 'arma';
    closest(A.h, A.t, B.h, B.t); const R = atk ? .07 : .034, s = CL.s, t = CL.t, ins = s > .02 && s < .995 && t > .02 && t < .995; let n = this.J.copy(CL.n), depth = R - CL.d;
    if (CL.d < .3 && ins && S.inside && S.sep.dot(CL.n) < 0) { n.copy(S.sep).normalize(); depth = R + CL.d; } else if (CL.d > 1e-4) S.sep.copy(CL.n); S.inside = ins && CL.d < .3;
    if (depth <= 0 || !(s > .05 && t > .05)) { if (CL.d > R + .05) S.on = false; return; }
    A.vel(s, this.va); B.vel(t, this.vb); const rel = this.d.subVectors(this.va, this.vb), vn = rel.dot(n), sp = rel.length();
    const wood=A.id==='garrote'||B.id==='garrote'
    const slide=Math.sqrt(Math.max(0,sp*sp-vn*vn))
    if(S.on&&this.time-S.last>.08)Snd.roce(slide,CL.a,wood)
    if(vn<0){
      // La masa efectiva tiene que coincidir con la que usa impulse, incluso a media espada.
      const mass=1/(A.inv(s)+B.inv(t))
      const rebound=wood?.16:lerp(.21,.32,Math.min(1,-vn/5))
      const j=-(1+rebound)*vn*mass
      const drag=Math.min(mass,(wood?.32:input.half?.19:.115)*j/Math.max(.00001,slide))
      const J=_a.copy(n).multiplyScalar(j+vn*drag).addScaledVector(rel,-drag)
      A.impulse(s,J);A.vibrar(s,J)
      J.negate();B.impulse(t,J);B.vibrar(t,J)
    }
    A.shift(s, _a.copy(n).multiplyScalar(Math.min(depth, .08) * .5)); B.shift(t, _a.copy(n).multiplyScalar(-Math.min(depth, .08) * .5));
    if (!S.on && this.time - S.last > .12 && sp > 1.6) {
      S.on = true; S.last = this.time; const impact=clamp(Math.max(0,-vn)+.22*slide,.4,sp)
      const astilla=wood&&impact>=3.25?n.clone().multiplyScalar(A.id==='garrote'?-1:1):null
      Grab.cruce(CL.a,impact,en.st==='golpe'&&!en.struck,wood,s,t,astilla)
      if(astilla)FX.astillas.cortar(CL.a,astilla,impact)
      Snd.clang(impact,wood,CL.a,s,t,A.L,B.L)
      Haptic(impact*12,clamp(impact*.065,.09,.85))
      if(!wood&&impact>4)FX.spark(CL.a,Math.min(12,impact|0),rel,n)
      pl.temblor(Math.min(.26,impact*.02))
      if (en.st === 'golpe' && !en.struck) { en.struck = true; en.set('recobra')
        // Una parada sobre el débil de su espada abre más la guardia.
        en.apertura=clamp(.16+.14*t+.12*(1-s)+.08*(en.tired||0)-.10*en.skill,.12,.43)
        en.combo=false;en.react=undefined
        en.weak[9] = en.weak[16] = .8; en.next = Math.max(en.next, .9); Game.parada(sp, A.vt.length()); Mundo.vitorea(.35, 0); Snd.cheer(.3); Game.stop = .05; }
      else if (en.st === 'para' && sp > 5) say('Te la paró', .8);
    }
  },
  mine(pl, en, dt) { // mi hoja contra su cuerpo
    const A = pl.blade; if (!pl.alive) return; const gy = pl.blade.h;
    for (let i = 0; i < BONES.length; i++) {
      if(en.body.perdidas&&((i===6&&en.body.perdidas&2)||(i===8&&en.body.perdidas&1)||(i===10&&en.body.perdidas&8)||(i===12&&en.body.perdidas&4)))continue
      if (en.pass[i] > this.time) continue; const bn = BONES[i]; en.seg(i, this.pa, this.pb); if (this.pa.distanceToSquared(gy) > 4.4) continue; closest(A.h, A.t, this.pa, this.pb); const R = bn.r + .012; if (CL.d >= R) { en.touch[i] = 0; continue; } const s = CL.s; if (s < .12) continue;
      A.vel(s, this.va); const va = en.v[bn.a], vb = en.v[bn.b], q = lerp(bn.u, bn.w, CL.t); this.vb.copy(va).lerp(vb, clamp(q, 0, 1)); const rel = this.d.subVectors(this.va, this.vb), sp = rel.length(), dir = A.dir(_g), al = rel.dot(dir); let thr = s > .82 && al > 0 ? smooth((al / (sp || 1) - .5) / .3) : 0; const n = _h.copy(CL.n); if (s > .9 && al > 1.3 && (input.th > .1 || input.half)) thr = Math.max(thr, .8); if (thr > .5 && n.dot(dir) > 0) n.copy(dir).negate();
      const vn = rel.dot(n); let soft = false;
      if (!en.touch[i] && this.time - en.hitT[i] > .24 && this.time - this.gcd > .13 && sp > (thr > .5 ? 1.7 : 3.2) && (vn < -.6 || thr > .5)) {
        en.hitT[i] = this.time; const pp = _f.copy(rel).addScaledVector(dir, -al), ed = pp.lengthSq() > .01 ? Math.abs(pp.normalize().dot(A.edge)) : 1; soft = this.land(pl, en, i, bn.z, sp * (1 + thr * 1.15), s, ed, thr, rel); this.gcd = this.time;
      }
      en.touch[i] = 1;
      if (soft) { en.pass[i] = this.time + .22; A.vt.multiplyScalar(.5); A.vh.multiplyScalar(.75); this.push(en, bn, q, _a.copy(rel).multiplyScalar(A.w.mass * .9)); }
      else { if (vn < 0) { const mb = 1 / (MASS[bn.a] + MASS[bn.b]) * 1.6, j = -1.15 * vn / (A.inv(s) + mb); A.impulse(s, _a.copy(n).multiplyScalar(j)); this.push(en, bn, q, _a.copy(n).multiplyScalar(-j)); } A.shift(s, _a.copy(n).multiplyScalar((R - CL.d) * .7)); }
    }
  },
  push(en, bn, q, J) { q = clamp(q, 0, 1); en.v[bn.a].addScaledVector(J, (1 - q) / MASS[bn.a]); en.v[bn.b].addScaledVector(J, q / MASS[bn.b]); },
  /* el rival aprende por dónde le entran los tajos: repetir el mismo eje rinde cada vez menos */
  leer(pl, en, sp, thr, dead) {
    if (dead || thr > .5 || sp < 4.5) return 0; const v = pl.blade.vt, a = Math.atan2(v.y, v.x * pl.right.x + v.z * pl.right.z), o = Math.round(a / (Math.PI / 4)) & 3, D = en.dirs || (en.dirs = new Float32Array(4)); let s = 0; for (const q of D) s += q; const m = (D[o] + .35 * (D[(o + 1) & 3] + D[(o + 3) & 3])) / Math.max(s, 1.5), r = clamp((m - .58) * 3, 0, 1) * (.35 + .65 * en.skill); if (this.time - (en.dirT || -9) > .35) { en.dirT = this.time; for (let i = 0; i < 4; i++) D[i] *= .8; D[o] += 1; }
    return en.st === 'suelo' || en.st === 'tocado' ? r * .4 : r;
  },
  land(pl, en, i, zone, sp, s, ed, thr, rel) {
    if (en.st === 'rendido' || Game.st === 'intro') return false; const dead = en.st === 'muerto', leido = this.leer(pl, en, sp, thr, dead), r = en.body.hit(zone, pl.blade.w, sp, s, ed, thr, input.half, dead ? .2 : (1 - .72 * leido) * (1 - .3 * en.skill) * (.55 + .45 * Math.min(1, pl.breath / 35)) * (1 - (1 - thr) * .72 * (1 - smooth(Math.min(1, (pl.peso ?? 1) / .55))))), pt = CL.b.clone().addScaledVector(CL.n, BONES[i].r * .96), metal = r.mat.metal;
    const mt = armorAt(en.body.gear, zone); if (mt === 'placa') { Snd.placa(sp * .9, pt); FX.spark(pt, Math.min(14, sp * 1.2 | 0)); } else if (mt === 'malla') { Snd.malla(sp, pt); FX.spark(pt, Math.min(5, sp * .4 | 0)); } else if (mt === 'acolchado' || mt === 'paño') Snd.tela(sp, pt); if (r.tot > 3) Snd.meat(sp, r.C + r.P > 8, pt); Haptic(r.tot * 2, .8); en.dolor = Math.min(1, en.dolor + r.tot * .035); if (r.tot > 6) en.boca = 1; const wet = r.C + r.P;
    if (wet > 5) { Sangre.impacto(pt,rel,CL.n,wet,r.kind==='punta'); en.scar(i, pt, r.kind === 'punta' ? UP : pl.blade.dir(V()), r.kind, wet, CL.n); Sangre.filo(pl.blade,Math.min(.96,.16+wet*.016),true); }
    if (dead) return wet > 8; if (r.tot > 1) { Game.stats.hits++; Game.stats.best = Math.max(Game.stats.best, r.tot); }
    const zn = ZONES[zone].name; let m; if (r.tot < 4) m = (pl.peso ?? 1) < .22 && thr < .5 ? 'Sin envión: prepará el tajo' : leido > .45 ? 'Lo vio venir: cambiá el tajo' : metal ? 'El acero aguantó' : ed < .5 && !thr ? 'De plano, sin daño' : 'Apenas lo rozaste'; else if (r.kind === 'punta') m = (r.P > 22 ? 'Estocada honda en ' : 'Punta en ') + zn; else if (r.kind === 'filo') m = (r.C > 26 ? 'Tajo limpio en ' : 'Corte en ') + zn; else m = (r.B > 22 ? 'Golpazo en ' : 'Golpe en ') + zn; say(m, 1.5, r.tot > 20); Game.golpe(r, zone, sp, ed, thr, pl.peso);
    for (const k of [BONES[i].a, BONES[i].b]) en.weak[k] = Math.min(1, en.weak[k] + r.tot * .03); if (zone === 'brazoD') en.weak[9] = en.weak[16] = Math.min(1, r.tot * .05);
    if (r.tot > 9) { Snd.grunt((en.spec.voz || 1) * rand(1.05, 1.25), en.p[3]); if (['guardia', 'arma', 'recobra', 'para'].includes(en.st) || (en.st === 'golpe' && r.tot > 24)) if (this.time > (en.poise || 0) && Math.random() < (.35 + r.tot * .025) * (1 - en.skill * .55)) { en.set('tocado'); en.poise = this.time + .5 + en.skill * 1.6; en.next = Math.min(en.next, lerp(1.6, .25, en.skill)); } Game.stop = clamp(r.tot * .0016, .02, .075); Snd.cheer(clamp(r.tot / 60, .2, 1)); Mundo.vitorea(clamp(r.tot / 45, .2, 1), 0); }
    Miembros.resolver(en,zone,r,rel,i===6||i===8||i===10||i===12)
    return wet > 13;
  },
  theirs(pl, en) { // su hoja contra mí
    const B = en.blade, e = pl.eye, tgt = [['cabeza', e, _d.set(e.x, e.y - .02, e.z), .125], ['cuello', _e.set(e.x, e.y - .12, e.z), _e, .07]];
    const test = (zone, a, b, R, distal=false) => {
      closest(B.h, B.t, a, b); if (CL.d >= R || CL.s < .2) return false; const s = CL.s; B.vel(s, this.va); const sp = this.va.length(), n = this.J.copy(CL.n), vn = this.va.dot(n);
      if (en.st === 'golpe' && !en.struck && sp > 2.4) {
        en.struck = true; const dir = B.dir(_g), al = this.va.dot(dir), thr = s > .8 && al > 0 && en.A.thrust ? smooth((al / sp - .45) / .3) : 0, pp = _f.copy(this.va).addScaledVector(dir, -al), ed = pp.lengthSq() > .01 ? Math.abs(pp.normalize().dot(B.edge)) : 1; const r = pl.body.hit(zone, B.w, Math.min(15, sp) * (1 + thr), s, Math.max(.4, ed), thr, false, .42 + en.skill * .16);
        const side = _a.copy(this.va).normalize().dot(pl.right), dn = -this.va.y / sp; pl.kv.add(_b.set(-dn * 1.6 - .5, -side * 2.6, side * 2.2).multiplyScalar(clamp(.35 + r.tot * .035, .35, 1.7))); if (r.mat.metal) { if (armorAt(pl.gear,zone)==='malla') Snd.malla(sp); else Snd.placa(sp); } if (r.tot > 3) Snd.meat(sp, r.C + r.P > 8); if (r.tot > 8) Snd.grunt(1); Haptic(200, 1); Post.golpe = Math.max(Post.golpe, clamp(r.tot * .03, .15, .8)); if (r.C+r.P>6 && zone.startsWith('brazo')) pl.cu.herida(HI[zone === 'brazoD' ? 'twR' : 'twL'], CL.b.clone(), UP, .03); Hud.hurt(r.tot, side); Snd.cheer(.45); Mundo.vitorea(.6, 1); if (r.C + r.P > 6) { Sangre.impacto(CL.b,this.va,n,r.C+r.P,r.kind==='punta',true); Sangre.filo(en.blade,.38,false); } Game.lastHurt = { zone, by: en.spec, kind: r.kind }; Game.stats.taken++;
        Miembros.resolver(pl,zone,r,this.va,distal)
        say(r.tot < 3 ? 'Tu armadura aguantó' : 'Te dio en ' + ZONES[zone].name, 1.4);
      }
      if (vn < 0) { const j = -1.1 * vn / B.inv(s); B.impulse(s, _a.copy(n).multiplyScalar(j)); } B.shift(s, _a.copy(n).multiplyScalar((R - CL.d) * .5)); return true;
    };
    for (const [z, a, b, R] of tgt) if (test(z, a, b, R)) return;
    const hip = pl.pa[0], ch = pl.pa[1], mid = hip.clone().lerp(ch, .42); if (test('pecho', mid, ch, .19) || test('vientre', hip, mid, .18)) return;
    // Una cápsula por segmento de la pose. Una extremidad perdida deja de
    // interceptar la espada. El remanente proximal sí sigue recibiendo golpes.
    for(const [zona,a,b,c,r,bit] of [
      ['brazoD',7,8,9,.052,2],['brazoI',4,5,6,.052,1],
      ['piernaD',13,14,15,.082,8],['piernaI',10,11,12,.082,4]
    ]){
      const p=pl.pa
      if(test(zona,p[a],p[b],r))return
      if(!(pl.body.perdidas&bit)&&test(zona,p[b],p[c],r*.86,true))return
    }
  }
};
