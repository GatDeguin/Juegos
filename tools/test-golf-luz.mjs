// Integración del HTML construido, sin red ni cámara. La prueba del putt
// busca destellos en las texturas HDR antes del bloom y del mapeo de tonos.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {pennant} from '../src/golf/bandera.mjs'
import {Cloth} from '../src/golf/tela.mjs'
import {PlaneGeometry,Matrix4,Vector3} from 'three'

function cloth(hz,speed){
 const n=13,m=9,p=new Float32Array(n*m*3),pp=p.slice()
 const f={p,pp,cw:n,ch:m,W:.5,Hh:.35,topY:2.25,time:0,clothGeo:new PlaneGeometry(.5,.35,n-1,m-1)}
 pennant(f)
 let strain=0
 for(let k=0;k<3*hz;k++){
  f.update(1/hz,{x:speed*.8,z:-speed*.6})
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
   const a=(j*n+i)*3
   if(!i)assert.ok(Math.abs(p[a+1]-(2.25-j*.35/(m-1)))<1e-6)
   else{
    const d=Math.hypot(p[a]-p[a-3],p[a+1]-p[a-2],p[a+2]-p[a-1])
    strain=Math.max(strain,Math.abs(d*(n-1)/.5-1))
   }
  }
 }
 assert.ok(p.every(Number.isFinite)&&strain<.041,'Estiramiento '+strain)
 f.clothGeo.dispose()
 return p
}
for(const speed of [.3,4,9]){
 const reference=cloth(60,speed)
 for(const hz of [30,120])assert.deepEqual(cloth(hz,speed),reference)
}
console.log('Bandera a 30, 60 y 120 Hz OK')
function garment(hz,closed){
 const cols=closed?40:6
 const pin=u=>closed?new Vector3(.172*Math.sin(u*2*Math.PI),1.03,.138*Math.cos(u*2*Math.PI)):new Vector3(-.128,1.02,-.02-u*.1)
 const c=new Cloth({cols,rows:9,h:.3,closed,pin,flare:closed?.1:0})
 const transform=new Matrix4(),wind=new Vector3(2,0,-3)
 c.update(0,transform,wind,[],0,true)
 for(let i=1;i<=hz;i++){
  const t=i/hz
  transform.makeTranslation(t*.1,0,t*.03)
  c.update(1/hz,transform,wind,[],t,false)
  assert.ok(c.p.every(Number.isFinite))
  for(let k=0;k<=cols;k++)assert.ok(new Vector3().fromArray(c.p,3*k).distanceTo(pin(k/cols).applyMatrix4(transform))<.00001)
 }
 c.geo.dispose()
 return c.p
}
for(const closed of [false,true]){
 const reference=garment(60,closed)
 for(const hz of [30,120]){
  const current=garment(hz,closed)
  assert.ok(current.every((n,i)=>Math.abs(n-reference[i])<.0001))
 }
}
console.log('Toalla y pollera con anclaje móvil a 30, 60 y 120 Hz OK')
if(process.argv.includes('--cloth'))process.exit(0)

