import * as T from 'three'
import {grandstand} from './grandstand.js'
import {rnd,clamp,smooth} from './mountain.js'
const V=(...v)=>new T.Vector3(...v),PI=Math.PI
const paint=(color,glow=false)=>glow?new T.MeshBasicMaterial({color,side:2}):new T.MeshStandardMaterial({color,side:2})
function label(text){
 const cv=document.createElement('canvas');cv.width=1024;cv.height=112
 const ctx=cv.getContext('2d')
 ctx.fillStyle='#0c1421';ctx.fillRect(0,0,1024,112)
 ctx.textAlign='center';ctx.fillStyle='#fff';ctx.font='italic 900 94px Arial'
 ctx.fillText(text,498,90);ctx.fillStyle='#ff3b09';ctx.fillText('//',690,90)
 const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace
 return new T.MeshBasicMaterial({map})
}
function* grid(xn,yn,fn){
 const count=(xn+1)*(yn+1)
 const pos=new Float32Array(count*3),uv=new Float32Array(count*2),ix=new Uint16Array(xn*yn*6)
 let k=0,l=0
 for(let j=0;j<=yn;j++){
  for(let i=0;i<=xn;i++){
   const [x,y,z,u,v]=fn(i/xn,j/yn)
   pos[3*k]=x;pos[3*k+1]=y;pos[3*k+2]=z;uv[2*k]=u;uv[2*k+1]=v
   if(i&&j){
    const b=k-xn-1
    ix[l++]=b-1;ix[l++]=b;ix[l++]=k;ix[l++]=b-1;ix[l++]=k;ix[l++]=k-1
   }
   k++
  }
  if(j%10===9)yield
 }
 const g=new T.BufferGeometry()
 g.setIndex(new T.BufferAttribute(ix,1));g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('uv',new T.BufferAttribute(uv,2))
 yield
 g.computeVertexNormals();g.computeBoundingSphere()
 return g
}
export function makeLandscape(scene,m,tex){
 const stands=grandstand(scene)
 const coal=paint(0x192030),gold=paint(0xffbe61,true),orange=paint(0xff490e,true),white=paint(0xe9f5ff),black=paint(0x101621)
 const blue=paint(0x0784be),red=paint(0xd82c0c),finish=label('META'),bright=paint(0xf3faff,true)
 const fabric=paint(0xff5306),wave={value:0}
 fabric.emissive.setHex(0xc63803);fabric.emissiveIntensity=.62
 const fabricGeo=new T.PlaneGeometry(1,1,12,4)
 const stem=paint(0x161e27)
 const fadePole=p=>{
  p.uniforms.pathFocus=m.data.focus
  p.vertexShader='uniform vec4 pathFocus;\n'+p.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
   if(instanceMatrix[3].z+pathFocus.y>.45)gl_Position=vec4(2.,2.,2.,1.);`)
 }
 stem.onBeforeCompile=fadePole
 fabric.onBeforeCompile=p=>{
  fadePole(p);p.uniforms.clock=wave
  p.vertexShader='uniform float clock;\n'+p.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.z+=uv.x*.135*sin(clock*8.+uv.x*7.+position.x);transformed.y+=uv.x*(.07*sin(clock*5.+uv.x*8.+position.x)-.21*(uv.y-.5));')
 }
 const lodge=new T.MeshBasicMaterial({map:tex.meta,side:2,alphaTest:.48})
 const trees=new T.MeshBasicMaterial({map:tex.lenga,side:2,alphaTest:.48,transparent:false})
 const twig=new T.PlaneGeometry(1,1,5,3).translate(.5,.39,0)
 const leaves=new T.MeshBasicMaterial({map:tex.rama,side:T.DoubleSide,alphaTest:.40,color:0xe9edf6})
 leaves.onBeforeCompile=p=>{
  p.uniforms.gust=wave
  p.vertexShader='uniform float gust;\n'+p.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float phase=gust*1.64+instanceMatrix[3].z*.77+instanceMatrix[3].x;
    transformed.y+=uv.x*uv.x*(.012*sin(phase)+.005*sin(2.8*phase+uv.x*4.));
    transformed.z+=uv.x*.015*cos(phase);`)
 }
 const bole=new T.CylinderGeometry(.74,1,1,11,5)
 const bverts=bole.attributes.position
 for(let i=0;i<bverts.count;i++){
  const v=V().fromBufferAttribute(bverts,i)
  const r=1+.108*Math.cos(v.x*8+v.z*9+v.y*5)+.06*Math.sin(v.x*14-v.y*9)
  bverts.setXYZ(i,v.x*r+.125*Math.cos(v.y*4),v.y,v.z*r)
 }
 bole.computeVertexNormals()
 const cube=new T.BoxGeometry(),pole=new T.CylinderGeometry(.78,1,1,8),plane=new T.PlaneGeometry(),stone=new T.DodecahedronGeometry(1,1)
 // Fractured facets avoid regular, repeated outlines on the ridgeline.
 const verts=stone.attributes.position
 for(let i=0;i<verts.count;i++){
  const v=V().fromBufferAttribute(verts,i)
  v.multiplyScalar(.89+.175*Math.sin(v.x*14+v.z*6)*Math.cos(v.y*11))
  verts.setXYZ(i,v.x,v.y,v.z)
 }
 stone.computeVertexNormals()
 const parts=new Map(),jobs=new Map(),step=40
 let c,previousSector
 function* section(start){
  const end=start+step, bins=new Map(),group=new T.Group()
  function add(geo,mat,shadow=true){
   const o=new T.Mesh(geo,mat);o.castShadow=shadow;o.receiveShadow=true;group.add(o)
  }
  // One reusable primitive and a matrix per instance instead of baking copies of all vertices.
  function instance(geo,mat,p,q,scale){
   let byShape=bins.get(mat)
   if(!byShape){byShape=new Map();bins.set(mat,byShape)}
   let list=byShape.get(geo)
   if(!list){list=[];byShape.set(geo,list)}
   list.push(new T.Matrix4().compose(p,q,scale))
  }
  function put(geo,mat,x,y,z,w,h,d,rx=0,ry=0,rz=0){
   instance(geo,mat,V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),V(w,h,d))
  }
  function rod(a,b,r,mat){
   const v=b.clone().sub(a),length=v.length()
   instance(pole,mat,a.clone().lerp(b,.5),new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()),V(r,length,r))
  }
  function at(d,x=0,h=0){return V(c.center(d)+x,c.y(d,x)+h,-d)}
  add(yield* grid(64,72,(i,j)=>{
   const d=start+j*step,k=2*i-1
   const x=k*14+Math.sign(k)*Math.pow(Math.abs(k),9)*24
   return [c.center(d)+x,c.y(d,x),-d,x,d]
  }),m.snow,false)
  if(end>=c.limits[3]&&start<=c.limits[4]&&c.limits[4]>c.limits[3]){
   // Each gallery opens into daylight. Irregular elliptical cross-sections run along the actual course.
   for(let a=c.limits[3]+19;a<c.limits[4]-18;a+=152){
    const lo=Math.max(a,start),hi=Math.min(a+114,end,c.limits[4]-10)
    if(hi<=lo)continue
    add(yield* grid(46,Math.max(1,Math.ceil(hi-lo)),(i,j)=>{
     const d=lo+(hi-lo)*j,t=PI*(i*1.24-.12)
     const bump=.6*Math.sin(6*t+d*.48)+.29*Math.sin(13*t-d*.32)+.142*Math.cos(d*1.4+t*16)
     const r=9.6+bump+Math.sin(.17*d)*.54+(1-c.tunnel(d))*2
     return [c.center(d)+Math.cos(t)*r,c.base(d)+Math.sin(t)*r*.74-1,-d,i*2.8+.09*Math.sin(.32*d+i*10),d/12]
    }),m.ice,false)
   }
  }
  function flag(d,x,low=false){
   const p=at(d,x,-.16),h=low?1.28:1.91
   put(pole,stem,p.x,p.y+h*.5,p.z,.026,h,.026)
   put(fabricGeo,fabric,p.x+.38,p.y+h-.146,p.z,.76,.29,1,0,.16,-.055)
   put(pole,stem,p.x,p.y+.51,p.z,.035,.46,.035)
  }
  function trunk(d,x,w,h,k){
   const seed=d*3.1+x*7,t=rnd(seed),f=rnd(seed+14),near=Math.abs(x)<7
   const a=at(d,x,-.28)
   const ankle=a.clone().add(V((near?.14:.42)*(2*t-1),1.88,.18*(2*f-1)))
   const b=ankle.clone().add(V((t-.38)*1.94,h*.31,(f-.5)*1.33))
   function branch(from,to,r){
    const v=to.clone().sub(from),length=v.length()
    instance(bole,m.bark,from.clone().lerp(to,.5),new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()),V(r,length,r))
   }
   branch(a,ankle,w*1.12)
   branch(ankle,b,w*.87)
   put(stone,m.rock,a.x,a.y-.09,a.z,w*1.7,w*1.06,w*1.82,.09,f,-.12)
   for(let j=0;j<3;j++){
    const n=seed+j*11.38,u=rnd(n+1),v=rnd(n+7),dir=j===0?-k:k
    const root=b.clone().lerp(ankle,j===0?.27:j===2?.51:0)
    const fork=root.clone().add(V(dir*(.6+u*1.42),1+v*1.32,(u-.46)*2.5))
    const tip=fork.clone().add(V(dir*(v-.3)*2,h*(.16+.22*v),1.6*(f-.49)))
    branch(root,fork,w*(.36+.27*u))
    branch(fork,tip,w*(.17+.21*u))
    const width=(3.6+t*1.48+v*1.7)*(j===2?.74:1)
    const az=j===2?1.29+u*.55:(u-.5)*1.22
    put(twig,leaves,root.x,root.y,root.z,dir*width,width*(.51+.29*v),1,.32*(f-.5),az,dir*(.31*u-.1))
    if(j!==2)put(twig,leaves,fork.x,fork.y,fork.z,-dir*width*.91,width*.67,1,-.31*v,az-.94,-dir*v*.41)
    if(j!==0)put(twig,leaves,tip.x,tip.y,tip.z,dir*width*.93,width*.6,1,.25*u,az+.39,dir*.06)
   }
  }
  for(let d=start;d<end;d+=4){
   yield
   const z=c.zone(d),w=c.half(d),far=d<0||d>c.length-44
   if(d%16===0&&d>=0&&d<c.length-28){
    if(z===5||z===4){
     for(const k of [-1,1]){
      const p=at(d,k*7.25,.49)
      put(pole,coal,p.x,p.y,p.z,.052,1.42,.052)
      put(pole,gold,p.x,p.y+.67,p.z,.083,.49,.083)
     }
    }else if(z!==2)flag(d,(d%32?1:-1)*(w-.3),true)
   }
   for(const k of [-1,1]){
    const r=rnd(d*4+k),q=rnd(d-k*22)
    if(z===1&&!far){
     trunk(d+r*3,k*(w+.65+r*4),.25+q*.31,6+r*5,k)
     for(let l=0;l<2;l++){
      const p=at(d+q*6,k*(w+5.5+l*6+r*4),4.7)
      put(plane,trees,p.x,p.y,p.z,(9+r*6)*(q>.5?1:-1),11+q*7,1,0,q*.94-.47,(r-.5)*.31)
     }
    }
    if(z===1&&k>0&&d%144===0){
     const a=at(d,0,9.8)
     rod(a.clone().add(V(-28,1,3)),a.clone().add(V(28,2,-3)),.034,black)
     put(cube,red,a.x+3,a.y-.3,a.z-1,1.68,1.78,1.35)
     put(cube,coal,a.x+3,a.y-.14,a.z-1,1.7,.92,1.38)
     put(cube,white,a.x+3,a.y+.65,a.z-1,1.87,.17,1.5)
     rod(a.clone().add(V(3,.57,-1)),a.clone().add(V(3,1.52,-.32)),.06,black)
    }
    if(z===2&&k>0&&d%40===0){
     const a=at(d,12,0)
     put(pole,coal,a.x,a.y+4,a.z,.18,8,.18)
     rod(a.clone().add(V(0,8,0)),at(d+40,12,8),.03,black)
     put(cube,black,a.x-1,a.y+6,a.z,2,.21,.62)
     rod(a.clone().add(V(-1,6,0)),a.clone().add(V(0,8,0)),.049,coal)
    }
    if((z===4||z===0||z===3||z===5)&&!far){
     const cliff=z===4||(z===0&&k<0&&!c.school&&Math.sin(d*.046)>.02)
     if(!cliff&&r<.66)continue
     const size=cliff?4+r*6:.31+q*1.06
     const p=at(d+q*3,k*(w+size+q*4),-.6)
     put(stone,m.rock,p.x,p.y,p.z,size*(1+q*.54),size*(cliff?1.45+q*.85:.49+r*.45),size*(.64+q),.57*r,k*q*4,k*r*.47)
    }
   }
  }

  for(const f of c.features){
   if(f.d<start||f.d>=end)continue
   const {d,x,w,kind}=f,p=at(d,x)
   if(kind==='gate'){
    for(const k of [-1,1])flag(d,x+k*w)
    if(c.school)for(let i=0;i<20;i++){
     const a=at(d-i*1.6,x*Math.cos(i/20*PI),.04)
     put(cube,blue,a.x,a.y,a.z,.23,.042,.46,-.16)
    }
   }else if(kind==='tree')trunk(d,x,.63,8,Math.sign(x))
   else if(kind==='log'){
    const trunkPoint=i=>V(p.x+i,p.y+1.64+.018*i+.051*Math.sin(i*1.3),-d+.067*i+.072*Math.sin(i))
    for(let j=-5;j<5;j++){
     const a=trunkPoint(j*2-.12),b=trunkPoint(j*2+2.12),v=b.clone().sub(a)
     const mid=a.clone().lerp(b,.5)
     instance(bole,m.bark,mid,new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()),V(.317,a.distanceTo(b),.322))
     put(stone,white,mid.x,mid.y+.257,mid.z,1.47,.116+rnd(d+j)*.093,.297,0,-.059,.02)
    }
    for(const k of [-1,1]){
     const foot=at(d,k*8.4,-.5)
     rod(foot,trunkPoint(k*8.8).add(V(0,.79,0)),.44,m.bark)
     put(twig,leaves,foot.x,p.y+1.5,foot.z,-k*4.87,3.1,1,0,.21*k,.05)
     const arm=trunkPoint(k*4.17)
     rod(arm,arm.clone().add(V(k*1.1,1.1,-.52)),.18,m.bark)
    }
    for(const k of [-1,1]){const wrap=trunkPoint(k*3);put(cube,orange,wrap.x,wrap.y,wrap.z,.16,.70,.69,0,-.06,.032)}
   }else if(kind==='rock')put(stone,m.rock,p.x,p.y,-d,w,1.36,w)
   else if(kind==='rail'){
    for(let i=0;i<13;i++){
     const a=at(d+i,x,.41),b=at(d+i+1,x,.41)
     const angle=Math.atan(b.y-a.y)
     for(const mtl of [red,black]){
      put(cube,mtl,(a.x+b.x)*.5,(a.y+b.y)*.5-(mtl===red?.29:.028),-d-i-.5,2.44,mtl===red?.54:.06,1.15,angle,-Math.atan(c.tangent(d+i)))
     }
    }
   }else if(kind==='jump'){
    for(const k of [-1,1])flag(d,4.1*k)
    for(let i=0;i<16;i++){
     const a=at(d-.33,i*.55-4.1,.026)
     put(cube,blue,a.x,a.y,a.z,.56,.02,.28,.16)
    }
   }
  }
  if(start===0||start<=c.length&&end>c.length){
   const finishLine=start!==0,d=finishLine?c.length:0,w=finishLine?10:3.7
   const p=at(d)
   for(const k of [-1,1]){
    put(cube,coal,p.x+w*k,p.y+1.81,p.z,.22,6,.22)
    for(let i=0;i<3;i++)put(cube,red,p.x+w*k,p.y+.4+i*.4,p.z,.265,.28,.265)
    if(!finishLine)flag(d,w*k-.28)
    else {
     put(cube,coal,p.x+k*w,p.y+5.48,p.z,.13,1.36,.13)
     put(cube,black,p.x+k*w,p.y+6.1,p.z,1.77,.82,.32,-.22)
     for(let col=-2;col<=2;col++)for(const row of [-1,1]){
      put(cube,bright,p.x+k*w+.334*col,p.y+6.14+.193*row,p.z+.165-.043*row,.286,.318,.084,-.22)
     }
     for(const j of [-1,1]){
      const dist=d+j*9.7,lodgex=k*(j<0?16.9:18.2)
      const center=at(dist,lodgex)
      center.y=c.y(dist,k*(c.half(dist)-.36))+3.35
      const dz=c.tangent(dist)
      const angle=-Math.atan(dz)-k*1.43
      put(cube,m.rock,center.x,center.y-5.27,center.z,19.86,4.6,5.4,0,angle,k*.164)
      put(cube,white,center.x,center.y-2.98,center.z,19.94,.25,5.6,0,angle,k*.164)
      put(plane,lodge,center.x,center.y,center.z,19.8,9.85,1,0,angle,k*.164)
     }
    }
   }
   if(finishLine){
    put(plane,finish,p.x,p.y+4.65,p.z,20.4,2.12,1)
    for(let j=-19;j<20;j++){
     const a=at(d,j*.5,.03)
     put(cube,j%2?red:white,a.x,a.y,a.z,.5,.065,.61,-.19)
    }
   }else put(cube,paintGreen,p.x-w,p.y+2.6,p.z,.31,.31,.36)
  }
  // Snow banks, padded boards and spectator terraces follow the spline outside the riding lane.
  for(let d=Math.max(start,c.length-19);d<Math.min(end,c.length+14);d++){
   for(const k of [-1,1]){
    const x=Math.max(c.half(d),10),y=c.y(d,k*(c.half(d)-.36)),dy=c.y(d+1,k*(c.half(d+1)-.36))-y
    const p=V((c.center(d)+c.center(d+1))*.5+k*(x+.31),y+dy*.5,-d-.5)
    const pitch=Math.atan(dy),yaw=-Math.atan(c.tangent(d)),length=1.11/Math.cos(yaw)
    put(cube,coal,p.x+k*1.4,p.y-1.34,p.z,3.35,2.85,length,0,0)
    put(cube,black,p.x+k*2.19,p.y+.23,p.z,1.54,.74,length,0,0)
    put(cube,red,p.x,p.y+.54,p.z,.082,1.04,length,pitch,yaw)
    put(cube,white,p.x,p.y+1.064,p.z,.14,.066,length,pitch,yaw)
    if(d%3===0){
     put(pole,black,p.x,p.y+.55,p.z,.048,1.26,.048)
     put(pole,gold,p.x,p.y+1.19,p.z,.055,.075,.055)
    }else for(let n=0;n<2;n++)put(cube,white,p.x-.065*k,p.y+.6,p.z+n*.19-.09,.04,.42,.102,.38,yaw)
   }
  }
  for(const [mat,byShape] of bins)for(const [geo,matrices] of byShape){
   const mesh=new T.InstancedMesh(geo,mat,matrices.length)
   for(let i=0;i<matrices.length;i++)mesh.setMatrixAt(i,matrices[i])
   mesh.castShadow=mat!==trees&&mat!==lodge&&mat!==leaves
   mesh.receiveShadow=true;mesh.computeBoundingSphere()
   group.add(mesh)
  }
  scene.add(group)
  return group
 }
 const paintGreen=paint(0x57ff81,true)
 function free(g){
  g.removeFromParent()
  for(const o of g.children)if(o.isInstancedMesh)o.dispose();else o.geometry.dispose()
 }
 function clear(){previousSector=undefined;stands.hide();for(const g of parts.values())free(g);parts.clear();jobs.clear()}
 function prepare(start,urgent){
  if(parts.has(start)||start>c.length+40)return
  let job=jobs.get(start)
  if(!job){job=section(start);jobs.set(start,job)}
  do{
   const chunk=job.next()
   if(chunk.done){
    parts.set(start,chunk.value);jobs.delete(start)
    return
   }
  }while(urgent)
 }
 function update(course,s,low){
  if(course!==c){clear();c=course}
  stands.update(c,s,low)
  wave.value=s.t
  const pos=Math.floor(s.d/step)*step,visible=low?120:200
  for(const [key,g] of parts)if(key<pos-80||key>pos+320){free(g);parts.delete(key)}
  for(const key of jobs.keys())if(key<pos-80||key>pos+320)jobs.delete(key)
  // Seek and first frame synchronously fill visible ground. Stream two sectors beyond it.
  for(let start=pos-step;start<=pos+visible;start+=step)prepare(start,true)
  // Leave boundary frames free for buffer uploads and disposal, then resume prefetch.
  const deadline=performance.now()+(pos===previousSector?.42:0)
  previousSector=pos
  for(let start=pos+visible+step;start<=Math.min(pos+visible+80,c.length+40);start+=step){
   while(!parts.has(start)&&performance.now()<deadline)prepare(start,false)
  }
  for(const [key,g] of parts)g.visible=key>=pos-40&&key<=pos+visible
 }
 // The distant course uses shader variants which may not appear at the starting gate.
 // Compile matching instanced meshes without adding placeholders to the scene.
 const programs=new T.Group()
 for(const [shape,mat] of [[plane,finish],[plane,lodge],[twig,leaves],[pole,m.bark],[cube,m.rock],[cube,bright],[pole,gold]]){
  programs.add(new T.InstancedMesh(shape,mat,1))
 }
 return {update,clear,spectators:stands.crowd,finishMap:finish.map,programs}
}
