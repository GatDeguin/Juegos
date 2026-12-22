import fs from 'node:fs'
import assert from 'node:assert/strict'
import {medirRetrato,distancia,statsFile} from './liza-fotometria.mjs'

const train=[[0,'nublado',0],[1,'manana',.1],[3,'niebla',-.12]]
const hold=[[3,'ocaso',-.18],[1,'nublado',-.15],[0,'manana',.18]]
const refs=JSON.parse(fs.readFileSync(statsFile,'utf8'))

function prepararCara([i,amb,angle]){
  startDuel(i,9322+i,amb,'armas',i)
  tick(23)
  const c=Game.en.cu
  Game.pl.group.visible=false
  Game.en.blade.model.visible=false
  c.mo.ojos=0;c.cara()
  c.g.updateMatrixWorld(true)
  const positions=c.eg.map(mesh=>mesh.getWorldPosition(V()))
  const mid=positions[0].clone().lerp(positions[1],.5)
  const front=V().setFromMatrixColumn(c.B[4],2).normalize()
  const horizontal=V().setFromMatrixColumn(c.B[4],0).normalize()
  camera.up.setFromMatrixColumn(c.B[4],1).normalize()
  camera.position.copy(mid).addScaledVector(front,.77).addScaledVector(horizontal,angle)
  camera.lookAt(mid.clone().addScaledVector(camera.up,-.023))
  camera.fov=22;camera.updateProjectionMatrix();camera.updateMatrixWorld()
  c.mirar(camera.position)
  Post.grano=0;Post.foco=.38;Post.fdist=camera.position.distanceTo(mid)
  Post.golpe=0;Post.warm=1;dibujar(1/60)
  const eyes=positions.map(v=>v.project(camera)).sort((a,b)=>a.x-b.x)
    .flatMap(v=>[(1+v.x)*canvas.width*.5,(1-v.y)*canvas.height*.5])
  window.medicion=(params,save)=>{
    if(params){
      const {orbita,ceja,ala,tinte}=params
      c.up.uRetrato.value.set(orbita,ceja,ala,tinte)
    }
    Post.warm=1
    dibujar(1/60)
    return {vector:window.leerLuz(canvas,eyes),eyes,src:save?canvas.toDataURL('image/jpeg',.97).split(',')[1]:undefined}
  }
}

const cost=(rows,ref)=>{
  const per=rows.map(v=>distancia(v,ref))
  return {rows,per,mean:per.reduce((a,b)=>a+b,0)/per.length}
}
export async function retrato(page,dir,baseline){
  await page.addScriptTag({content:'window.leerLuz='+medirRetrato.toString()})
  const evaluate=async(plans,variants,ref,prefix)=>{
    const results=variants.map(()=>[])
    for(const [idx,plan] of plans.entries()){
      await page.evaluate(prepararCara,plan)
      const rows=await page.evaluate(({variants,save})=>variants.map(p=>window.medicion(p,save)),{variants,save:!!prefix})
      for(const [j,r] of rows.entries()){
        if(r.src)fs.writeFileSync(dir+'/'+prefix+idx+'-'+j+'.jpg',Buffer.from(r.src,'base64'))
        results[j].push(r.vector)
      }
    }
    return results.map((v,j)=>({params:variants[j],...cost(v,ref)}))
  }
  if(baseline){
    const [a]=await evaluate(train,[null],refs.ajuste,'serie')
    const [b]=await evaluate(hold,[null],refs.reserva,'control')
    return {train,hold,before:a,reserve:b}
  }
  const initial=await page.evaluate(()=>({...realceRostro}))
  const history=[]
  let best=initial
  for(const step of [.36,.18,.09]){
    const variants=[best]
    for(const k of Object.keys(initial))for(const s of [-1,1]){
      const x=+(best[k]+s*step).toFixed(2)
      if(x>=0&&x<=1)variants.push({...best,[k]:x})
    }
    const batch=await evaluate(train,variants,refs.ajuste)
    const win=batch.reduce((b,r)=>r.mean<b.mean?r:b)
    best=win.params
    history.push({step,batch,best})
    console.log('Retrato',step,best,win.mean)
  }
  const [before,after]=await evaluate(hold,[initial,best],refs.reserva,'control')
  const accepted=admitirRetrato(before,after)
  const winner=accepted?best:initial
  const [fit]=await evaluate(train,[winner],refs.ajuste,'serie')
  return {train,hold,initial,history,before,after,accepted,winner,fit}
}
export function admitirRetrato(a,b){
  assert.ok(a.per.length===3&&b.per.length===3)
  return b.mean<a.mean*.99&&b.per.every((e,i)=>Number.isFinite(e)&&e>=0&&e<=a.per[i]*1.04)
}
