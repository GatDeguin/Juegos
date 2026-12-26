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
/* Hemorragias en tiempo de simulación. Cada impacto guarda condiciones iniciales.
   Un salto de repetición reconstruye el mismo instante, incluso hacia atrás. */
const Sangre={
  gotas:[],piso:[],cortes:[],semilla:8721,
  azar(){
    this.semilla=(Math.imul(1664525,this.semilla)+1013904223)>>>0
    return this.semilla/4294967296
  },
  iniciar(){
    const g=new THREE.SphereGeometry(1,7,5)
    this.im=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({roughness:.34}),448)
    this.im.frustumCulled=false
    this.im.count=0;this.im.visible=false
    this.colores=[0x470103,0x720305,0x970403,0x350103,0x600104].map(c=>new THREE.Color(c))
    this.obj=new THREE.Object3D()
    this.im.setColorAt(0,this.colores[0])
    scene.add(this.im)
  },
  limpiar(){
    this.gotas.length=this.piso.length=this.cortes.length=this.filos.length=0
    this.semilla=8721;this.borrar=true;this.anterior=0
    if(this.im){this.im.count=0;this.im.visible=false}
  },
  marca(cuerpo,q,d,r,punta){
    this.cortes.push({t:Grab.now+.00001,propia:cuerpo===Game.pl.cu,q,d,r,punta})
    if(this.cortes.length>96)this.cortes.shift()
  },
  // La resistencia del aire se integra de forma analítica. El tiempo de caída
  // es el mismo en cámara lenta, al avanzar fotograma a fotograma y en el duelo.
  gota(p,v,s,demora,cola,manchar){
    const t=Grab.now+.00001+demora,k=.68
    const altura=a=>p.y+(v.y+9.81/k)*(1-Math.exp(-k*a))/k-9.81*a/k
    let a=0,b=2.6
    for(let i=0;i<12;i++){const m=(a+b)*.5;if(altura(m)>.006)a=m;else b=m}
    if(this.gotas.length>=6000)this.gotas.splice(0,512)
    this.gotas.push({p,v,s,t,fin:t+b,cola,c:this.colores[this.azar()*this.colores.length|0]})
    if(manchar){
      const f=(1-Math.exp(-k*b))/k
      const r=s*(4.2+this.azar()*4.8)
      this.deposito({t:t+b,x:p.x+v.x*f,z:p.z+v.z*f,r,
        giro:Math.atan2(v.z,v.x),largo:1+Math.min(1.7,Math.hypot(v.x,v.z)*.32),
        seed:this.azar()*52,lista:false})
    }
  },
  deposito(m){
    this.piso.push(m)
    // Retirar por tandas para que un goteo sostenido no repinte el suelo cada cuadro.
    if(this.piso.length>768){this.piso.splice(0,128);this.borrar=true}
  },
  sangrar(en,dt){
    if(!Opc.sangre||!en.wound)return
    const caudal=en.body.bleed,muerto=en.st==='muerto'
    if(!muerto&&caudal<=.21)return
    en.proximaGota=(en.proximaGota||0)-dt
    if(en.proximaGota>0)return
    en.proximaGota=(.56+this.azar()*.78)/clamp(caudal*3.8,1.1,11)
    const p=en.wound.p.clone().applyMatrix4(en.cu.B[en.wound.b])
    if(p.y>.025)this.goteo(p)
    if(!muerto||p.y>.36||en.wound.charco)return
    en.wound.charco=true
    const semilla=this.azar()*53,orientacion=this.azar()*Math.PI
    for(let i=1;i<=13;i++){
      const u=i/13,r=(.22+.12*clamp(caudal,0,2))*Math.sqrt(u)
      this.deposito({t:Grab.now+i*.12,x:p.x+.038*u,z:p.z+.056*u,r,
        giro:orientacion,largo:1.23,seed:semilla,lista:false})
    }
  },
  goteo(pos){
    if(!Opc.sangre)return
    this.gota(pos.clone(),V(this.azar()*.22-.11,-.48,this.azar()*.22-.11),.004+.004*this.azar(),0,.008,true)
  },
  impacto(pt,dir,normal,wet,punta,propia=false){
    if(!Opc.sangre)return
    const azar=()=>this.azar(),f=clamp(wet/47,.12,1),a=dir.clone().normalize()
    const n=normal.clone().normalize(),l=V().crossVectors(n,UP)
    if(l.lengthSq()<.001)l.set(1,0,0)
    l.normalize()
    const pos=pt.clone().addScaledVector(n,.008)
    const cantidad=propia?18:Math.round(50+82*f)
    // El filo arrastra líquido en un abanico tangente. Al retirar la punta
    // sale un chorro más estrecho que se divide por gravedad.
    a.addScaledVector(n,-a.dot(n)*.84)
    if(a.lengthSq()<.05)a.copy(l)
    a.normalize()
    for(let i=0;i<cantidad;i++){
      const pesado=i%6===0, r=azar()
      const vel=a.clone().multiplyScalar((.6+3.8*r)*(punta?.29:1)*(.65+.52*f))
        .addScaledVector(n,(.14+azar()*(punta?2.7:1.46))*(propia?.48:1))
        .addScaledVector(l,(azar()-.5)*(punta?.92:1.5))
      vel.y+=(azar()-.31)*(pesado?1.6:2.75)
      const s=(pesado?.004+azar()*.006:.0011+azar()**2*.0044)*(.76+.42*f)
      this.gota(pos,vel,s,azar()*.047,pesado?.011:.004,pesado||i%7===1)
    }
    if(!propia){
      // Filamentos de calibre decreciente, con uno o dos pulsos secundarios.
      for(let j=0;j<(f>.48?4:2);j++){
        const v=n.clone().multiplyScalar(.45+azar()*1.3)
          .addScaledVector(a,(punta?.55:2.1)*(.55+azar()))
          .addScaledVector(l,azar()-.5)
        v.y+=azar()*1.7-.2
        for(let i=0;i<10;i++){
          const q=i/10,u=v.clone().multiplyScalar(1-.46*q)
          u.y-=.16*q*q
          this.gota(pos,u,(.0047+.0046*f)*(1-.72*q)*(.74+.46*azar()),.009*i+.038*j,.022,i===0||i===4)
        }
      }
    }
  },
  vuelo(t){
    const m=this.im,o=this.obj,k=.68
    let total=0
    if(Opc.sangre)for(let i=this.gotas.length-1;i>=0&&total<m.instanceMatrix.count;i--){
      const d=this.gotas[i],edad=t-d.t
      // Caída máxima de 2,6 s y menos de 0,2 s de demora por impacto.
      if(edad>3)break
      if(edad<0||t>=d.fin)continue
      const exp=Math.exp(-k*edad),f=(1-exp)/k
      const {p,v,s}=d
      o.position.copy(p).addScaledVector(v,f)
      o.position.y+=9.81*(f-edad)/k
      const vy=v.y*exp-9.81*f
      const rapidez=Math.hypot(v.x*exp,vy,v.z*exp)
      const largo=Math.min(.058,s+rapidez*d.cola*(.17+.83*Math.exp(-edad*10)))
      o.lookAt(o.position.x+v.x*exp,o.position.y+vy,o.position.z+v.z*exp)
      o.scale.set(s,s*.87,largo)
      o.updateMatrix();m.setMatrixAt(total,o.matrix);m.setColorAt(total++,d.c)
    }
    m.count=total;m.visible=total>0
    if(total){m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true}
  },
  suelo(t){
    const rebobinar=t<this.anterior&&this.piso.some(m=>m.lista&&m.t>t)
    const borrar=this.borrar||rebobinar
    const u=Mundo.hM.uniforms
    if(!borrar&&!this.piso.some(m=>!m.lista&&m.t<=t))return
    const previo=renderer.getRenderTarget(),auto=renderer.autoClear
    renderer.setRenderTarget(Mundo.rojo);renderer.autoClear=false
    try{
      if(borrar){
        const c=renderer.getClearColor(new THREE.Color()),a=renderer.getClearAlpha()
        renderer.setClearColor(0,0);renderer.clear();renderer.setClearColor(c,a)
        this.borrar=false
        for(const m of this.piso)m.lista=false
      }
      u.k.value=3
      for(const m of this.piso){
        if(m.lista||m.t>t)continue
        m.lista=true
        u.P.value.set(m.x,m.z,m.r*m.largo,m.r)
        u.R.value.set(Math.cos(m.giro),Math.sin(m.giro))
        u.s.value=m.seed;u.a.value=1
        renderer.render(Mundo.hS,quad.c)
      }
    }finally{renderer.setRenderTarget(previo);renderer.autoClear=auto}
  },
  cuerpo(cu,propia,t){
    if(!cu)return
    const {uH,uHd}=cu.un
    let n=0
    if(Opc.sangre)for(let j=this.cortes.length-1;j>=0&&n<14;j--){
      const h=this.cortes[j],edad=t-h.t
      if(edad<0||h.propia!==propia)continue
      const {q,d}=h
      uH.value[n].set(q.x,q.y,q.z,h.r)
      const flujo=.012+Math.min(.42,h.r*7.6)*(1-Math.exp(-edad*1.05))
      uHd.value[n++].set(d.x,d.y,d.z,h.punta?-flujo:flujo)
    }
    for(;n<14;n++)uH.value[n].w=uHd.value[n].w=0
  },
  actualizar(){
    const en=Game.en,pl=Game.pl,av=Game.av?.e
    const repe=Game.st==='repe'||(Game.st==='foto'&&Foto.deRepe)
    const t=repe?Grab.tiempo(Repe.f):Grab.now||0
    this.suelo(t);this.anterior=t
    Mundo.uG.uRojo.value=Opc.sangre&&this.piso.length?1:0
    this.vuelo(t)
    if(!pl||!en)return
    this.cuerpo(en.cu,false,t)
    this.cuerpo(pl.cu,true,t)
    if(av?.group.visible)this.cuerpo(av.cu,true,t)
    let mia=0,suya=0
    if(Opc.sangre)for(const h of this.filos){
      if(h.t>t)continue
      if(h.propia)mia=h.valor;else suya=h.valor
    }
    for(const b of [pl.blade,av?.blade])if(b)b.model.userData.sangre.value=mia
    for(const b of [en.blade,en.loose])if(b)b.model.userData.sangre.value=suya
  },
  filos:[],
  filo(arma,k,propia){
    if(!Opc.sangre)return
    arma.stain(k)
    this.filos.push({t:Grab.now+.00001,propia,valor:arma.bloody})
    if(this.filos.length>192)this.filos.shift()
  }
}

