import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {checkpoint} from '../src/vector02/case.js'
import {Mission} from '../src/vector02/mission.js'

// Mismo import de piezas y Three que en la edición web, sin escribir un HTML.
const source=buildSync({entryPoints:['src/vector02/actors.js'],format:'esm',bundle:true,write:false})
const {makeActor}=await import('data:text/javascript;base64,'+Buffer.from(source.outputFiles[0].contents).toString('base64'))
const pct=(a,p)=>a.sort((x,y)=>x-y)[Math.ceil(a.length*p)-1]
const input={aim:{x:.5,y:.4},covered:true,swap:-1}
const degrees=r=>180*r/Math.PI

function sample(rig,u,cam,hz,t,stats){
 const {root,bones,feet}=rig,{x,y,z}=u
 const face=Math.atan2(cam.x-x,cam.z-z)
 root.position.set(x,y,z);root.rotation.y=face
 rig.update(u,1/hz,t)
 const v=bones.stance.getWorldDirection(root.position.clone())
 const eye=bones.head.getWorldDirection(root.position.clone())
 const prev=rig.previous,pads=feet.map(p=>p.getWorldPosition(root.position.clone()))
 rig.previous={x,y,z,pads}
 if(!prev)return
 const dx=x-prev.x,dz=z-prev.z,d=Math.hypot(dx,dz)
 if(d*hz>.7){
   // Al volver a cubierto puede retroceder sin dar media vuelta.
   stats.axis.push(degrees(Math.acos(Math.min(1,Math.abs(dx*v.x+dz*v.z)/d))))
 }
 if(u.warn>.8)stats.aim.push(degrees(Math.acos(Math.min(1,(eye.x*Math.sin(face)+eye.z*Math.cos(face))/Math.hypot(eye.x,eye.z)))))
 for(const [i,leg] of bones.limbs.entries()){
   const p=pads[i],last=prev.pads[i]
   assert.ok(leg.upper.scale.y<1.001&&leg.lower.scale.y<1.001,'Estiramiento del actuador')
   if(p.y-y<.054&&last.y-prev.y<.054)stats.slip.push(Math.hypot(p.x-last.x,p.z-last.z)*hz)
   const a=leg.pad.geometry.attributes.position.array,m=leg.pad.matrixWorld.elements
   for(let j=0;j<a.length;j+=3){
     const h=a[j]*m[1]+a[j+1]*m[5]+a[j+2]*m[9]+m[13]-y
     assert.ok(h>=-.0001,'Suela bajo el piso o el elevador')
   }
 }
 stats.poses++
}

for(const hz of [30,60,120]){
 const linear={axis:[],aim:[],slip:[],poses:0}
 for(const speed of [-2.1,1.3,3.2]){
   const rig=makeActor('hound')
   for(let j=0;j<2*hz;j++){
     const t=j/hz
     sample(rig,{x:(t-1)*speed,z:-8,y:0,vx:speed,vz:0,odometer:t*Math.abs(speed),hp:3},
       {x:0,z:0},hz,t+.1,linear)
   }
   rig.dispose()
 }
 assert.ok(Math.max(...linear.axis)<.1&&pct(linear.slip,.95)<.001,'Marcha recta')

 const stats={axis:[],aim:[],slip:[],poses:0}
 for(let slot=0;slot<33;slot++){
   const file=checkpoint(slot>=30?slot-12:slot,slot>=30?2:1)
   const script=new Mission(file).sector.waves
   for(const [wave,group] of script.entries()){
     if(!group.includes('h'))continue
     const g=new Mission(file)
     if(wave){
       g.units.length=g.boxes.length=0
       g.wave=wave-1;g.spawn()
     }
     const pack=g.units.filter(u=>u.kind==='hound').map(u=>[u,makeActor(u.kind,u.variant)])
     for(let j=0;j<hz*9;j++){
       for(let s=0;s<120/hz;s++)g.update(1/120,input)
       for(const [u,rig] of pack)if(u.age>=0)sample(rig,u,g.camera,hz,g.t,stats)
     }
     for(const [,rig] of pack)rig.dispose()
   }
 }
 const axis=pct(stats.axis,.95),aim=pct(stats.aim,.95),slip=pct(stats.slip,.95)
 console.log({hz,poses:stats.poses,ejeP95:axis,apuntadoP95:aim,deslizamientoP95:slip})
 assert.ok(axis<12&&aim<12&&slip<.06,'Comprobar giros, óptica y apoyos durante la salida y la carga')
}
