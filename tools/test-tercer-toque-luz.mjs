// Chrome sin red. Misma entrada, reloj y encuadre en las cuatro canchas.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const [out='qa/tercer-toque/luz',archivo='docs/Tercer-Toque.html',...lista]=process.argv.slice(2)
const sedes=lista.length?lista:['galpon','terraza','playa','estadio']
fs.mkdirSync(out,{recursive:true})
const b=await chromium.launch({channel:'chrome'})
try{
  const p=await b.newPage({offline:true,viewport:{width:1280,height:720}})
  const errores=[]
  p.on('pageerror',e=>{errores.push(e.message);console.log(e.message.slice(0,550))})
  p.on('console',m=>{if(m.type()==='error'){errores.push(m.text());console.log(m.text().slice(0,2000))}})
  await p.addInitScript(()=>{
    let seed=19
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
    localStorage.setItem('tercer-toque-1',JSON.stringify({calidad:'Alto',efectos:2,todas:true,tuto:true}))
  })
  await p.goto(pathToFileURL(archivo).href)
  await p.waitForFunction(()=>window.__listo,null,{timeout:100000})
  const gpu=await p.evaluate(()=>{
    TT.r.setAnimationLoop(null)
    TT.J.ctl='mouse'
    const gl=TT.r.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
    window.relojPrueba=performance.now()+1e3
    return ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
  })
  console.log(b.version(),gpu)
  const datos=[]
  for(const sede of sedes){
    await p.evaluate(async s=>{
      await TT.jugar(s,{semilla:1})
      TT.J.cam=0
      TT.calidad('Alto')
      TT.mouse.x=TT.mouse.y=0
    },sede)
    await p.waitForTimeout(450)
    for(const [vista,cam,frames] of [['pov',0,16],['lateral',2,76]]){
      const dato=await p.evaluate(([cam,frames])=>{
        const {J,img,r}=TT
        J.cam=cam
        const render=img.dibujar
        img.dibujar=()=>{}
        try{for(let i=1;i<frames;i++)TT.paso(relojPrueba+=1000/60)}
        finally{img.dibujar=render}
        TT.paso(relojPrueba+=1000/60)
        const gl=r.getContext()
        return {t:J.P.t,b:J.P.B.p,cam:TT.cam.position.toArray(),draws:r.info.render.calls,tris:r.info.render.triangles,error:gl.getError()}
      },[cam,frames])
      await p.screenshot({path:out+'/'+sede+'-'+vista+'.jpg',quality:96})
      console.log(sede,vista,dato)
      datos.push({sede,vista,...dato})
      assert.equal(dato.error,0)
      assert.ok(dato.b.every(Number.isFinite)&&dato.cam.every(Number.isFinite))
      assert.deepEqual(errores,[])
    }
    const perfiles=await p.evaluate(()=>{
      const {J,img}=TT,pub=J.mundo.pub
      const salida={}
      for(const perfil of ['Eco','Medio','Ultra','Alto']){
        TT.calidad(perfil)
        const n=new Set()
        for(const {im} of pub.L){
          const m=im.instanceMatrix.array
          for(let j=0;j<im.count;j++)n.add(m[16*j+12]+' '+m[16*j+13])
        }
        for(const ex of [0,.36,.72,1]){
          pub.u.uEx.value=ex
          pub.paso(0,ex)
          const vistos=new Set()
          let total=0
          for(const {im} of pub.L){
            const m=im.instanceMatrix.array
            for(let j=0;j<im.count;j++)vistos.add(m[16*j+12]+' '+m[16*j+13])
            total+=im.count
          }
          if(total!==n.size||vistos.size!==n.size)throw Error('Falta o sobra gente en '+J.sede+' '+perfil+' '+ex)
        }
        TT.paso(relojPrueba+=1000/60)
        salida[perfil]=[n.size,img.A.width,img.A.height,TT.r.getContext().getError()]
      }
      return salida
    })
    for(const [,n] of Object.entries(perfiles))assert.equal(n[3],0)
    console.log(sede,perfiles)
    assert.deepEqual(errores,[])
  }
  fs.writeFileSync(out+'/sedes.json',JSON.stringify({gpu,datos,errores},null,2))
}finally{await b.close()}
