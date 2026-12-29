// Spatial derivatives on 2x2 fragment groups can turn pores into a grid.
// Match the contrast of supersampled skin without optimising for blur.
// Same sealed fight, light, pose and crop. Three unseen faces in validation.
// Run node tools/test-pulso-poros.mjs --optimize for 100 GPU iterations.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const optimize=process.argv.includes('--optimize')
function check(optimize){
 const s=storyTest.story

 const y=pulso.profile
 s.options.cinematic=true;y.flashes=false;y.reduced=false;y.quality=2
 pulso.view.draw(0,null,0)
 const setupImpact=(code,id=4)=>{
   pulso.start('arcade',id,-1,501)
   const f=pulso.fight,r=storyTest.reel
   f.resume();f.enemy.hp=1;f.open=33
   for(let i=0;i<60;i++){r.remember(f);f.step(i===9?code:0);if(f.state==='count'&&f.enemy.t>=11)break}
   if(!r.begin(f))throw Error('no insert '+[id,code,f.state,f.enemy.t,f.down])
   pulso.view.draw(0,r.seek(0),0)
 }
 const renderer=pulso.view.renderer,gl=renderer.getContext(),w=pulso.view
 s.options.anatomy=false
 const photo=(id,code)=>{
  setupImpact(code,id)
  const shot=storyTest.reel.view.replayShot
  shot.study={...shot.study,index:4,start:1000,drift:0,orbit:0}
 }
 // Same source exposure (1.650 s) after the new slow lead and hold.
 const read=(fact=1,t=3167)=>{
   if(renderer.getPixelRatio()!==fact||renderer.domElement.width!==1280*fact){renderer.setPixelRatio(fact);renderer.setSize(1280,720,false)}
   w.draw(1/60,storyTest.reel.seek(t),0)
   return [gl.drawingBufferWidth,gl.drawingBufferHeight, w.camera.position.toArray()]
 }
 const area=(box,fact=1)=>{
   const [x,y,dx,dy]=box
   const b=new Uint8Array(dx*dy*4*fact*fact)
   gl.readPixels(x*fact,(720-y-dy)*fact,dx*fact,dy*fact,gl.RGBA,gl.UNSIGNED_BYTE,b)
   const r=[]
   for(let i=0;i<dy;i++)for(let j=0;j<dx;j++){
     let u=0
     for(let h=0;h<fact;h++)for(let k=0;k<fact;k++){
       const at=4*(((dy-i-1)*fact+h)*dx*fact+j*fact+k)
       const l=b[at]*.2126+b[at+1]*.7152+b[at+2]*.0722
       u+=l*l
     }
     r.push(Math.sqrt(u)/fact)
   }
   return r
 }
 const noise=(pix,dx)=>{
    const out=[0,0,0,0,0,0],n=[0,0,0,0,0,0]
    for(let j=dx;j<pix.length-dx;j++)if(j%dx>0&&j%dx<dx-1){
      const x=j%dx,y=Math.floor(j/dx)
      const ex=(pix[j+1]-pix[j])**2,ey=(pix[j+dx]-pix[j])**2
      if(ex<1089){out[x&1]+=ex;n[x&1]++}
      if(ey<1089){out[2+(y&1)]+=ey;n[2+(y&1)]++}
      const curve=4*pix[j]-pix[j-dx]-pix[j+dx]-pix[j-1]-pix[j+1]
      out[4]+=curve**2;n[4]++
      out[5]+=pix[j]*pix[j];n[5]++
    }
    return out.map((x,j)=>Math.sqrt(x/n[j]))
 }
 const left=[[666,178,68,87],[700,345,101,80],[805,318,42,92],[853,538,76,42],[558,551,93,63]]
 const right=[[720,209,103,60],[879,232,69,43],[843,335,82,69],[592,567,94,61]]
 const baseline=[0,0,0,0,1,1,1,0]
 const seed=[.057,.142,.153,.15,.48,.06,.19,.51]
 const limits=[[.024,.106],[.075,.182],[.08,.34],[.05,.25],[.07,.76],[0,.22],[.05,.49],[.15,.83]]
 let published
 function material(){
    const body=s.stage.fighters.rival.body
    return renderer.properties.get(body.material).uniforms
 }
 function set(coefs){
    const {microSlope,bumpScaleMM}=material()
    microSlope.value.fromArray(coefs)
    bumpScaleMM.value.fromArray(coefs,4)
 }
 function study(id,code,regions){
   photo(id,code)
   read()
   const {microSlope,bumpScaleMM}=material()
   published??=[...microSlope.value.toArray(),...bumpScaleMM.value.toArray()]
   const frame=(coefs,factor=1)=>{
     set(coefs)
     const [width,height]=read(factor)
     if(width!==1280*factor||height!==720*factor)throw Error('Búfer '+[width,height])
     const response=regions.map(box=>noise(area(box,factor),box[2]))
     if(gl.getError()!==gl.NO_ERROR)throw Error('Error de render')
     return response
   }
   const target=frame(baseline,2)
   return coefs=>{
     const at=frame(coefs)
     let parity=0,loss=0,contrast=0,light=0
     for(let i=0;i<at.length;i++){
       const a=at[i],b=target[i]
       for(const j of [0,2]){
         const e=Math.log((a[j]+.15)/(a[j+1]+.15))
         const ratio=(a[j]+a[j+1])/(b[j]+b[j+1])
         parity+=e*e
         contrast+=ratio
         // Keep medium-frequency mottling subordinate to the pore relief.
         loss+=e*e+.62*(ratio-.66)**2
       }
       loss+=.13*(a[4]/b[4]-.78)**2
       light+=Math.abs(a[5]-b[5])
     }
     const n=regions.length*2
     return {loss:loss/n,parity:Math.sqrt(parity/n),contrast:contrast/n,light:light/regions.length}
   }
 }
 const run=study(0,1,left)
 let keep=optimize?seed:published,score=run(keep),accepted=0
 if(optimize)for(let round=0;round<100;round++){
   const j=round%8,base=keep,[a,b]=limits[j]
   for(const direction of [-1,1]){
     const choice=base.slice()
     choice[j]=Math.min(b,Math.max(a,choice[j]+direction*(b-a)*.33*.783**Math.floor(round/8)))
     if(choice[j]===base[j])continue
     const result=run(choice)
     if(result.loss<score.loss){score=result;keep=choice;accepted++}
   }
 }
 const stats=run0=>[run0(baseline),run0(keep)]
 const train=stats(run),verification=[]
 for(const [id,code] of [[2,1],[4,513],[12,1]])verification.push(stats(study(id,code,code===1?left:right)))
 set(published)
 return {keep:keep.map(x=>+x.toFixed(5)),train,accepted,verification}
}
const b=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
try{
 const p=await b.newPage({offline:true,viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-200))})
 await p.addInitScript(()=>{
   window.PERFIL='alto'
   let seed=3642
   Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
   window.requestAnimationFrame=()=>1
   Object.defineProperty(performance,'now',{value:()=>6340})
 })
 await p.goto(new URL('../docs/Pulso.html#qa',import.meta.url).href)
 await p.waitForFunction(()=>window.storyTest&&JuegosTV.ringArt().ready,null,{polling:40})
 const res=await p.evaluate(check,optimize)
 console.log(JSON.stringify(res,(_,v)=>typeof v==='number'?+v.toFixed(5):v))
 assert.deepEqual(errors,[])
 for(const [before,after] of [res.train,...res.verification]){
   assert.ok(after.parity<before.parity*.57&&after.loss<before.loss*.48)
   assert.ok(after.contrast>.52&&after.contrast<1.49)
   assert.ok(after.light<4)
 }
}finally{await b.close()}
