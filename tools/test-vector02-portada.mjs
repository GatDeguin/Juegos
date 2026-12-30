import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--disable-background-networking','--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({offline:true,viewport:{width:1280,height:820}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message.slice(0,250)))
 p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|WebGL: INVALID|Shader Error/.test(m.text()))errors.push(m.text().slice(-360))})
 await p.addInitScript(()=>{
   let now=500,frames=[]
   performance.now=()=>now
   window.requestAnimationFrame=f=>frames.push(f)
   window.advance=n=>{
     for(let j=0;j<n;j++){
       now+=1000/30
       const q=frames;frames=[]
       for(const f of q)f(now)
     }
   }
   localStorage.setItem('vz02_prefs',JSON.stringify({quality:2,native:true,reduced:false}))
 })
 const host=process.argv.includes('--web')?'docs/':''
 await p.goto(pathToFileURL(host+'VectorZero-Webcam.html').href+'#qa')
 await p.evaluate(()=>document.fonts.ready)
 const step=n=>p.evaluate(n=>window.advance(n),n)
 const move=async(x,y)=>{
   const r=await p.locator('#stage').boundingBox()
   await p.mouse.move(r.x+r.width*x,r.y+r.height*y)
 }
 const click=async key=>{
   const b=await p.locator(key==='reduced'?'#ui [data-key=reduced]':'#ui [data-a="'+key+'"]').boundingBox()
   assert.ok(b,'No se encuentra '+key)
   await p.mouse.click(b.x+b.width/2,b.y+b.height/2)
 }
 // Avanzar con reloj explícito hasta que WebGL haya enviado el primer cuadro.
 const home=async()=>{
   await p.waitForFunction(()=>{
     window.advance(1)
     return !!document.querySelector('section.art.home.live')
   },null,{polling:40,timeout:15000})
   assert.deepEqual(errors,[])
 }
 const outside=async page=>{
   await step(2)
   assert.deepEqual(await p.evaluate(()=>{
     const {page,view}=window.vectorTest
     return [page,!!view.title,!!document.querySelector('section.art.home.live')]
   }),[page,false,false])
 }
 const sample=n=>p.evaluate(n=>{
   window.advance(n)
   const {page,view,g,input}=window.vectorTest
   if(g||page!=='home'||input.fire)throw Error('Partida activa en portada')
   const {title,gl}=view,{head,body,zero,scene,camera}=title
   window.homeRenderer??=gl
   if(gl!==window.homeRenderer||gl.getContext().getError()||gl.getContext().isContextLost())throw Error('Contexto WebGL')
   if(!scene.getObjectById(head.id)||!body.getObjectByName('Vector/vhelm')||!scene.getObjectById(zero.root.id))throw Error('Faltan modelos 3D')
   if(getComputedStyle(gl.domElement).visibility!=='visible'||!gl.info.render.calls)throw Error('Portada sin dibujar')
   // El aro óptico sigue el pivote del fuselaje al girar y al cambiar la resolución.
   const r=document.getElementById('stage').getBoundingClientRect()
   const mark=document.querySelector('.lock circle').getBoundingClientRect()
   const ndc=zero.root.getWorldPosition(zero.root.position.clone()).project(camera)
   const x=r.left+(1+ndc.x)*r.width/2,y=r.top+(1-ndc.y)*r.height/2
   const dx=(x-mark.left-mark.width/2)*1600/r.width,dy=(y-mark.top-mark.height/2)*900/r.height
   if(!(Math.abs(ndc.z)<1&&mark.width>0&&Math.hypot(dx,dy)<.25))throw Error('Zero fuera del anillo '+[x,y,dx,dy])
   return {pose:[head.rotation.y,head.rotation.x,body.rotation.y],drone:zero.root.matrixWorld.toArray(),
     frame:gl.info.render.frame,memory:{...gl.info.memory},aim:[input.aim.x,input.aim.y]}
 },n)
 await home()
 const start=await sample(2)
 const spans=[]
 for(const reduced of [false,true]){
   if(reduced){
     await click('settings');await outside('settings')
     await click('reduced');await click('back');await home()
   }
   const poses=[]
   for(const [x,y] of [[.05,.5],[.95,.5],[.77,.05],[.77,.95]]){
     await move(x,y)
     const first=await sample(1),rest=await sample(18)
     assert.deepEqual(rest.aim,start.aim,'El cursor de portada cambió la mira')
     if(reduced){
       assert.deepEqual(first.pose,rest.pose,'Inercia con movimiento reducido')
       assert.deepEqual(first.drone,rest.drone,'Deriva con movimiento reducido')
       assert.equal(first.frame,rest.frame,'Redibujado continuo en reposo con movimiento reducido')
     }
     poses.push(rest)
   }
   const [left,right,up,down]=poses
   if(!reduced)assert.notDeepEqual(left.drone,right.drone,'Zero está inmóvil')
   const yaw=right.pose[0]-left.pose[0],pitch=down.pose[1]-up.pose[1]
   assert.ok(yaw>.01&&pitch>.01&&right.pose[2]-left.pose[2]>.002,'Vector inmóvil o giro invertido')
   spans.push({reduced,yaw,pitch})
 }
 assert.ok(spans[1].yaw<spans[0].yaw&&spans[1].pitch<spans[0].pitch)
 // Cambiar las dimensiones limpia WebGL. Con la mirada centrada y el
 // movimiento reducido, hace falta repintar sin esperar eventos de ratón.
 await p.mouse.move(5,5)
 const beforeResize=await sample(2)
 await p.setViewportSize({width:1440,height:576})
 await p.waitForFunction(()=>Math.abs(document.getElementById('stage').getBoundingClientRect().width-1024)<1,null,{polling:40})
 assert.ok((await sample(2)).frame>beforeResize.frame,'Portada sin redibujar tras cambiar el tamaño')
 await move(.5,.5)
 await sample(3)
 await click('settings');await click('reduced');await click('back');await home()
 // Comparar los mismos recursos entre aperturas tras calentar la caché.
 const memory=[]
 for(const key of ['modes','archive','modes','archive']){
   await click(key);await outside(key==='modes'?'select':key)
   await click('home');await home()
   memory.push((await sample(3)).memory)
 }
 assert.deepEqual(memory[3],memory[1],'Recursos retenidos al cambiar de menú '+JSON.stringify(memory))
 await click('continue')
 await outside('play')
 await step(63)
 await move(.6,.33)
 await p.mouse.down();await step(1);await p.mouse.up()
 assert.deepEqual(await p.evaluate(()=>[window.vectorTest.g.phase,window.vectorTest.g.file.shots]),['fight',1])
 await p.keyboard.press('Escape')
 await outside('pause')
 await click('home');await home()
 await sample(4)
 assert.deepEqual(errors,[])
 console.log('Portada 3D · Vector, Zero, puntería, cambio de tamaño, menús y campaña',spans,memory)
}finally{await browser.close()}
