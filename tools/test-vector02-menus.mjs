import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--disable-background-networking','--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({offline:true,viewport:{width:1280,height:820}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message.slice(0,200)))
 p.on('console',m=>{if(m.type()==='error'||/Shader Error|WebGL: INVALID/.test(m.text()))errors.push(m.text().slice(-280))})
 await p.addInitScript(()=>{
   let time=500,q=[]
   window.requestAnimationFrame=f=>q.push(f)
   window.step=n=>{while(n--){const a=q;q=[];time+=1000/30;for(const f of a)f(time)}}
   localStorage.setItem('vz02_case',JSON.stringify({index:1,route:1}))
 })
 const host=process.argv.includes('--web')?'docs/':''
 await p.goto(pathToFileURL(host+'VectorZero-Webcam.html').href+'#qa')
 await p.evaluate(()=>document.fonts.ready)
 await p.waitForFunction(()=>{window.step(1);return !!window.vectorTest?.view?.title},null,{polling:40,timeout:15000})
 const pages=await p.evaluate(async()=>{
   const v=window.vectorTest,gl=v.view.gl
   const vector=new Set(),zero=new Set(),pages=[]
   function pose(model,list,portrait){
     const m=model.matrixWorld.elements,key=m.map(x=>x.toFixed(3)).join()
     if(!portrait.scene.getObjectById(model.id)||!m.every(Number.isFinite)||list.has(key))
       throw Error(portrait.page+': modelo fuera de escena o pose repetida')
     list.add(key)
   }
   for(const [action,place] of Object.entries({archive:'archive',settings:'settings',controls:'controls',recenter:'pair',modes:'select',editor:'editor',new:'confirm',practice:null,practiceResult:'practice',pause:'pause',result:'result'})){
     if(action==='pause'){
       v.begin(v.checkpoint(0,1))
       document.getElementById('pause').click()
     }else if(action==='result'||action==='practiceResult'){
       v.g.phase='clear';v.g.file.finished=action==='result'
       if(v.g.file.finished)v.g.file.index=30
       v.summary()
     }else await v.act(action)
     window.step(4)
     const view=v.view,portrait=view.menu||view.portrait
     if(gl!==view.gl||gl.getContext().getError()||gl.getContext().isContextLost())throw Error(action+': WebGL')
     if(view.title||view.menu&&view.portrait)throw Error(action+': planos superpuestos')
     if(!place){
       if(portrait||v.page!=='play')throw Error('Menú encima del juego')
       continue
     }
     if(portrait?.page!==place)throw Error(action+': plano incorrecto, '+portrait?.page)
     pose(portrait.head,vector,portrait);pose(portrait.zero.root,zero,portrait)
     if(place!=='pause'){
       const set=portrait.scene.getObjectByName('Entorno/'+place+'/estructura')
       const lens=set?.children.find(c=>c.isPerspectiveCamera)
       const frame=set?.children.find(c=>c.isInstancedMesh)
       if(!lens||!(frame?.count>20)||frame.geometry.type!=='BoxGeometry')throw Error(place+': falta la arquitectura 3D')
       const depths=new Set()
       for(let i=14;i<frame.instanceMatrix.array.length;i+=16)depths.add(Math.round(frame.instanceMatrix.array[i]))
       if(depths.size<3)throw Error(place+': decorado sin profundidad')
       if(set.children.some(c=>c.geometry?.type==='PlaneGeometry'||c.material?.map||Object.values(c.material?.uniforms||{}).some(u=>u.value?.isTexture)))
         throw Error(place+': se encontró un plano o una imagen de fondo')
       if(view.menu){
         const prev=lens.position.x
         view.gaze.x=prev>0?-.9:.9;window.step(4)
         if(Math.abs(lens.position.x-prev)<.002)throw Error(place+': decorado sin movimiento')
         view.gaze.x=0
       }
     }
     const stage=document.getElementById('stage').getBoundingClientRect()
     for(const b of document.querySelectorAll('#ui button,#ui select,#ui input')){
       const r=b.getBoundingClientRect()
       if(r.width&&(r.x<stage.x-1||r.y<stage.y-1||r.bottom>stage.bottom+1||r.right>stage.right+1))throw Error(place+': control fuera de cuadro')
     }
     pages.push(place)
     if(place==='pause'){
       const clock=v.g.t
       await v.act('controls');window.step(3)
       if(view.menu?.page!=='controls'||view.portrait)throw Error('Pausa retenida bajo los controles')
       await v.act('back');window.step(3)
       if(view.portrait?.page!=='pause'||view.menu||v.g.t!==clock)throw Error('No se restauró la pausa')
     }
   }
   return pages
 })
 assert.deepEqual(errors,[])
 assert.equal(pages.length,10)
 console.log('Vector y Zero · 10 encuadres adicionales verificados · '+pages.join(', '))
}finally{await browser.close()}
