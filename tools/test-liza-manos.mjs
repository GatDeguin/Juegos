// Palmas y puños sintéticos. Comprueba el trayecto desde doHand, sin cámara.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:'chrome'})
try{
 for(const html of ['docs/Liza.html','Liza-Offline.html']){
  const page=await browser.newPage({offline:true})
  await page.goto(pathToFileURL(html).href+'#quieto')
  await page.waitForFunction(()=>window.LISTO,null,{timeout:150000})
  const result=await page.evaluate(()=>{
   Game.modo='torneo';Game.run=START();Game.st='fight';Game.show(null)
   Game.nuevo(RIVALS[0],{...RIVALS[0].gear},'armas',{amb:'manana'})
   const pl=Game.pl,res=[]
   for(const left of [false,true]){
    Cam.reset();Cam.mode='mano';Cam.lefty=left;Cam.seen=true;Cam.lost=0
    Cam.cal=null;Cam.isHalf=Cam.two=false;Cam.half=0
    input.mode='cam'
    const sign=left?-1:1,dt=1/30
    function sample(u,v,s,open){
     const w=Array.from({length:21},()=>V(0,0,0))
     for(let j=0;j<4;j++)for(let k=0;k<4;k++){
      w[5+4*j+k].set((j-1.5)*.022,-.08-(open?.025*k:k===3?-.035:0),0)
     }
     const l=w.map(p=>({x:1-(u+p.x*s)*.75,y:v+p.y*s,z:0}))
     return {l,w}
    }
    const hand=sample(2/3+sign*.15,.52,1,false)
    function motion(hands,n=36){
     for(let i=0;i<n;i++){
      const a=i%2?[...hands].reverse():hands
      Cam.doHand({l:a.map(h=>h.l),w:a.map(h=>h.w),f:null},dt)
      if(!Cam.cal)Cam.setNeutral(Cam.raw)
      input.update(dt);pl.draw(dt)
     }
     return pl.pa[6].clone()
    }
    const low=motion([hand,sample(2/3-sign*.24,.60,1,true)])
    const high=motion([hand,sample(2/3-sign*.16,.34,1.22,true)])
    const free=!input.half&&!input.two
    const grip=motion([hand,sample(2/3-sign*.14,.40,1,false)])
    const half=input.half
    const err=grip.distanceTo(pl.blade.point(.5,V()))
    const back=motion([hand],60)
    res.push({left,free,half,err,dy:high.y-low.y,depth:low.z-high.z,relax:high.y-back.y})
   }
   return res
  })
  console.log(html,result)
  for(const q of result)assert.ok(q.free&&q.half&&q.err<.001&&q.dy>.14&&q.depth>.035&&q.relax>.24)
  await page.close()
 }
}finally{await browser.close()}
