import {pathToFileURL} from 'node:url'
import {Group,Vector3,Matrix4} from 'three'

// Resolve the knee centre in each foot's local frame. A rigid leg can
// conserve both bone lengths and still fold down through the board.
export function observeStance(){
 const v=new Vector3(),inv=new Matrix4()
 const stats=['delantera','trasera'].map(leg=>({
   leg,samples:0,belowAnkle:0,belowPlane:0,minHeight:Infinity,minTick:0,peakTilt:0,
   peakLateral:0,boneError:0,peakStep:0
 }))
 const previous=[null,null]
 function sample(tick,legs){
   for(const [i,{socket,knee,ankle,foot}] of legs.entries()){
     const row=stats[i]
     inv.copy(foot.matrixWorld).invert()
     const y=v.copy(knee).applyMatrix4(inv).y+foot.position.y
     if(y<row.minHeight){row.minHeight=y;row.minTick=tick}
     row.belowPlane+=Number(y<0)
     const len=knee.distanceTo(ankle)
     row.boneError=Math.max(row.boneError,Math.abs(len-.43),Math.abs(knee.distanceTo(socket)-.433))
     v.subVectors(knee,ankle).transformDirection(inv)
     if(previous[i])row.peakStep=Math.max(row.peakStep,v.angleTo(previous[i])*180/Math.PI)
     else previous[i]=new Vector3()
     previous[i].copy(v)
     row.peakTilt=Math.max(row.peakTilt,Math.acos(Math.min(1,v.y))*180/Math.PI)
     row.peakLateral=Math.max(row.peakLateral,Math.asin(Math.min(1,Math.abs(v.x)))*180/Math.PI)
     row.belowAnkle+=Number(v.y<0)
     row.samples++
   }
 }
 return {stats,sample}
}

// Audit all routes without opening the browser. The full report can be
// compared against a previous run while keeping the same controls.
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {run}=await import('./brava-cases.mjs')
 const {rider}=await import('../src/brava/rider.js')
 const scene=new Group(),pose=rider(scene)
 const {stance}=scene.getObjectByName('athlete').userData
 const report={}
 for(const mode of ['grab','normal','dificil','reserva']){
   const {sample,stats}=observeStance()
   for(const s of run(mode)){
     pose(s,false,0)
     sample(s.tick,stance)
   }
   report[mode]=stats
 }
 console.log(JSON.stringify(report,null,2))
}
