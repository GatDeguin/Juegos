import * as THREE from 'three'

// Una pose no puede salir de la envolvente de los huesos que influyen en
// sus vértices. Incluir los extremos de los gestos, el pelo y la tela.
// Así el descarte funciona por separado para cámara, reflejo y sombras.
const radios=new WeakMap()
function envolventes(geo,sk){
  if(radios.has(geo))return radios.get(geo)
  const {position:p,skinIndex:j,skinWeight:w}=geo.attributes
  const gestos=geo.morphAttributes.position||[]
  const max=new Float64Array(sk.n).fill(-1)
  const indices=geo.index?.array
  const visto=new Uint8Array(p.count)
  for(let k=0;k<(indices?.length??p.count);k++){
    const i=indices?indices[k]:k
    if(visto[i])continue
    visto[i]=1
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    let cambio=0
    for(const m of gestos)cambio+=Math.hypot(m.getX(i),m.getY(i),m.getZ(i))
    for(let a=0;a<w.itemSize;a++){
      if(!w.getComponent(i,a))continue
      const b=j.getComponent(i,a),h=sk.h[b]
      max[b]=Math.max(max[b],Math.hypot(x-h[0],y-h[1],z-h[2])+cambio)
    }
  }
  const lista=[]
  for(let i=0;i<sk.n;i++)if(max[i]>=0)lista.push({i,r:max[i]})
  radios.set(geo,lista)
  return lista
}
export function limites(c){
  const sk=c.sk,partes=[]
  for(const m of c.g.children){
    if(!m.isSkinnedMesh||!m.visible)continue
    const lista=envolventes(m.geometry,sk)
    if(!lista.length)continue
    m.frustumCulled=true
    const esfera=m.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,0,1),3)
    partes.push({esfera,lista,pelo:m===c.pelo})
  }
  return ()=>{
    for(const {esfera,lista,pelo} of partes){
      let x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity
      for(const {i,r} of lista){
        const h=sk.H[i]
        x=Math.min(x,h[0]-r);y=Math.min(y,h[1]-r);z=Math.min(z,h[2]-r)
        X=Math.max(X,h[0]+r);Y=Math.max(Y,h[1]+r);Z=Math.max(Z,h[2]+r)
      }
      esfera.center.set((X+x)/2,(Y+y)/2,(Z+z)/2+sk.sole)
      esfera.radius=.5*Math.hypot(X-x,Y-y,Z-z)+.064+(pelo?c.u.uCola.value.length():0)
    }
  }
}

// La tribuna conserva una instancia por asiento. Compactar sólo durante
// el dibujo, con la unión de los dos campos visuales para no cortar reflejos.
const planos=new THREE.Frustum(),espejo=new THREE.Frustum(),vp=new THREE.Matrix4()
function camara(c,f){
  c.updateMatrixWorld()
  f.setFromProjectionMatrix(vp.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse))
}
function fuera(f,x,y,z){
  for(let i=0;i<6;i++){
    const p=f.planes[i],n=p.normal
    if(n.x*x+n.y*y+n.z*z+p.constant < -2.08)return true
  }
  return false
}
function canales(im){
  const {iA,iC}=im.geometry.attributes
  const datos=[im.instanceMatrix,iA,iC].map(att=>{
    att.setUsage(THREE.DynamicDrawUsage)
    return {att,origen:att.array,destino:new Float32Array(att.array.length)}
  })
  return {datos,indices:new Int32Array(iA.count),usados:-1}
}
export function acotar(pub,cam,ref){
  if(!pub?.grande)return
  camara(cam,planos)
  if(ref)camara(ref,espejo)
  for(const q of pub.L){
    const {im}=q
    q.activos=im.visible?im.count:0
    if(!q.activos)continue
    const tramo=q.tramo??=canales(im)
    const {datos,indices}=tramo,M=datos[0].origen
    let n=0,cambio=false
    for(let i=0;i<q.activos;i++){
      const t=i*16,x=M[t+12],y=M[t+13],z=M[t+14]+1
      if(fuera(planos,x,y,z)&&(!ref||fuera(espejo,x,y,z)))continue
      if(indices[n]!==i){indices[n]=i;cambio=true}
      n++
    }
    im.count=n;im.visible=n>0
    if(!n)continue
    for(const {att,origen,destino} of datos){
      att.array=destino
      if(cambio||tramo.usados!==n){
        const ancho=att.itemSize
        for(let i=0,t=0;i<n;i++){
          let base=indices[i]*ancho
          for(let j=0;j<ancho;j++)destino[t++]=origen[base++]
        }
        att.clearUpdateRanges()
        att.addUpdateRange(0,n*ancho)
        att.needsUpdate=true
      }
    }
    tramo.usados=n
  }
}
export function restaurar(pub){
  if(!pub?.grande)return
  for(const q of pub.L){
    if(!q.activos)continue
    q.im.count=q.activos
    q.im.visible=true
    for(const d of q.tramo.datos)d.att.array=d.origen
  }
}
