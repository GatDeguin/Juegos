import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

// Contraste al mismo instante sin avanzar la simulación, tanto en el
// framebuffer final como en la máscara de visibilidad de las dos lámparas.
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--disable-background-networking','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message.slice(0,320)))
 page.on('console',m=>{
   if(m.type()==='error'||/GL_INVALID|WebGL: INVALID|Shader Error/.test(m.text()))errors.push(m.text().slice(0,450))
 })
 await page.addInitScript(()=>{
   let seed=782
   Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
   window.requestAnimationFrame=()=>1
 })
 const path=(process.argv.includes('--local')?'':'docs/')+'VectorZero-Webcam.html'
 await page.goto(pathToFileURL(path).href+'#qa')
 await page.waitForFunction(()=>window.vectorTest,{polling:50})
 for(const quality of [0,1,2]){
  const result=await page.evaluate(q=>{
   const v=window.vectorTest
   const check=(pass,label)=>{if(!pass)throw Error('Rayos · calidad '+q+' · '+label)}
   check(v.prefs.ray===true,'preferencia inicial')
   v.prefs.quality=q
   v.prefs.reduced=false
   v.begin(v.checkpoint(0,1))
   if(v.page==='brief')v.act('play')
   const {view:w,g}=v,renderer=w.gl,gl=renderer.getContext()
   for(let i=0;i<378;i++)g.update(1/120,{aim:{x:.48,y:.49},covered:false,swap:-1})
   v.paint()
   const {drawingBufferWidth:width,drawingBufferHeight:height}=gl
   const state=()=>JSON.stringify([g.t,g.file,g.camera,w.camera.position,w.camera.quaternion,renderer.toneMappingExposure,g.boxes])
   const before=state(),pixels=width*height
   check(g.phase==='fight'&&w.quality===q&&g.prefs.ray,'andén sin combate o sin preferencia')
   const frame=(active,reflections=true)=>{
    g.prefs.ray=active
    const trace=w.world.trace
    w.world.trace=value=>trace(value&&reflections)
    try{w.draw(g)}finally{w.world.trace=trace}
    const rays=w.world.rays
    check(rays.enabled===(active&&q>0),'estado del pase')
    check(renderer.getRenderTarget()===null,'destino de dibujo sin restaurar')
    const a=new Uint8Array(pixels*4)
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,a)
    check(!gl.getError()&&!gl.isContextLost(),'lectura de pantalla')
    return a
   }
   const mask=()=>{
    const target=w.world.rays.target
    check(target?.isWebGLRenderTarget&&target.width>0&&target.height>0,'destino de oclusión')
    const a=new Uint8Array(target.width*target.height*4)
    renderer.readRenderTargetPixels(target,0,0,target.width,target.height,a)
    check(!gl.getError()&&!gl.isContextLost(),'lectura de máscara')
    return a
   }
   // En la máscara se miden únicamente R y G. Un cambio de contacto o
   // un fogonazo aislados no demuestran que se haya cortado un rayo.
   const diff=(a,b,channels=3)=>{
    let changed=0
    for(let i=0;i<a.length;i+=4)for(let k=0;k<channels;k++){
     if(Math.abs(a[i+k]-b[i+k])>2){changed++;break}
    }
    return changed
   }
   frame(true)
   const on=frame(true),again=frame(true)
   const off=frame(false),repeat=frame(false)
   const back=frame(true)
   const noise=Math.max(diff(on,again),diff(off,repeat),diff(on,back))
   const delta=diff(again,off)
   check(noise<=pixels*.001,'deriva a reloj fijo '+noise)
   check(!q?delta<=noise:delta>Math.max(pixels*.0001,noise*2),'efecto visible '+delta+' con deriva '+noise)
   const result={quality:q,width,height,delta,noise}
   if(q){
    const rays=w.world.rays
    check(rays.grid===(q===2),'nivel de reflejos')
    check(rays.shapes>0,'sin geometría dinámica')
    const control=frame(true),reflected=diff(control,frame(true,false)),reset=diff(control,frame(true))
    const drift=Math.max(noise,reset)
    check(q===2?reflected>Math.max(30,drift*2):reflected<=Math.max(12,drift),'reflexión aislada '+reflected)
    check(reset<=pixels*.001,'reflexión sin restaurar')
    result.reflected=reflected
    const a=mask()
    let left=0,right=0
    for(let i=0;i<a.length;i+=4){
     if(a[i]>2)left++
     if(a[i+1]>2)right++
    }
    check(left&&right,'alguna luz sin oclusión')
    const covers=g.boxes.filter(b=>b.hp>0&&(b.base??0)>-b.height)
    check(covers.length,'faltan coberturas')
    // Mover sólo las bases de las hojas hasta la posición de repliegue
    // real. Sin disparos, bajas o cambios de luz entre las dos lecturas.
    const bases=covers.map(b=>b.base)
    const set=(b,base)=>{
     if(base===undefined)delete b.base
     else b.base=base
     w.walls[b.owner].update(b,g.reduced)
    }
    let hidden
    try{
     for(const b of covers)set(b,-b.height-.035)
     frame(true)
     hidden=mask()
    }finally{
     covers.forEach((b,i)=>set(b,bases[i]))
    }
    frame(true)
    const moved=diff(a,hidden,2),restored=diff(a,mask(),2)
    check(moved>Math.max(8,restored*8)&&restored<=a.length/4*.0001,'repliegue y retorno '+[moved,restored])
    Object.assign(result,{shapes:rays.shapes,grid:rays.grid,left,right,moved,restored})
   }
   check(before===state(),'varió la cámara, la escena o el reloj')
   return result
  },quality)
  assert.deepEqual(errors,[])
  console.log('Andén · rayos',result)
 }
 // Práctica con objetivos a distancia fija. Usar el mismo disparo de la
 // partida, no manipular los huesos ni sus contadores de daño.
 for(const [wave,zone,dx,y,z] of [['g','armL',.28,1.26,-3.3],['g','legL',.17,.5,-3.3],
       ['h','legL',.22,.31,-2.9],['d','rotorL',.38,0,-2.75],['b','armL',1.365,2.18,-4.7]]){
   const result=await page.evaluate(({wave,zone,dx,y,z})=>{
     const v=window.vectorTest
     v.prefs.quality=2
     v.begin(v.checkpoint(0,1),'practice',{waves:[wave],people:0,job:'',title:'Prueba',hint:''})
     const {view:w,g}=v,idle={aim:{x:.46,y:.49},covered:false,swap:-1}
     for(let i=0;i<378;i++)g.update(1/120,idle)
     const u=g.units[0],r=w.units[u.id],gl=w.gl.getContext()
     u.shield=null;g.fixtures=[]
     for(const b of g.boxes){b.hp=0;b.base=-b.height-1}
     Object.assign(u,{inside:false,x:-.25,y:wave==='d'?1.57:0,z,duck:0,age:2,vx:0,vz:0})
     g.projectiles=[];g.cool=0;g.cover=0;g.slot=0
     w.render(g,0,[])
     if(!u.muzzle||g.phase!=='fight')throw Error('Se esperaba una máquina activa')
     const shots=wave==='b'?3:1
     for(let n=0;n<shots;n++){
       const point=wave==='b'?u.hitRig.arms.find(a=>a.zone===zone).wrist:
         wave==='h'?u.hitRig.legs.find(l=>l.zone===zone).knee:null
       g.aim=point?g.project(point.x,point.y,point.z):g.project(u.x-dx,u.y+y,u.z)
       g.shoot();w.render(g,1/60,[])
     }
     const cast=r.castoffs.length,shards=[],joints=[]
     r.root.traverseVisible(o=>{
       if(o.userData.fracture)shards.push(o)
       if(o.name==='VZ02/conector')joints.push(o)
     })
     const start=shards.map(o=>o.matrixWorld.clone())
     for(let n=0;n<6;n++){
       for(let j=0;j<3;j++)g.update(1/60,idle)
       w.render(g,.05,[])
     }
     if(g.phase!=='fight'||u.zone!==zone||u.damage[zone]!==1||!u.hp)throw Error(wave+' · '+zone+' · recibido '+u.zone+' · '+u.hp)
     if(wave==='b'){
       if(!u.muzzle||u.disarmed||r.muzzle!==r.muzzles[1])throw Error('Cañón equivocado')
       const mount=r.muzzle.getWorldPosition(u.muzzle.clone())
       if(mount.distanceTo(u.muzzle)>.001)throw Error('Origen del disparo sin actualizar')
     }else if(!u.disarmed||u.muzzle||u.grip||u.orientation||u.throwing||u.salvo)throw Error('Ataque sin pieza')
     if(!cast||!w.world.rays.enabled||!joints.length)throw Error('Falta sombra o conector '+[cast,joints.length])
     if(!shards.length)throw Error('Falta fractura de '+zone)
     for(const [i,m] of shards.entries()){
       if(m.matrixWorld.equals(start[i]))throw Error('Fragmento inmóvil')
       for(const attr of Object.values(m.geometry.attributes)){
         if(attr.count!==m.geometry.attributes.position.count||!attr.array.every(Number.isFinite))throw Error('Fragmento inválido')
       }
     }
     if(gl.getError()||gl.isContextLost())throw Error('WebGL · '+zone)
     return [u.kind,zone,cast,shards.length,joints.length]
   },{wave,zone,dx,y,z})
   console.log('Malla · zona · sombras sueltas · fragmentos · juntas',result)
   assert.deepEqual(errors,[])
 }
 const setting=await page.evaluate(()=>{
   const v=window.vectorTest
   document.getElementById('pause').click()
   document.querySelector('[data-a="settings"]').click()
   const ray=document.querySelector('[data-key="ray"]'),t=v.g.t
   ray.click()
   return [v.page,ray.checked,v.view.world.rays.enabled,t===v.g.t]
 })
 assert.deepEqual(setting,['settings',false,false,true])
 await page.reload()
 assert.equal(await page.evaluate(()=>window.vectorTest.prefs.ray),false)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
