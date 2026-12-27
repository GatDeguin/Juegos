import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {smooth} from './trayecto.js'

// Cuero curtido y ante en la palma. El puño cerrado rodea el mismo
// tiento del caballo. El eje Z pasa entre las falanges y el pulgar.
function gauntlet(){
  const all=[],tmp=new T.Color()
  function part(g,color){
    if(g.index)g=g.toNonIndexed()
    const p=g.attributes.position,tint=new Float32Array(p.count*3)
    tmp.setHex(color)
    for(let i=0;i<p.count;i++){
      const shade=.68+.32*smooth((p.getY(i)+.039)/.071)
      tint.set([tmp.r*shade,tmp.g*shade,tmp.b*shade],3*i)
    }
    g.setAttribute('color',new T.BufferAttribute(tint,3))
    all.push(g)
  }
  const leather=0x69371e,crease=0x30180f,welt=0xa46c3e,canvas=0x294343
  const bead=(x,y,z,w,h,d,c,rz=0,ry=0)=>part(new T.SphereGeometry(1,18,10).scale(w,h,d).rotateZ(rz).rotateY(ry).translate(x,y,z),c)
  const cord=(pts,r,c,steps=16)=>part(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),steps,r,7),c)
  bead(.029,.002,.023,.032,.055,.073,leather,-.11,.28)
  for(let i=0;i<4;i++){
    const y=.031-.020*i,k=1-i*.036,d=.006*i
    const path=[[.044,y,.032+d],[.031,y,-.028+d],[.008,y,-.045+d],[-.023*k,y,-.032+d],[-.03*k,y,-.007+d],[-.016*k,y,.013+d]]
    cord(path,.0121*k,i%2?0x713f25:0x623219)
    bead(...path[5],.012,.0105,.010,leather)
    cord(path.slice(0,5).map(([x,y,z])=>[x,y+.0095,z-.005]),.00145,welt)
  }
  bead(-.004,.031,.047,.025,.028,.049,leather,-.65,.49)
  cord([[.016,.034,.063],[-.016,.047,.029],[-.036,.033,.002],[-.036,.013,-.017]],.0167,0x804825)
  bead(-.036,.012,-.017,.016,.016,.015,0x784126)
  cord([[.012,.056,.04],[-.016,.062,.023],[-.044,.045,.001],[-.047,.025,-.014]],.00165,welt)
  const arm=new T.Vector3(.54,-.39,.86).normalize()
  const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),arm)
  function sleeve(s,len,r0,r1,c){
    const at=arm.clone().multiplyScalar(s).add(new T.Vector3(.034,0,.04))
    part(new T.CylinderGeometry(r1,r0,len,26).applyQuaternion(q).translate(at.x,at.y,at.z),c)
  }
  sleeve(.23,.4,.053,.099,canvas)
  sleeve(.046,.088,.046,.065,leather)
  for(const [d,r] of [[.025,.052],[.068,.063],[.087,.067]]){
    sleeve(d,.006,r,r+.0015,crease)
    sleeve(d+.004,.0021,r+.0016,r+.0025,welt)
  }
  bead(.047,.038,.089,.009,.006,.01,0x9a743b)
  for(let k=0;k<4;k++)sleeve(.103+.024*k,.013,.065+.002*k,.061+.003*k,0x2f4846)
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.64})
  material.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 hidePos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n hidePos=position;')
    s.fragmentShader='varying vec3 hidePos;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 h=hidePos*vec3(820.,950.,232.);
      float leather=sin(h.x+h.z+1.9*sin(h.y))*sin(h.y-h.z);
      diffuseColor.rgb*=1.+.118*leather*(1.-smoothstep(1.6,4.,length(fwidth(h))))+.09*sin(h.x*.14+sin(h.z*.45));
    `)
  }
  return new T.Mesh(mergeGeometries(all),material)
}
export function reins(neck){
  const hands=[gauntlet()]
  hands.push(hands[0].clone())
  hands[0].scale.x=-1
  const straps=[]
  neck.traverse(m=>{
    if(m.material?.name!=='Tiento')return
    const p=m.geometry.attributes.position
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i)+neck.position.z,y=p.getY(i)+neck.position.y
      if(Math.abs(x)<.17||z<-.827||z>.035||y<1.52)continue
      const weight=smooth((z+.827)/.198)*smooth((.035-z)/.49)
      if(weight)straps.push({p,i,x,y,z,weight})
    }
  })
  for(const h of hands)neck.add(h)
  return (g,turn,bob)=>{
    const show=g.stage==='viaje'||g.stage==='sube'
    for(let i=0;i<2;i++){
      const h=hands[i],side=i?1:-1
      const lift=.314-.41*bob+.043*side*turn-.07*g.duck
      const pull=.041*side*turn+.026*g.load+.044*g.duck
      const spread=.083-.034*turn*side
      h.visible=show
      h.position.set(side*(.222+spread),1.68+lift-neck.position.y,-.60+pull-neck.position.z)
      h.rotation.set(.08-.18*g.load,-.096*side,-side*.22+.16*turn)
      for(const v of straps)if(v.x*side>0){
        const k=show?v.weight:0
        v.p.setXYZ(v.i,v.x+k*spread*side,v.y+k*lift-neck.position.y,v.z+k*pull-neck.position.z)
      }
    }
    if(straps.length)straps[0].p.needsUpdate=true
  }
}
