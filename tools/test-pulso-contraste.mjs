// node tools/test-pulso-contraste.mjs
// Sample the delivered game. One synthetic pose stream, real collision solver,
// rendered leather and final lens at 1:1. No user profile, video or screenshots.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {packPose} from '../src/vision/ring.mjs'

function stream(kind){
 return Array.from({length:26},(_,t)=>packPose({
   head:[kind==='glance'&&t>3?.21:0,1.68,0],hip:[0,1,0],chest:[0,1.47,-.05],yaw:0,
   arms:[-1,1].map(s=>({
     fist:s<0&&kind!=='glance'?[-.06,1.65,kind==='clash'?Math.min(.185+.072*Math.max(0,t-4),.64):.185]:
       [s*.23,1.48,.23],elbow:[s*.21,1.31,.12]}))
 },17))
}

function examine(input){
 window.stopQA=true
 const qa=window.pulso,w=qa.view,stage=storyTest.story.stage,renderer=w.renderer
 const gl=renderer.getContext(),W=1280,H=720,size=W*H
 qa.profile.flashes=true
 qa.profile.quality=w.quality=2
 qa.profile.reduced=w.reduced=false
 stage.prefs.pov=2
 qa.start('arcade',4,-1,724)
 const source=qa.fight,Fight=source.constructor,lock=JuegosTV.locker
 const lens=stage.fx.lens,draw=lens.render.bind(lens)
 let again
 lens.render=(...args)=>{again=()=>draw(...args);again()}
 const read=()=>{
   if(gl.drawingBufferWidth!==W||gl.drawingBufferHeight!==H)throw Error('Not a native 1280 × 720 target')
   const pixels=new Uint8Array(4*size)
   gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   if(gl.getError()!==0)throw Error('WebGL error')
   return pixels
 }
 const q=(arr,f=.5)=>arr.length?arr.sort((a,b)=>a-b)[Math.floor(f*(arr.length-1))]:null
 const round=x=>Math.round(x*10)/10
 // Distances in Oklab × 100 on displayed sRGB, not material swatches.
 const linear=Array.from({length:256},(_,i)=>i<=10?i/3294.6:((i/255+.055)/1.055)**2.4)
 function lab(r,g,b){
   const l=Math.cbrt(.41222147*r+.53633254*g+.05144599*b)
   const m=Math.cbrt(.21190350*r+.68069955*g+.10739696*b)
   const s=Math.cbrt(.08830246*r+.28171884*g+.62997870*b)
   return [21.045425*l+79.361779*m-.407205*s,197.79985*l-242.85922*m+45.05937*s,
     2.59040*l+78.27718*m-80.86758*s]
 }
 const distance=(u,v)=>round(Math.hypot(u[0]-v[0],u[1]-v[1],u[2]-v[2]))
 function compare(name,reference,parts){
   const labels=new Uint8Array(size),detail=[]
   for(const [i,hand] of parts.entries()){
     if(!hand.visible||!hand.getObjectByName('Cuero'))throw Error('Unexpected glove in '+name)
     hand.visible=false
     try{again()}finally{hand.visible=true}
     const without=read()
     let n=0
     for(let p=0,j=0;p<size;p++,j+=4){
       const gap=Math.max(Math.abs(reference[j]-without[j]),Math.abs(reference[j+1]-without[j+1]),
         Math.abs(reference[j+2]-without[j+2]))
       if(gap>6){labels[p]=labels[p]?9:i+1;n++}
     }
     detail.push(n)
   }
   // Exclude mixed/multisampled silhouettes from the representative colour.
   // Independently sample the true shared edges, two pixels inside each glove.
   const colors=[[[],[],[]],[[],[],[]]],seam=[],lum=[]
   const owner=p=>labels[p]&&labels[p]<5?labels[p]<3?1:2:0
   const at=p=>lab(linear[reference[p*4]],linear[reference[p*4+1]],linear[reference[p*4+2]])
   for(let p=W*5;p<size-W*5;p++){
     const i=owner(p)
     if(!i||p%W<5||p%W>=W-5)continue
     if(i===owner(p-2)&&i===owner(p+2)&&i===owner(p-W*2)&&i===owner(p+W*2)){
       if((p&3)===1)for(let c=0;c<3;c++)colors[i-1][c].push(reference[p*4+c])
     }
     for(const d of [1,W]){
       if(owner(p-d)!==i)continue
       // A one or two pixel band can be shared by both masks.
       const edge=owner(p+d)?1:owner(p+2*d)?2:labels[p+d]||labels[p+2*d]?3:0
       if(!edge||owner(p+edge*d)!==3-i||owner(p+(edge+1)*d)!==3-i)continue
       const a=at(p-d),b=at(p+(edge+1)*d)
       seam.push(distance(a,b));lum.push(round(Math.abs(a[0]-b[0])))
     }
   }
   const rgb=colors.map(row=>row.map(a=>q(a)))
   if(rgb.some(row=>row.includes(null)))throw Error('No visible sample '+name+' '+detail)
   const [a,b]=rgb.map(mid=>lab(...mid.map(v=>linear[v])))
   return {name,visible:detail,Vega:rgb[0].join(','),Teo:rgb[1].join(','),delta:distance(a,b),
     lighter:round(b[0]-a[0]),edges:seam.length,border:q(seam),p10:q(seam,.1),lightEdge:q(lum)}
 }
 const rows=[],lights=new Set()
 function pose(kind,opt,stop){
   const f=new Fight({...source.opts,equipo:opt})
   f.resume();f.ready(240)
   Object.assign(f.enemy,{side:f.move.side,high:true,action:'wind',t:0,duration:15})
   for(const row of input[kind]){
     f.step(0,row)
     if(stop?f.frame===stop:f.duel.homeHit)break
   }
   if(!stop&&f.duel.homeHit?.contact!==kind)throw Error('Expected '+kind+' got '+f.duel.homeHit?.contact)
   return f
 }
 let drift=0
 function caseAt(kind,delta,arena=0,palette='Azul de club',lamp=false){
   if(w.arenaId!==arena)w.select(4,arena)
   const raw=lock.read().value,attack=pose(kind,raw)
   const f=delta?pose(kind,raw,attack.frame+delta):attack
   const key=[kind,delta,arena,palette].join('/')
   if(lamp){
     // Stress control for the optional point light. The regular duel does
     // not automatically light this lamp for a blocked strike.
     stage.hit(.5,.41,false,1.28,JuegosTV.ringWorld(f.duel.homeHit.point))
   }
   w.draw(1/60,f,0)
   if(lamp&&stage.lamp.intensity<=0)throw Error('No active contact light')
   lights.add(stage.boutLights.map(([lamp])=>lamp.color.getHex()).join('/'))
   const parts=[...stage.gloves.map(g=>g.hand),...stage.fighters.awayGloves]
   const auto=renderer.shadowMap.autoUpdate
   renderer.shadowMap.autoUpdate=false
   try{
     const ref=read()
     const result=compare(key,ref,parts)
     again()
     const check=read()
     for(let i=0;i<ref.length;i++)drift=Math.max(drift,Math.abs(ref[i]-check[i]))
     rows.push(result)
   }finally{renderer.shadowMap.autoUpdate=auto}
 }
 lock.begin();lock.defaults()
 for(const action of Object.keys(input))for(const t of [-2,0,4])caseAt(action,t)
 for(const arena of [1,2])caseAt('clash',0,arena)
 const glove=()=>lock.rows().find(o=>o.key==='Glove')
 const count=glove().count
 for(let i=1;i<count;i++){
   lock.cycle('Glove')
   caseAt('clash',0,0,glove().value)
 }
 lock.defaults()
 caseAt('clash',0,0,'Luz de impacto',true)
 lock.cancel()
 return {rows,drift,count,rigs:lights.size,cam:!!window.openedCamera}
}

