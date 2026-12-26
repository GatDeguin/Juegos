import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {randomSource,relief,value} from './surfaces.js'
import {LENGTH,AXLE,top,width} from './longboard.js'
import {clamp} from './route.js'

// Retícula orientada con la veta, continua desde la nariz hasta la cola.
function surface(cols,rows,vertex,material){
  const xyz=[],uv=[],rgb=[],idx=[]
  const color=new T.Color()
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const [x,y,z,c,gain=1]=vertex(i/cols,j/rows)
    xyz.push(x,y,z);uv.push(x/.256+.5,-z/LENGTH)
    color.setHex(c).multiplyScalar(gain)
    rgb.push(color.r,color.g,color.b)
    if(i&&j){
      const k=j*(cols+1)+i,a=k-cols-1
      idx.push(a-1,a,k,k,k-1,a-1)
    }
  }
  const geo=new T.BufferGeometry()
  for(const [name,values,n] of [['position',xyz,3],['uv',uv,2],['color',rgb,3]])
    geo.setAttribute(name,new T.Float32BufferAttribute(values,n))
  geo.setIndex(idx);geo.computeVertexNormals()
  return new T.Mesh(geo,material)
}
function grip(){
  const w=256,h=1024,rand=randomSource(636)
  const grit=new Float32Array(w*w),pixels=new Uint8ClampedArray(w*h*4)
  for(let i=0;i<grit.length;i++)grit[i]=rand()**3
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=(i+.5)/w*.256-.128,d=LENGTH*(j+.5)/h
    const edge=width(d)-Math.abs(x)
    const t=Math.min(d,LENGTH-d)
    const scratch=value(i*.51,j*.073)
    const chips=rand(),stone=rand()-.5
    const wear=clamp(1-edge*103)*(.25+scratch)+.17*value(i*.028,j*.027)
    const streak=t-Math.abs(x)*.45
    let c=[39,42,46]
    if(streak>.027&&streak<.042)c=[217,196,152]
    if(streak>.047&&streak<.063||edge>.010&&edge<.016&&t>.174)c=[219,68,24]
    if(t>.2&&t<.217&&x>.044&&x<.079&&Math.abs(t-.208+(x-.06)*.32)<.003)c=[219,178,110]
    if(chips<.026+wear*.12)c=[49,47,43]
    const fleck=chips>.984?45:0
    const factor=.95+.73*stone+.24*(scratch-.5)
    const dust=wear*42+fleck
    pixels.set([c[0]*factor+dust,c[1]*factor+dust*.91,c[2]*factor+dust*.74,255],4*(j*w+i))
  }
  const map=new T.DataTexture(new Uint8Array(pixels.buffer),w,h)
  map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.anisotropy=4;map.needsUpdate=true
  const normalMap=relief(grit,w,.56)
  normalMap.repeat.y=h/w
  return new T.MeshStandardMaterial({map,normalMap,vertexColors:true,roughness:.85})
}

function fittings(group){
  const steel=[],dark=[]
  for(const d of [AXLE,LENGTH-AXLE])for(const x of [-.0206,.0206])for(const dz of [-.03175,.03175]){
    const z=-d+dz
    dark.push(new T.CylinderGeometry(.0077,.0088,.0009,24).translate(x,.00012,z))
    steel.push(new T.CylinderGeometry(.005,.0068,.0015,20).translate(x,.00083,z))
    dark.push(new T.CylinderGeometry(.0025,.0025,.0003,6).translate(x,.00162,z))
  }
  for(const [pieces,color,metalness] of [[dark,0x121519,.3],[steel,0xb9aea0,.82]]){
    const mesh=new T.Mesh(mergeGeometries(pieces),new T.MeshStandardMaterial({color,metalness,roughness:.38}))
    group.add(mesh)
    for(const part of pieces)part.dispose()
  }
}
export function deck(group,foot){
  const wood=new T.MeshStandardMaterial({vertexColors:true,roughness:.55,side:T.DoubleSide})
  const finish=surface(36,180,(u,v)=>{
    const d=v*LENGTH,x=(2*u-1)*width(d)
    return [x,top(d,x)-.0016,-d,0xdf9d57,.75+.24*value(x*800,d*21)]
  },wood)
  const tape=surface(64,200,(u,v)=>{
    const d=.004+v*(LENGTH-.008),x=(2*u-1)*(width(d)-.0033)
    const dx=x-foot.position.x,dz=-d-foot.position.z,a=foot.rotation.y
    const lx=dx*Math.cos(a)-dz*Math.sin(a),lz=dx*Math.sin(a)+dz*Math.cos(a)
    const gap=Math.hypot(lx,Math.max(0,Math.abs(lz)-.093*foot.scale.z))-.051
    const bolts=Math.hypot(Math.abs(x)-.0206,Math.abs(d-AXLE)-.03175)
    const shade=(.19+.81*clamp(gap/.034))*(.52+.48*clamp(bolts/.014))
    return [x,top(d,x),-d,0xffffff,shade]
  },grip())
  group.add(finish,tape)
  const plies=[0xf1c787,0x9c5229,0xf4ba6c,0x5b2715,0xca8648,0xeec187,0x67331a,0xbe6531,0x643a25]
  const layers=[]
  for(const side of [-1,1])for(let k=0;k<plies.length;k++){
    const edge=surface(1,192,(u,v)=>{
      const d=v*LENGTH,x=side*width(d),f=(k+u)/plies.length
      return [x-side*.0016*(2*f-1)**4,top(d,x)-.0016-.012*f,-d,plies[k],.84+.15*value(v*54,k)]
    },wood)
    layers.push(edge.geometry)
  }
  group.add(new T.Mesh(mergeGeometries(layers),wood))
  for(const g of layers)g.dispose()
  fittings(group)
}
