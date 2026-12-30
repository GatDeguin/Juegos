import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

// Las tomas comparten edad de pausa para separar el movimiento dirigido
// de la respiración y del giro autónomo de Vector. Usar el bucle del juego
// y eventos de Chrome, con franjas fuera del escenario a escala.
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--disable-background-networking','--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({offline:true,viewport:{width:1280,height:820}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message.slice(0,250)))
 p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|WebGL: INVALID|Shader Error/.test(m.text()))errors.push(m.text().slice(-350))})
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
 })
 const host=process.argv.includes('--web')?'docs/':''
 await p.goto(pathToFileURL(host+'VectorZero-Webcam.html').href+'#qa')
 await p.evaluate(()=>document.fonts.ready)
 const rect=await p.locator('#stage').boundingBox()
 assert.ok(rect.y>4,'Franja de control')
 const move=(x,y)=>p.mouse.move(rect.x+x*rect.width,rect.y+y*rect.height)
 const click=async key=>{
   const b=await p.locator('#ui [data-a="'+key+'"]').boundingBox()
   assert.ok(b,key)
   await p.mouse.click(b.x+b.width/2,b.y+b.height/2)
 }
 const state=()=>p.evaluate(()=>{
   const {g,input}=window.vectorTest
   return [g.t,g.phase,g.hp,g.file.score,g.file.shots,g.slot,g.ammo,g.cover,g.reload,g.aim,input.aim,input.fire]
 })
 const page=()=>p.evaluate(()=>window.vectorTest.page)
 const step=n=>p.evaluate(n=>window.advance(n),n)
 const sample=n=>p.evaluate(n=>{
   window.advance(n)
   const {portrait,gl}=window.vectorTest.view
   const {head,body}=portrait
   if(!head.isObject3D||!body.isObject3D||!body.getObjectByName('Vector/vhelm'))throw Error('Busto ausente')
   if(!head.matrixWorld.elements.every(Number.isFinite)||gl.getContext().getError())throw Error('Transformación o dibujo inválido')
   return [body.rotation.y,head.rotation.y,body.rotation.x,head.rotation.x]
 },n)
 const near=(a,b,reason)=>assert.ok(a.every((v,i)=>Math.abs(v-b[i])<.002),reason+' '+JSON.stringify([a,b]))
 const reopen=async()=>{
   await p.keyboard.press('Escape')
   assert.equal(await page(),'play')
   await p.keyboard.press('Escape')
   await step(1)
   assert.equal(await page(),'pause')
 }
 const spans=[]
 for(const reduced of [false,true]){
   await p.evaluate(reduced=>{
     const v=window.vectorTest
     Object.assign(v.prefs,{quality:reduced?0:2,native:true,reduced})
     v.begin(v.checkpoint(reduced?29:0,1))
     for(let i=0;i<380;i++)v.g.update(1/120,{aim:v.input.aim,covered:false,swap:-1})
     v.g.events.length=0
     v.paint()
   },reduced)
   await move(.61,.43)
   await step(1)
   const before=await state()
   // Pausar durante una pulsación con captura de puntero en el canvas.
   await p.mouse.down()
   await p.keyboard.press('Escape')
   await step(1)
   assert.equal(await page(),'pause')
   const idle=await sample(30)
   await move(.87,.15)
   await p.mouse.up()
   await step(2)
   assert.deepEqual(await state(),before,'La pausa heredó captura o disparo')
   async function aim(x,y){
     await reopen()
     await move(x,y)
     const first=await sample(1)
     const pose=await sample(29)
     if(reduced)near(first,pose,'Inercia con movimiento reducido')
     return pose
   }
   const left=await aim(.04,.49),right=await aim(.96,.49)
   const up=await aim(.76,.04),down=await aim(.76,.96)
   const yaw=Math.abs(right[1]-left[1]),pitch=Math.abs(down[3]-up[3])
   assert.ok(yaw>.01&&pitch>.01,'Falta giro de cabeza en uno de los ejes '+[yaw,pitch])
   assert.ok(Math.abs(right[0]-left[0])>.002,'Torso inmóvil')
   spans.push({reduced,yaw,pitch})
   await reopen()
   await move(.02,.05)
   await step(5)
   await p.mouse.move(rect.x+rect.width*.75,rect.y-4)
   near(await sample(25),idle,'El retrato no volvió a su pose de reposo')
   await move(.89,.84)
   await step(6)
   await reopen()
   near(await sample(30),idle,'La segunda pausa heredó el giro anterior')
   await click('controls')
   assert.equal(await page(),'controls')
   await p.keyboard.press('Escape')
   assert.equal(await page(),'pause')
   await click('play')
   assert.equal(await page(),'play')
   assert.deepEqual(await state(),before,'Cambió la partida o la mira al reanudar')
   await step(1)
   const resumed=await state()
   assert.ok(resumed[0]>before[0])
   assert.deepEqual(resumed.slice(4,7),before.slice(4,7),'Disparo al reanudar')
   assert.deepEqual(resumed[9],before[9],'Salto de la mira al reanudar')
   const result=async x=>{
     await p.evaluate(()=>{
       const v=window.vectorTest
       v.g.phase='clear';v.g.file.finished=true;v.g.file.index=30
       v.summary()
     })
     assert.equal(await page(),'result')
     await move(x,x)
     return sample(15)
   }
   near(await result(.05),await result(.95),'Giro de pausa en resultados')
   await click('home')
   assert.equal(await page(),'home')
   assert.deepEqual(errors,[])
 }
 assert.ok(spans[1].yaw<spans[0].yaw&&spans[1].pitch<spans[0].pitch,'Amplitud reducida')
 console.log('Pausa 3D · giro en radianes, retorno, menús, mira y resultados',spans)
}finally{await browser.close()}
