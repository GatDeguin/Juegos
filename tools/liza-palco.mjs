// Vistas fijas del campo. Mismo avance de simulación y clima en ambas ediciones.
import {chromium} from 'playwright'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const [tag,html='docs/Liza.html',perfil='alto']=process.argv.slice(2)
assert.match(tag,/^[\w-]+$/)
const dir='informes/liza/torneo-luz/'+tag+'/'
fs.mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome'}),p=await b.newPage({offline:true,viewport:{width:1280,height:720}})
const r={html,perfil,hash:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),errors:[],tomas:[]}
p.on('pageerror',e=>r.errors.push(e.message))
p.on('console',m=>{if(m.type()==='error'){r.errors.push(m.text().slice(0,800));console.log(r.errors.at(-1))}})
try{
 await p.addInitScript(q=>{
  window.PERFIL=q
  let n=323215
  Math.random=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)
 },perfil)
 await p.goto(pathToFileURL(html).href+'#quieto')
 await p.waitForFunction(()=>window.LISTO,null,{timeout:180000})
 await p.evaluate(()=>{
   Opc.estable=false; Opc.sangre=false; Post.grano=0
   for(let i=0;i<100;i++)Game.tick(1/60,Game.clock*1000)
   Game.en.group.visible=false
   if(Game.pl)Game.pl.group.visible=false
 })
 for(const plan of [
  ['palco','ocaso',[.2,1.45,-.12],[0,2.21,-8.5],37],
  ['grada','manana',[-2.48,1.74,-4.04],[-1.63,2.28,-8.4],35],
  ['velada','noche',[-.63,1.76,-.42],[.1,2.2,-8.45],42],
  ['hierro','noche',[-2.25,2.36,-2.14],[-4.02,2.64,-4.18],34],
  ['rasante','lluvia',[1.12,.44,2.29],[1.21,.017,1.04],39],
  ['vapor','niebla',[.5,1.13,-1.7],[1.9,1.87,-8.3],50],
  ['nevada','nieve',[1.05,1.28,2.2],[-1.9,1.69,-8.81],49]
 ]){
  const data=await p.evaluate(([name,amb,pos,obj,fov])=>{
    Mundo.ambiente(amb)
    Post.foco=0;Post.warm=1
    camera.position.set(...pos);camera.lookAt(...obj);camera.fov=fov;camera.updateProjectionMatrix()
    for(let i=0;i<46;i++){
      if(i===13)Mundo.vitorea(.67,-1)
      if(i===25&&amb==='lluvia')Mundo.pisar(1.28,1.05,.1,.99)
      Mundo.update(3+i/60,1/60,V(0,1,0))
    }
    for(let i=0;i<3;i++)dibujar(1/60)
    return {gl:renderer.getContext().getError(),jpg:canvas.toDataURL('image/jpeg',.96).split(',')[1],
      tri:renderer.info.render.triangles,draws:renderer.info.render.calls}
  },plan)
  const {jpg,...m}=data
  console.log(plan[0],m)
  fs.writeFileSync(dir+plan[0]+'.jpg',Buffer.from(jpg,'base64'))
  r.tomas.push({plan,...m})
  assert.equal(m.gl,0)
  assert.deepEqual(r.errors,[])
 }
}finally{
 fs.writeFileSync(dir+'palco.json',JSON.stringify(r,null,2))
 await b.close()
}
