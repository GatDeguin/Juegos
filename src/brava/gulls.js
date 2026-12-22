import * as T from 'three'
import {smooth} from './surf.mjs'

// Two small flights cross the reef. Coordinates are metres along the course,
// so overtaking a bird works in either view, at any playback speed.
export function gulls(scene){
 const paths=[[91,-21,6.1,1.8],[105,-16,7.8,1.5],[99,-22,6.9,2.3],
   [195,-18,7,1.04],[240,-33,8.5,1.18],[367,32,7.7,-1.4],[381,38,9,-1.57]]
 const geometry=new T.BufferGeometry(),indices=[]
 const pos=new T.BufferAttribute(new Float32Array(paths.length*18*3),3)
 for(let i=0;i<paths.length;i++){
   const base=18*i
   for(let j=0;j<8;j++){
     const a=base+2*j
     indices.push(a,a+2,a+1,a+2,a+3,a+1)
   }
 }
 geometry.setAttribute('position',pos);geometry.setIndex(indices)
 const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({color:0x303138,side:T.DoubleSide}))
 mesh.frustumCulled=false
 scene.add(mesh)
 const span=[0,.18,.39,.58,.71],chord=[.28,.13,.109,.059,.001]
 return s=>{
   for(let i=0;i<paths.length;i++){
     const [d,x0,h,v]=paths[i],t=s.t,phase=2.74*i+.87*t
     const z=s.d-d-2.13*t+3.3*Math.cos(phase*.34)
     const size=smooth(-120,-65,z)*(1-smooth(-33,-11,z))
     const x=x0+v*t+2.04*Math.sin(.43*phase)
     const y=h+.83*Math.sin(.62*phase)+.19*Math.cos(.94*phase)
     const bank=.34*Math.cos(.52*phase)
     const flap=smooth(.18,.93,Math.sin(phase))
     for(let j=-4;j<=4;j++){
       const k=Math.abs(j),u=span[k]*Math.sign(j)
       const lift=.14*Math.sin(k*.89)+flap*.49*Math.abs(u)*Math.sin(t*15.2+2*i-.39*k)
       const idx=i*18+2*(j+4)
       const X=x+size*(u*.87-.36*lift),Y=y+size*(lift+bank*u),Z=z+size*(u*.43+.025*k)
       pos.setXYZ(idx,X,Y,Z-size*chord[k])
       pos.setXYZ(idx+1,X,Y-size*.36*chord[k],Z+size*chord[k])
     }
   }
   pos.needsUpdate=true
 }
}
