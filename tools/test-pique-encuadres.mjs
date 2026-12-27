// La franja se comprueba por geometría visible y por imagen. Un color
// parecido al tablero por sí solo no demuestra que esté en primer plano.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
import {buildSync} from 'esbuild'
import assert from 'node:assert/strict'
const {FILE='Pique-Offline.html',ESTUDIO_OUT='qa/pique',PISTAS='club',W='1024',H='576'}=process.env
mkdirSync(ESTUDIO_OUT,{recursive:true})
const rayos=buildSync({stdin:{contents:"import {Raycaster,Box3,Vector3} from 'three';window.medirPlano={Raycaster,Box3,Vector3}",resolveDir:process.cwd()},bundle:true,minify:true,write:false}).outputFiles[0].text
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:+W,height:+H},offline:true})
 const err=[]
 p.on('pageerror',e=>{err.push(e.message);console.log(e.message)})
 p.on('console',m=>{if(m.type()==='error')err.push(m.text().slice(-250))})
 await p.goto(pathToFileURL(FILE).href+'?q='+(process.env.CALIDAD||'alto'))
 await p.waitForFunction(()=>window.PIQUE?.listo,null,{timeout:85000})
 await p.addScriptTag({content:rayos})
 await p.evaluate(async()=>{
   const g=PIQUE
   g.manual=true;g.ctl='kb';g.D.aj.cal='alto'
   let seed=452
   const rng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
   Math.random=rng;g.semilla(rng)
   await g.inicia('club',()=>new g.Tutorial())
   window.observar=([x,y],[rx,ry],dt)=>{
     const g=PIQUE,c=g.R.cam,j=g.yo,s=g.sede.esc
     const {Raycaster,Vector3,Box3}=medirPlano
     const ray=new Raycaster(),red=x=>+x.toFixed(3),v=pt=>pt.toArray().map(red)
     j.pon(x,y,Math.atan2(-x,y));g.riv.pon(rx,ry,0)
     g.P.agarra(j,g.bolas[0]);g.avanza(.033);g.pinta(dt)
     c.updateMatrixWorld()
     const p=c.position
     const obs=[]
     s.traverseVisible(o=>{
       if(!o.isMesh||!o.material||o.material.visible===false)return
       if(o.material.transparent&&(!o.material.depthWrite||o.material.opacity<.6))return
       const geo=o.geometry
       if(!geo.boundingBox)geo.computeBoundingBox()
       if(!o.isSkinnedMesh&&!o.isInstancedMesh&&geo.boundingBox.clone().applyMatrix4(o.matrixWorld).distanceToPoint(p)>2.2)return
       if(o.isInstancedMesh){if(!o.boundingBox)o.computeBoundingBox()
         if(o.boundingBox.clone().applyMatrix4(o.matrixWorld).distanceToPoint(p)>2.2)return}
       obs.push(o)
     })
     const top=[],objects=new Map()
     ray.near=c.near;ray.far=1.56
     for(let row=0;row<3;row++){
       let n=0
       for(let i=-5;i<=5;i++){
         ray.setFromCamera({x:i*.177,y:.918-row*.213},c)
         const [b]=ray.intersectObjects(obs,false)
         if(!b)continue
         n++
         const o=b.object,k=o.id
         if(!objects.has(k)){
           const box=new Box3().setFromObject(o)
           objects.set(k,{o:o.name||o.parent?.name||k,tex:o.material?.map?.name,vertices:o.geometry.attributes.position.count,lo:v(box.min),hi:v(box.max),p:v(b.point),d:red(b.distance),n:0})
         }
         objects.get(k).n++
       }
       top.push(n)
     }
     const proy=a=>v(new Vector3().fromArray(a).project(c))
     return {j:[x,y],pos:v(c.position),aro:proy([0,0,3.05]),pj:proy(j.a.r.eyes()),top,hits:[...objects.values()]}
   }
 })
 for(const sede of PISTAS.split(',')){
   await p.evaluate(async k=>{
     if(k==='club')await PIQUE.temporada(0)
     else await PIQUE.jugarPartido({sede:k,rival:'r8',niv:1})
     PIQUE.cam='tv'
   },sede)
   const muestras=[]
   const puntos=[[-2,.3],[-.77,-.1],[-.35,.5],[.45,-.05],[.85,0],[1.18,.43],[0,0],[.72,-.81],[-.6,-2],[-1,-7],[1.4,7.4],[-4,2],[-9.8,-4]]
   for(const [i,l] of puntos.entries()){
     const r=await p.evaluate(l=>observar(l,[-3.5,-2],2),l)
     muestras.push(r)
     if([0,3,4,5,6,7,9,10].includes(i))await p.screenshot({path:ESTUDIO_OUT+'/'+sede+'-'+i+'.jpg',quality:92})
   }
   const pasos=await p.evaluate(()=>{
     const r=[]
     for(let i=0;i<65;i++){
       const a=i*2*Math.PI/64
       r.push(observar([-.45+1.52*Math.cos(a),1.62*Math.sin(a)],[-3.65,-1.16],i?.058:2))
     }
     return r
   })
   muestras.push(...pasos)
   const pared=muestras.filter(r=>r.pos[0]>{club:3.6,terraza:3.4,estadio:4.6}[sede])
   console.log('Detrás de pared o límite exterior',pared.length)
   const franja=muestras.filter(r=>Math.max(...r.top)>=7)
   const fuera=muestras.filter(r=>Math.abs(r.aro[0])>1||Math.abs(r.aro[1])>1)
   const cabeza=muestras.filter(r=>Math.abs(r.pj[0])>1||Math.abs(r.pj[1])>1||r.pj[2]>1)
   console.log(sede,muestras.length,'marcos, franja',franja.length,'aro fuera',fuera.length,'cabeza fuera',cabeza.length)
   console.log(JSON.stringify(franja[0]||fuera[0]||cabeza[0]||muestras[4]).slice(0,500))
   writeFileSync(ESTUDIO_OUT+'/'+sede+'.json',JSON.stringify(muestras))
   if(!process.env.MEDIR){
     assert.equal(pared.length,0);assert.equal(franja.length,0);assert.equal(cabeza.length,0);assert.equal(fuera.length,0)
   }
 }
 assert.deepEqual(err,[])
}finally{await b.close()}