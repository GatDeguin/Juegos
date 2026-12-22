// Ajuste del filtro espacial de Liza contra una referencia multimuestreada.
// La referencia y la prueba comparten exactamente materiales, pose y exposición.
import assert from 'node:assert/strict'

const limits={detalle:[-.2,.4],suavizado:[0,.6],radio:[.45,1.1]}
const key=v=>JSON.stringify(v)
const rounded=x=>Math.round(x*100)/100
export function vecinos(base,paso) {
  const options=[]
  for(const k in limits)for(const sign of [-1,1]){
    const v=rounded(base[k]+sign*paso[k])
    if(v>=limits[k][0]&&v<=limits[k][1])options.push({...base,[k]:v})
  }
  return options
}
export function balance(samples){
  assert.ok(samples.length&&samples.every(x=>[x.error,x.gradiente,x.temporal,x.detalle].every(Number.isFinite)))
  const mean=k=>samples.reduce((s,x)=>s+x[k],0)/samples.length
  return {error:mean('error'),gradiente:mean('gradiente'),temporal:mean('temporal'),
    nitidez:mean('detalle'),coste:mean('error')+.42*mean('gradiente')+.7*mean('temporal'),
    valido:samples.every(x=>x.detalle>=.88&&x.detalle<=1.65&&x.error>=0&&x.gradiente>=0&&x.temporal>=0)}
}
export function admite(a,b){
  return a.coste>0&&b.valido&&b.coste<=a.coste*.995&&b.temporal<=a.temporal*1.025&&b.gradiente<=a.gradiente*1.035
}

// Esta función es autocontenida para ejecutarse en la misma página WebGL.
function medir({plan,variants,grid}){
  const [rival,amb,arma,armadura,n,primerPlano]=plan
  startDuel(rival,9451+rival,amb,arma,armadura)
  tick(n)
  if(primerPlano){
    const head=Game.en.p[3]
    Game.pl.group.visible=false
    camera.position.copy(head).add(V(-.24,.051,.94))
    camera.lookAt(head.x,head.y-.045,head.z)
    camera.fov=28;camera.updateProjectionMatrix()
  }
  const gl=renderer.getContext(), w=canvas.width,h=canvas.height, count=w*h
  const rgba=new Uint8Array(count*4),params=Post.mOut.uniforms
  const curve=Float32Array.from({length:256},(_,i)=>Math.pow(i/255,2.2))
  const lum=out=>{
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
    for(let i=0;i<count;i++){
      const j=i*4
      out[i]=.2126*curve[rgba[j]]+.7152*curve[rgba[j+1]]+.0722*curve[rgba[j+2]]
    }
  }
  const output=(v,dest)=>{
    params.sk.value=v.detalle;params.aa.value=v.suavizado;params.radio.value=v.radio
    Post.run(Post.mOut,null);lum(dest)
  }
  const projection=camera.projectionMatrix.clone()
  const pose=(x,y)=>{
    const m=camera.projectionMatrix.copy(projection)
    m.elements[8]+=2*x/w;m.elements[9]+=2*y/h
    camera.projectionMatrixInverse.copy(m).invert()
    dibujar(1/60)
  }
  const savedRun=Post.run, old=Post.grano
  Post.grano=0;Post.warm=1;pose(0,0)
  // Fijar la luminancia para que el vaivén de la adaptación no altere la medida.
  const level=params.tL.value
  Post.run=function(m,t){
    if(m===this.mLum)return
    if(m===this.mOut)params.tL.value=level
    savedRun.call(this,m,t)
  }
  const origin={detalle:0,suavizado:0,radio:.75}
  const ref=new Float32Array(count),raw=new Float32Array(count),diff=new Float32Array(count)
  const previous=variants.map(()=>new Float32Array(count))
  const stats=variants.map(()=>({error:0,gradiente:0,temporal:0,detalle:0}))
  let valid=0
  try{
    for(const [frame,x,y] of [[0,0,0],[1,.46,-.27]]){
      ref.fill(0)
      for(let j=0;j<grid;j++)for(let k=0;k<grid;k++){
        pose(x+(j+.5)/grid-.5,y+(k+.5)/grid-.5)
        output(origin,raw)
        for(let i=0;i<count;i++)ref[i]+=raw[i]/(grid*grid)
      }
      for(let i=0;i<count;i++)ref[i]=Math.sqrt(ref[i])
      pose(x,y)
      for(let a=0;a<variants.length;a++){
        output(variants[a],raw)
        const m=stats[a],prev=previous[a]
        let error=0,edges=0,temporal=0,energy=0,target=0,weights=0
        for(let i=0;i<count;i++)diff[i]=Math.sqrt(raw[i])-ref[i]
        for(let row=3;row<h-3;row++)for(let col=3;col<w-3;col++){
          const i=row*w+col
          const u=ref[i]-ref[i-1],v=ref[i]-ref[i-w]
          const dx=diff[i]-diff[i-1],dy=diff[i]-diff[i-w]
          const q=1+Math.min(2,10*(Math.abs(u)+Math.abs(v)))+(Math.abs(col/w-.5)<.22?1:0)
          error+=q*diff[i]**2
          edges+=q*(dx*dx+dy*dy)
          temporal+=q*(diff[i]-prev[i])**2
          energy+=Math.abs(u+dx)+Math.abs(v+dy)
          target+=Math.abs(u)+Math.abs(v)
          weights+=q
        }
        if(target<1||weights===0)throw Error('Plano sin información')
        valid++
        m.error+=Math.sqrt(error/weights)*.5
        m.gradiente+=Math.sqrt(edges/(2*weights))*.5
        m.detalle+=energy/target*.5
        if(frame)m.temporal=Math.sqrt(temporal/weights)
        prev.set(diff)
      }
    }
    if(valid!==variants.length*2||gl.getError()!==gl.NO_ERROR)throw Error('Lectura WebGL no válida')
    return stats
  }finally{
    Post.run=savedRun;Post.grano=old
    camera.projectionMatrix.copy(projection);camera.projectionMatrixInverse.copy(projection).invert()
  }
}

