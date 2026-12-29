import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {smooth} from './trayecto.js'

// Cuero curtido y ante en la palma. El puño cerrado rodea el mismo
// tiento del caballo. El eje Z pasa entre las falanges y el pulgar.
// El pliegue nace en el puño. Los dos perfiles comparten los bordes y
// se interpolan en la GPU al tensar las riendas, sin mover la muñeca.
function drape(axis,stress){
  const cols=32,rows=48,g=new T.CylinderGeometry(1,1,1,cols,rows,true)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const v=1-Math.floor(i/(cols+1))/rows,a=2*Math.PI*(i%(cols+1))/cols
    const s=.048+.386*v,edge=smooth((s-.077)/.032),loose=Math.exp(-v*3.1)
    const roll=s*106+1.87*Math.sin(a*2+v*9)+.68*Math.cos(3*a-v*4)+stress*(.2+v)*3
    const crease=Math.sin(roll)+.48*Math.sin(roll*1.93+.6)+.18*Math.cos(3*roll)
    const r=.054+.045*v+.014*edge*loose+edge*(.0053*crease*(.36+loose)+.0034*Math.cos(6*a+v*6+stress*v))
    p.setXYZ(i,Math.sin(a)*r,s,Math.cos(a)*r*(.94+.04*Math.sin(v*4)))
  }
  g.computeVertexNormals()
  const n=g.attributes.normal,avg=new T.Vector3(),b=new T.Vector3()
  for(let row=0;row<=rows;row++){
    const i=row*(cols+1)
    avg.fromBufferAttribute(n,i).add(b.fromBufferAttribute(n,i+cols)).normalize()
    n.setXYZ(i,avg.x,avg.y,avg.z);n.setXYZ(i+cols,avg.x,avg.y,avg.z)
  }
  return g.applyQuaternion(axis).translate(.034,0,.04).toNonIndexed()
}
function gauntlet(wet){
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
  sleeve(.046,.088,.046,.065,leather)
  for(const [d,r] of [[.025,.052],[.068,.063],[.087,.067]]){
    sleeve(d,.006,r,r+.0015,crease)
    sleeve(d+.004,.0021,r+.0016,r+.0025,welt)
  }
  // Solapa acolchada, costura del índice y botón de presión.
  cord([[-.029,.041,.046],[-.042,.039,.021],[-.050,.022,-.003],[-.049,.010,-.013]],.0013,crease)
  cord([[-.019,.041,.051],[-.008,.052,.057],[.018,.051,.062],[.039,.041,.077]],.0016,welt)
  bead(.047,.038,.089,.011,.006,.011,crease)
  bead(.047,.041,.089,.008,.006,.008,0xc89651)
  const cloth=drape(q,0),taut=drape(q,1)
  part(cloth,canvas)
  const geo=mergeGeometries(all)
  for(const key of ['position','normal']){
    const target=geo.attributes[key].clone(),tail=taut.attributes[key].array
    target.array.set(tail,target.array.length-tail.length)
    geo.morphAttributes[key]=[target]
  }
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.55})
  material.onBeforeCompile=s=>{
    s.uniforms.rainCoat=wet
    s.vertexShader='varying vec3 hidePos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n hidePos=position;')
    s.fragmentShader='uniform float rainCoat; varying vec3 hidePos;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float fabric=step(diffuseColor.r,diffuseColor.b);
      vec3 h=hidePos*vec3(690.,850.,540.);
      float grain=sin(h.x+h.z+1.9*sin(h.y))*sin(h.y-h.z);
      float tool=cos(h.z*.21+sin(h.x*.12+h.y*.16)*1.8);
      float ridges=sin(h.x*.24-h.z*.17+tool)*tool;
      float relief=.39*ridges+.61*grain*(1.-smoothstep(2.,6.,length(fwidth(h))));
      diffuseColor.rgb*=1.08+.26*relief+.12*ridges-.15*rainCoat;
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(.49+.28*fabric+.16*relief-rainCoat*(.135+.12*tool),.23,.93);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 b0=cross(dy,normal),b1=cross(normal,dx);
      float area=dot(dx,b0);
      vec3 bump=b0*dFdx(relief)+b1*dFdy(relief);
      normal=normalize(normal-.00047*sign(area)*bump/max(abs(area),1.e-9));
    `)
  }
  return new T.Mesh(geo,material)
}
export function reins(neck,U){
  const wet={value:0},hands=[gauntlet(wet)]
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
    wet.value=g.dry?0:.48+.52*U.squall.value
    for(let i=0;i<2;i++){
      const h=hands[i],side=i?1:-1
      const lift=.314-.41*bob+.043*side*turn-.07*g.duck
      const pull=.041*side*turn+.026*g.load+.044*g.duck
      const spread=.083-.034*turn*side
      h.visible=show
      h.morphTargetInfluences[0]=smooth(.23+.41*g.load+side*.35*turn+.32*g.duck+3.5*bob)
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
