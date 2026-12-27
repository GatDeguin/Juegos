// Un cursor por tiro. Se usa el tiempo de simulación aun con FPS variables.
// El recuento de muestras y la geometría no intervienen en el lanzamiento.
export const MAX_TRACE=74
export function startTrace(a,putt){
 const pts=[],times=[]
 if(!putt)for(const s of a.sim.samples)if(s[8]===1){
  pts.push([s[1],s[2],s[3]])
  times.push(s[0])
 }
 a.tracePts=pts
 a.traceTimes=times
 a.traceLand=a.sim.events.find(e=>e.type==='land')?.t??a.sim.duration
 a.traceN=0
}
export function traceFrame(a,line,cam){
 if(a.state!=='flight'||!a.hudOn||!a.traceTimes?.length){line.update(cam,0,0);return}
 const times=a.traceTimes,t=a.playT
 let n=a.traceN
 while(n>0&&times[n-1]>t)n--
 while(n<times.length&&times[n]<=t)n++
 a.traceN=n
 const fade=1-Math.min(1,Math.max(0,(t-a.traceLand)*3))
 line.update(cam,Math.min(n,MAX_TRACE),.32*fade*fade,Math.max(0,n-MAX_TRACE))
}
