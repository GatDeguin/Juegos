// Retratos de la selección. Usar --write sólo si varió el plantel o su malla.
// Sin ese parámetro valida el montaje sin modificar las fuentes.
import {readFileSync,writeFileSync} from 'node:fs'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const html='src/base/pu.html'
const before=readFileSync(html,'utf8')
const data=f=>readFileSync('src/props/'+f).toString('base64')
const props={RING_KIT:data('esquina.bin'),RING_MESH:data('ring.bin'),RING_SKIN:JSON.parse(readFileSync('src/props/ring-textures.json','utf8')),PROP:data('pu.glb')}
const source=`
import * as T from 'three'
import {boxer} from './src/boxer.js'
import {portraitPose} from './src/boxer-presentation.js'
window.portraits=async()=>{
 const w=160,h=124
 const atlas=document.createElement('canvas'),ctx=atlas.getContext('2d')
 atlas.width=w*6;atlas.height=h*3
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
 renderer.setSize(w*2,h*2)
 const scene=new T.Scene()
 scene.add(new T.HemisphereLight(0xd5e3ff,0xfbd6bd,1.4))
 for(const [x,y,z,c,s] of [[-1,1.6,2,0xffe5cd,2.37],[2,1,-2,0x6ddfff,4.9],[-1,1,-2,0xffb65c,2.1]]){
  const sun=new T.DirectionalLight(c,s)
  sun.position.set(x,y,z);scene.add(sun)
 }
 const camera=new T.OrthographicCamera(-.36,.36,.279,-.279,.01,8)
 const loaded=new Promise(resolve=>{T.DefaultLoadingManager.onLoad=resolve})
 const actor=boxer(scene,false,{enabled:false,receive(){}})
 const mark={root:new T.Group(),acting:{action:'portrait',time:0}}
 await loaded
 ctx.imageSmoothingQuality='high'
 for(let id=0;id<18;id++){
  mark.root.rotation.y=.14*Math.cos(4.33*id)
  mark.acting.time=.24+id*.27
  portraitPose(actor,false,id,mark)
  camera.position.set(0,1.91,3)
  camera.lookAt(0,1.895,0)
  renderer.render(scene,camera)
  ctx.drawImage(renderer.domElement,w*(id%6),h*Math.floor(id/6),w,h)
  if(renderer.getContext().getError())throw Error('WebGL')
 }
 return atlas.toDataURL('image/webp',.94)
}`
const bundle=buildSync({stdin:{contents:source,resolveDir:process.cwd()},write:false,bundle:true,target:'es2022',format:'iife'}).outputFiles[0].text
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']})
try{
 const page=await browser.newPage()
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,390))})
 await page.addScriptTag({content:Object.entries(props).map(([k,v])=>'const '+k+'='+JSON.stringify(v)+';').join('\n')+bundle})
 const result=await page.evaluate(()=>window.portraits())
 assert.deepEqual(errors,[])
 assert.ok(result.startsWith('data:image/webp;base64,')&&result.length>12000)
 const rule=/(\.headpic\s*\{[^}]*?background-image:\s*url\()data:image\/webp;base64,[A-Za-z0-9+/=]+(\);)/
 assert.ok(rule.test(before))
 if(process.env.PULSO_ATLAS)writeFileSync(process.env.PULSO_ATLAS,Buffer.from(result.split(',')[1],'base64'))
 if(process.argv.includes('--write')){
  assert.equal(readFileSync(html,'utf8')===before,true,'Cambió la plantilla')
  writeFileSync(html,before.replace(rule,(_,prefix,suffix)=>prefix+result+suffix))
 }
 console.log('18 retratos',result.length,'caracteres')
}finally{await browser.close()}
