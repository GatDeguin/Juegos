/* Desmembramiento. Se conservan los índices originales del cuerpo para que una
   repetición pueda cruzar el corte en ambas direcciones sin volver a simularlo. */
const Miembros={
  zonas:['brazoI','brazoD','piernaI','piernaD'],
  eventos:[],cuerpos:new Map(),
  resolver(actor,zona,daño,velocidad,distal){
    const b=actor.body,id=this.zonas.indexOf(zona),bit=1<<id
    if(id<0||!distal||Game.lec||actor.st==='muerto'||(actor===Game.pl&&!actor.alive))return false
    if(b.perdidas&bit||b.z[zona]>0||daño.kind!=='filo'||daño.mat.metal||daño.C<19||daño.edge<.6)return false
    const propia=actor===Game.pl,brazo=id<2,lado=id%2?'R':'L'
    b.perdidas|=bit
    // El resultado del duelo no depende de la preferencia visual de sangre.
    if(!brazo||(id===1&&propia))b.vit=0
    if(!Opc.sangre)return true
    let cu=actor.cu
    if(propia){
      if(!Game.av){Game.av=new Avatar(actor.gear,actor.blade.id);Game.av.e.group.visible=false}
      cu=Game.av.e.cu
      cu.vivo.plano=1
      for(const k of ['fwd','head','dR','dL','foL','foR'])cu.vivo[k].copy(actor.cu.vivo[k])
      cu.pose(actor.pa);cu.mover()
    }
    const hueso=HI[(brazo?'fa':'sh')+lado]
    const base=cu.B[hueso],largo=cu.J[(brazo?'e':'k')+lado].distanceTo(cu.J[(brazo?'w':'f')+lado])
    const corte=largo*.31,centro=V(0,corte,0).applyMatrix4(base)
    const eje=V(0,1,0).transformDirection(base)
    const pivot=centro.clone().addScaledVector(eje,largo*.49)
    const pieza=new THREE.Group()
    pieza.visible=pieza.matrixAutoUpdate=false
    scene.add(pieza)
    const bones=cu.bones.map(b=>{
      const h=new THREE.Bone()
      h.matrixAutoUpdate=h.matrixWorldAutoUpdate=false
      h.matrixWorld.copy(b.matrixWorld)
      return h
    })
    const sk=new THREE.Skeleton(bones,cu.sk.boneInverses)
    const v=velocidad.clone().normalize().multiplyScalar(clamp(velocidad.length()*.15,1.1,3.1))
    v.y=clamp(v.y*.5+.98,.28,2.15)
    const giro=V(v.z,.23,-v.x).normalize(),omega=6.3+Math.abs(v.y)*1.8
    const radio=brazo?.052:.08
    const evento={t:Grab.now+.00001,propia,bit,brazo,lado,hueso,corte,sk,pieza,pivot,v,giro,omega,eje,radio,
      geos:[],tapones:[],puntos:[],rot:new THREE.Quaternion(),pos:V(),aux:V()}
    this.eventos.push(evento)
    this.partir(cu,evento,true)
    if(propia&&brazo)this.partir(actor.cu,evento,false)
    this.prepararCaida(evento)
    const extremo=evento.extremo=this.extremo(evento,-1)
    extremo.matrix.copy(base);pieza.add(extremo)
    // La fuente viaja con el muñón en lugar de seguir la mano o el pie.
    if(!propia)actor.wound={b:hueso,p:V(0,corte,0),n:V(0,1,0),siguiente:Grab.now+.2,pulsos:4}
    Sangre.pulso(centro,eje.clone().multiplyScalar(2.35).addScaledVector(UP,.72),.018,.185)
    Sangre.impacto(centro,velocidad,eje,42,false)
    const fin=evento.fin
    for(let i=0;i<9;i++){
      const f=i/8
      Sangre.deposito({t:evento.t+evento.vuelo+.085*i,x:fin.x+f*.07,z:fin.z+.02*f,
        r:(.062+.17*f)*(brazo?1:1.26),giro:omega,largo:1.4,seed:omega*8,lista:false})
    }
    return true
  },
  // Cortar en espacio de reposo, limitando la selección a los huesos de
  // ese miembro. Piel, manga, guante, calza y bota conservan sus materiales.
  partir(cu,e,conPieza){
    if(!this.cuerpos.has(cu))this.cuerpos.set(cu,{propia:e.propia,partes:new Map(),accesorios:[],mask:0})
    const estado=this.cuerpos.get(cu)
    const {hueso,bit,corte,brazo,lado}=e
    const distal=brazo?HI['ha'+lado]:HI['fo'+lado]
    const inv=cu.R[hueso].clone().invert()
    const v=V()
    for(const m of cu.meshes){
      const g=m.geometry,{skinIndex:si,skinWeight:sw,position:p}=g.attributes
      if(!g.index||!si||!sw)continue
      const indices=estado.partes.get(g)?.original||g.index.array
      const ladoCorte=new Int8Array(p.count)
      let candidatos=0
      for(let i=0;i<p.count;i++){
        let peso=0
        for(let k=0;k<4;k++){
          const bone=si.array[4*i+k]
          if(bone>=hueso&&bone<=distal)peso+=sw.array[4*i+k]
        }
        if(peso<(sw.normalized?55:.22))continue
        v.fromBufferAttribute(p,i).multiplyScalar(cu.S).applyMatrix4(inv)
        if(v.y>=corte){ladoCorte[i]=1;candidatos++}
      }
      if(!candidatos)continue
      if(!estado.partes.has(g))estado.partes.set(g,{original:indices.slice(),bits:new Uint8Array(indices.length/3)})
      const datos=estado.partes.get(g),lista=[]
      for(let i=0;i<indices.length;i+=3){
        const a=indices[i],b=indices[i+1],c=indices[i+2]
        if(ladoCorte[a]+ladoCorte[b]+ladoCorte[c]<2)continue
        datos.bits[i/3]|=bit
        lista.push(a,b,c)
      }
      if(!conPieza||!lista.length)continue
      const parte=new THREE.BufferGeometry()
      for(const [nombre,atributo] of Object.entries(g.attributes))parte.setAttribute(nombre,atributo)
      parte.setIndex(lista)
      e.geos.push(parte)
      const trozo=new THREE.SkinnedMesh(parte,m.material)
      trozo.bindMode=THREE.DetachedBindMode
      trozo.bind(e.sk,new THREE.Matrix4())
      trozo.castShadow=trozo.receiveShadow=true;trozo.frustumCulled=false
      e.pieza.add(trozo)
      for(let i=0;i<p.count;i++)if(ladoCorte[i]){
        v.fromBufferAttribute(p,i)
        m.applyBoneTransform(i,v)
        e.puntos.push(v.clone().sub(e.pivot))
      }
    }
    for(const o of cu.rig||[]){
      const b=o.userData.b
      if(b<hueso||b>distal)continue
      estado.accesorios.push({o,bit,visible:o.visible})
      if(conPieza)e.pieza.add(o.clone())
    }
    const tapa=this.extremo(e,1)
    tapa.visible=false
    cu.g.add(tapa);e.tapones.push({cu,tapa})
  },
  extremo(e,signo){
    const g=new THREE.SphereGeometry(1,24,14),p=g.attributes.position,col=[]
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const irregular=Math.sin(18*x+6*z)*Math.cos(12*z-3*x)
      const r=e.radio*(1.04+.087*irregular)
      p.setXYZ(i,x*r,y*e.radio*(.51+.18*irregular),z*r*.93)
      const fibra=Math.max(0,irregular)*.25,centro=x*x+z*z<.062&&y*signo>0
      if(centro)col.push(.57,.29,.16)
      else col.push(.15+.12*Math.abs(y)+fibra,.003+.057*fibra,.006+.031*fibra)
    }
    g.computeVertexNormals()
    const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.27}))
    m.castShadow=m.receiveShadow=true;m.position.y=e.corte
    const grupo=new THREE.Group()
    grupo.matrixAutoUpdate=false;grupo.add(m)
    return grupo
  },
  prepararCaida(e){
    // Orientar el eje largo sobre el barro y medir el apoyo con los vértices
    // reales. Así una bota y un antebrazo no reposan a la misma altura.
    const h=e.pivot.y-e.radio
    e.vuelo=(e.v.y+Math.sqrt(e.v.y**2+19.62*Math.max(0,h)))/9.81
    const q=new THREE.Quaternion().setFromAxisAngle(e.giro,e.omega*e.vuelo)
    const a=e.eje.clone().applyQuaternion(q),horizontal=V(a.x,0,a.z)
    if(horizontal.lengthSq()<.0001)horizontal.set(1,0,0)
    e.reposo=new THREE.Quaternion().setFromUnitVectors(a,horizontal.normalize()).multiply(q)
    let altura=e.radio
    for(const p of e.puntos)altura=Math.max(altura,-e.aux.copy(p).applyQuaternion(e.reposo).y)
    e.puntos=null
    e.fin=e.pivot.clone().addScaledVector(e.v,e.vuelo+.09)
    e.fin.y=altura-.005
  },
  mover(e,t){
    const a=Math.min(t,e.vuelo),suelo=Math.max(0,t-e.vuelo),f=1-Math.exp(-suelo*11)
    const q=e.rot.setFromAxisAngle(e.giro,e.omega*a)
    q.slerp(e.reposo,smooth(clamp((t-e.vuelo+.13)/.34,0,1)))
    e.pos.copy(e.pivot).addScaledVector(e.v,a+.09*f)
    const alto=e.pivot.y+e.v.y*a-4.905*a*a
    e.pos.y=Math.max(alto,e.fin.y)+Math.abs(Math.sin(suelo*18))*.066*Math.exp(-suelo*8)
    e.aux.copy(e.pivot).applyQuaternion(q)
    e.pieza.matrix.makeRotationFromQuaternion(q).setPosition(e.pos.sub(e.aux))
    e.pieza.matrixWorldNeedsUpdate=true
  },
  actualizar(t){
    let mia=0,suya=0
    for(const e of this.eventos){
      const visible=Opc.sangre&&t>=e.t
      e.pieza.visible=visible
      for(const {cu,tapa} of e.tapones){
        tapa.visible=visible
        if(visible){tapa.matrix.copy(cu.B[e.hueso]);tapa.matrixWorldNeedsUpdate=true}
      }
      if(!visible)continue
      if(e.propia)mia|=e.bit;else suya|=e.bit
      this.mover(e,t-e.t)
    }
    for(const estado of this.cuerpos.values()){
      const mask=estado.propia?mia:suya
      if(mask===estado.mask)continue
      estado.mask=mask
      for(const {o,bit,visible} of estado.accesorios)o.visible=visible&&!(bit&mask)
      for(const [g,{original,bits}] of estado.partes){
        let n=0
        const dst=g.index.array
        for(let i=0;i<bits.length;i++)if(!(bits[i]&mask)){
          const j=3*i
          dst[n++]=original[j];dst[n++]=original[j+1];dst[n++]=original[j+2]
        }
        g.index.needsUpdate=true;g.setDrawRange(0,n)
      }
    }
  },
  limpiar(){
    if(!this.eventos.length)return
    this.actualizar(-1)
    for(const e of this.eventos){
      e.pieza.removeFromParent()
      for(const g of e.geos)g.dispose()
      e.sk.dispose()
      for(const {tapa} of e.tapones)tapa.removeFromParent()
      // Los materiales de la ropa y los accesorios pertenecen al cuerpo.
      const extremo=e.extremo.children[0]
      extremo.geometry.dispose();extremo.material.dispose()
      for(const {tapa} of e.tapones){
        const m=tapa.children[0]
        m.geometry.dispose();m.material.dispose()
      }
    }
    this.eventos.length=0;this.cuerpos.clear()
  }
}
