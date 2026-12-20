import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {GolfSwing} from '../src/golf-pose.mjs'
const {chromium}=createRequire(import.meta.url)(resolve(process.env.GAMES_DEPS||'node_modules','playwright'))

// Prueba de extremo a extremo sin cámara física. Se renderiza el golfista
// de frente y se procesa el video con el modelo real del HTML autónomo.
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({viewport:{width:640,height:480}})
  await p.context().setOffline(true)
  await p.goto(pathToFileURL('Golf-Offline.html').href+'?test')
  await p.waitForFunction(()=>window.GOLF?.ready,null,{timeout:110000})
  const samples=await p.evaluate(async()=>{
    const g=GOLF,T=g.THREE
    g.view('tee',{hole:0,hud:false})
    const avatar=g.director.golfer,urls=new Map()
    function asset(file){
      const name=file.replace('pose_solution_wasm_bin','pose_solution_simd_wasm_bin')
      if(urls.has(name))return urls.get(name)
      const source=document.getElementById('mp_'+name.replaceAll('.','_'))
      const bytes=Uint8Array.from(atob(source.textContent),c=>c.charCodeAt(0))
      const type=name.endsWith('.wasm')?'application/wasm':name.endsWith('.js')?'text/javascript':'application/octet-stream'
      const url=URL.createObjectURL(new Blob([bytes],{type}))
      urls.set(name,url)
      return url
    }
    await new Promise((resolve,reject)=>{
      const el=document.createElement('script')
      el.src=asset('pose.js')
      el.onload=resolve
      el.onerror=reject
      document.head.appendChild(el)
    })
    const detector=new Pose({locateFile:asset}),results=[]
    detector.setOptions({modelComplexity:0,smoothLandmarks:false,enableSegmentation:false,
      minDetectionConfidence:.55,minTrackingConfidence:.55,selfieMode:false})
    detector.onResults(({poseLandmarks,poseWorldLandmarks})=>results.push({poseLandmarks,poseWorldLandmarks}))
    await detector.initialize()
    const scene=new T.Scene()
    scene.background=new T.Color(0xdbd2ca)
    scene.add(avatar.group)
    const light=new T.DirectionalLight(0xfff5ec,3)
    light.position.copy(avatar.G).addScaledVector(avatar.F,4).add(new T.Vector3(-1,4,1))
    light.target.position.copy(avatar.G)
    scene.add(light,light.target,new T.HemisphereLight(0xffffff,0x80786d,2))
    const lens=new T.PerspectiveCamera(43,4/3,.01,15)
    lens.position.copy(avatar.G).addScaledVector(avatar.F,2.75).add(new T.Vector3(0,1.08,0))
    lens.lookAt(avatar.G.clone().add(new T.Vector3(0,.93,0)))
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    renderer.setSize(640,480)
    for(let i=0;i<44;i++){
      const angle=i<14?0:i<30?-(i-14)*.105:i<33?-1.68:-1.68+(i-33)*.27
      avatar.pose(angle);g.plus.follow()
      renderer.render(scene,lens)
      await detector.send({image:renderer.domElement})
    }
    renderer.dispose()
    await detector.close()
    urls.forEach(url=>URL.revokeObjectURL(url))
    return results
  })
  const swing=new GolfSwing(),shots=[],states=new Set()
  swing.arm(true)
  swing.onSwing=shot=>shots.push(shot)
  samples.forEach((frame,i)=>{swing.update(frame,i/25);states.add(swing.state)})
  console.log('gf MediaPipe Pose',samples.filter(s=>s.poseLandmarks).length,'de',samples.length,'cuadros',Array.from(states),shots)
  assert.ok(states.has('ready')&&states.has('back')&&states.has('swing'))
  assert.equal(shots.length,1)
  assert.ok(shots[0].power>0&&shots[0].power<=1.08)
}finally{await browser.close()}
