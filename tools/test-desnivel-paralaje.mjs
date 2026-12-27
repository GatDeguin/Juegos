import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {createRace,surface} from '../src/desnivel/race.mjs'
// Desplazar sólo la cámara lateralmente, a la misma altura y sin girar.
// Medir el paralaje de tres referencias de TEJADOS en la imagen WebGL.
const file=process.argv[2]||'docs/Desnivel.html'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:896,height:504},offline:true,permissions:[]})
 p.setDefaultTimeout(120000)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,470))})
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(-680))}})
 await p.goto(pathToFileURL(file).href+'#qa')
 for(const id of ['keyboard','pov','start'])await p.click('#'+id)
 await p.waitForFunction(()=>window.__dh?.page==='ride')
 await p.evaluate(()=>{window.requestAnimationFrame=()=>0})
 await p.waitForTimeout(350)
 const s=715
 const result=await p.evaluate(state=>{
  Object.assign(__dh.r,state)
  const canvas=document.querySelector('#world'),gl=canvas.getContext('webgl2')
  const {width:w,height:h}=canvas,scale=w/896
  const shoot=x=>{
   __dh.r.x=x
   __dh.simulate(()=>{},0)
   const bytes=new Uint8Array(w*h*4)
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
   if(gl.getError())throw Error('WebGL')
   return bytes
  }
  const start=shoot(0)
  const offsets=[-.8,-.4,.4,.8]
  return offsets.map(x=>{
   const next=shoot(x)
   const match=(u,v)=>{
    const at=Math.round(u*scale)+(h-1-Math.round(v*scale))*w
    const scores=[]
    for(let shift=-56;shift<=56;shift++){
     let error=0
     for(let i=-8;i<=8;i++)for(let j=-10;j<=10;j++){
      const a=4*(at+i*w+j),b=a+4*shift
      error+=Math.abs(start[a]-next[b])+Math.abs(start[a+1]-next[b+1])+Math.abs(start[a+2]-next[b+2])
     }
     scores.push([shift,+(error/1071).toFixed(1)])
    }
    return scores.sort((a,b)=>a[1]-b[1])[0]
   }
   // Puente del valle, ventana en fachada izquierda y cartel de salto.
   const [valley,window,sign]=[[446,79],[265,113],[337,190]].map(pt=>match(...pt)[0]/scale)
   return {x,valley,window,sign}
  })
 },{...createRace(),s,x:0,v:16,t:s/16,y:surface(s,0),tuck:.5})
 assert.deepEqual(errors,[])
 for(const {x,valley,window,sign} of result){
  assert.ok(Math.abs(valley)<1.1&&valley*x<=0,JSON.stringify(result))
  assert.ok(-window/x>9&&-window/x<19,JSON.stringify(result))
  assert.ok(-sign/x>21&&Math.abs(sign)>Math.abs(window),JSON.stringify(result))
 }
 console.table(result)
}finally{await browser.close()}