const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
const quality=process.argv.includes('--low')?'low':'high'
const source=pathToFileURL(process.env.OFFLINE?'Golf-Offline.html':'docs/Golf.html')
const captures=process.env.GOLF_SHOTS
try{
 for(const course of ['sierra','costa','bosque','desierto']){
  const page=await browser.newPage({viewport:{width:1152,height:648},offline:true,permissions:[]}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('Golf · Reflejo local')){
   const detail=m.text().slice(-1200)
   console.error(detail);errors.push(detail)
  }})
  await page.addInitScript(()=>{
   Date.now=()=>1785675276000
   let i=935
   Math.random=()=>((i=Math.imul(i,1664525)+1013904223|0)>>>0)/4294967296
  })
  await page.goto(source.href+'?test&q='+quality+'&cancha='+course,{timeout:180000})
  await page.waitForFunction(()=>window.GOLF?.ready,null,{timeout:180000})
  const snap=async id=>{
   if(captures)await page.screenshot({path:captures+'/'+course+'-'+quality+'-'+id+'.jpg',quality:96})
  }
  assert.equal(await page.evaluate(()=>GOLF.plus.st.api.holes.length),8)
  for(let hole=0;hole<8;hole++){
   const result=await page.evaluate(hole=>{
    const g=GOLF,a=g.plus.st.api
    const draw=g.renderer.render,faces=[],auto=g.renderer.shadowMap.autoUpdate
    let v,sky
    g.renderer.render=function(...args){
     // PMREM filtra su propio cubo con una escena auxiliar sin el campo.
     if(args[0]===g.scene&&this.getRenderTarget()?.isWebGLCubeRenderTarget){
      if(this.shadowMap.autoUpdate)throw Error('Sombra repetida')
      faces.push(this.getActiveCubeFace())
     }
     return draw.apply(this,args)
    }
    try{
     v=g.view('tee',{hole,hud:false,frames:5})
     sky=g.scene.environment
     for(let i=0;i<9;i++){
      const before=faces.length
      g.advance(0)
      if(faces.length>before+1)throw Error('Captura síncrona')
     }
    }finally{g.renderer.render=draw}
    if(g.scene.environment===sky||faces.join()!=='0,1,2,3,4,5'||g.renderer.shadowMap.autoUpdate!==auto)throw Error('Reflejo incompleto '+JSON.stringify({hole,faces,auto,after:g.renderer.shadowMap.autoUpdate,sky:sky.uuid,current:g.scene.environment.uuid}))
    if(!a.grass.every(l=>l.mesh.geometry.hasAttribute('normal')))throw Error('Hierba con sombreado plano')
    const groups=g.scene.getObjectByName('Galería').children.filter(o=>o.visible)
    const players=groups.reduce((sum,m)=>sum+m.count,0)
    const lamp=g.scene.getObjectByName('Luz del cartel')
    return {players,lie:v.lie,groups:groups.length,all:groups.every(m=>m.name==='Público '+(hole+1)&&m.isInstancedMesh),
     light:!!lamp&&lamp.decay===2&&lamp.distance>0,wind:g.G.wind,gl:a.renderer.getContext().getError()}
   },hole)
   assert.deepEqual(errors,[])
   assert.equal(result.gl,0)
   assert.equal(result.lie,'tee')
   assert.ok(result.players>0&&result.all)
   assert.equal(result.light,['bosque','costa'].includes(course))
   await snap('tee'+(hole+1))
   if(!hole&&course==='sierra'){
    const shot=await page.evaluate(()=>{
     const g=GOLF,shot=g.shot(.94),dust=g.plus.fx.n
     g.advance(.1)
     return {shot,dust}
    })
    assert.ok(shot.shot.carry>100&&shot.dust>0)
    await snap('impacto')
    await page.evaluate(()=>GOLF.advance(1.5))
    await snap('vuelo')
    await page.evaluate(()=>GOLF.advance(14))
   }
   if(!hole){
    const result=await page.evaluate(()=>{
     const g=GOLF,a=g.plus.st.api,[x,z]=a.holes[0].pin
     g.view('ball',{at:[x,z+(z<0?10:-10)],hud:false,frames:5})
     const {gi,full,rtScene}=g.post
     const pixels=new Uint16Array(rtScene.width*rtScene.height*4)
     const check=rt=>{
      const {width:w,height:h}=rt
      g.renderer.readRenderTargetPixels(rt,0,0,w,h,pixels)
      let bad=0
      for(let i=0;i<w*h*4;i++)if((pixels[i]&0x7c00)===0x7c00)bad++
      return bad
     }
     const frames=[]
     for(let i=0;i<13;i++){
      if(i)g.advance(1/30)
      frames.push([check(rtScene),check(gi[0]),check(full[0])])
     }
     return frames
    })
    console.log(course,quality,'canales no finitos por cuadro',JSON.stringify(result))
    assert.ok(result.every(frame=>frame.every(count=>count===0)))
    await snap('putt')
   }
  }
  if(course==='sierra'){
   await page.evaluate(()=>{
    const g=GOLF,p=g.plus.st.api.ponds[0],h=p.level
    g.view('cam',{pos:[p.c[0],h+1.12,p.c[1]+p.r[1]*.93],look:[p.c[0]-6,h-1.8,p.c[1]],fov:45,hud:false})
   })
   await snap('agua')
  }
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
