// Fit a bounded exposure curve to the reference luminance quantiles.
// Only propose settings. Acceptance always depends on a second live render.
import fs from 'node:fs'
export const config='src/desnivel/exposicion.json'
export function fit(rows,current){
  const zones={calle:['61t'],parque:['310t'],plaza:['495p'],techos:['607t'],salida:['774t']}
  const proposed={...current},results={}
  const smooth=(lo,hi,x)=>{const t=Math.min(1,Math.max(0,(x-lo)/(hi-lo)));return t*t*(3-2*t)}
  for(const [zone,marks] of Object.entries(zones)){
    const values=rows.filter(r=>marks.includes(r.shot))
    if(values.length!==marks.length)throw Error('Faltan mediciones de '+zone)
    const loss=ev=>{
      const ratio=2**(ev-current[zone])
      let error=0
      for(const sample of values)for(let j=0;j<3;j++){
        const lum=sample.light[j],x=(lum/255)**2.2
        const gain=1+(ratio-1)*smooth(.004,.05,x)*(1-smooth(.42,1.15,x))
        const predicted=lum*gain**(1/2.2)
        error+=[.2,.58,.22][j]*Math.abs(predicted-sample.lightRef[j])
      }
      return error/values.length+2*Math.abs(ev)
    }
    const candidates=Array.from({length:21},(_,i)=>(i-10)/20)
    const best=candidates.sort((a,b)=>loss(a)-loss(b))[0]
    if(loss(current[zone])-loss(best)>1)proposed[zone]=best
    results[zone]={shots:marks,current:current[zone],proposed:proposed[zone],from:loss(current[zone]),estimate:loss(proposed[zone])}
  }
  return {proposed,results}
}
export function propose(path){
  const current=JSON.parse(fs.readFileSync(config,'utf8'))
  const result=fit(JSON.parse(fs.readFileSync(path+'percepcion.json','utf8')),current)
  fs.writeFileSync(path+'ajuste.json',JSON.stringify(result,null,2))
  return result.proposed
}
