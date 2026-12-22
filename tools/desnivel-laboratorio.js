// Se compila sólo para la prueba local. Nunca se incluye en el juego.
import {DefaultLoadingManager} from 'three'
import {makeView} from '../src/desnivel/view.js'
import {step,createRace,blocks,clamp} from '../src/desnivel/race.mjs'

// La misma instancia de perfil alimenta la exposición de los rayos y del fondo.
import profile from '../src/desnivel/obturador.json'
const canvas=document.querySelector('canvas')
const ready=new Promise((resolve,reject)=>{
  DefaultLoadingManager.onError=()=>reject(Error('Textura ausente'))
  DefaultLoadingManager.onLoad=resolve
})
const view=makeView(canvas,profile),gl=view.engine.getContext()
view.resize('high')
const {width:w,height:h}=canvas,N=w*h,rgba=new Uint8Array(16*N)
if(!gl.getExtension('EXT_color_buffer_float'))throw Error('Se necesita HDR para la prueba')
const lut=Float32Array.from({length:256},(_,i)=>i<=10?i/3294.6:((i/255+.055)/1.055)**2.4)
const gamma=y=>255*(y<=.0031308?12.92*y:1.055*y**(1/2.4)-.055)

function ride(bridge){
  const states=[],r=createRace()
  for(let i=0;i<16000&&!r.done;i++){
    const block=blocks.find(([s])=>s>=r.s-1.25&&s<r.s+20)
    const goal=block?(block[1]<0?1:-1)*1.9:bridge&&r.s>=700&&r.s<760?-3:0
    step(r,{turn:clamp((goal-r.x)*.66,-1,1),brake:0,go:1,jump:!bridge&&r.s>=733&&r.s<733.2&&!r.hold},1/120)
    states.push({...r,splits:undefined})
  }
  if(r.falls||!r.done)throw Error('Falló la pasada de control')
  return states
}
const routes=[ride(false),ride(true)]
function between(a,b,t){
  const r={...a}
  for(const k in a)if(typeof a[k]==='number')r[k]+=t*(b[k]-a[k])
  return r
}
// La reserva se rasteriza al doble de resolución por eje. Se promedian
// las cuatro muestras espaciales y los nueve instantes en luz lineal.
function raster(scale){
  canvas.style.width=w*scale+'px';canvas.style.height=h*scale+'px'
  view.resize('high')
  if(canvas.width!==w*scale||canvas.height!==h*scale)throw Error('Referencia recortada')
}
const light=j=>.2126*lut[rgba[j]]+.7152*lut[rgba[j+1]]+.0722*lut[rgba[j+2]]
function frame(state,mode,image,weight){
  view.render(state,mode)
  gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
  if(canvas.width===w){
    for(let i=0;i<N;i++)image[i]=light(i*4)
  }else{
    const row=8*w
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const j=2*y*row+8*x
      image[y*w+x]+=weight*.25*(light(j)+light(j+4)+light(j+row)+light(j+row+4))
    }
  }
}
function render(route,i,mode,reference){
  const image=new Float32Array(N)
  if(reference){
    for(let j=-4;j<=4;j++){
      const t=Math.abs(j)/9*120/200
      frame(between(route[i],route[i+Math.sign(j)],t),mode,image,1/9)
    }
  }else frame(route[i],mode,image,1)
  let total=0
  for(let k=0;k<N;k++){image[k]=gamma(image[k]);total+=image[k]}
  if(!(total>N*8&&total<N*241)||gl.getError()||gl.isContextLost())throw Error('Cuadro inválido')
  return image
}
function measure(samples,references){
  let tone=0,edge=0,motion=0,center=0,n=0,nt=0,nc=0,detail=0,base=0,flicker=0
  const residual=new Float32Array(N)
  for(let j=0;j<samples.length;j++){
    const b=samples[j],a=references[j]
    for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
      const i=y*w+x,d=b[i]-a[i],dx=b[i+1]-b[i],dy=b[i+w]-b[i]
      const ax=a[i+1]-a[i],ay=a[i+w]-a[i]
      const high=d-.25*(dx-ax+dy-ay+b[i-1]-a[i-1]+b[i-w]-a[i-w]+2*d)
      if(j)flicker+=Math.abs(high-residual[i])
      residual[i]=high
      n++
      tone+=Math.abs(d)
      edge+=(Math.abs(dx-ax)+Math.abs(dy-ay))*.5
      detail+=Math.abs(dx)+Math.abs(dy)
      base+=Math.abs(ax)+Math.abs(ay)
      if(x>w*.28&&x<w*.72&&y>h*.22&&y<h*.81){center+=Math.abs(d);nc++}
      if(j){motion+=Math.abs(d-(samples[j-1][i]-references[j-1][i]));nt++}
    }
  }
  return {tone:tone/n,edge:edge/n,motion:motion/nt,center:center/nc,detail:detail/base,flicker:flicker/nt}
}
const cache=new Map()
const count=5
window.lab={
  async init(){
    await ready
    const ext=gl.getExtension('WEBGL_debug_renderer_info')
    Object.assign(profile,{ms:0,limit:10,mix:1,edge:.08,aa:0,sharp:0})
    const start=routes[0][0]
    view.render(start,'pov')
    return {gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'WebGL 2',width:w,height:h,
      samples:9,spatial:4,frames:count,fps:60,shutter:1/200,steps:routes.map(a=>a.length)}
  },
  run({scene,config,preview}){
    const [name,s,mode,bridge]=scene,route=routes[+!!bridge]
    const i=route.findIndex(r=>r.s>=s)
    const capture=ref=>Array.from({length:count},(_,k)=>render(route,i+2*k,mode,ref))
    const key=JSON.stringify(scene)
    if(!cache.has(key)){
      Object.assign(profile,{ms:0,aa:0,sharp:0})
      raster(2)
      try{cache.set(key,capture(true))}finally{raster(1)}
    }
    Object.assign(profile,config)
    const data={name,s,view:mode,bridge:!!bridge,...measure(capture(false),cache.get(key))}
    if(preview)data.image=canvas.toDataURL('image/jpeg',.95).split(',')[1]
    return data
  },
  reset(){cache.clear()},
  stability(candidate){
    Object.assign(profile,candidate)
    const off=render(routes[0],0,'pov',false)
    profile.ms=0
    const raw=render(routes[0],0,'pov',false)
    Object.assign(profile,candidate)
    const first=render(routes[0],3100,'chase',false)
    render(routes[0],5300,'pov',false)
    const again=render(routes[0],3100,'chase',false)
    const diff=(a,b)=>a.reduce((s,v,i)=>s+Math.abs(v-b[i]),0)/N
    return {idle:diff(off,raw),seek:diff(first,again)}
  }
}