const FX = {
  drops: [], sparks: [], pufs: [], di: 0, si: 0, pi: 0, n: 260,
  init() {
    Sangre.iniciar()
    this.astillas=new Astillas()
    const n = this.n; this.im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 6), new THREE.MeshStandardMaterial({ color: 0x2c1f14, roughness: .22 }), n); this.im.frustumCulled = false; this.im.castShadow = true; scene.add(this.im); for (let i = 0; i < n; i++) { this.drops.push({ p: V(0, -5, 0), v: V(), s: 0, live: false }); _o.position.set(0, -5, 0); _o.scale.setScalar(0); _o.updateMatrix(); this.im.setMatrixAt(i, _o.matrix); }
    const g = new THREE.BufferGeometry(); this.sp = new Float32Array(110 * 6); this.sc = new Float32Array(110 * 6); g.setAttribute('position', new THREE.BufferAttribute(this.sp, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(this.sc, 3).setUsage(THREE.DynamicDrawUsage)); this.sl = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, fog: false, depthWrite: false })); this.sl.frustumCulled = false; scene.add(this.sl); for (let i = 0; i < 110; i++) this.sparks.push({ p: V(0, -9, 0), v: V(), l: 0 });
    this.luz = new THREE.PointLight(0xffc070, 0, 5, 2); scene.add(this.luz);
    // vapor, polvo y salpicado: sprites suaves con ruido
    const N = 46, q = new THREE.PlaneGeometry(1, 1); this.pd = new Float32Array(N * 4); this.pe = new Float32Array(N * 4); q.setAttribute('a', new THREE.InstancedBufferAttribute(this.pd, 4).setUsage(THREE.DynamicDrawUsage)); q.setAttribute('b', new THREE.InstancedBufferAttribute(this.pe, 4).setUsage(THREE.DynamicDrawUsage)); this.pm = new THREE.InstancedMesh(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c0: { value: V(.75, .8, .86) }, c1: { value: V(.16, .11, .075) } }, vertexShader: 'attribute vec4 a,b;varying vec2 u;varying vec4 B;void main(){u=uv;B=b;vec4 v=viewMatrix*vec4(a.xyz,1.);v.xy+=position.xy*a.w;gl_Position=projectionMatrix*v;}', fragmentShader: `varying vec2 u;varying vec4 B;uniform vec3 c0,c1;${NOISE}void main(){vec2 p=u*2.-1.;float r=length(p);float n=fb(vec3(p*1.7+B.z*9.,B.z*30.+(1.-B.x)*.8));float a=smoothstep(1.,.1,r+(n-.5)*.9)*B.x*B.y;gl_FragColor=vec4(B.w<.5?c0:c1,a);}` }), N); this.pm.frustumCulled = false; this.pm.layers.set(1); scene.add(this.pm); for (let i = 0; i < N; i++) this.pufs.push({ p: V(0, -9, 0), v: V(), l: 0, L: 1, s: .1, g: .3, a: 1, k: 0, r: Math.random() });
    // estela de la punta
    const e = new THREE.BufferGeometry(); this.en = 14; this.ep = new Float32Array(this.en * 6); this.ea = new Float32Array(this.en * 2); e.setAttribute('position', new THREE.BufferAttribute(this.ep, 3).setUsage(THREE.DynamicDrawUsage)); e.setAttribute('al', new THREE.BufferAttribute(this.ea, 1).setUsage(THREE.DynamicDrawUsage)); const ix = []; for (let i = 0; i < this.en - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); e.setIndex(ix); this.es = new THREE.Mesh(e, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute float al;varying float a;void main(){a=al;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(vec3(.82,.86,.92),a*a*.20);}' })); this.es.frustumCulled = false; this.es.layers.set(1); scene.add(this.es); this.eh = [];
  },
  clear() { Sangre.limpiar(); this.astillas.limpiar(); for (const d of this.drops) { d.live = false; d.p.y = -5; } for (const s of this.sparks) s.l = 0; for (const p of this.pufs) p.l = 0; this.eh.length = 0; },
  gota(p, v, s) { const i = this.di = (this.di + 1) % this.n, d = this.drops[i]; d.p.copy(p); d.v.copy(v); d.s = s; d.live = true; },
  barro(p, n, v = 3) { for (let i = 0; i < n; i++) { const a = rand(6.28), s = rand(.4, 1) * Math.min(3.2, v * .7); this.gota(_v2.set(p.x + Math.cos(a) * .15, .04, p.z + Math.sin(a) * .15), _w.set(Math.cos(a) * s, rand(.8, 2.6), Math.sin(a) * s), rand(.004, .015)); } if (n > 10) for (let i = 0; i < 4; i++) this.puf(_v2.set(p.x + rand(-.2, .2), .12, p.z + rand(-.2, .2)), _w.set(rand(-.4, .4), .25, rand(-.4, .4)), .35, .8, .32, .8, 1); },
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
    for (let i = 0; i < this.n; i++) { const d = this.drops[i]; if (!d.live && d.z) continue; if (d.live) { d.z = false; d.v.y -= 9.8 * dt; d.v.multiplyScalar(1 - dt * .6); d.p.addScaledVector(d.v, dt); if (d.p.y < .008) d.live = false; _o.position.copy(d.p); _o.lookAt(d.p.x + d.v.x, d.p.y + d.v.y, d.p.z + d.v.z); _o.scale.set(d.s, d.s, d.s * (1 + d.v.length() * .45)); } if (!d.live) { _o.scale.setScalar(0); d.z = true; } _o.updateMatrix(); this.im.setMatrixAt(i, _o.matrix); } this.im.instanceMatrix.needsUpdate = true;
    let any = 0; this.sparks.forEach((s, i) => { const o = i * 6; if (s.l > 0) { any = 1; s.l -= dt; s.v.y -= 9 * dt; s.p.addScaledVector(s.v, dt); if (s.p.y < .01) { s.p.y = .01; s.v.y *= -.4; } const f = clamp(s.l / s.L, 0, 1), k = .022; this.sp.set([s.p.x, s.p.y, s.p.z, s.p.x - s.v.x * k, s.p.y - s.v.y * k, s.p.z - s.v.z * k], o); this.sc.set([9 * f, 4.6 * f * f, 1.5 * f * f * f, 3 * f, 1 * f, .2 * f], o); } else if (this.sc[o]) this.sc.fill(0, o, o + 6); }); this.sl.visible = !!any; if (any) this.sl.geometry.attributes.position.needsUpdate = this.sl.geometry.attributes.color.needsUpdate = true; this.lk = Math.max(0, (this.lk || 0) - dt * 9); this.luz.intensity = this.lk * 9;
    this.pufs.forEach((q, i) => { const o = i * 4; if (q.l > 0) { q.l -= dt; q.v.multiplyScalar(1 - dt * 2.2); q.p.addScaledVector(q.v, dt); q.s += q.g * dt; const f = q.l / q.L; this.pd.set([q.p.x, q.p.y, q.p.z, q.s], o); this.pe.set([Math.max(0, f) * Math.min(1, (1 - f) * 7), q.a, q.r, q.k], o); } else this.pe[o] = 0; }); const A = this.pm.geometry.attributes; A.a.needsUpdate = A.b.needsUpdate = true;
  }
};
