/* Una lámina del garrote se subdivide según las mediatrices de las semillas.
   Los fragmentos conservan su contorno y espesor real al rotar en la GPU. */
function celdasDeCorte(semillas){
  return semillas.map(([x,y])=>{
    let p=[[-.044,-.017],[.044,-.017],[.044,.017],[-.044,.017]]
    for(const [u,v] of semillas){
      if(u===x&&v===y)continue
      const lado=([a,b])=>(a-(x+u)/2)*(u-x)+(b-(y+v)/2)*(v-y)
      const siguiente=[]
      for(let i=0;i<p.length;i++){
        const a=p[i],b=p[(i+1)%p.length],s=lado(a),t=lado(b)
        if(s<=0)siguiente.push(a)
        if((s<=0)!==(t<=0)){
          const f=s/(s-t)
          siguiente.push([lerp(a[0],b[0],f),lerp(a[1],b[1],f)])
        }
      }
      p=siguiente
    }
    return p
  })
}
class Astillas{
  constructor(){
    const azar=azarDeCampo(77541)
    const servir=Array.from({length:16},()=>[(azar()-.5)*.086,(azar()-.5)*.032])
    const pos=[],centro=[],salida=[],color=[]
    this.celdas=celdasDeCorte(servir)
    this.celdas.forEach((poligono,i)=>{
      const [cx,cy]=servir[i],h=.001+.002*azar(),luz=.55+.75*azar()
      const vel=[(azar()-.5)*2.6,.32+azar()*1.78,.4+azar()*1.65]
      const cara=(a,b,c,k)=>{
        for(const v of [a,b,c]){
          pos.push(v[0]-cx,v[1]-cy,v[2]);centro.push(cx,cy,0)
          salida.push(...vel);color.push(.48*k*luz,.218*k*luz,.071*k*luz)
        }
      }
      for(let j=0;j<poligono.length;j++){
        const a=poligono[j],b=poligono[(j+1)%poligono.length]
        const A=[...a,h],B=[...b,h],C=[...a,-h],D=[...b,-h]
        cara([cx,cy,h],A,B,.41);cara([cx,cy,-h],D,C,1.12)
        cara(A,C,D,.75);cara(A,D,B,.75)
      }
    })
    const geo=new THREE.BufferGeometry()
    for(const [k,p] of Object.entries({position:pos,origen:centro,velocidad:salida,colorBase:color})){
      geo.setAttribute(k,new THREE.Float32BufferAttribute(p,3))
    }
    geo.computeVertexNormals()
    this.lotes=Array.from({length:3},()=>{
      const mat=new THREE.ShaderMaterial({
        uniforms:{edad:{value:1},impulso:{value:1},sol:{value:V()},luz:{value:V()}},
        vertexShader:`attribute vec3 origen,velocidad,colorBase;
          uniform float edad,impulso;
          uniform vec3 sol,luz;
          varying vec3 vColor;
          void main(){
            vec3 eje=normalize(velocidad);
            float a=edad*(15.+velocidad.z*6.);
            vec3 d=position*cos(a)+cross(eje,position)*sin(a)+eje*dot(eje,position)*(1.-cos(a));
            vec3 n=normal*cos(a)+cross(eje,normal)*sin(a)+eje*dot(eje,normal)*(1.-cos(a));
            vec4 w=modelMatrix*vec4(origen+d*(1.-smoothstep(.39,.69,edad))+velocidad*impulso*edad,1.);
            w.y+=edad*(1.22-4.905*edad);
            if(w.y<.006)w.y=-2.;
            vColor=colorBase*(.24+max(0.,dot(mat3(modelMatrix)*n,sol))*luz);
            gl_Position=projectionMatrix*viewMatrix*w;
          }`,fragmentShader:'varying vec3 vColor;void main(){gl_FragColor=vec4(vColor,1.);}'})
      const m=new THREE.Mesh(geo,mat)
      m.visible=false;m.frustumCulled=false;scene.add(m)
      return m
    })
    this.indice=0
  }
  cortar(p,n,fuerza){
    if(fuerza<3.25)return
    const m=this.lotes[this.indice++%this.lotes.length],u=m.material.uniforms
    m.position.copy(p)
    m.quaternion.setFromUnitVectors(V(0,0,1),n.clone().normalize())
    u.edad.value=0;u.impulso.value=clamp(fuerza*.129,.49,1.48)
    u.sol.value.copy(Mundo.sd);u.luz.value.set(...Mundo.am.sol).multiplyScalar(Mundo.sun.intensity*.41)
    m.visible=true
  }
  avanzar(dt){
    for(const m of this.lotes)if(m.visible)m.visible=(m.material.uniforms.edad.value+=dt)<.69
  }
  limpiar(){for(const m of this.lotes)m.visible=false}
}

