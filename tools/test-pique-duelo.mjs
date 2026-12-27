// Ensayo forzado y repetible. El defensor espera en la línea de ataque.
// No modifica el perfil de la persona ni concede puntos artificialmente.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {FILE='Pique-Offline.html',ESTUDIO_OUT='qa/pique-duelo',MEDIR}=process.env
mkdirSync(ESTUDIO_OUT,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({offline:true,viewport:{width:1200,height:675}}),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(pathToFileURL(FILE).href+'?q=alto')
 await page.waitForFunction(()=>window.PIQUE?.listo,null,{timeout:110000})
 await page.evaluate(async()=>{
   const g=PIQUE
   g.manual=true;g.ctl='kb'
   let seed=317
   const rng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
   Math.random=rng;g.semilla(rng)
   await g.inicia('club',()=>new g.Tutorial())
   await g.temporada(0);g.cam='tv'
   window.atacar=([vol,angle,lado],N=65)=>{
     const {yo:j,riv:r,P:p,bolas:[b]}=g,d=vol?2.05:1.83,u=[Math.cos(angle),Math.sin(angle)],q=[-u[1],u[0]]
     p.posesion('yo',true);p.pausa=2.5
     j.pon(-d*u[0],-d*u[1],angle+Math.PI*.5)
     r.pon((1.13-d)*u[0]+q[0]*lado,(1.13-d)*u[1]+q[1]*lado,angle-Math.PI*.5)
     j.met=j.sj=0
     b.p=j.a.w([-.33,-.6,.95]);p.agarra(j,b);r.guardia=1
     g.avanza(.45);j.a.vel=u.map(k=>k*(vol?3.4:.5)).concat(0);j.arma()
     const est=j.est
     let min=9,pecho=9,salto=0,pasos=0,menor
     for(let i=0;i<N;i++){
       const ant=j.a.pos.slice(),def=r.a.pos.slice()
       g.pasoUno()
       const ds=(x,y)=>Math.hypot(x[0]-y[0],x[1]-y[1]),d=ds(j.a.pos,r.a.pos)
       if(d<min){min=d;menor=i}
       pecho=Math.min(pecho,ds(j.a.r.p('spine03'),r.a.r.p('spine03')))
       if(d<.55)pasos++
       salto=Math.max(salto,ds(j.a.pos,ant),ds(r.a.pos,def))
       if(!j.tiene)break
     }
     return {vol,angle,lado,est,min,pecho,salto,pasos,menor}
   }
 })
 const res=await page.evaluate(()=>{
   const out=[]
   for(const vol of [0,1])for(const a of [-1.22,-.45,0,.36,1.02])for(const l of [0,-.16,.23,.62])out.push(atacar([vol,a,l]))
   return out
 })
 for(const vol of [0,1]){
   const q=res.filter(x=>x.vol===vol)
   console.log(vol?'Volcadas':'Bandejas',q.length,'distancia mín',Math.min(...q.map(x=>x.min)),'pecho XY',Math.min(...q.map(x=>x.pecho)),'pasos bajo 55 cm',q.reduce((a,v)=>a+v.pasos,0),'máximo desplazamiento por paso',Math.max(...q.map(x=>x.salto)))
   assert.ok(q.every(x=>x.est===(vol?'volcada':'bandeja')))
 }
 writeFileSync(ESTUDIO_OUT+'/duelo.json',JSON.stringify(res,null,2))
 for(const [f,k,n] of [['bandeja',0,40],['volcada',1,51],['perfil',1,26],['recepcion',0,22]]){
   await page.evaluate(([vol,n])=>{atacar([vol,-.45,.16],n);PIQUE.pinta(1)},[k,n])
   await page.screenshot({path:ESTUDIO_OUT+'/'+f+'.jpg',quality:92})
 }
 if(!MEDIR){
   assert.ok(res.every(x=>x.min>=.65&&x.pecho>=.38&&x.salto<.075))
   assert.deepEqual(errors,[])
 }
}finally{await browser.close()}
