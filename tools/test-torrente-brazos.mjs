import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import esbuild from 'esbuild'

// Barrido con el módulo del juego, en ambos sentidos y campos de visión.
// Se recorre también la salida del agua, cuando la pala gira sobre su eje.
const js=esbuild.buildSync({
 stdin:{resolveDir:process.cwd(),contents:`
 import * as T from 'three'
 import {paddle} from './src/torrente/paddle.js'
 import {fresh,advance,step,centre,river} from './src/torrente/course.mjs'
 export function medir(){
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(72,16/9,.04,600)
 const U={paddleWake:{value:new T.Vector4()}},update=paddle(scene,{},U)
 const pole=scene.getObjectByName('Pértiga'),a=scene.getObjectByName('Mano sobre la empuñadura')
 const b=scene.getObjectByName('Mano de tracción')
 let error=0,longitud=0,poses=0,agua=0,soltada=0
 const eje=new T.Vector3()
 for(const aspect of [16/9,390/844])for(const s of [0,554,1162])for(const side of [-1,1]){
  cam.aspect=aspect;cam.updateProjectionMatrix()
  const f=fresh(s)
  for(let n=0;n<101;n++){
   advance(f,{side,paddle:n===0,strength:1},step)
   cam.position.set(centre(f.s)+f.u,river(f.s)+1.24,-f.s-.65)
   cam.rotation.set(-.18,.11*side,.081,'YXZ')
   update(f,cam,false,false)
   if(!pole.parent.visible)continue
   poses++
   eje.set(1,0,0).applyQuaternion(pole.quaternion)
   for(const mano of [a,b]){
    const {muneca:m,codo:c,hombro:h}=mano.userData
    error=Math.max(error,eje.clone().cross(mano.position.clone().sub(pole.position)).length())
    longitud=Math.max(longitud,Math.abs(c.distanceTo(m)-.343),Math.abs(c.distanceTo(h)-.378))
   }
   if(U.paddleWake.value.w>.5){
    agua++
    if(U.paddleWake.value.z!==side)throw Error('Cambió de costado la estela')
   }
   if(f.blade>.4&&U.paddleWake.value.w===0)soltada++
  }
 }
 return {poses,error,longitud,agua,soltada}
 }`},write:false,bundle:true,format:'iife',globalName:'Prueba'
}).outputFiles[0].text
const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage({offline:true})
 await p.addScriptTag({content:js})
 const r=await p.evaluate(()=>Prueba.medir())
 console.log(r)
 assert.ok(r.poses>1000&&r.agua>300)
 assert.ok(r.longitud<1e-6&&r.error<1e-6)
 assert.equal(r.soltada,0)
}finally{await browser.close()}
