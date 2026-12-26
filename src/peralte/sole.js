import * as T from 'three'
import {clamp} from './route.js'
import {randomSource,relief} from './surfaces.js'

// Perfil de la suela apoyada. Se curva al llegar a la puntera y se
// estrecha en el arco. Los paneles comparten el contorno de la horma.
function section(z){
  const radius=z<-.09?.067:.057
  const q=clamp(Math.max(-z-.09,z-.10)/radius)
  const arch=Math.exp(-(((z-.044)/.055)**2))
  const w=(.058-.009*arch-.003*clamp(8*z))*Math.sqrt(1-q*q)
  const bottom=-.003+.015*clamp((-z-.080)/.077)**2+.003*arch+.005*clamp((z-.12)/.037)
  const height=.045+.008*Math.cos((z+.028)*21)+.034*clamp((z+.074)*6)
  return {w,bottom,height}
}
function shell(low,high,inset,crown){
  const n=84,m=22
  const geo=new T.PlaneGeometry(1,1,n,m)
  const p=geo.attributes.position,uv=geo.attributes.uv
  for(let i=0;i<p.count;i++){
    const u=uv.getX(i),v=uv.getY(i)
    const z=-.157*Math.cos(u*Math.PI)
    const {w,bottom,height}=section(z)
    const a=-v*Math.PI*2
    const arc=Math.max(0,Math.sin(a))
    const x=Math.max(0,w-inset)*Math.cos(a)*(1-.08*arc)
    const y=bottom+low+(high-low)*(.5+.5*Math.tanh(3*Math.sin(a)))+height*crown*arc
    p.setXYZ(i,x,y,z)
  }
  geo.computeVertexNormals()
  return geo
}
export function sole(g,mesh){
  // Suelo de caucho, banda de goma cruda y refuerzo de ante.
  mesh(g,shell(0,.013,0,0),0x341f16,0,0,0)
  mesh(g,shell(.006,.028,.0004,0),0xc69f70,0,0,0)
  mesh(g,shell(.021,.024,0,0),0x342921,0,0,0)
  mesh(g,shell(.026,.049,.003,.56),0x405063,0,0,0)
  const toe=shell(.027,.051,.0018,.58)
  const p=toe.attributes.position
  for(let i=0;i<p.count;i++){
    const z=p.getZ(i)
    const cap=-.089+.012*(p.getX(i)/.054)**2
    if(z>cap)p.setY(i,p.getY(i)-Math.min(.023,1.7*(z-cap)))
  }
  toe.computeVertexNormals()
  mesh(g,toe,0x35404c,0,0,0)
  for(const offset of [0,.005]){
    const points=[]
    for(let i=-12;i<=12;i++){
      const v=i/12,x=.051*v,z=-.094+v*v*.012+offset
      const {w,bottom,height}=section(z)
      const arc=Math.sqrt(1-clamp(Math.abs(x)/(w-.002)*1.06)**2)
      points.push(new T.Vector3(x,bottom+.051+height*.58*arc+.0006,z))
    }
    mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(points),32,.0013,5,false),0x665c4d,0,0,0)
  }
}
export function upper(){
  const n=128,rng=randomSource(194),grain=new Float32Array(n*n)
  for(let i=0;i<grain.length;i++)grain[i]=rng()
  return new T.MeshStandardMaterial({roughness:.75,normalMap:relief(grain,n,.34),vertexColors:true})
}
