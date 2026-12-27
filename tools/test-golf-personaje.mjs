import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as esbuild from 'esbuild'
import {chromium} from 'playwright'
import {integrateGolf} from './golf.mjs'
import {bundlePlus} from './golf-plus.mjs'
import {checkClubs,checkGolfer} from './test-golf-pose.mjs'

// Construcción sólo en memoria. El navegador no tiene permiso de cámara y
// todas las peticiones externas quedan bloqueadas.
import * as T from 'three'
import {buildHair} from '../src/golf/malla.mjs'
import {DEFAULT_LOOK} from '../src/golf/guardado.mjs'
import {Strands} from '../src/golf/tela.mjs'

// Cambios de posición y de orientación entre golpes. Estos movimientos
// de estrés no pretenden reproducir la partida del usuario.
for(const pelo of ['cola','largo']){
 const v=(...p)=>new T.Vector3(...p),anchor=v(0,1.722,.045)
 const {roots}=buildHair({...DEFAULT_LOOK,pelo,gorra:'no'})
 const strands=new Strands(roots,pelo==='cola'?.0062:.0085)
 const {p,k}=strands
 let maxUp=-1,stretch=0
 for(const [pitch,yaw,z] of [[0,0,0],[0,1,.27],[.4,1.1,.41],[.6,-1.6,.5],[.4,.2,2],[.2,.3,2]]){
  const mat=new T.Matrix4().makeTranslation(0,1.39,z).multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,0))).multiply(new T.Matrix4().makeTranslation(...anchor.clone().negate()))
  const c=anchor.clone().applyMatrix4(mat),cl=c.clone().add(v(0,-.17,-.18)),caps=[[c,c,.098],[cl,cl,.075],[cl,cl,.128]]
  for(let i=0;i<25;i++){
   strands.update(1/60,mat,v(6,0,2),caps,Math.PI+i/60,false)
   roots.forEach(({len},j)=>{
    const o=j*k*3,n=o+3*(k-1)
    maxUp=Math.max(maxUp,p[n+1]-p[o+1])
    for(let a=o+3;a<=n;a+=3){
     const seg=Math.hypot(p[a]-p[a-3],p[a+1]-p[a-2],p[a+2]-p[a-1])
     stretch=Math.max(stretch,Math.abs(seg/(len/(k-1))-1))
    }
   })
  }
 }
 console.log(pelo,{maxUp,stretch})
 assert.ok(maxUp<.04&&stretch<.001)
}

const tracker=esbuild.buildSync({stdin:{resolveDir:process.cwd(),contents:`
 export {GolfCamera} from './src/golf-camera.mjs'
 export {createClubHead} from './src/golf-club.mjs'`},bundle:true,write:false,format:'iife',globalName:'GolfTracking',target:'es2022',charset:'utf8'}).outputFiles[0].text
const original=readFileSync('src/base/golf.html','utf8')
const body=integrateGolf(original,tracker,bundlePlus(esbuild))
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:720,height:405},permissions:[]}),errors=[]
 p.on('pageerror',e=>errors.push(e.message.slice(-650)))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1000))})
 await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body}):r.abort())
 await p.goto('https://golf.test/?test&q=high')
 await p.waitForFunction(()=>window.GOLF?.ready,null,{timeout:120000}).catch(e=>{throw Error(errors.join(', ')||e)})
 const start=await p.evaluate(()=>GOLF.view('tee',{theta:0,hud:false}))
 console.log('Salida',start)
 await checkClubs(p)
 await checkGolfer(p)
 // Escenarios de putt y salida sobre el esqueleto de juego. Medir sólo
 // el pelo sobre fondo negro para no confundir la gorra blanca con un brillo.
 const details=await p.evaluate(()=>{
  const {THREE:T,plus,G,director,renderer}=GOLF,g=director.golfer,a=plus.avatars[0]
  const vec=(...p)=>new T.Vector3(...p)
  const s=new T.Scene(),cam=new T.PerspectiveCamera(39,1,.01,4)
  const key=new T.DirectionalLight(0xfffaf0,6.2)
  s.add(key,key.target,new T.HemisphereLight(0xc8e2ff,0x71a041,1.84))
  const target=new T.WebGLRenderTarget(160,160)
  target.texture.colorSpace=T.SRGBColorSpace
  const pixels=new Uint8Array(160*160*4)
  const frames=[]
  let toeDrift=0,lift=0,weight=0,putt=0
  for(const id of ['DR','PT']){
   g.setClub({id,loft:id==='DR'?10.5:3,putter:id==='PT'})
   g.setup(G.ball,G.aim)
   const shoe=z=>vec(0,-.085,z-.0153).applyQuaternion(g.shoeR.quaternion).add(g.shoeR.position)
   const toe=shoe(.213),heel=shoe(-.077)
   for(let i=0;i<41;i++){
    const t=i/40*(id==='DR'?2.6:.5)
    g.pose(t,1/60)
    toeDrift=Math.max(toeDrift,shoe(.213).distanceTo(toe))
    if(id==='PT')putt=Math.max(putt,heel.distanceTo(shoe(-.077)))
    else lift=Math.max(lift,shoe(-.077).y-heel.y)
   }
   if(id==='DR'){
    const hip=t=>{g.pose(t,1/60);return g.pelvis.position.clone()}
    weight=hip(2.5).sub(hip(-2.5)).dot(g.T)
   }
  }
  for(const pelo of ['corto','largo','cola']){
   a.setLook({...a.look,pelo,gorra:'no'})
   s.add(a.group)
   a.group.traverse(m=>{if(m.isMesh)m.visible=[a.mats.hair,a.mats.scalp].includes(m.material)})
   for(const [id,theta,az] of [['DR',0,-1.4],['DR',1.45,.7],['PT',0,2.15],['PT',-.3,-.43]]){
    g.setClub({id,loft:id==='DR'?10.5:3,putter:id==='PT'})
    g.setup(G.ball,G.aim)
    g.pose(theta,1/60)
    plus.follow(1/60)
    const c=a.pose.head
    cam.position.copy(c).add(vec(Math.sin(az)*.61,.27,Math.cos(az)*.61))
    cam.lookAt(c)
    key.position.copy(c).add(vec(1.3,.88,Math.sin(az)*2))
    key.target.position.copy(c)
    renderer.setRenderTarget(target)
    renderer.render(s,cam)
    renderer.readRenderTargetPixels(target,0,0,160,160,pixels)
    let visible=0,white=0,peak=0
    for(let i=0;i<pixels.length;i+=4){
     const low=Math.min(pixels[i],pixels[i+1],pixels[i+2])
     if(pixels[i]>3)visible++
     peak=Math.max(peak,low)
     if(low>=238)white++
    }
    frames.push({pelo,id,theta,visible,white,peak})
   }
  }
  renderer.setRenderTarget(null)
  target.dispose()
  return {toeDrift,lift,weight,putt,frames}
 })
 const {frames,toeDrift,lift,weight,putt}=details
 console.log('Apoyo y traslado en metros', {toeDrift,lift,weight,putt})
 console.log('Muestras aisladas del pelo',frames)
 assert.ok(toeDrift<.001&&lift>.08&&weight>.08&&putt<.001)
 assert.ok(frames.length===12&&frames.every(f=>f.visible>60&&f.white===0))
 assert.deepEqual(errors,[])
}finally{await browser.close()}