const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',
 args:['--enable-unsafe-swiftshader','--disable-background-networking','--disable-gpu-shader-disk-cache','--mute-audio']})
try{
 const page=await browser.newPage({offline:true,viewport:{width:1280,height:720},deviceScaleFactor:1,permissions:[]})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{
   navigator.mediaDevices.getUserMedia=async()=>{window.openedCamera=true;throw Error('Camera disabled')}
   const raf=window.requestAnimationFrame
   window.requestAnimationFrame=f=>raf(t=>{if(!window.stopQA)f(t)})
 })
 await page.goto(new URL('../docs/Pulso.html#qa',import.meta.url).href)
 await page.waitForFunction(()=>window.storyTest&&window.JuegosTV?.ringArt?.()?.ready,null,{timeout:60000})
 const {rows,drift,count,rigs,cam}=await page.evaluate(examine,Object.fromEntries(['guard','clash','glance'].map(k=>[k,stream(k)])))
 console.table(rows)
 assert.deepEqual(errors,[])
 assert.equal(cam,false)
 assert.ok(drift<=5,'Static control drift ('+drift+') exceeds the segmentation tolerance')
 assert.equal(rows.length,11+count)
 assert.equal(rigs,3)
 // Regression floors below the initial readings. These check pigment, proximity
 // and luminance independently. None is a human visibility threshold.
 for(const row of rows){
   const [kind,phase]=row.name.split('/')
   if(phase!=='0')continue
   assert.ok(row.edges>90&&row.border>10,'No boundary contrast at '+row.name)
   assert.ok(row.visible.every(Boolean),'No visible sample at '+row.name)
   if(row.name.endsWith('Luz de impacto'))continue
   assert.ok(row.delta>12,'Lost the opposing palette at '+row.name)
   if(row.name.endsWith('Azul de club'))assert.ok(row.lighter>(kind==='glance'?12:16),'Expected the lighter glove on Teo')
 }
 console.log('Static drift',drift,'RGB levels. Verified',rigs,'light rigs and',count,'glove colors.')
}finally{await browser.close()}
