import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

// Aislar el empalme de cámara. Los recorridos con pilot y webcam
// comprueban por separado que cada victoria llegue realmente al corte.
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--disable-background-networking','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message.slice(0,250)))
 await page.goto(pathToFileURL((process.argv.includes('--local')?'':'docs/')+'VectorZero-Webcam.html').href+'#qa')
 await page.waitForFunction(()=>window.vectorTest)
 const data=await page.evaluate(()=>{
   const v=window.vectorTest,canvas=document.createElement('canvas')
   canvas.width=320;canvas.height=180
   const ctx=canvas.getContext('2d',{willReadFrequently:true})
   function frame(){
     v.paint()
     ctx.drawImage(v.view.gl.domElement,0,0,320,180)
     return ctx.getImageData(0,0,320,180).data
   }
   function change(a,b){
     let sum=0
     for(let j=0;j<a.length;j++)if(j%4!==3)sum+=Math.abs(a[j]-b[j])
     return +(sum/(320*180*3)).toFixed(3)
   }
   const shots=[],input={aim:{x:.5,y:.5},swap:-1}
   for(let i=0;i<29;i++)for(const route of i>=17&&i<=20?[1,2]:[1]){
     v.prefs.quality=(i+route)%3
     v.begin(v.checkpoint(i,route))
     if(v.page==='brief')v.act('play')
     const g=v.g
     for(let j=0;j<260;j++)g.update(1/120,input)
     for(const u of g.units){u.fall=1;u.hp=0}
     for(const b of g.boxes){b.hp=0;b.breakAge=3}
     g.choice=route-1;g.win()
     while(g.transition<=g.endDelay){
       g.update(1/120,input)
       if(g.transition>=.1)v.view.prepare(g)
     }
     if(!v.view.upcoming?.warm)throw Error('Precarga '+i)
     const closed=frame(),p=g.exit.passage
     if(g.fade||!p||p.id!==i+2||g.events.filter(e=>e.name==='unlock').length!==1)throw Error('Salida '+i)
     const start=performance.now()
     v.begin(g.file,'campaign',null,false,p)
     const ms=+(performance.now()-start).toFixed(1)
     if(v.page!=='play'||v.g.sector.index!==i+1)throw Error('Pausa '+i)
     const delta=change(closed,frame())
     for(let j=0;j<80;j++)v.g.update(1/120,input)
     const reveal=change(closed,frame())
     if(v.g.events.filter(e=>e.name==='crossing').length!==1||v.view.gl.getContext().getError())throw Error('Ingreso '+i)
     shots.push({i,route,type:p.type,quality:v.prefs.quality,delta,reveal,ms})
   }
   return shots
 })
 assert.deepEqual(errors,[])
 assert.equal(data.length,33)
 assert.equal(new Set(data.map(s=>s.type)).size,16)
 console.log('Empalmes',data.length,'· diferencia media máxima RGB',Math.max(...data.map(x=>x.delta)),
  '· cambio mínimo al abrir',Math.min(...data.map(x=>x.reveal)),'· preparación ms p50/máx',
  [16,32].map(i=>data.map(x=>x.ms).sort((a,b)=>a-b)[i]))
 assert.deepEqual(data.filter(s=>s.delta>6||s.reveal<15),[])
}finally{await browser.close()}
