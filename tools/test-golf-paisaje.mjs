import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as esbuild from 'esbuild'
import {chromium} from 'playwright'
import {integrateGolf} from './golf.mjs'
import {bundlePlus} from './golf-plus.mjs'

// La edición integrada se sirve desde la memoria en un perfil descartable.
const tracker=esbuild.buildSync({stdin:{resolveDir:process.cwd(),contents:`
 export {GolfCamera} from './src/golf-camera.mjs'
 export {createClubHead} from './src/golf-club.mjs'`},
 bundle:true,write:false,format:'iife',globalName:'GolfTracking',target:'es2022'}).outputFiles[0].text
const original=readFileSync('src/base/golf.html','utf8')
const html=integrateGolf(original,tracker,bundlePlus(esbuild)).replace('PLUS.world({markers:',`
  // Conservar el shader y las posiciones originales sólo en la copia de ensayo.
  window.initialForest={
   programs:Qs.variantsInfo.imps.map(i=>i.mat.onBeforeCompile),
   solids:JSON.stringify(Qs.colliders),
   counts:yt.getObjectByName('farForest').children.map(m=>m.count)
  }
  PLUS.world({markers:`)

function compare(){
 const {THREE:T,renderer:r,plus,scene,post}=GOLF
 const api=plus.st.api,imps=api.trees.variantsInfo.imps
 // Las cuatro uniones tienen que compartir cada muestra de altura, incluso
 // en el lado de 20 m de un triángulo del horizonte.
 const border=new Set(),pos=scene.getObjectByName('terrainOuter').geometry.attributes.position
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i)
  if(Math.max(Math.abs(x),Math.abs(z))!==320)continue
  if(Math.abs(pos.getY(i)-api.height(x,z))>.0001)throw Error('Borde discontinuo '+x+', '+z)
  border.add(x+','+z)
 }
 if(border.size!==2560)throw Error('Faltan muestras del perímetro '+border.size)
 const distant=scene.getObjectByName('farForest').children
 const unchanged=initialForest.solids===JSON.stringify(api.trees.colliders.slice(0,api.trees.count))
 const width=460,height=112,samples=post.rtScene.samples
 const target=new T.WebGLRenderTarget(width,height,{samples})
 const cam=new T.OrthographicCamera(-46,46,11.2,-11.2,.1,1000)
 const color=r.getClearColor(new T.Color()),alpha=r.getClearAlpha()
 const output=r.getRenderTarget()
 r.setClearColor(0,0)
 // Medir sólo cobertura de copas. Una panorámica de un píxel en ocho pasos
 // se compara con la interpolación entre el primer y el último cuadros.
 function pan(original){
  const strip=new T.Scene(),frames=[]
  imps.forEach((p,i)=>{
   const m=p.mat.clone(),hook=original?initialForest.programs[i]:p.mat.onBeforeCompile
   m.customProgramCacheKey=()=>`mask-${original}-${i}`
   m.onBeforeCompile=(s,renderer)=>{
    hook(s,renderer)
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',
     'outgoingLight=vec3(1.);\n#include <opaque_fragment>')
   }
   const tree=new T.InstancedMesh(p.geo,m,1)
   const matrix=new T.Matrix4().makeRotationY(.21+i*.32)
   matrix.setPosition((i-2.5)*15,-9,-220)
   tree.setMatrixAt(0,matrix)
   strip.add(tree)
  })
  for(let j=0;j<=8;j++){
   cam.position.x=j*.025
   r.setRenderTarget(target);r.clear();r.render(strip,cam)
   r.setRenderTarget(null)
   const pixels=new Uint8Array(4*width*height)
   r.readRenderTargetPixels(target,0,0,width,height,pixels)
   frames.push(pixels)
  }
  let area=0,error=0,changes=0,partial=0
  for(let i=0;i<4*width*height;i+=4){
   area+=frames[0][i]/255
   for(let j=1;j<8;j++){
    const a=frames[j][i]/255
    if(a>0&&a<1)partial++
    const diff=a-(frames[0][i]*(1-j/8)+frames[8][i]*j/8)/255
    error+=diff*diff
    if(Math.abs(frames[j][i]-frames[j-1][i])>190)changes++
   }
  }
  for(const o of strip.children){o.dispose();o.material.dispose()}
  return {area,partial,changes,rms:Math.sqrt(error/(7*width*height))}
 }
 const before=pan(true),after=pan(false)
 r.setRenderTarget(output);r.setClearColor(color,alpha);target.dispose()
 return {unchanged,samples,original:initialForest.counts,counts:distant.map(m=>m.count),before,after,error:r.getContext().getError()}
}
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const quality=process.argv.includes('--low')?'low':'high'
 const page=await browser.newPage({viewport:{width:864,height:486}}),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1400))})
 await page.route('**/*',route=>route.request().isNavigationRequest()?route.fulfill({body:html,contentType:'text/html'}):route.abort())
 await page.goto('http://golf.test/Golf.html?test&cancha=sierra&q='+quality,{timeout:120000})
 await page.waitForFunction(()=>window.GOLF?.ready,null,{timeout:180000})
 const metrics=await page.evaluate(compare)
 console.log(quality,metrics)
 assert.deepEqual(errors,[])
 assert.ok(metrics.unchanged)
 assert.equal(metrics.error,0)
 assert.equal(metrics.counts.length,quality==='low'?3:6)
 assert.ok(metrics.counts.every(n=>n>0))
 assert.equal(metrics.counts.reduce((a,b)=>a+b,0),metrics.original.reduce((a,b)=>a+b,0))
 assert.ok(metrics.after.area>200)
 if(quality==='high'){
  assert.ok(metrics.samples>=2&&metrics.after.partial>0)
  assert.ok(metrics.after.changes<metrics.before.changes)
  assert.ok(metrics.after.rms<metrics.before.rms)
 }
 for(const view of ['tee','cam']){
  await page.evaluate(view=>GOLF.view(view,{pos:[-145,16,110],look:[-105,16,-130],hud:false,fov:16,dof:false,frames:1}),view)
  if(process.env.GOLF_SHOTS)await page.screenshot({path:process.env.GOLF_SHOTS+'/golf-'+view+'-'+quality+'.jpg',quality:95})
  assert.deepEqual(errors,[])
 }
 console.log('Sierra · salida y paisaje sin errores de WebGL')
}finally{await browser.close()}
