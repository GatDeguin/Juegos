// Prueba de superficies con los sombreadores, alturas y texturas originales.
// No escribe el juego, no carga la portada ni solicita dispositivos.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {integrateGolf} from './golf.mjs'
const dep=name=>createRequire(import.meta.url)(resolve(process.env.GAMES_DEPS||'node_modules',name))
const {chromium}=dep('playwright')
const code=dep('esbuild').buildSync({stdin:{resolveDir:process.cwd(),contents:`
  export * from './src/golf/suelo.mjs'
  export {COURSES,N as noise} from './src/golf/canchas.mjs'
  import {st} from './src/golf/estado.mjs'
  export function install(api){st.api=api;st.quality='high';return {}}
  export const savedQuality=()=>'high'
`},bundle:true,write:false,format:'iife',globalName:'GolfPlus',alias:{three:'./src/golf/three.cjs'},target:'es2022'}).outputFiles[0].text
const source=integrateGolf(readFileSync('src/base/golf.html','utf8'),'',code)
const where=source.indexOf(';Kw().catch(')
assert.ok(where>0)
const html=source.slice(0,where)+`;window.lab={T:$n,load:setCourse,build:Vx,noise:Zx,turf:$x,terrain:cm,uniforms:ev,grass:$r,GP:GolfPlus,lie:Zr,height:nt,setGrass:g=>ss=g}})();</script></body></html>`
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:512,height:320}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({body:html,contentType:'text/html'}):r.abort())
 await p.goto('https://golf.invalid/?test&q=high')
 assert.deepEqual(errors,[])
 const results=await p.evaluate(()=>{
  const {T,GP,load,build,noise,turf,terrain,uniforms,grass,setGrass,lie,height}=window.lab
  const course=GP.COURSES.find(c=>c.id==='sierra')
  load(course)
  const data=build(),ht=new T.DataTexture(data,641,641,T.RedFormat,T.FloatType)
  ht.needsUpdate=true
  const light=new T.DirectionalLight(0xfff2da,2.8)
  light.position.set(-.5,.7,.55).normalize()
  const scene=new T.Scene()
  scene.add(light,new T.HemisphereLight(0xe4f3ff,0x806444,1.55))
  const u=uniforms(noise(),light.position,turf()),detail=turf()
  const ao=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1)
  ao.needsUpdate=true
  const mat=opts=>terrain(u,detail,ao,new T.Vector3(0,0,0),opts)
  const tuft=new grass({courseU:u,heightTex:ht,count:14000,tile:3.2,name:'grassUltra',seed:4,fade:.6})
  setGrass([tuft])
  const patch=GP.nearPatch(mat({near:true}),ht)
  const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  const base=new T.Mesh(plane,mat({})),far=new T.Mesh(plane,mat({far:true}))
  scene.add(base,far,patch,tuft.mesh)
  const width=512,heightPx=320,renderer=new T.WebGLRenderer({preserveDrawingBuffer:true})
  renderer.setSize(width,heightPx)
  const gl=renderer.getContext(),rgba=new Uint8Array(width*heightPx*4)
  const empty=new T.Vector3(0,0,0)
  const stats=(x,z,w,mode='base')=>{
   const h=w*heightPx/width,alt=height(x,z)+4.5
   const cam=new T.OrthographicCamera(-w/2,w/2,h/2,-h/2,.01,500)
   cam.position.set(x,alt,z)
   cam.up.set(0,0,-1)
   cam.lookAt(x,alt-1,z)
   GP.movePatch(cam.position,empty,empty)
   patch.visible=mode==='patch'
   base.visible=mode!=='patch'&&mode!=='far'
   far.visible=mode==='far'
   tuft.mesh.visible=mode==='grass'
   tuft.update(cam.position)
   base.position.set(x,alt-4.5,z)
   base.scale.set(w,1,h)
   far.position.copy(base.position)
   far.scale.copy(base.scale)
   const draw=()=>{
    renderer.render(scene,cam)
    gl.readPixels(0,0,width,heightPx,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
   }
   draw()
   const t=performance.now()
   for(let i=0;i<3;i++)draw()
   const ms=(performance.now()-t)/3
   const channels=[0,0,0],N=width*heightPx
   let sum=0,sumSq=0,detail=0,prev=0,high=0
   for(let i=0;i<N;i++){
    for(let c=0;c<3;c++)channels[c]+=rgba[4*i+c]
    const lum=.2126*rgba[4*i]+.7152*rgba[4*i+1]+.0722*rgba[4*i+2]
    sum+=lum;sumSq+=lum*lum
    if(i%width){
     detail+=Math.abs(lum-prev)
     if(Math.abs(lum-prev)>40)high++
    }
    prev=lum
   }
   const round=v=>+v.toFixed(3)
   return {lie:lie(x,z),rgb:channels.map(s=>round(s/N)),mean:round(sum/N),sd:round(Math.sqrt(sumSq/N-(sum/N)**2)),
    delta:round(detail/N),strong:high,millis:round(ms),calls:renderer.info.render.calls,tri:renderer.info.render.triangles}
  }
  const r={
   calle:stats(-145,140,3),calleMedia:stats(-145,140,24),green:stats(-100,-93,3),
   borde:stats(-100,-80,10),arena:stats(-84,-80,3),bunker:stats(-84,-80,17),
   lejos:stats(-127,9,150,'far'),parche:stats(-100,-93,3,'patch'),hebras:stats(-145,140,3,'grass')
  }
  // Una segunda lectura del mismo shader devuelve la cobertura visual
  // con el canal rojo para green, el verde para antegreen y el azul para arena.
  const raw=base.material.onBeforeCompile
  base.material.onBeforeCompile=s=>{
   raw(s)
   s.fragmentShader=s.fragmentShader.replace(/}\s*$/,'gl_FragColor=vec4(S.green,S.fringe,S.sand,1.);}')
  }
  base.material.customProgramCacheKey=()=>'test-coverage'
  base.material.needsUpdate=true
  const read=(x,z,w,axis,channel,surface)=>{
   stats(x,z,w)
   let total=0,wrong=0,seen=0,span=0,step=0
   const n=axis==='x'?width:heightPx
   for(let offset=-60;offset<=60;offset+=10){
    let last=-1
    for(let k=0;k<n;k++){
     const i=axis==='x'?k:width/2+offset,j=axis==='x'?heightPx/2+offset:k
     const tx=x+(i+.5-width/2)*w/width,tz=z-(j+.5-heightPx/2)*w/width
     const value=rgba[4*(i+width*j)+channel],inside=surface.includes(lie(tx,tz))
     if((value>127)!==inside)wrong++
     if(value>8&&value<247)span++
     seen+=+inside;total++
     if(last>=0)step=Math.max(step,Math.abs(last-value))
     last=value
    }
   }
   return {total,wrong,seen,span,step}
  }
  const coverage={
   green:read(-100,-80,10,'z',0,['green']),
   collar:read(-100,-80,10,'z',1,['green','fringe']),
   sand:read(-84,-80,15,'x',2,['sand'])
  }
  const error=gl.getError()
  renderer.dispose()
  return {r,error,coverage}
 })
 assert.deepEqual(errors,[])
 assert.equal(results.error,0)
 const {r,coverage}=results
 for(const m of Object.values(r)){
  assert.ok(m.mean>20&&m.mean<235&&m.sd>1,'Vista sin detalle o saturada')
  assert.equal(m.calls,m===r.hebras?2:1)
 }
 assert.equal(r.calle.lie,'fairway')
 assert.equal(r.green.lie,'green')
 assert.equal(r.borde.lie,'fringe')
 assert.equal(r.arena.lie,'sand')
 assert.ok(r.calle.delta>r.green.delta&&r.calle.delta>r.calleMedia.delta)
 assert.ok(r.green.mean-r.borde.mean>3&&r.arena.mean-r.calle.mean>30)
 assert.ok(Math.abs(r.parche.mean-r.green.mean)<2.5)
 assert.ok(r.arena.delta>2&&r.arena.strong<10)
 for(const [name,m] of Object.entries(coverage)){
  // Al cuantizar en 8 bits puede cambiar la clasificación en el umbral.
  assert.ok(m.wrong<=4&&m.seen>500&&m.total-m.seen>500,name+' no coincide con el juego')
  assert.ok(m.span>200&&m.step<45,name+' cambia bruscamente')
 }
 console.table(r)
 console.table(coverage)
}finally{await browser.close()}