/* ---------- Partículas ---------- */
const FX = {
  drops: [], sparks: [], pufs: [], di: 0, si: 0, pi: 0, n: 260,
  init() {
    this.astillas=new Astillas()
    const n = this.n; this.im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .22 }), n); this.im.frustumCulled = false; this.im.castShadow = true; scene.add(this.im); const c = new THREE.Color(0x4a0505); for (let i = 0; i < n; i++) { this.drops.push({ p: V(0, -5, 0), v: V(), s: 0, live: false }); this.im.setColorAt(i, c); _o.position.set(0, -5, 0); _o.scale.setScalar(0); _o.updateMatrix(); this.im.setMatrixAt(i, _o.matrix); } this.cB = new THREE.Color(0x4a0505); this.cM = new THREE.Color(0x2c1f14);
    const g = new THREE.BufferGeometry(); this.sp = new Float32Array(110 * 6); this.sc = new Float32Array(110 * 6); g.setAttribute('position', new THREE.BufferAttribute(this.sp, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(this.sc, 3).setUsage(THREE.DynamicDrawUsage)); this.sl = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, fog: false, depthWrite: false })); this.sl.frustumCulled = false; scene.add(this.sl); for (let i = 0; i < 110; i++) this.sparks.push({ p: V(0, -9, 0), v: V(), l: 0 });
    this.luz = new THREE.PointLight(0xffc070, 0, 5, 2); scene.add(this.luz);
    // vapor, polvo y salpicado: sprites suaves con ruido
    const N = 46, q = new THREE.PlaneGeometry(1, 1); this.pd = new Float32Array(N * 4); this.pe = new Float32Array(N * 4); q.setAttribute('a', new THREE.InstancedBufferAttribute(this.pd, 4).setUsage(THREE.DynamicDrawUsage)); q.setAttribute('b', new THREE.InstancedBufferAttribute(this.pe, 4).setUsage(THREE.DynamicDrawUsage)); this.pm = new THREE.InstancedMesh(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c0: { value: V(.75, .8, .86) }, c1: { value: V(.16, .11, .075) } }, vertexShader: 'attribute vec4 a,b;varying vec2 u;varying vec4 B;void main(){u=uv;B=b;vec4 v=viewMatrix*vec4(a.xyz,1.);v.xy+=position.xy*a.w;gl_Position=projectionMatrix*v;}', fragmentShader: `varying vec2 u;varying vec4 B;uniform vec3 c0,c1;${NOISE}void main(){vec2 p=u*2.-1.;float r=length(p);float n=fb(vec3(p*1.7+B.z*9.,B.z*30.+(1.-B.x)*.8));float a=smoothstep(1.,.1,r+(n-.5)*.9)*B.x*B.y;gl_FragColor=vec4(B.w<.5?c0:c1,a);}` }), N); this.pm.frustumCulled = false; this.pm.layers.set(1); scene.add(this.pm); for (let i = 0; i < N; i++) this.pufs.push({ p: V(0, -9, 0), v: V(), l: 0, L: 1, s: .1, g: .3, a: 1, k: 0, r: Math.random() });
    // estela de la punta
    const e = new THREE.BufferGeometry(); this.en = 14; this.ep = new Float32Array(this.en * 6); this.ea = new Float32Array(this.en * 2); e.setAttribute('position', new THREE.BufferAttribute(this.ep, 3).setUsage(THREE.DynamicDrawUsage)); e.setAttribute('al', new THREE.BufferAttribute(this.ea, 1).setUsage(THREE.DynamicDrawUsage)); const ix = []; for (let i = 0; i < this.en - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); e.setIndex(ix); this.es = new THREE.Mesh(e, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute float al;varying float a;void main(){a=al;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(vec3(.82,.86,.92),a*a*.20);}' })); this.es.frustumCulled = false; this.es.layers.set(1); scene.add(this.es); this.eh = [];
  },
  clear() { this.astillas.limpiar(); for (const d of this.drops) { d.live = false; d.p.y = -5; } for (const s of this.sparks) s.l = 0; for (const p of this.pufs) p.l = 0; this.eh.length = 0; },
  gota(p, v, s, m) { const i = this.di = (this.di + 1) % this.n, d = this.drops[i]; d.p.copy(p); d.v.copy(v); d.s = s; d.live = true; d.m = m; this.im.setColorAt(i, m ? this.cM : this.cB); this.im.instanceColor.needsUpdate = true; },
  blood(p, dir, n, sp = 2) { if (!Opc.sangre) return; for (let i = 0; i < n; i++) this.gota(p, _w.copy(dir).multiplyScalar(sp * rand(.15, 1.2)).add(_v1.set(rand(-.8, .8), rand(-.2, 1.6), rand(-.8, .8))), Math.pow(Math.random(), 2) * .011 + .0025, 0); },
  barro(p, n, v = 3) { for (let i = 0; i < n; i++) { const a = rand(6.28), s = rand(.4, 1) * Math.min(3.2, v * .7); this.gota(_v2.set(p.x + Math.cos(a) * .15, .04, p.z + Math.sin(a) * .15), _w.set(Math.cos(a) * s, rand(.8, 2.6), Math.sin(a) * s), rand(.004, .015), 1); } if (n > 10) for (let i = 0; i < 4; i++) this.puf(_v2.set(p.x + rand(-.2, .2), .12, p.z + rand(-.2, .2)), _w.set(rand(-.4, .4), .25, rand(-.4, .4)), .35, .8, .32, .8, 1); },
  spark(p, n, rel, normal) { for (let i = 0; i < n; i++) { const s = this.sparks[this.si = (this.si + 1) % 110]; s.p.copy(p); s.v.set(rand(-3.4, 3.4), rand(-1, 4.4), rand(-3.4, 3.4)); if(rel){
      const k=(i%4===0?-.12:.23)
      s.v.multiplyScalar(.52).addScaledVector(rel,k).addScaledVector(normal,-k*rel.dot(normal))
    }
    s.l = s.L = rand(.075,.245); } this.luz.position.copy(p); this.lk = Math.min(1, n / 14); },
  puf(p, v, s, g, a, L, k) { const q = this.pufs[this.pi = (this.pi + 1) % this.pufs.length]; q.p.copy(p); q.v.copy(v); q.s = s; q.g = g; q.a = a; q.l = q.L = L; q.k = k; q.r = Math.random(); },
  vaho(p, d) { this.puf(_v2.copy(p).addScaledVector(d, .13).add(_v1.set(0, -.06, 0)), _w.copy(d).multiplyScalar(.5).add(_v1.set(rand(-.05, .05), .08, rand(-.05, .05))), .09, .34, .11, 1.1, 0); },
  estela(b, on) { const sp = b.vt.length(), h = this.eh; if (on && sp > 5.5) h.unshift({ a: b.point(.55, V()), b: b.t.clone(), k: clamp((sp - 5.5) / 9, 0, 1) }); else if (h.length) h.pop(); if (h.length > this.en) h.length = this.en; for (let i = 0; i < this.en; i++) { const q = h[Math.min(i, h.length - 1)], o = i * 6; if (!q) { this.ea[i * 2] = this.ea[i * 2 + 1] = 0; continue; } this.ep.set([q.a.x, q.a.y, q.a.z, q.b.x, q.b.y, q.b.z], o); const f = i < h.length ? q.k * (1 - i / this.en) : 0; this.ea[i * 2] = 0; this.ea[i * 2 + 1] = f; } this.es.geometry.attributes.position.needsUpdate = this.es.geometry.attributes.al.needsUpdate = true; this.es.visible = h.length > 1; },
  update(dt) {
    this.astillas.avanzar(dt)
    for (let i = 0; i < this.n; i++) { const d = this.drops[i]; if (!d.live && d.z) continue; if (d.live) { d.z = false; d.v.y -= 9.8 * dt; d.v.multiplyScalar(1 - dt * .6); d.p.addScaledVector(d.v, dt); if (d.p.y < .008) { d.live = false; if (!d.m && d.s > .0035) Mundo.mancha(d.p.x, d.p.z, d.s * rand(3.5, 7.5), .9); } _o.position.copy(d.p); _o.lookAt(d.p.x + d.v.x, d.p.y + d.v.y, d.p.z + d.v.z); _o.scale.set(d.s, d.s, d.s * (1 + d.v.length() * .45)); } if (!d.live) { _o.scale.setScalar(0); d.z = true; } _o.updateMatrix(); this.im.setMatrixAt(i, _o.matrix); } this.im.instanceMatrix.needsUpdate = true;
    let any = 0; this.sparks.forEach((s, i) => { const o = i * 6; if (s.l > 0) { any = 1; s.l -= dt; s.v.y -= 9 * dt; s.p.addScaledVector(s.v, dt); if (s.p.y < .01) { s.p.y = .01; s.v.y *= -.4; } const f = clamp(s.l / s.L, 0, 1), k = .022; this.sp.set([s.p.x, s.p.y, s.p.z, s.p.x - s.v.x * k, s.p.y - s.v.y * k, s.p.z - s.v.z * k], o); this.sc.set([9 * f, 4.6 * f * f, 1.5 * f * f * f, 3 * f, 1 * f, .2 * f], o); } else if (this.sc[o]) this.sc.fill(0, o, o + 6); }); this.sl.visible = !!any; if (any) this.sl.geometry.attributes.position.needsUpdate = this.sl.geometry.attributes.color.needsUpdate = true; this.lk = Math.max(0, (this.lk || 0) - dt * 9); this.luz.intensity = this.lk * 9;
    this.pufs.forEach((q, i) => { const o = i * 4; if (q.l > 0) { q.l -= dt; q.v.multiplyScalar(1 - dt * 2.2); q.p.addScaledVector(q.v, dt); q.s += q.g * dt; const f = q.l / q.L; this.pd.set([q.p.x, q.p.y, q.p.z, q.s], o); this.pe.set([Math.max(0, f) * Math.min(1, (1 - f) * 7), q.a, q.r, q.k], o); } else this.pe[o] = 0; }); const A = this.pm.geometry.attributes; A.a.needsUpdate = A.b.needsUpdate = true;
  }
};
