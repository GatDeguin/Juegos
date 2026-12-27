// Sólo campo y una sección de tribuna, con los mismos materiales que el juego.
// En memoria, sin cámara, red, audio, guardado ni generación de compilados.
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import fs from 'node:fs'
import {resolve} from 'node:path'
import {createRequire} from 'node:module'
const {chromium}=createRequire(import.meta.url)(resolve(process.env.GAMES_DEPS||'node_modules','playwright'))
const html=fs.readFileSync('tiro-libre.html','utf8').replaceAll('\r','')
function section(from,to){
 const i=html.indexOf(from),j=html.indexOf(to,i+1)
 assert.ok(i>=0&&j>i,from)
 return html.slice(i,j)
}
const code=buildSync({stdin:{resolveDir:process.cwd(),contents:`
 import * as THREE from 'three'
 import {visibleGrass} from './src/tiro-campo.js'
 import {fans} from './src/tiro-estadio.js'
 import {stadiumProbes} from './src/tiro-luz.js'
 window.renderTest=async()=>{
 const V=(...v)=>new THREE.Vector3(...v)
 const scene=new THREE.Scene()
 const w=512,h=320
 const renderer=new THREE.WebGLRenderer({preserveDrawingBuffer:true})
 renderer.setSize(w,h)
 const probes=stadiumProbes(renderer,scene)
 const camera=new THREE.OrthographicCamera(-.8,.8,.5,-.5,.01,100)
 const key=new THREE.DirectionalLight(0xfff2df,2.25)
 key.position.set(2,4,2)
 scene.add(key,new THREE.HemisphereLight(0xe6f5ff,0x74804a,1.45))
 const texture=async name=>{
  const t=await new THREE.TextureLoader().loadAsync(name+'-tl.png')
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4
  return t
 }
 const [sectorAtlas,closeTurf,turfScan]=await Promise.all(['popular','fibra','cancha'].map(texture))
 closeTurf.anisotropy=8
 const surface={wet:{value:0},rain:{value:0},sun:{value:1},scuff:{value:V(500,0,500)}}
 const fineRelief={value:1}
 let seed=45261
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const rand=(a,b)=>a+(b-a)*random()
 ${section('function canvas(w,h,draw)','// césped sintético').replaceAll('Math.random()','random()')}
 ${section('const fieldSky=new','const adLights=')}
 ${section('const NOISE_GLSL=','const lines={position:').replaceAll('Math.random()','random()')}
 ${section('const detailGrass=visibleGrass','const detailBall=')}
 const view=new THREE.PerspectiveCamera(28,w/h,.01,120)
 const gl=renderer.getContext(),pixels=new Uint8Array(w*h*4)
 const metrics={},frames={}
 const snap=(name,cam=camera)=>{
  const draw=()=>{
   renderer.render(scene,cam)
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  }
  draw()
  const t=performance.now()
  for(let i=0;i<3;i++)draw()
  const ms=(performance.now()-t)/3
  let sum=0,sq=0,delta=0,prev=0,count=0,centre=0,clipped=0
  const luma=new Float32Array(w*h)
  for(let i=0;i<w*h;i++){
   const k=i*4,y=pixels[k]*.2126+pixels[k+1]*.7152+pixels[k+2]*.0722
   luma[i]=y
   if(i%w)delta+=Math.abs(y-prev)
   if(Math.abs((i%w)-w/2)<10&&Math.abs(Math.floor(i/w)-h/2)<10){centre+=y;count++}
   if(y>=254)clipped++
   prev=y;sum+=y;sq+=y*y
  }
  const mean=sum/(w*h),round=x=>+x.toFixed(3)
  metrics[name]={mean:round(mean),sd:round(Math.sqrt(sq/(w*h)-mean*mean)),centre:round(centre/count),delta:round(delta/(w*h)),clipped,ms:round(ms),calls:renderer.info.render.calls,tri:renderer.info.render.triangles}
  frames[name]=luma
 }
 const top=(z,size)=>{
  camera.position.set(0,2,z)
  camera.up.set(0,0,-1)
  camera.lookAt(0,0,z)
  camera.zoom=1.6/size
  camera.updateProjectionMatrix()
 }
 shells.visible=false
 top(22,1.6);snap('cesped')
 bladeU.leather.value.set(0,.11,22);snap('balon')
 bladeU.leather.value.set(0,1,22);snap('salto')
 bladeU.plant.value.set(0,.043,22);snap('botin')
 bladeU.plant.value.set(0,.6,22);snap('levantado')
 top(16.5,2);snap('linea')
 top(21,45);snap('media')
 top(2.2,6);surface.wet.value=1;surface.rain.value=1;snap('humedo')
 top(22,1.6);surface.wet.value=surface.rain.value=0;shells.visible=true;snap('briznas')
 view.position.set(0,1.73,27);view.lookAt(0,.35,6);snap('falta',view)
 shells.visible=false;pitch.visible=false
 const tribuna=new THREE.Group(),people=[],seats=[]
 const crowdU={uT:{value:0},uE:{value:.08}}
 ${section('const crowdMat=new','const roofM=new')}
 for(let r=0;r<20;r++)for(let j=0;j<30;j++){
  const p=V((j-14.5)*.57+(r%2)*.17,r*.42,-8-r*.8)
  ;((j*7+r*3)%19===0?seats:people).push({p,yaw:0,r})
 }
 fans(tribuna,crowdMat,crowdU,people,seats,sectorAtlas)
 scene.background=new THREE.Color(0x273340)
 scene.add(tribuna)
 view.position.set(0,1.3,3);view.lookAt(0,3,-12)
 snap('espera',view)
 crowdU.uT.value=.63;snap('gestos',view)
 crowdU.uE.value=.54;snap('peligro',view)
 crowdU.uE.value=1;snap('gol',view)
 crowdU.uE.value=.08;crowdU.uT.value=0;snap('repeticion',view)
 const diff=(a,b)=>frames[a].reduce((s,v,i)=>s+Math.abs(v-frames[b][i]),0)/(w*h)
 const motion={idle:diff('espera','gestos'),warning:diff('gestos','peligro'),goal:diff('gestos','gol'),replay:diff('espera','repeticion')}
 const error=gl.getError()
 renderer.dispose()
 return {metrics,motion,error}
 }
`},write:false,bundle:true,alias:{three:'three-tenis'},target:'es2022'}).outputFiles[0].text
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage()
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.route('**/*',r=>{
  const src=new URL(r.request().url()).pathname.slice(1)
  if(!src)return r.fulfill({contentType:'text/html',body:'<link rel="icon" href="data:,">'})
  if(['popular-tl.png','fibra-tl.png','cancha-tl.png'].includes(src))return r.fulfill({path:'docs/tenis/'+src})
  return r.abort()
 })
 await page.goto('https://campo.invalid/')
 await page.addScriptTag({content:code})
 const r=await page.evaluate(()=>window.renderTest())
 assert.deepEqual(errors,[])
 assert.equal(r.error,0)
 const {metrics:m,motion}=r
 for(const metric of Object.values(m)){
  assert.ok(metric.mean>15&&metric.sd>5&&metric.clipped<50)
  assert.ok(metric.calls<=8)
 }
 assert.ok(m.balon.centre<m.cesped.centre*.8)
 assert.ok(m.botin.centre<m.cesped.centre*.96&&m.botin.centre>m.balon.centre)
 assert.equal(m.salto.centre,m.cesped.centre)
 assert.equal(m.levantado.centre,m.cesped.centre)
 assert.ok(m.linea.centre>m.cesped.centre*1.7)
 assert.ok(m.briznas.delta>m.cesped.delta&&m.cesped.delta>m.media.delta)
 assert.ok(motion.idle>1&&motion.idle<motion.warning&&motion.warning<motion.goal)
 assert.equal(motion.replay,0)
 assert.equal(m.gol.tri,m.espera.tri)
 console.table(m)
 console.log(motion)
}finally{await browser.close()}

