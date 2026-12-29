/* ---------- Cuerpos: piel articulada sobre la malla de MakeHuman, movida por la física ---------- */
const HU = ['pelvis', 'spine', 'chest', 'neck', 'head', 'claL', 'uaL', 'faL', 'twL', 'haL', 'claR', 'uaR', 'faR', 'twR', 'haR', 'thL', 'shL', 'foL', 'thR', 'shR', 'foR', 'eyL', 'eyR'], HI = Object.fromEntries(HU.map((h, i) => [h, i]));
const _x = V(), _y = V(), _z = V(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
/* base con y hacia el hueso y z lo más cerca posible de la pista */
function base(m, o, y, z) { _y.copy(y).normalize(); _z.copy(z).addScaledVector(_y, -z.dot(_y)); if (_z.lengthSq() < 1e-7) { _z.set(0, 0, 1).addScaledVector(_y, -_y.z); if (_z.lengthSq() < 1e-5) _z.set(1, 0, 0); } _z.normalize(); _x.crossVectors(_y, _z); return m.makeBasis(_x, _y, _z).setPosition(o); }
const SK = { mats: () => HU.map(() => new THREE.Matrix4()) };
const _u = V(), _s = V(), _f1 = V(), _f2 = V(), _t = V(), _w = V(), _v1 = V(), _v2 = V();
class Cuerpo {
  constructor(nombre, escala, op = {}) {
    const P = Pack.bin.gente, d = this.d = P.h.var[nombre], S = this.S = escala; this.J = {}; for (const k in d.j) { const v = V(...d.j[k]); if (!/^g[an]/.test(k)) v.multiplyScalar(S); this.J[k] = v; }
    const J = this.J; this.rest = this.particulas(); this.B = SK.mats(); this.R = SK.mats(); this.vivo = { fwd: V(0, 0, 1), head: V(0, 0, 1), dR: J.gaR.clone(), dL: J.gaL.clone(), sR: J.gR.clone().sub(J.wR), sL: J.gL.clone().sub(J.wL), foL: V(0, 0, 1), foR: V(0, 0, 1), plano: 1, reposo: 1 };
    this.wl = { L: null, R: null }; this.huesos(this.rest, this.R); for (const s of 'LR') this.wl[s] = J['w' + s].clone().applyMatrix4(this.R[HI['ha' + s]].clone().invert()); this.huesos(this.rest, this.R); this.eye = ['eyL', 'eyR'].map(k => J[k].clone().applyMatrix4(this.R[HI.head].clone().invert()));
    this.g = new THREE.Group(); this.bones = HU.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; }); const inv = this.R.map(m => m.clone().invert().multiply(new THREE.Matrix4().makeScale(S, S, S))); this.sk = new THREE.Skeleton(this.bones, inv); this.un = { uH: { value: Array.from({ length: 14 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uHd: { value: Array.from({ length: 14 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uBarro: { value: 0 } };
    for(const s of 'LR'){
      this.un['uMano'+s]={value:V(...d.j['g'+s])}
      this.un['uEje'+s]={value:V(...d.j['ga'+s]).normalize()}
      this.un['uMune'+s]={value:V(...d.j['w'+s])}
    }
    this.nh = 0; this.up = {
      uAbertura:{value:0},
      uRetrato:{value:new THREE.Vector4(realceRostro.orbita,realceRostro.ceja,realceRostro.ala,realceRostro.tinte)},
      uRasgos:{value:new THREE.Vector4(d.j.eyL[1]<1.53?1.08:1,
        d.partes.some(part=>part.n==='barba')?1:0,
        ({fray:1.3,tome:1,bruna:.45,lope:.65})[nombre]||.8,d.partes.some(t=>t.n==='cofia'||t.n==='almofar')?0:d.alto)},
      uSudor: { value: .1 }, uSucio: { value: op.sucio || .25 }, uRubor: { value: .2 }, uOjo: { value: V(...d.j.eyL) }, uPelo: { value: V(...d.pelo).multiplyScalar(.55) } }; this.parts = {}; this.mo = { ojos: 0, boca: 0, furia: 0, dolor: 0 }; this.meshes = [];
  }
  particulas() { const J = this.J, c = J.sL.clone().add(J.sR).multiplyScalar(.5); c.y -= .03 * this.S; const h = V(0, (J.eyL.y + J.eyR.y) / 2 + .004, J.hea.z); return [J.pel.clone(), c, J.nec.clone(), h, J.sL.clone(), J.eL.clone(), J.gL.clone(), J.sR.clone(), J.eR.clone(), J.gR.clone(), J.iL.clone(), J.kL.clone(), J.fL.clone(), J.iR.clone(), J.kR.clone(), J.fR.clone()]; }
  /* de partículas a matrices de hueso */
  huesos(p, M) {
    const v = this.vivo, R = v.reposo; _t.subVectors(p[1], p[0]).normalize(); _v1.subVectors(p[10], p[13]).normalize(); _f1.crossVectors(_v1, _t); base(M[0], p[0], _t, _f1); const pf = this._pf || (this._pf = V()); pf.copy(_f1).normalize();
    _u.subVectors(p[2], p[1]).normalize().lerp(_t, .55); _v1.subVectors(p[4], p[7]).normalize(); _f2.crossVectors(_v1, _u); base(M[2], p[1], _u, _f2); const cf = this._cf || (this._cf = V()); cf.copy(_f2).normalize();
    _q1.setFromRotationMatrix(M[0]).slerp(_q2.setFromRotationMatrix(M[2]), .5); M[1].makeRotationFromQuaternion(_q1).setPosition(_w.copy(p[0]).lerp(p[1], .5));
    _u.subVectors(p[3], p[2]);
    _s.copy(_u).normalize().lerp(_t, .35)
    // La columna guía el ladeo. La mirada gobierna la inclinación del cráneo.
    if (!R && _s.lengthSq()>.1) {
      const k=clamp(_s.dot(v.head),-.62,.62)
      _s.addScaledVector(v.head,-k*.86)
    }
    base(M[4], p[3], _s, v.head); base(M[3], p[2], _u, _s.copy(cf).lerp(v.head, .5));
    for (const [s, a, e, h, i, k, f] of [['L', 4, 5, 6, 10, 11, 12], ['R', 7, 8, 9, 13, 14, 15]]) {
      const sg = s === 'L' ? 1 : -1, ha = M[HI['ha' + s]]; // mano: el eje del agarre sigue el arma
      _u.subVectors(p[h], p[e]); if (R) _u.copy(v['s' + s]); base(ha, p[h], v['d' + s], _u); _w.copy(this.wl[s] || this.J['w' + s]); if (this.wl[s]) _w.applyMatrix4(ha); const wr = this['_w' + s] || (this['_w' + s] = V()); wr.copy(_w);
      _u.subVectors(p[e], p[a]).normalize(); _s.subVectors(wr, p[e]).normalize(); _f1.copy(_s).addScaledVector(_u, -_s.dot(_u)); const fl = _f1.length(); _f1.lerp(_v2.copy(cf).multiplyScalar(.35), clamp(1 - fl * 2.5, 0, 1)); if (R) _f1.set(0, 0, 1);
      base(M[HI['ua' + s]], p[a], _u, _f1); _f2.copy(_f1).addScaledVector(_u, -_f1.dot(_u)).normalize(); _v1.crossVectors(_u, _f2); _v2.crossVectors(_v1, _s); if (R) _v2.set(0, 0, 1); base(M[HI['fa' + s]], p[e], _s, _v2);
      // el antebrazo reparte el giro de la muñeca
      const hz = _t.setFromMatrixColumn(ha, 1); if (R) this['tz' + s] = hz.clone().transformDirection(M[HI['fa' + s]].clone().invert()); const zz = this['tz' + s] ? _w.copy(this['tz' + s]).transformDirection(M[HI['fa' + s]]) : _w.copy(_v2); _q1.setFromUnitVectors(proj(zz, _s), proj(hz, _s)); const lim = clamp(2 * Math.acos(clamp(Math.abs(_q1.w), 0, 1)), 0, 2.4); _q2.identity().slerp(_q1, lim > 0 ? .62 : 0); base(M[HI['tw' + s]], p[e], _s, _v2); const o = _v1.setFromMatrixPosition(M[HI['tw' + s]]); M[HI['tw' + s]].setPosition(0, 0, 0).premultiply(_m2.makeRotationFromQuaternion(_q2)).setPosition(o);
      const c = R ? this.J['c' + s] : _w.copy(this['cl' + s]).applyMatrix4(M[2]); if (R) this['cl' + s] = this.J['c' + s].clone().applyMatrix4(M[2].clone().invert()); base(M[HI['cla' + s]], c, _u.subVectors(p[a], c), cf);
      _u.subVectors(p[k], p[i]).normalize(); _s.subVectors(p[f], p[k]).normalize(); _f1.copy(_u).multiplyScalar(_s.dot(_u)).sub(_s); const b = _f1.length(); _f1.lerp(_v2.copy(pf).multiplyScalar(.35), clamp(1 - b * 2.5, 0, 1)); if (R) _f1.set(0, 0, 1); base(M[HI['th' + s]], p[i], _u, _f1); _f2.copy(_f1).addScaledVector(_u, -_f1.dot(_u)).normalize(); _v1.crossVectors(_u, _f2); _v2.crossVectors(_v1, _s); if (R) _v2.set(0, 0, 1); base(M[HI['sh' + s]], p[k], _s, _v2);
      if (R || v.plano) { const F = v['fo' + s]; base(M[HI['fo' + s]], p[f], UP, F); if (!R && v['pi' + s]) { _m2.makeRotationX(v['pi' + s]); M[HI['fo' + s]].multiply(_m2); } } else { base(M[HI['fo' + s]], p[f], _u.copy(_s).negate(), _v2.addScaledVector(_s, .5)); }
    }
    if (R) v.reposo = this.wl.L ? 0 : 1; return M;
  }
  pose(p) {
    this.huesos(p,this.B)
    // Compresión por articulación, incluso al reproducir una pose sin reloj.
    if(this.un.uFlexion){
      const flex=this.un.uFlexion.value
      for(const i of [4,7]){
        const dot=_u.subVectors(p[i+1],p[i]).normalize().dot(_s.subVectors(p[i+2],p[i+1]).normalize())
        flex[i===4?'x':'y']=clamp(.74*(1-dot),0,1)
      }
    }
    for (let i = 0; i < 21; i++) this.bones[i].matrixWorld.copy(this.B[i]); this.bones[21].matrixWorld.copy(this.B[4]); this.bones[22].matrixWorld.copy(this.B[4]);
  }
  geo(n) {
    const P = Pack.bin.gente, r = this.d.partes.find(q => q.n === n); if (!r) return null; const g = new THREE.BufferGeometry(), p = Pack.arr(P, r.p), f = new Float32Array(p.length); for (let i = 0; i < p.length; i++) f[i] = p[i] / 32767 * 2.4; g.setAttribute('position', new THREE.BufferAttribute(f, 3)); const n4 = Pack.arr(P, r.nr), N = new Float32Array(r.v * 3); for (let i = 0; i < r.v; i++) for (let k = 0; k < 3; k++) N[i * 3 + k] = n4[i * 4 + k] / 127; g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); if (r.uv) { const u = Pack.arr(P, r.uv), U = new Float32Array(u.length); for (let i = 0; i < u.length; i++) U[i] = u[i] / 32767 * 8; g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); } if (r.c) g.setAttribute('color', new THREE.BufferAttribute(Pack.arr(P, r.c).slice(), 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(Pack.arr(P, r.si).slice(), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(Pack.arr(P, r.sw).slice(), 4, true)); g.setIndex(new THREE.BufferAttribute(Pack.arr(P, r.i).slice(), 1));
    if (r.m) { g.morphAttributes.position = r.m.map(m => { const a = Pack.arr(P, m), b = new Float32Array(a.length); for (let i = 0; i < a.length; i++) b[i] = a[i] / 32767 * .06; return new THREE.BufferAttribute(b, 3); }); g.morphTargetsRelative = true; }
    if(r.m && ['piel','barba','cejas'].includes(n)){
      const [dx,y,z]=this.d.j.eyL, scale=Math.abs(dx)/.03083
      GNM.gnmRetarget(g,[0,y,z],[scale,scale],[
        ['blink',.12,.95],['breath',.17,.90],['focus',.62,.76],['strain',.60,.8]
      ])
    }
    g.userData = r; return g;
  }
  add(n, mat, o = {}) { const g = o.geo || this.geo(n); if (!g) return null; const m = new THREE.SkinnedMesh(g, mat); m.bindMode = THREE.DetachedBindMode; m.bind(this.sk, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = o.sombra !== false; m.receiveShadow = true; if (o.capa) m.layers.set(o.capa); this.g.add(m); this.parts[n] = m; this.meshes.push(m); return m; }
  piel(o) { const m = pbr({ tipo: 'piel', vc: true, g: this.un, un: this.up, key: 'piel', frag: sombraInterior }); if (this.d.partes.some(q => q.n === 'manos') && !(o && o.sinManos)) this.add('manos', m, o); return this.d.partes.some(q => q.n === 'piel') ? this.add('piel', m, o) : null; }
  pelo(n,col) {
    if(!this.parts.piel)return
    const material=pbr({vc:true,tono:0xffffff,rug:.68,doble:true,key:'fibra'})
    material.color.setRGB(...col).multiplyScalar(.69)
    return this.add(n,material,{geo:fibras(this,n),sombra:false})
  }
  ojos(col) {
    const r = this.d.ojoR * this.S * .967
    const m=pbr({key:'ojo',un:{ic:{value:V(...col)},uRetrato:this.up.uRetrato},frag:f=>f
      .replace('varying vec2 vU;uniform','varying vec2 vU;uniform vec3 ic;uniform vec4 uRetrato;uniform')
      .replace('#include <color_fragment>',`
        vec3 d=normalize(vR);
        float a=acos(clamp(d.z,-1.,1.)),an=atan(d.y,d.x);
        float ir=1.-smoothstep(.386,.433,a),pu=1.-smoothstep(.147,.169,a);
        float giro=.7*sin(an*7.)+.3*sin(an*19.);
        vec2 rad=vec2(cos(an),sin(an));
        float st=.39+.98*n3(vec3(rad*15.,a*11.))+.32*n3(vec3(rad*49.,a*4.));
        float vena=smoothstep(.76,.85,n3(vec3(rad*17.,a*5.+giro)))*smoothstep(.56,1.02,a);
        vec3 sc=mix(vec3(.54,.48,.42),vec3(.29,.12,.094),min(1.,smoothstep(.45,1.,a)+.4*vena));
        vec3 iris=mix(ic*ic,vec3(dot(ic*ic,vec3(.21,.72,.07))),.29)*st*.94;
        iris*=1.-.87*smoothstep(.33,.45,a);
        iris*=.87+.2*sin(an*46.+a*9.+giro)*smoothstep(.22,.31,a);
        iris+=vec3(.034,.015,.002)*exp(-abs(a-.22)*29.);
        vec3 c=mix(sc,iris,ir);
        c=mix(c,vec3(.002),pu);
        // La sombra del párpado se prolonga sobre el iris y la esclerótica.
        float sombra=smoothstep(-.20,.32,d.y+.23*d.x*d.x);
        c*=1.-.73*sombra;
        c*=1.-.57*uRetrato.x;
        diffuseColor.rgb=c;
        gRug=.085;`)
      .replace('#include <opaque_fragment>',`
        vec3 refleja=reflect(-normalize(vViewPosition),normal);
        vec3 cielo=mat3(viewMatrix)*normalize(vec3(-.28,.58,.76));
        // El reflejo migra con la cámara sobre la cúpula de la córnea.
        vec2 ventana=normal.xy-normalize(vViewPosition).xy-vec2(-.084,.075);
        float reflejo=.33*smoothstep(.987,.998,dot(refleja,cielo))+
            .68*exp(-dot(ventana,ventana)*825.);
        outgoingLight*=1.-.65*uRetrato.x*sombra;
        reflejo*=1.-smoothstep(.38,.76,a);
        outgoingLight+=vec3(.78,.90,1.)*reflejo*(1.-smoothstep(.19,.42,d.y));
        #include <opaque_fragment>`)
    })
    this.eg = [0, 1].map(() => { const e = mesh(new THREE.SphereGeometry(r, 40, 32), m); e.matrixAutoUpdate = false; e.castShadow = false; e.frustumCulled = false; this.g.add(e); return e; });
  }
  mirar(t) {
    if(!this.eg)return
    const H=this.B[4], center=_u.copy(this.eye[0]).lerp(this.eye[1],.5).applyMatrix4(H)
    const goal=_v2.subVectors(t,center)
    if(goal.lengthSq()<.00001)goal.setFromMatrixColumn(H,2)
    goal.setLength(Math.max(1.15,goal.length())).add(center)
    this.eg.forEach((e,i)=>{
      const o=_w.copy(this.eye[i]).applyMatrix4(H)
      const z=_f1.setFromMatrixColumn(H,2),d=_f2.subVectors(goal,o).normalize()
      const a=d.angleTo(z),lim=.36
      if(a>lim)d.lerp(z,1-lim/a).normalize()
      _y.setFromMatrixColumn(H,1);_x.crossVectors(_y,d).normalize();_y.crossVectors(d,_x)
      e.matrix.makeBasis(_x,_y,d).setPosition(o)
    })
  }
  cara() { const m = this.mo; this.up.uAbertura.value=m.boca; for (const k of ['piel', 'dientes', 'barba', 'cejas', 'pelo']) { const q = this.parts[k]; if (q && q.morphTargetInfluences) { const i = q.morphTargetInfluences; i[0] = .155 + .845 * m.ojos; i[1] = m.boca; i[2] = m.furia; i[3] = m.dolor; } } }
  /* herida: del punto del mundo a la pose de reposo, para que quede pegada a la ropa */
  herida(b, pt, dir, r, punta=false) { if(!Opc.sangre)return; const i = this.nh++ % 14, inv = this.B[b].clone().invert(), q = pt.clone().applyMatrix4(inv).applyMatrix4(this.R[b]).multiplyScalar(1 / this.S), d = dir.clone().transformDirection(inv).transformDirection(this.R[b]); Sangre.marca(this,q,d,r,punta); return i; }
  punos(lino){
    const mat=pbr({tipo:'cuero',t:'cuero',esc:5,tono:lino?0x875938:0x6b4732,rug:.72,key:'bocamanga',
      frag:f=>f.replace('float moj=',`
        // Hilo encerado dentro de dos ranuras. Se desvanece por debajo de un píxel.
        float dy=abs(abs(vR.y+.0325)-.016);
        float cy=atan(vR.x,vR.z)*6.366198;
        float dx=(fract(cy+.5)-.5)*.007;
        float fw=max(.00014,fwidth(vR.y));
        float surco=(1.-smoothstep(.001,.0018+fw,dy))*(1.-smoothstep(.001,.004,fw));
        float hilo=(1.-smoothstep(.00044,.00082+fw,length(vec2(dx*.27,dy))))*surco;
        float filo=smoothstep(.020,.025,abs(vR.y+.0325));
        diffuseColor.rgb*=1.-surco*.67+filo*.4;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.38,.22,.10),hilo*.88);
        gRug*=1.-filo*.26;
        float moj=`)})
    for(const k of 'LR'){
      const b=HI['tw'+k], q=lino?.92:.985
      const pieza=lathe([[.029,-.063],[.049*q,-.064],[.052*q,-.061],[.052*q,-.056],
        [.049*q,-.054],[.044*q,-.011],[.046*q,-.009],[.046*q,-.005],[.043*q,-.003],
        [.036*q,.006],[.026,.006],[.026,-.063]],mat,40)
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4, r=.0462*q
        const clavo=mesh(new THREE.SphereGeometry(.0037,10,6),M.brass,Math.sin(a)*r,-.0325,Math.cos(a)*r)
        clavo.rotation.y=a; clavo.scale.z=.55; pieza.add(clavo)
      }
      pieza.scale.set(this.S,.88*this.S,.94*this.S)
      pieza.frustumCulled=false
      this.rigido(b,pieza)
      pieza.userData.lado=k
    }
  }
  rigido(b, o) {
    // Unir remaches y placas sólo dentro de un mismo hueso. Las crines siguen libres.
    o.updateMatrixWorld(true)
    const batches=new Map()
    o.traverse(child=>{
      if(!child.isMesh || !child.geometry.index || !Object.values(M).includes(child.material)) return
      if(!batches.has(child.material)) batches.set(child.material,[])
      batches.get(child.material).push(child)
    })
    const inv=o.matrixWorld.clone().invert()
    for(const [mat,parts] of batches) if(parts.length>1){
      const geo=THREE.mergeGeometries(parts.map(part=>part.geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv,part.matrixWorld))))
      if(!geo) throw Error('Geometría de armadura incompatible')
      const q=mesh(geo,mat); q.frustumCulled=false; q.castShadow=parts[0].castShadow
      for(const part of parts){part.removeFromParent();part.geometry.dispose()}
      o.add(q)
    }
    o.matrixAutoUpdate = false; o.userData.b = b; if (!o.userData.m) { o.updateMatrix(); o.userData.m = o.matrix.clone(); } (this.rig = this.rig || []).push(o); this.g.add(o); return o; }
  mover() { if (this.rig) for (const o of this.rig) { o.matrix.multiplyMatrices(this.B[o.userData.b], o.userData.m); if(o.userData.lado)o.matrix.setPosition(this['_w'+o.userData.lado]); o.matrixWorldNeedsUpdate = true; } }
  dispose() { this.g.traverse(o => { if (o.isMesh) { if(!o.geometry.userData.forja) o.geometry.dispose(); if (o.material.dispose && !Object.values(M).includes(o.material)) o.material.dispose(); } }); this.sk.dispose(); }
}
const _m2 = new THREE.Matrix4(); const _pj = [V(), V()]; let _pi = 0;
function proj(v, n) { const o = _pj[_pi = 1 - _pi]; o.copy(v).addScaledVector(n, -v.dot(n)); return o.lengthSq() < 1e-8 ? o.set(1, 0, 0) : o.normalize(); }

/* ---------- Falda: tela simulada que choca con las piernas ---------- */
class Falda {
  constructor(mat, r0, largo, vuelo, N = 30, M_ = 7) {
    this.N=N; this.M=M_; this.L=largo; this.r0=r0; this.vuelo=vuelo
    const n=N*(M_+1)
    this.p=new Float32Array(n*3);this.o=new Float32Array(n*3);this.rs=largo/M_
    // Detalle entre los nodos físicos. No multiplica las colisiones de tela.
    const g=this.g=new THREE.BufferGeometry(),W=N*2+1,vv=W*(M_+1)
    this.gp=new Float32Array(vv*3);this.gn=new Float32Array(vv*3)
    g.setAttribute('position',new THREE.BufferAttribute(this.gp,3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('normal',new THREE.BufferAttribute(this.gn,3).setUsage(THREE.DynamicDrawUsage))
    const uv=new Float32Array(vv*2),rp=new Float32Array(vv*3),id=[]
    const pl=this.pliegues=new Float32Array(vv*2)
    for(let j=0;j<=M_;j++)for(let i=0;i<W;i++){
      const k=j*W+i,u=j/M_,a=i/(W-1)*2*Math.PI
      uv[k*2]=(a-Math.PI)*r0
      uv[k*2+1]=-j*this.rs
      rp.set([Math.sin(a)*(r0+vuelo*u),.95-j*this.rs,Math.cos(a)*(r0+vuelo*u)],k*3)
      const linea=a*10+.76*Math.sin(a*3+.5)+.42*Math.sin(5*a-1.3*u)+.58*u*Math.sin(2*a)
      const arista=.5+.5*Math.cos(linea)
      pl[2*k]=arista*arista*(.68+.32*Math.sin(3*a+u))+.22*Math.sin(6*a-1+1.6*u)
      pl[2*k+1]=largo*(1-u)
      if(i<W-1&&j<M_)id.push(k,k+W,k+1,k+1,k+W,k+W+1)
    }
    this.corte=pl.slice()
    this.relieve=new Float32Array(vv)
    g.setAttribute('plisado',new THREE.BufferAttribute(pl,2).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('uv',new THREE.BufferAttribute(uv,2))
    g.setAttribute('rp',new THREE.BufferAttribute(rp,3))
    g.setIndex(id)
    this.mesh=new THREE.Mesh(g,mat)
    this.mesh.castShadow=this.mesh.receiveShadow=true;this.mesh.frustumCulled=false;this.ini=false;
  }
  update(dt, C, P, S, inn) { // C: matriz de pelvis
    const { N, M: Q, p, o, rs } = this, dn = Math.min(dt, .033), g = 9.8 * dn * dn, top = this._t || (this._t = V()); const wind = Math.sin(Mundo.t * 1.3) * .5 + .5; const w = (Mundo.am.lluvia ? 2.6 : 1.3) * wind * dn * dn;
    for (let i = 0; i < N; i++) { const a = i / N * 6.2832; top.set(Math.sin(a) * this.r0, this.y0 || .02, Math.cos(a) * this.r0 * .86 + .004).applyMatrix4(C); const k = i * 3; o[k] = p[k]; p[k] = top.x; p[k + 1] = top.y; p[k + 2] = top.z; }
    if (!this.ini) { for (let j = 1; j <= Q; j++) for (let i = 0; i < N; i++) { const a = i / N * 6.2832, r = this.r0 + this.vuelo * j / Q; top.set(Math.sin(a) * r, (this.y0 || .02) - j * rs, Math.cos(a) * r * .85).applyMatrix4(C); const k = (j * N + i) * 3; for (let e = 0; e < 3; e++) p[k + e] = o[k + e] = top.getComponent(e); } this.ini = true; }
    // Verlet con intervalos variables. No acumular velocidad al salir de la pausa o del impacto.
    const mojada=Mundo.am.moja, peso=this.mesh.material.metalness
    const dm=Math.pow(.961-.023*mojada-.014*peso,dn*60)*clamp(dn/(this.ultimoDt||dn||1),0,1.4)
    // Presión normal sobre el paño deformado en el paso anterior. Las
    // costuras superiores no flamean. La malla y la tela mojada ceden menos.
    const fuerza=(1.-.68*peso)*(1.-.38*mojada)*dn*dn
    const brisa=2.4+1.7*wind+2.1*(Mundo.am.lluvia||0)
    if(dn>0)this.ultimoDt=dn
    for (let k = N * 3; k < p.length; k += 3) { const x = p[k], y = p[k + 1], z = p[k + 2]; let vx = (x - o[k]) * dm, vy = (y - o[k + 1]) * dm, vz = (z - o[k + 2]) * dm; const l = Math.hypot(vx, vy, vz); if (l > .006+dn*3.8) { const c = (.006+dn*3.8) / l; vx *= c; vy *= c; vz *= c; } o[k] = x; o[k + 1] = y; o[k + 2] = z;
      const i=k/3,j=Math.floor(i/N),a=3*(j*(N*2+1)+2*(i%N))
      const nx=this.gn[a],nz=this.gn[a+2]
      const rafaga=brisa+1.12*Math.sin(4*Mundo.t+2.1*z+3.7*y)
      const exposicion=nx*rafaga-nz*.81
      const empuje=fuerza*exposicion*Math.abs(exposicion)*.32*(j/Q)
      p[k]=x+vx+empuje*nx+w*.28
      p[k+1]=y+vy-g+empuje*this.gn[a+1]*.36
      p[k+2]=z+vz+empuje*nz-w*.14
    }
    const nd = this.nd || (this.nd = new Float32Array(N * 3)); for (let i = 0; i < N; i++) { const a = i / N * 6.2832, e = C.elements, s = Math.sin(a), c = Math.cos(a), X = e[0] * s + e[8] * c, Z = e[2] * s + e[10] * c, l = Math.hypot(X, Z) || 1; nd[i * 3] = X / l; nd[i * 3 + 2] = Z / l; }
    const caps = [[P[10], P[11], .128 * S], [P[13], P[14], .128 * S], [P[11], P[12], .075 * S], [P[14], P[15], .075 * S]];
    for (let it = 0; it < 4; it++) {
      // Hilos en diagonal resisten el sesgo. La flexión enlaza cada
      // anillo con el segundo vecino sin rigidizar todo el faldón.
      for(let j=0;j<Q;j++){
        const base=j*N, radio=this.r0+this.vuelo*(j+1)/Q
        const arco=2*Math.sin(Math.PI/N)*radio
        const diag=Math.sqrt(rs*rs+arco*arco*.874225)
        for(let i=0;i<N;i++){
          const a=(base+i)*3,b=a+N*3,d=(base+(i+1)%N)*3,c=d+N*3
          this.li(a,b,rs,j ? .5 : 0)
          this.li(b,c,arco,.5,1)
          if(it===0||it===2){
            this.li(a,c,diag,j ? .5 : 0,0,.32)
            this.li(d,b,diag,j ? .5 : 0,0,.32)
            if(j>0)this.li(a-N*3,b,rs*1.985,j>1 ? .5 : 0,0,.51)
          }
        }
      }
      for (let k = N * 3; k < p.length; k += 3) { const ci = (k / 3 % N) * 3, nx = nd[ci], nz = nd[ci + 2]; for (const [A, B, r] of caps) { const dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z; const t = clamp(((p[k] - A.x) * dx + (p[k + 1] - A.y) * dy + (p[k + 2] - A.z) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1); const ex = p[k] - A.x - dx * t, ey = p[k + 1] - A.y - dy * t, ez = p[k + 2] - A.z - dz * t, l = Math.sqrt(ex*ex+ey*ey+ez*ez); const al = ex * nx + ez * nz; if (l < r || (al < 0 && al > -.20 && Math.abs(ex * nz - ez * nx) < r * .9 && t > .02 && t < .98)) { if (al > .3 * l && l > 1e-5) { const q = (r - l) / l; p[k] += ex * q; p[k + 1] += ey * q * .4; p[k + 2] += ez * q; } else { const lat2 = Math.abs(ex * nz - ez * nx), need = Math.sqrt(Math.max(0, r * r - lat2 * lat2 - ey * ey)) - al; if (need > 0) { p[k] += nx * need; p[k + 2] += nz * need; } } o[k] = lerp(o[k], p[k], .3); o[k + 2] = lerp(o[k + 2], p[k + 2], .3); } } }
    }
    // Si un paso se engancha en una cápsula, impedir que se dé la vuelta
    // el bajo. Corregir también el historial de Verlet evita inyectar energía.
    const vertical=smooth((C.elements[5]-.55)/.38)
    if(vertical>0){
      for(let j=1;j<=Q;j++)for(let i=0;i<N;i++){
        const k=(j*N+i)*3,arriba=k-N*3+1
        const exceso=p[k+1]-p[arriba]+rs*.54
        if(exceso>0){
          const q=vertical*exceso
          p[k+1]-=q;o[k+1]-=q
        }
      }
    }
    // Cuando la pierna recoge un paño, el mismo índice de fila puede
    // quedar varios centímetros por encima de la capa que lo envuelve.
    // Muestrear además el anillo a la altura deformada de la sobreveste.
    if(inn){
      const ip=inn.p, stride=3*N
      for(let j=0;j<=Q;j++)for(let i=0;i<N;i++){
        const k=j*stride+i*3,dx=nd[i*3],dz=nd[i*3+2]
        const row=Math.min(inn.M-.001,j*rs/inn.rs)
        let a=(row|0)*stride+i*3, u=row%1
        let limite=dx*lerp(ip[a],ip[a+stride],u)+dz*lerp(ip[a+2],ip[a+stride+2],u)
        if(vertical>.65){
          let lo=i*3
          for(let r=0;r<inn.M;r++,lo+=stride){
            const hi=lo+stride,dy=ip[lo+1]-ip[hi+1]
            if(dy<.001||p[k+1]>ip[lo+1]||p[k+1]<ip[hi+1])continue
            const f=(ip[lo+1]-p[k+1])/dy
            limite=Math.max(limite,dx*lerp(ip[lo],ip[hi],f)+dz*lerp(ip[lo+2],ip[hi+2],f))
            break
          }
        }
        const empuje=Math.max(0,limite+.026-p[k]*dx-p[k+2]*dz)
        p[k]+=dx*empuje;p[k+2]+=dz*empuje
        o[k]+=dx*empuje*.85;o[k+2]+=dz*empuje*.85
      }
    }
    for (let k = N * 3; k < p.length; k += 3) if (p[k + 1] < .02) p[k + 1] = .02;
    const G=this.gp,W=N*2+1,fold=this.corte
    const amort=1-Math.exp(-dn*(25-9*mojada))
    // Los pliegues cambian al acortarse una diagonal. La línea de la
    // costura queda en coordenadas de reposo para que no patine al girar.
    for(let j=0;j<=Q;j++)for(let i=0;i<W;i++){
      const u=(i>>1)%N,v=(u+1)%N,a=(j*N+u)*3,b=(j*N+v)*3,k=j*W+i
      const h=(i&1)*.5,s=j/Q
      // Las zonas tensas se alisan sobre los muslos al avanzar.
      const arco=(this.r0+this.vuelo*s)*2*Math.sin(Math.PI/N)
      const ancho=Math.hypot(p[b]-p[a],p[b+1]-p[a+1],p[b+2]-p[a+2])
      const holgura=clamp((arco-ancho)/arco*4+.33,.065,1)
      const arriba=j?N*3:0
      const sesgo=(p[a+1]-p[b+1])-(p[a+1-arriba]-p[b+1-arriba])
      const tension=clamp(sesgo/arco,-.45,.45)
      const pliegue=fold[2*k]+tension*(.56-.27*s)+.19*fold[2*k]*Math.sin(j*1.46+i*2*Math.PI*3/(W-1))
      const holgado=(.13+.87*holgura)*pliegue
      const previo=this.relieve[k]
      this.relieve[k]=lerp(previo,holgado,amort)
      const cresta=this.relieve[k],relieve=smooth(s*4)*.033*cresta*(1.-.34*mojada-.40*peso)
      this.pliegues[k*2]=cresta
      G[3*k]=lerp(p[a],p[b],h)+relieve*lerp(nd[u*3],nd[v*3],h)
      G[3*k+1]=lerp(p[a+1],p[b+1],h)+cresta*.009*s*s
      G[3*k+2]=lerp(p[a+2],p[b+2],h)+relieve*lerp(nd[u*3+2],nd[v*3+2],h)
    }
    const A=this.g.attributes; A.position.needsUpdate=true
    const nn=this.gn
    for(let j=0;j<=Q;j++)for(let i=0;i<W;i++){
      const k=(j*W+i)*3,l=(j*W+(i+W-2)%(W-1))*3,r=(j*W+(i+1)%(W-1))*3
      const u=(Math.max(0,j-1)*W+i)*3,d=(Math.min(Q,j+1)*W+i)*3
      const ax=G[r]-G[l],ay=G[r+1]-G[l+1],az=G[r+2]-G[l+2]
      const bx=G[u]-G[d],by=G[u+1]-G[d+1],bz=G[u+2]-G[d+2]
      const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,m=Math.hypot(x,y,z)||1
      nn[k]=x/m;nn[k+1]=y/m;nn[k+2]=z/m
    }
    A.normal.needsUpdate=true;A.plisado.needsUpdate=true
  }
  li(a, b, L, wa, soft, rigidez=1) { const p = this.p, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], l = Math.sqrt(dx*dx+dy*dy+dz*dz) || 1e-6; if (soft && l < L) { if (l > L * .72) return; L *= .72; } const k = rigidez*(l - L) / l; p[a] += dx * k * wa; p[a + 1] += dy * k * wa; p[a + 2] += dz * k * wa; p[b] -= dx * k * (1 - wa); p[b + 1] -= dy * k * (1 - wa); p[b + 2] -= dz * k * (1 - wa); }
}
