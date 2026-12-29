// Control externo al juego para el diagnóstico de intervalos largos.
import {chromium} from 'playwright'
import {writeFileSync,mkdirSync} from 'node:fs'
import {cpus,freemem} from 'node:os'
const out=process.argv[2]||'informes/liza/fluidez'
mkdirSync(out,{recursive:true})
const b=await chromium.launch({channel:'chrome'})
const datos={browser:b.version(),series:[]}
const reloj=()=>cpus().reduce((r,c)=>[r[0]+c.times.idle,r[1]+Object.values(c.times).reduce((a,b)=>a+b,0)],[0,0])
try{
 const p=await b.newPage({viewport:{width:1280,height:720},offline:true})
 for(let i=0;i<3;i++){
  let prev=performance.now()
  const hb=[],ini=reloj(),timer=setInterval(()=>{
   const t=performance.now()
   if(t-prev>35)hb.push([Date.now(),+(t-prev).toFixed(1)])
   prev=t
  },10)
  timer.unref()
  const data=await p.evaluate(async()=>{
    const siguiente=()=>new Promise(r=>requestAnimationFrame(r))
    for(let i=0;i<30;i++)await siguiente()
    let start=performance.now(),ant=start,t=start
    const base=Date.now(),a=[],largos=[]
    do{
      await siguiente()
      t=performance.now()
      const dt=t-ant
      a.push(dt)
      if(dt>25)largos.push([+(t-start).toFixed(1),+dt.toFixed(1)])
      ant=t
    }while(t-start<20000)
    a.sort((a,b)=>a-b)
    const pct=q=>a[Math.ceil(a.length*q)-1]
    return {base,ms:t-start,frames:a.length,fps:1000*a.length/(t-start),p50:pct(.5),p95:pct(.95),p99:pct(.99),max:pct(1),
        over25:largos.length,over50:a.filter(t=>t>50).length,largos}
  })
  clearInterval(timer)
  const fin=reloj()
  data.cpuGlobal=1-(fin[0]-ini[0])/(fin[1]-ini[1])
  data.libre=freemem()
  data.latidos=hb.filter(([t])=>t>data.base).map(([t,d])=>[t-data.base,d])
  datos.series.push(data)
  console.log(i,data.fps,data.max,data.over50,data.cpuGlobal)
  writeFileSync(out+'/control.json',JSON.stringify(datos,null,2))
 }
}finally{await b.close()}
