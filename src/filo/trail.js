import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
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
function grid(xn,yn,fn){
 const pos=[],uv=[],ix=[]
 for(let j=0;j<=yn;j++)for(let i=0;i<=xn;i++){
  const [x,y,z,u,v]=fn(i/xn,j/yn)
  pos.push(x,y,z);uv.push(u,v)
  if(i*j){const a=pos.length/3-1,b=a-xn-1;ix.push(b-1,b,a,b-1,a,a-1)}
 }
 const g=new T.BufferGeometry()
 g.setIndex(ix);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals()
 return g
}
export function makeLandscape(scene,m,tex){
 const coal=paint(0x192030),gold=paint(0xffbe61,true),orange=paint(0xff490e,true),white=paint(0xe9f5ff),black=paint(0x101621)
 const blue=paint(0x0784be),red=paint(0xd82c0c),finish=label('META'),bright=paint(0xf3faff,true)
 const fabric=paint(0xff5306),wave={value:0}
 fabric.emissive.setHex(0xc63803);fabric.emissiveIntensity=.62
 const fabricGeo=new T.PlaneGeometry(1,1,12,4)
 const stem=paint(0x161e27)
 const fadePole=p=>{
  p.fragmentShader=p.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif (vViewPosition.z<4.2)discard;')
 }
 stem.onBeforeCompile=fadePole
 fabric.onBeforeCompile=p=>{
  fadePole(p);p.uniforms.clock=wave
  p.vertexShader='uniform float clock;\n'+p.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.z+=uv.x*.135*sin(clock*8.+uv.x*7.+position.x);transformed.y+=uv.x*(.07*sin(clock*5.+uv.x*8.+position.x)-.21*(uv.y-.5));')
 }
 const lodge=new T.MeshBasicMaterial({map:tex.meta,side:2,alphaTest:.48})
 const trees=new T.MeshBasicMaterial({map:tex.lenga,side:2,alphaTest:.48,transparent:false})
 const cube=new T.BoxGeometry(),pole=new T.CylinderGeometry(.78,1,1,8),plane=new T.PlaneGeometry(),stone=new T.DodecahedronGeometry(1,1)
 // Fractured facets avoid regular, repeated outlines on the ridgeline.
 const verts=stone.attributes.position
 for(let i=0;i<verts.count;i++){
  const v=V().fromBufferAttribute(verts,i)
  v.multiplyScalar(.89+.175*Math.sin(v.x*14+v.z*6)*Math.cos(v.y*11))
  verts.setXYZ(i,v.x,v.y,v.z)
 }
 stone.computeVertexNormals()
 const parts=new Map(),step=40
 let c
 function section(start){
  const end=start+step, bins=new Map(),group=new T.Group()
  function add(geo,mat,shadow=true){
   const o=new T.Mesh(geo,mat);o.castShadow=shadow;o.receiveShadow=true;group.add(o)
  }
  function put(geo,mat,x,y,z,w,h,d,rx=0,ry=0,rz=0){
   const g=geo.index?geo.toNonIndexed():geo.clone()
   g.scale(w,h,d);g.rotateZ(rz);g.rotateX(rx);g.rotateY(ry);g.translate(x,y,z)
   if(!bins.has(mat))bins.set(mat,[])
   bins.get(mat).push(g)
  }
  function rod(a,b,r,mat){
   const v=b.clone().sub(a),p=a.clone().lerp(b,.5)
   const g=pole.clone().scale(r,v.length(),r)
   g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()))
   put(g,mat,p.x,p.y,p.z,1,1,1);g.dispose()
  }
  function at(d,x=0,h=0){return V(c.center(d)+x,c.y(d,x)+h,-d)}
  add(grid(64,72,(i,j)=>{
   const d=start+j*step,k=2*i-1
   const x=k*14+Math.sign(k)*Math.pow(Math.abs(k),9)*24
   return [c.center(d)+x,c.y(d,x),-d,x,d]
  }),m.snow,false)
  if(end>=c.limits[3]&&start<=c.limits[4]&&c.limits[4]>c.limits[3]){
   // Each gallery opens into daylight. Irregular elliptical cross-sections run along the actual course.
   for(let a=c.limits[3]+19;a<c.limits[4]-18;a+=152){
    const lo=Math.max(a,start),hi=Math.min(a+114,end,c.limits[4]-10)
    if(hi<=lo)continue
    add(grid(46,Math.max(1,Math.ceil(hi-lo)),(i,j)=>{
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
   const a=at(d,x,-.26)
   const b=a.clone().add(V(k*.68,h*.53,.25))
   rod(a,b,w,m.bark)
   rod(b,b.clone().add(V(k*2,h*.46,-.63)),w*.69,m.bark)
   rod(b,b.clone().add(V(-k*1.48,h*.38,.21)),w*.42,m.bark)
   put(plane,trees,a.x+k*1.09,a.y+h*.55,a.z,h*1.26*k,h*1.35,1,0,k*.25)
  }
  for(let d=start;d<end;d+=4){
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
     trunk(d+r*3,k*(w+1+r*4),.32+q*.38,7+r*5,k)
     for(let l=0;l<3;l++){
      const p=at(d+q*6,k*(w+7+l*6+r*4),4.5)
      put(plane,trees,p.x,p.y,p.z,(11+r*5)*k,13+r*6,1,0,q*.3)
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
    const a=at(d,-9,1.63),b=at(d,9,1.65)
    a.y=b.y=p.y+1.63
    rod(a,b,.32,m.bark);a.y+=.21;b.y+=.21;rod(a,b,.205,white)
    for(const k of [-1,1])put(cube,orange,p.x+3*k,p.y+1.63,-d,.19,.72,.7)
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
     put(cube,bright,p.x+k*w,p.y+6.1,p.z,1.68,.68,.41)
     for(const j of [-1,1]){
      const dist=d+j*8,lodgex=k*11
      const center=at(dist,lodgex,3.32)
      const dz=c.tangent(dist)
      const angle=-Math.atan(dz)-k*1.43
      put(plane,lodge,center.x,center.y,center.z,15.4,7.65,1,0,angle,k*.185)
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
  for(const [mat,arr] of bins){
   add(mergeGeometries(arr),mat,mat!==trees)
   for(const g of arr)g.dispose()
  }
  scene.add(group)
  return group
 }
 const paintGreen=paint(0x57ff81,true)
 function free(g){g.removeFromParent();g.children.forEach(o=>o.geometry.dispose())}
 function clear(){for(const g of parts.values())free(g);parts.clear()}
 function update(course,s,low){
  if(course!==c){clear();c=course}
  wave.value=s.t
  const pos=Math.floor(s.d/step)*step
  for(const [key,g] of parts)if(key<pos-80||key>pos+280){free(g);parts.delete(key)}
  for(let i=-1;i<=(low?4:6);i++){
   const start=pos+i*step
   if(start<=c.length+40&&!parts.has(start))parts.set(start,section(start))
  }
  for(const [key,g] of parts)g.visible=key>=pos-40&&key<=pos+(low?120:200)
 }
 return {update,clear}
}
