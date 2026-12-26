// Re-render a single gameplay frame with unchanged poses, camera, lens and time.
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const q=process.env.VIDEO_QA||'qa/pulso-rayos'
mkdirSync(q,{recursive:true})
const offline=process.argv.includes('--offline')
const url=process.env.PUB||pathToFileURL(offline?'Pulso.html':'docs/Pulso.html').href
const label=process.argv[2]||'local'
assert.match(label,/^[a-z0-9-]+$/)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const report={errors:[],frames:[]}
try{
 const p=await browser.newPage({viewport:{width:1280,height:720},offline})
 p.on('pageerror',e=>{report.errors.push(e.message);console.log(e.message.slice(0,240))})
 p.on('console',e=>{if(e.type()==='error')report.errors.push(e.text().slice(0,540))})
 const act=name=>p.locator('[data-act="'+name+'"]:visible').first().click()
 await p.goto(url+'?rt='+Date.now()+'#qa')
 const wait=()=>p.waitForFunction(()=>window.pulso&&storyTest?.story.stage.rays)
 await wait()
 await act('options');await act('audio')
 const show=()=>p.evaluate(()=>[pulso.profile.rayMode,pulso.view.rayMode])
 assert.deepEqual(await show(),[1,1])
 await act('rayMode')
 assert.deepEqual(await show(),[2,2])
 await p.waitForTimeout(630)
 await p.screenshot({path:q+'/'+label+'-ajustes.png'})
 await p.reload()
 await wait()
 assert.deepEqual(await show(),[2,2])
 await act('options');await act('audio')
 await act('rayMode');assert.deepEqual(await show(),[0,0])
 await act('rayMode');assert.deepEqual(await show(),[1,1])
 await p.reload();await wait()
 const shot=async (name,pov,mode=2,quality=1)=>{
   const r=await p.evaluate(async({pov,mode,quality})=>{
     const s=storyTest.story,stage=s.stage,w=pulso.view,f=pulso.fight,rt=stage.rays,lens=stage.fx.lens
     const gl=w.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
     const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown'
     s.options.pov=pov
     pulso.profile.quality=w.quality=quality
     pulso.profile.rayMode=w.rayMode=mode
     await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
     const canvas=w.renderer.domElement
     const render=lens.render,images=[],pixels=new Uint8Array(canvas.width*canvas.height*4)
     let maxDelta=0,changed=0,noise=0,checked=0
     let count
     lens.render=function(...args){
       const u=rt.u
       count=u.rtCount.value
       // Resolve dynamic buffers and the primary shadow map once. The two
       // draws must share these, including the shoes' contact with the canvas.
       const maps=w.renderer.shadowMap,auto=maps.autoUpdate
       render.apply(lens,args)
       maps.autoUpdate=false
       try{
         // Use a control pair to isolate differences from repeated draws,
         // including multi-sampled edges and transparent contact planes.
         for(const [index,n] of [0,0,count].entries()){
           u.rtCount.value=n
           render.apply(lens,args)
           const output=index?new Uint8Array(pixels.length):pixels
           gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,output)
           if(index)for(let j=0;j<pixels.length;j+=4){
             const delta=Math.max(Math.abs(output[j]-pixels[j]),Math.abs(output[j+1]-pixels[j+1]),Math.abs(output[j+2]-pixels[j+2]))
             maxDelta=Math.max(maxDelta,delta)
             if(delta>3)changed++
           }
           const image=canvas.toDataURL('image/png').split(',')[1]
           if(index===1){
             noise=changed;maxDelta=changed=0
             pixels.set(output)
           }
           if(index>0)images.push(image)
           if(index===2&&count===0){
             for(const program of w.renderer.info.programs){
               const loc=gl.getUniformLocation(program.program,'rtCount')
               if(loc!==null&&gl.getUniform(program.program,loc)===0)checked++
             }
           }
         }
       }finally{u.rtCount.value=count;maps.autoUpdate=auto}
     }
     const frame=f.frame
     try{w.draw(0,f)}finally{lens.render=render}
     return {images,count,changed,maxDelta,noise,checked,frame,unchanged:f.frame===frame,gpu,full:rt.u.rtFull.value,venue:rt.u.rtVenue.value,
       programs:w.renderer.info.programs.filter(x=>x.cacheKey.includes('pulso-rt-')).length,
       gl:gl.getError(),first:rt.u.rtA.value.slice(0,3).map(v=>v.toArray())}
   },{pov,mode,quality})
   const {images,...m}=r
   for(const [i,title] of ['sin','con'].entries())writeFileSync(q+'/'+label+'-'+name+'-'+title+'.png',Buffer.from(images[i],'base64'))
   console.log(name,m.count,m.programs,m.full,m.gl,m.changed,m.maxDelta,m.noise)
   report.frames.push({name,...m})
   assert.ok(m.unchanged)
   assert.equal(m.gl,0)
   assert.deepEqual(report.errors,[])
   if(mode===0||mode===1&&quality===0){
     assert.equal(m.count,0)
     assert.ok(m.checked>0)
     assert.ok(m.changed<=m.noise && m.changed<50)
   }else{
     assert.equal(m.count,m.venue?(pov===2?5:13):(pov===2?16:24))
     assert.equal(m.full,mode===2||quality===2)
     assert.ok(m.programs>0)
     assert.ok(m.changed>200+m.noise)
   }
 }
 await act('training');await act('bagMenu');await act('bag')
 await p.waitForFunction(()=>pulso.fight.bag?.frame>8)
 await shot('bolsa',2)
 await p.keyboard.press('j')
 await p.waitForFunction(()=>pulso.fight.stats.landed>=1)
 await shot('gimnasio',0)
 await shot('eco',0,1,0)
 await shot('auto',2,1)
 await shot('bajo',2,2,0)
 await act('pause');await act('home')
 for(const id of [0,6,12]){
   await p.evaluate(id=>storyTest.practice(id),id)
   await p.waitForFunction(()=>pulso.fight?.state==='fight')
   await p.evaluate(()=>{const f=pulso.fight;f.opts.fixedMove=0;f.rng=7331;f.ready(60)})
   if(!id){
     await shot('ring',0)
     await shot('guardia',2)
     await shot('medio',0,1)
     await shot('off',0,0)
   }else await shot('rival'+id,2,id===6?1:2,2)
   await act('pause');await act('home')
 }
 assert.deepEqual(report.errors,[])
}finally{
 writeFileSync(q+'/'+label+'.json',JSON.stringify(report,null,2))
 await browser.close()
}
