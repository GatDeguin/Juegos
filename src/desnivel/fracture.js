import * as T from 'three'
import {blocks,center,bank,elevation,clamp} from './race.mjs'
import {barrierFinish,guardGeometry,contactShadow,inset,bottom,top,front} from './barricade.js'

// Recortar la lámina reflectante por las mediatrices de las semillas.
// Las distancias se calculan en metros para que el ancho de la valla
// no estire las celdas. El respaldo de goma sigue deteniendo la rueda.
export function cells(w,h,x,y,seed){
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const sites=[]
  for(let i=0;i<58;i++){
    const a=2.39996*i,r=.054+.87*rand()**1.3
    const u=i<26?w*rand():x+r*Math.cos(a),v=i<26?h*rand():y+r*Math.sin(a)
    if(u>0&&u<w&&v>0&&v<h)sites.push([u,v])
  }
  return sites.map(site=>{
    const [u,v]=site
    let ring=[[0,0],[w,0],[w,h],[0,h]]
    for(const other of sites){
      if(other===site)continue
      const dx=other[0]-u,dy=other[1]-v
      const distance=p=>(p[0]-u-dx*.5)*dx+(p[1]-v-dy*.5)*dy
      let a=ring.at(-1),da=distance(a)
      const next=[]
      for(const b of ring){
        const db=distance(b)
        if((da>0)!==(db>0)){
          const t=da/(da-db)
          next.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])
        }
        if(db<=0)next.push(b)
        a=b;da=db
      }
      ring=next
    }
    return {ring,u,v,spin:rand()*2-1,power:.74+rand()*.52}
  })
}

function brokenFace(panel,contact,speed,material){
  const {w,h,s,flip}=panel
  const cy=Math.min(h*.6,.42-bottom),x=clamp(contact,.04,w-.04)
  const chunks=cells(w,h,x,cy,s)
  const pos=[],uv=[],indices=[]
  for(const piece of chunks){
    const offset=pos.length/3,{ring,u,v}=piece
    for(const [a,b] of ring){pos.push(a,b,0);uv.push(flip?1-a/w:a/w,b/h)}
    for(let j=2;j<ring.length;j++)indices.push(offset,offset+j-1,offset+j)
    piece.offset=offset
    const d=Math.hypot(u-x,v-cy)
    piece.force=clamp(1.18-d*1.31)*piece.power*clamp(speed/15,.29,1)
    piece.delay=.043*d
  }
  const geo=new T.BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const vertices=new T.Float32BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',vertices)
  const mesh=new T.Mesh(geo,material)
  mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.castShadow=true
  const q=new T.Quaternion(),e=new T.Euler(),temp=new T.Vector3()
  function update(age){
    for(const {ring,u,v,offset,spin,force,delay} of chunks){
      const t=force>0?Math.max(0,age-delay):0
      const drift=Math.min(t,.65),impulse=force*drift
      const h0=v+(1.2+2.31*force)*t-4.905*t*t
      const dx=impulse*((u-x)*8+1.16*spin)
      const dz=impulse*(1.68+.85*spin)
      const floor=.027+elevation(s-front-dz)-elevation(s)-bottom
      const down=t>0&&h0<floor
      q.setFromEuler(e.set(down?Math.PI*.5:impulse*spin*14,down?0:impulse*7,impulse*spin*9))
      for(let j=0;j<ring.length;j++){
        const [a,b]=ring[j]
        temp.set(a-u,b-v,0).applyQuaternion(q)
        vertices.setXYZ(offset+j,temp.x+u+dx,Math.max(t>0?floor:0,temp.y+h0),Math.max(0,temp.z+dz))
      }
    }
    vertices.needsUpdate=true;geo.computeVertexNormals()
  }
  return {mesh,update}
}

export function barriers(scene){
  const panels=[]
  const material=barrierFinish(true),moulding=barrierFinish(false)
  for(const [s,x,half,height] of blocks){
    if(s===527)continue
    const w=2*(half-inset),h=height-bottom-top,flip=x>0
    const face=new T.Mesh(new T.PlaneGeometry(w,h),material)
    const root=new T.Group()
    root.position.set(center(s)+x-w/2,elevation(s)+bank(s,x)+bottom,-s+front)
    const guard=new T.Mesh(guardGeometry(2*half,height,s),moulding)
    guard.position.set(-inset,-bottom,-front)
    guard.receiveShadow=guard.castShadow=true
    guard.add(contactShadow(half,s))
    root.add(guard)
    face.position.set(w/2,h/2,0)
    if(flip)face.geometry.getAttribute('uv').applyMatrix3(new T.Matrix3().set(-1,0,1,0,1,0,0,0,1))
    face.receiveShadow=true;root.add(face);scene.add(root)
    panels.push({s,w,h,root,face,flip})
  }
  let broken=null
  return r=>{
    const active=r.fall?.kind==='block'?panels.find(p=>Math.abs(r.s-p.s)<.91):null
    if(broken&&(broken.panel!==active||r.fall?.at!==broken.at)){
      broken.panel.root.remove(broken.mesh)
      broken.mesh.geometry.dispose()
      broken.panel.face.visible=true
      broken=null
    }
    if(active&&!broken){
      const x=center(r.s)+r.x-active.root.position.x
      broken={...brokenFace(active,x,r.v,material),panel:active,at:r.fall.at}
      active.face.visible=false
      active.root.add(broken.mesh)
    }
    if(broken)broken.update(r.t-broken.at)
    for(const p of panels)p.root.visible=p.s>r.s-12&&p.s<r.s+180
  }
}
