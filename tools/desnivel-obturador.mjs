// Criterios fijados antes de observar los tramos de validación.
export const settings={ms:[1,6],limit:[6,32],mix:[.5,1],edge:[.018,.24],sharp:[0,.45],aa:[0,.62]}
export const scenes=[
  ['muro',144,'pov'],['jardín',310,'chase'],['pasaje',399,'pov'],
  ['tejados',607,'chase'],['vuelo',750,'pov'],['salida',787,'chase']
]
export const reserved=[
  ['escalera',180,'chase'],['curva',269,'pov'],['puente',746,'pov',true],
  ['tranvía',750,'chase'],['arcos',952,'pov'],['peralte',1098,'chase']
]

// Otras seis ráfagas se mantienen fuera de la búsqueda. Guardar la semilla
// permite repetir el mismo recorrido incluso con otro navegador.
export function unseen(seed,training=scenes){
  if(!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)throw Error('Semilla inválida')
  const choose=(start,end)=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return start+Math.floor((end-start+1)*(seed/4294967296))
  }
  return [['fachada',43,81,'pov'],['copa',225,251,'chase'],['adoquín',423,452,'chase'],
    ['madera',617,664,'pov'],['aterrizaje',761,775,'chase'],['ribera',1018,1058,'pov']]
    .map(([name,a,b,mode])=>{
      const free=[]
      for(let s=a;s<=b;s++){
        if(!training.some(([,m,v])=>v===mode&&Math.abs(s-m)<4))free.push(s)
      }
      if(!free.length)throw Error('Falta tramo independiente para '+name)
      return [name,free[choose(0,free.length-1)],mode]
    })
}

// Los motivos señalados por personas agregan pruebas, sin mover escenas
// de la reserva al entrenamiento ni mezclar criterios humanos y numéricos.
export function focus(feedback){
  const extra=[]
  for(const row of feedback?.priorities||[]){
    if(!['Movimiento','Ciudad','Bici y piloto','Vegetación','Luz y sombras'].includes(row.reason))continue
    if(!Number.isInteger(row.s)||row.s<2||row.s>1277||!['pov','chase'].includes(row.view))continue
    if([...scenes,...reserved,...extra].some(([,s,v])=>Math.abs(row.s-s)<5&&row.view===v))continue
    extra.push(['observación-'+row.s+'-'+row.view,row.s,row.view])
    if(extra.length===3)break
  }
  return extra
}

export const mean=a=>a.reduce((sum,n)=>sum+n,0)/a.length
// Pasadas alternadas del mismo tramo, mismo navegador y resolución.
// El presupuesto contempla una variación de reloj de 2 ms en el p95.
export function checkPerformance(samples){
  const summary=[]
  for(const web of [false,true]){
    const medians=[]
    for(const version of ['A','B']){
      const runs=[1,2,3].map(pass=>samples.findLast(m=>m.web===web&&m.pass===pass&&m.version===version))
      if(!runs.every(m=>m&&m.falls===0&&m.s>=791&&m.frames?.n>0&&m.frames.p95>0&&
        m.gpu===samples[0].gpu&&m.browser===samples[0].browser&&m.canvas.join()===samples[0].canvas.join()&&
        (!web||m.arrivalToInput?.n>0)))throw Error('Pasadas incompletas o equipos distintos')
      const median=key=>runs.map(key).sort((a,b)=>a-b)[1]
      medians.push({p95:median(m=>m.frames.p95),slow:median(m=>m.slow/m.frames.n)})
    }
    const [a,b]=medians
    if(!Number.isFinite(b.slow)||!Number.isFinite(a.slow)||b.p95>a.p95+2||b.slow>a.slow+.015)
      throw Error('Regresión de rendimiento con '+(web?'video simulado':'teclado'))
    summary.push({web,a,b})
  }
  return summary
}
// Los tres errores tienen unidades de luma en la escala de 8 bits. El
// centro y el detalle se verifican también por separado en cada toma.
export function score(rows){
  if(!rows.length||rows.some(r=>['tone','edge','motion','center','detail','flicker'].some(k=>!Number.isFinite(r[k])||r[k]<0)))
    throw Error('Faltan cuadros o hay medidas inválidas')
  return mean(rows.map(r=>r.tone*.32+r.edge*.23+r.motion*.28+r.flicker*.17))
}
export function decision(before,after){
  const a=score(before),b=score(after),reasons=[]
  if(before.length!==after.length||before.some((r,i)=>r.name!==after[i].name||r.view!==after[i].view||
    r.s!==after[i].s||r.bridge!==after[i].bridge))
    throw Error('La muestra cambió')
  for(const mode of ['pov','chase']){
    const f=r=>r.view===mode
    if(score(after.filter(f))>score(before.filter(f))*1.001)reasons.push(mode)
    const flicker=rows=>mean(rows.filter(f).map(r=>r.flicker))
    if(flicker(after)>flicker(before)*1.005)reasons.push(mode+' · parpadeo')
  }
  after.forEach((r,i)=>{
    const prev=before[i]
    if(r.center>prev.center*1.035+.04)reasons.push(r.name+' · centro')
    if(r.motion>prev.motion*1.035+.04)reasons.push(r.name+' · movimiento')
    if(r.flicker>prev.flicker*1.03+.025)reasons.push(r.name+' · parpadeo')
    if(score([r])>score([prev])*1.03+.025)reasons.push(r.name+' · conjunto')
    if(r.detail<.85||r.detail>Math.max(1.16,prev.detail+.015))reasons.push(r.name+' · textura')
  })
  if(b>=a*.998)reasons.push('mejora inferior al 0,2 %')
  return {a,b,reasons,accept:!reasons.length}
}

// Búsqueda por coordenadas con refinamiento sobre la última mejora aceptada.
export function* search(start){
  let best={...start}
  for(const [key,offset] of [['ms',1.4],['ms',-1.4],['sharp',-.34],['aa',.25],
      ['aa',.24],['aa',-.13],['sharp',.16],['mix',.18],['limit',10],
      ['edge',-.048],['edge',.09],['ms',-.6],['ms',.6],['limit',-5],
      ['mix',-.09],['ms',-.25],['ms',.25],['aa',.072],['aa',-.072],['sharp',-.08],['sharp',.08]]){
    const [lo,hi]=settings[key]
    const value=+Math.min(hi,Math.max(lo,best[key]+offset)).toFixed(4)
    const candidate={...best,[key]:value}
    if(value!==best[key]&&(yield {candidate,key}))best=candidate
  }
}
