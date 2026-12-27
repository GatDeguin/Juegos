import * as T from 'three'
import {seed,clamp,center,grade,footing} from './trayecto.js'
import {road,dune} from './desierto.js'

// Estos datos se calculan una sola vez por apoyo para la mezcla, la marca y las partículas.
export function contact(g,leg){
  const axis=g.dry?road:center,height=g.dry?dune:grade
  const s=g.s+(leg<2?.63:-.56)*g.dir,x=g.x+(leg%2?.196:-.196)*g.dir
  return {material:footing(g,s,x),x:axis(s)+x,y:height(s),z:-s,
    yaw:-Math.atan(axis(s+.5)-axis(s-.5))+(g.dir<0?Math.PI:0),
    pitch:Math.atan(height(s+.5)-height(s-.5))*g.dir,dir:g.dir,side:leg%2?1:-1}
}
function hoof(){
  const c=document.createElement('canvas');c.width=c.height=64
  const p=c.getContext('2d')
  p.strokeStyle='#fff';p.lineWidth=8;p.lineCap='round'
  p.beginPath();p.ellipse(32,34,22,25,0,2.47,6.97);p.stroke()
  p.fillStyle='#ffffff57';p.fill()
  return new T.CanvasTexture(c)
}
export function contacts(scene){
  const marks=new T.InstancedMesh(new T.PlaneGeometry(.166,.191),new T.MeshBasicMaterial({
    map:hoof(),transparent:true,opacity:.61,color:0x321a12,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2
  }),1200)
  const fragment=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({transparent:true,opacity:.79,depthWrite:false}),168)
  const waves=new T.InstancedMesh(new T.RingGeometry(.88,1,28),new T.MeshBasicMaterial({color:0xb5d5df,transparent:true,opacity:.33,depthWrite:false}),20)
  for(const batch of [marks,fragment,waves]){batch.count=0;batch.frustumCulled=false;scene.add(batch)}
  const obj=new T.Object3D(),rnd=seed(8803),tint=new T.Color()
  let owner,cursor=0,particles=[],rings=[],count={}
  function reset(g){
    owner=g;marks.count=cursor=0;particles=[];rings=[];count={}
  }
  function bed(m,i,c,r){
    obj.position.set(c.x,c.y+.016,c.z)
    obj.rotation.set(c.pitch-Math.PI/2,c.yaw,0,'YXZ')
    obj.scale.set(r,r,1);obj.updateMatrix();m.setMatrixAt(i,obj.matrix)
  }
  function hit(g,c){
    if(owner!==g)reset(g)
    const mat=c.material
    count[mat]=(count[mat]||0)+1
    if(mat==='madera')return
    const wet=mat==='charco',energy=clamp(g.speed/9.75)
    if(wet)rings.push({...c,start:g.clock})
    else{
      bed(marks,cursor,c,.96+.11*rnd());cursor=(cursor+1)%1200
      marks.count=Math.min(marks.count+1,1200)
      marks.instanceMatrix.needsUpdate=true
    }
    const color=wet?0xa4bfcb:g.dry?0xd79c60:0x643622
    for(let i=0;i<(wet?14:g.dry?8:5);i++){
      const vx=c.side*g.dir*(.4+2.52*rnd())*(.41+energy)
      const vz=-g.dir*(g.speed*(.28+.59*rnd())+rnd()*2.65)
      particles.push({c,color,start:g.clock,vx,vz,vy:(.94+2.55*rnd())*(.45+energy*.6)*(wet?1.34:.85),r:.009+rnd()*(g.dry?.045:.022)})
    }
  }
  function update(g){
    if(owner!==g)reset(g)
    fragment.count=waves.count=0
    particles=particles.filter(({c,start,vx,vy,vz,r,color})=>{
      const t=g.clock-start,h=vy*t-4.905*t*t
      if(h<0||fragment.count>=168)return false
      obj.position.set(c.x+t*vx,c.y+h+.026,c.z+t*vz)
      obj.rotation.set(0,0,t*vx)
      obj.scale.set(r,r*1.4,r);obj.updateMatrix()
      fragment.setMatrixAt(fragment.count,obj.matrix)
      fragment.setColorAt(fragment.count++,tint.setHex(color))
      return true
    })
    rings=rings.filter(c=>{
      const t=g.clock-c.start
      if(t>.43||waves.count>=20)return false
      bed(waves,waves.count++,c,.085+.86*t);return true
    })
    if(fragment.count)fragment.instanceColor.needsUpdate=fragment.instanceMatrix.needsUpdate=true
    waves.instanceMatrix.needsUpdate=true
  }
  return {update,hit,report:()=>({count,marks:marks.count,particles:fragment.count,rings:waves.count})}
}
