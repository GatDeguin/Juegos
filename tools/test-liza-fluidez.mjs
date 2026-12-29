// Comparar el búfer de salida en ocho tomas. Mismo perfil, luces, resolución y semilla.
// No se alteran los controles del usuario. Las pruebas viven en un contexto aislado.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

// Un segundo render del HTML anterior permite distinguir variación entre
// ejecuciones de una regresión. Sin ese control se exige igualdad binaria.
function contrastar(datos,control){
 for(const d of [datos,control]){
  assert.deepEqual(d.errors,[])
  assert.equal(d.comparacion.length,8)
  assert.equal(d.browser,datos.browser)
  for(const r of d.files){
   assert.equal(r.tomas.length,8)
   r.tomas.forEach((t,k)=>{
    const ref=datos.files[0].tomas[k]
    for(const campo of ['name','gpu','perfil','size','sombra','muestras','espejo','volumen','publico','tip','cabeza'])
     assert.deepEqual(t[campo],ref[campo],campo)
    assert.equal(t.gl,0)
   })
  }
 }
 assert.equal(control.files.length,2)
 for(const r of control.files)assert.equal(r.sha,datos.files[0].sha)
 const medidas=d=>({
  media:d.comparacion.reduce((s,c)=>s+(c.diferencia?.errorMedio||0),0)/d.comparacion.length,
  pico:Math.max(...d.comparacion.map(c=>c.diferencia?.max||0)),
  pixeles:d.comparacion.reduce((s,c)=>s+(c.diferencia?.pixeles||0),0)
 })
 const par=medidas(datos),repeticion=medidas(control)
 console.table({par,repeticion})
 for(const k of Object.keys(par))assert.ok(par[k]<=repeticion[k],'Excede el control en '+k)
}
const [a,b,out='informes/liza/fluidez',ref]=process.argv.slice(2)
const registro=f=>JSON.parse(readFileSync(f,'utf8'))
if(a==='--comparar'){
 contrastar(registro(b),registro(out))
 process.exit(0)
}
const browser=await chromium.launch({channel:'chrome'})
const result={browser:browser.version(),files:[],errors:[],comparacion:[]}
const save=()=>writeFileSync(out+'/imagen.json',JSON.stringify(result,null,2))
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
try{
 for(const [i,file] of [a,b].entries()){
  const dest=out+(i?'/final/':'/antes/')
  mkdirSync(dest,{recursive:true})
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
  page.on('pageerror',e=>result.errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')result.errors.push(m.text().slice(0,650))})
  await page.addInitScript(()=>{
   window.PERFIL='ultra'
   window.seed=n=>{let s=n;Math.random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)}
   seed(323215)
  })
  await page.goto(pathToFileURL(file).href+'#quieto')
  await page.waitForFunction(()=>window.LISTO,null,{timeout:150000})
  const rec={file,sha:sha(readFileSync(file)),tomas:[]}
  result.files.push(rec)
  for(const amb of ['lluvia','ocaso','noche','nieve']){
   await page.evaluate(amb=>{
    if(amb==='noche')perfil('alto')
    const id=amb==='lluvia'?1:6
   seed(4100+id)
   Game.run=START();Game.lec=null;Game.modo='torneo'
   input.mode='mouse';input.keys={};input.mx=input.sx=.32;input.my=input.sy=.1;input.lean=input.duck=0
   input.h.set(.2,-.25,.42);input.d.set(.1,.6,.8);input.lmb=input.rmb=false;input.tt=0
   Post.grano=0;Opc.sangre=false
   Game.st='fight';Game.stop=Game.slow=Game.t=Game.clock=Game.pts=0
   Game.nuevo(RIVALS[id],{...RIVALS[2].gear},'armas',{amb})
   Game.fv=1;Game.en.zz=1.25;Game.en.set('guardia');Game.en.next=.32;Game.en.colocar()
   Post.golpe=0;Post.foco=0;Post.warm=1;Game.show(null)
   Game.lec={i:0,fil:0,par:0,pun:0,hit:0,med:0}
   let k=0
   const paso=()=>{
    seed(784+k)
    Game.lec.fil=0
    const p=Game.pl,e=Game.en
    input.keys={KeyW:Math.hypot(e.x-p.x,e.zz-p.zz)>1.37,KeyA:k%150>122,KeyD:k%165>95&&k%165<110}
    input.mx=.70*Math.sin(k*.098+.4);input.my=-.12+.43*Math.cos(k*.089)
    input.lmb=k%119>61&&k%119<80;input.rmb=k%119>29&&k%119<51
    Game.tick(1/60,Game.clock*1000);k++
   }

    window.avanzar=n=>{while(k<n)paso()}
    for(let i=0;i<4;i++){paso();dibujar(1/60)}
   },amb)
   for(const frame of [65,166]){
    const name=amb+'-'+frame
    const data=await page.evaluate(async frame=>{
     avanzar(frame)
     if(frame===166){
       camera.position.set(3,.51,1.3)
       camera.lookAt(5.9,.285,-.75)
       Post.foco=.21;Post.fdist=4.65
     }
     Post.warm=1
     dibujar(1/60)
     const gl=renderer.getContext(),buf=new Uint8Array(canvas.width*canvas.height*4)
     gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,buf)
     const png=canvas.toDataURL('image/png').split(',')[1]
     const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),v=>v.toString(16).padStart(2,'0')).join('')
     return {hash,png,gpu:Game.gpu,perfil:Post.q.nombre,size:[Post.w,Post.h],sombra:Mundo.sun.shadow.mapSize.x,
       muestras:Post.main.samples,espejo:Mundo.uG.uRef.value,volumen:Post.volumen.width,
       publico:Mundo.crowd.sets.reduce((n,s)=>n+s.activos,0),
       matrices:Mundo.pasto.count+Mundo.pasto2.count,tri:renderer.info.render.triangles,draws:renderer.info.render.calls,
       gl:gl.getError(),tip:Game.pl.blade.t.toArray(),cabeza:Game.en.p[3].toArray()}
    },frame)
    const {png,...row}=data
    writeFileSync(dest+name+'.png',Buffer.from(png,'base64'))
    rec.tomas.push({name,...row})
    assert.equal(row.gl,0)
    if(i){
      const anterior=result.files[0].tomas[rec.tomas.length-1]
      for(const key of ['gpu','perfil','size','sombra','muestras','espejo','volumen','publico','tip','cabeza'])assert.deepEqual(row[key],anterior[key],key)
      const igual=row.hash===anterior.hash
      let diferencia=null
      if(!igual){
        diferencia=await page.evaluate(async urls=>{
          const get=async url=>{
            const im=new Image()
            im.src='data:image/png;base64,'+url
            await im.decode()
            const c=document.createElement('canvas')
            c.width=im.width;c.height=im.height
            const ctx=c.getContext('2d')
            ctx.drawImage(im,0,0)
            return ctx.getImageData(0,0,im.width,im.height).data
          }
          const [a,b]=await Promise.all(urls.map(get))
          let max=0,pixeles=0,sum=0
          for(let i=0;i<a.length;i+=4){
            let d=0
            for(let j=i;j<i+3;j++){const v=Math.abs(a[j]-b[j]);sum+=v;d=Math.max(d,v)}
            if(d)pixeles++
            max=Math.max(max,d)
          }
          return {pixeles,max,errorMedio:sum/(a.length*.75)}
        },[readFileSync(out+'/antes/'+name+'.png','base64'),png])
      }
      result.comparacion.push({name,igual,diferencia})
      console.log(name,igual,diferencia,anterior.tri,row.tri)
    }
    save()
   }
  }
  await page.close()
 }
 assert.deepEqual(result.errors,[])
 if(ref)contrastar(result,registro(ref))
 else assert.ok(result.comparacion.every(c=>c.igual),'Hubo diferencias. Inspeccionar imagen.json')
}finally{save();await browser.close()}
