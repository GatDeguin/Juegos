import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

// Detectar la regresión incluso si el arte se vuelve a incrustar fuera de CSS.
const ref=readFileSync('src/base/ve.html','utf8').match(/#port\{[^\n]*?url\((data:image\/[^)]+)\)/)?.[1]
const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking','--enable-unsafe-swiftshader']})
try{
 for(const dir of ['', 'docs/']){
   const file=dir+'VectorZero-Webcam.html'
   const html=readFileSync(file,'utf8')
   if(ref)assert.equal(html.includes(ref.slice(130,1580)),false,file+' aún incluye el arte anterior')
   assert.doesNotMatch(html.match(/<style>([\s\S]*?)<\/style>/)?.[1]?.replace(/@font-face\{[^}]*\}/g,'')||'',/url\s*\([^)]*data:image/i)
   if(/data:image\/(?:png|jpeg|webp|avif);base64|portraitArt|artTint|zeroArt|bindZero|#ART#/i.test(html))throw Error(file+' incluye proyección o mapa ráster')
   const p=await browser.newPage({offline:true,viewport:{width:1600,height:900}})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message.slice(0,200)))
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-210))})
   await p.addInitScript(()=>{
     let time=0,q=[]
     window.requestAnimationFrame=f=>q.push(f)
     window.step=n=>{while(n--){const a=q;q=[];time+=1000/30;for(const f of a)f(time)}}
     // Bloquear aun una imagen que procediera de un blob o canvas auxiliar.
     for(const key of ['texImage2D','texSubImage2D']){
       const proto=WebGL2RenderingContext.prototype,original=proto[key]
       proto[key]=function(...args){
         if(args.some(a=>a instanceof HTMLImageElement||a instanceof HTMLCanvasElement||
            a instanceof ImageBitmap||a instanceof OffscreenCanvas||a instanceof ImageData))
           throw Error('Fuente ráster en la portada')
         return original.apply(this,args)
       }
     }
     localStorage.setItem('vz02_prefs',JSON.stringify({quality:2,native:true,reduced:false}))
   })
   await p.goto(pathToFileURL(file).href+'#qa')
   await p.evaluate(()=>document.fonts.ready)
   const data=await p.evaluate(()=>{
     window.step(3)
     const {view}=vectorTest,{title,gl}=view,{scene,camera,head,body,zero}=title
     if(document.querySelector('section img')||getComputedStyle(document.querySelector('section.art')).backgroundImage.includes('url('))
       throw Error('Imagen de fondo')
     if(!scene.getObjectByName('Puerto · dársena')||!scene.getObjectByName('Luna'))throw Error('Sin entorno')
     const depth=node=>{
       let min=Infinity,max=-Infinity,count=0
       node.traverse(o=>{
         if(!o.isMesh)return
         const mat=o.material
         if(mat.map||mat.userData.poster||Object.values(mat.uniforms||{}).some(v=>v.value?.isTexture))throw Error('Mapa externo en '+o.name)
         const pos=o.geometry.attributes.position
         for(let i=0;i<pos.count;i++){const z=pos.getZ(i);min=Math.min(min,z);max=Math.max(max,z);count++}
       })
       if(count<1000||max-min<.08)throw Error('Modelo sin volumen')
       return count
     }
     const c=gl.getContext()
     const pixels=()=>{
       gl.render(scene,camera)
       const data=new Uint8Array(1600*900*4)
       c.readPixels(0,0,1600,900,c.RGBA,c.UNSIGNED_BYTE,data)
       return data
     }
     const change=(a,b,x0,y0,w,h)=>{
       let n=0
       for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++){
         const i=((899-y)*1600+x)*4
         if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>32)n++
       }
       return n
     }
     const n=[depth(head),depth(zero.root)],all=pixels()
     body.visible=zero.root.visible=false
     const empty=pixels()
     body.visible=zero.root.visible=true
     head.rotation.y+=.38
     const turn=pixels()
     const shadows=[]
     scene.traverse(o=>{if(o.isLight&&o.shadow?.map)shadows.push(o.shadow.map.texture)})
     if(c.getError()||gl.info.memory.textures!==shadows.length||shadows.some(t=>!t.isRenderTargetTexture))
       throw Error('Error GL o textura ajena a las sombras')
     return [n,change(all,empty,976,50,470,403),change(all,empty,744,411,219,109),change(all,turn,975,65,450,402)]
   })
   assert.deepEqual(errors,[])
   assert.ok(data[1]>80000&&data[2]>2500&&data[3]>22000,'Sin oclusión o giro real '+data)
   console.log(file,'vértices y cambios de píxeles en casco, dron y giro',data)
   await p.close()
 }
}finally{await browser.close()}