export async function calibrar(page){
  const current=await page.evaluate(()=>{
    if(Post.q.ao<9)throw Error('La calibración necesita el perfil Alto o Ultra')
    return {...opticaLiza}
  })
  const train=[[0,'manana','armas',0,25,true],[6,'ocaso','mandoble',6,34,false]]
  const hold=[[1,'lluvia','armas',1,29,true],[4,'nieve','mandoble',4,21,false],[5,'noche','mellada',5,36,false]]
  const rows=[]
  async function evaluate(variants,plans,grid){
    const results=variants.map(()=>[])
    for(const plan of plans){
      const data=await page.evaluate(medir,{plan,variants,grid})
      data.forEach((s,i)=>results[i].push(s))
    }
    return results.map((medidas,i)=>({params:variants[i],...balance(medidas),medidas}))
  }
  let best=current,stalled=0
  for(const [stage,step] of [{detalle:.24,suavizado:.28,radio:.27},{detalle:.13,suavizado:.16,radio:.14},{detalle:.06,suavizado:.08,radio:.07},{detalle:.035,suavizado:.05,radio:.055},{detalle:.02,suavizado:.03,radio:.03}].entries()){
    let list=[best,...vecinos(best,step)]
    if(!stage)list.push({detalle:0,suavizado:0,radio:.75},{detalle:.05,suavizado:.24,radio:.75},{detalle:-.10,suavizado:.18,radio:.75})
    const tested=new Set()
    list=list.filter(p=>!tested.has(key(p))&&tested.add(key(p)))
    if(!list.length)break
    const batch=await evaluate(list,train,3)
    rows.push(...batch.map(r=>({...r,stage})))
    const winner=batch.filter(x=>x.valido).sort((a,b)=>a.coste-b.coste)[0]
    if(!winner)break
    stalled=key(best)===key(winner.params)?stalled+1:0
    best=winner.params
    if(stalled>=2)break
    console.log('Óptica',stage+1,best,winner.coste)
  }
  const [before,after]=await evaluate([current,best],hold,4)
  const accepted=admite(before,after)&&after.medidas.every((r,i)=>r.error<=before.medidas[i].error*1.025)
  return {current,train,hold,trainSamples:9,holdSamples:16,rows,before,after,accepted,winner:accepted?best:current}
}

// Control externo al proceso de selección. No escribe ni elige parámetros.
export async function controlar(page){
  const initial={detalle:.31,suavizado:0,radio:.75}
  const current=await page.evaluate(()=>({...opticaLiza}))
  const variants=[initial,current],grid=5
  const plans=[[2,'niebla','mellada',2,63,true],[3,'nublado','armas',3,57,false],[6,'manana','mandoble',6,79,true]]
  const results=[[],[]]
  for(const plan of plans){
    const data=await page.evaluate(medir,{plan,variants,grid})
    data.forEach((s,i)=>results[i].push(s))
  }
  const [before,after]=results.map((medidas,i)=>({params:variants[i],...balance(medidas),medidas}))
  return {plans,samples:grid*grid,before,after}
}
