import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'

import * as T from 'three'
import {ringside} from '../src/ringside.js'
import {house,Shutters} from '../src/vision/platea.mjs'

// Construct a full ring without a renderer, assets, storage or devices.
globalThis.RING_SKIN={}
const scene=new T.Scene(),stand=ringside(scene)
const opts=i=>({mode:'campaign',rival:i,seed:953,grada:{wins:i,cleared:i}})
const match=i=>({opts:opts(i),frame:300,state:'fight',duel:{last:null,homeHit:null}})
const byName=name=>scene.children.find(o=>o.name.startsWith(name))
const platea=byName('Platea'),gallery=byName('Galer'),seats=byName('Butacas')
const press=byName('Prensa'),cones=byName('Haces'),dust=byName('Part')
{
  const g=platea.geometry,{portrait,seat,traits}=g.attributes
  assert.ok(g.isInstancedBufferGeometry&&portrait.isInstancedBufferAttribute)
  const count=new Uint16Array(16),previous=new T.Vector3(),current=new T.Vector3()
  let nearest=Infinity,cameras=0
  for(let j=0;j<seat.count;j++){
    current.fromBufferAttribute(seat,j)
    count[portrait.getX(j)]++
    cameras+=Number(traits.getW(j)>1)
    for(let i=0;i<j;i++)if(portrait.getX(i)===portrait.getX(j)){
      previous.fromBufferAttribute(seat,i)
      nearest=Math.min(nearest,current.distanceTo(previous))
    }
  }
  assert.equal(cameras,7)
  assert.ok(Math.min(...count)>=10&&Math.max(...count)<=12)
  assert.ok(nearest>=2)
  console.log('Reparto',count.length,'retratos · separación',nearest.toFixed(3),'m')
}
const objects=Array.from({length:4},(_,i)=>{
  const o=new T.Mesh(new T.PlaneGeometry(1.816,.707),new T.MeshBasicMaterial())
  o.position.set((i<2?-1:1)*(i%2?7:3),3.4,i%2?-7:-4)
  return o
})
const arena={root:new T.Group(),emitters:objects,canvasMat:new T.MeshStandardMaterial(),
  standBacks:[new T.MeshBasicMaterial()],mist:objects.map(o=>o.clone()),beams:[{},{},{},{}],dust:{}}
const w={arena,scene,quality:2,arenaId:0,camera:new T.PerspectiveCamera(95,16/9,.04,90),renderer:{domElement:{height:720}}}
const lights=Array.from({length:3},()=>[new T.DirectionalLight(0xffffff,1)])
const flash=new T.Sprite()
const draw=(f,reduced=false,enabled=true)=>{
  stand(w,f,reduced,enabled?[flash]:null,lights,true)
  stand.project(w.camera)
}
function stage(z){
  w.camera.position.set(0,1.8,z);w.camera.lookAt(0,1.8,0)
  w.camera.fov=z>10?95:58
  w.camera.updateProjectionMatrix()
}
stage(45)
let total=0
const visitors=[]
for(let i=0;i<18;i++){
  const f=match(i),room=house(f.opts)
  assert.deepEqual(room,house({mode:'campaign',rival:i}),'legacy tape '+i)
  w.arenaId=Math.floor(i/6)
  draw(f)
  const crowd=platea.geometry.instanceCount+(gallery.visible?gallery.geometry.instanceCount:0)
  assert.ok(crowd>total,'attendance at '+i);total=crowd;visitors.push(crowd)
  assert.equal(press.count,room.press)
  assert.equal(seats.count+platea.geometry.instanceCount,platea.geometry.attributes.seat.count)
  assert.equal(cones.geometry.instanceCount,4)
  assert.equal(dust.geometry.drawRange.count,384)
  assert.ok(cones.visible&&dust.visible&&!flash.visible)
  assert.equal(room.pairs,i>=9)
}
const booking=opts(1)
assert.ok(house({...booking,grada:{wins:7,cleared:1}}).fill>house(booking).fill)
assert.ok(Number.isFinite(house({grada:{wins:null,cleared:NaN}}).fill))
assert.equal(house({mode:'practice'}).press,0)
assert.equal(house({mode:'tutorial'}).press,0)
assert.equal(seats.count,0)
const f=match(17)
const sellOut=platea.geometry.attributes.seat.array.slice()
stage(1.9)
draw(f)
assert.ok(platea.geometry.instanceCount>0&&platea.geometry.instanceCount<total)
stage(45)
draw(f)
assert.deepEqual(platea.geometry.attributes.seat.array,sellOut)
stage(1.9)
f.duel.last={frame:297,force:1.1,contact:'clean'}
draw(f)
assert.ok(flash.visible&&flash.material.opacity>0)
const q=flash.position.clone().project(w.camera)
assert.ok(Math.abs(q.x)<1&&Math.abs(q.y)<1)
draw(f,true)
assert.ok(!flash.visible&&!dust.visible)
draw(f,false,false)
assert.ok(!flash.visible)
f.replayShot=true
draw(f)
assert.ok(!flash.visible&&!dust.visible&&!cones.visible)
assert.equal(arena.canvasMat.userData.crossLight.value,0)
assert.equal(lights[0][0].intensity,1)
f.replayShot=false
w.quality=1
draw(f)
assert.equal(cones.geometry.instanceCount,2)
assert.equal(dust.geometry.drawRange.count,192)
w.quality=0
draw(f)
assert.ok(!flash.visible&&scene.children.every(o=>!o.visible))
w.quality=2;w.inGym=true
draw(f)
assert.ok(!flash.visible&&scene.children.every(o=>!o.visible))
draw(null)
assert.equal(arena.canvasMat.userData.crossLight.value,0)
for(const kind of ['guard','parry','clash','glance']){
  f.duel.last.contact=kind
  assert.equal(new Shutters().tick(f,house(f.opts)),0)
}
const clock=new Shutters(),room=house(f.opts)
let fires=0
for(let tick=0;tick<900;tick++){
  f.frame=tick
  if(tick%10===0)f.duel.last={frame:tick,contact:'clean',force:1.1}
  if(clock.tick(f,room)===1)fires++
}
assert.ok(fires>1&&fires<=8)
console.log('18 fechas',visitors.join(' '),'· ráfagas limitadas',fires)

// Capture the real vertex shader on the GPU just before whole-body
// lean and head turns. The two hands share those rigid transforms.
// Signed distances across the plane of symmetry are in millimetres.
async function validatePalms(page){
  const full=new T.Scene()
  ringside(full)
  const layer=full.children.find(o=>o.name.startsWith('Platea'))
  const {attributes:attrs}=layer.geometry
  const points=[],crowd=[]
  for(let i=0;i<attrs.part.count;i++)if([10,11].includes(attrs.part.getX(i))){
   points.push(...attrs.position.array.slice(3*i,3*i+3),attrs.part.getX(i),attrs.part.getY(i))
  }
  for(let i=0;i<attrs.seat.count;i++)if(attrs.traits.getW(i)>.64&&attrs.traits.getW(i)<1){
   crowd.push(0,attrs.seat.getY(i),0,attrs.seat.getW(i),...attrs.traits.array.slice(4*i,4*i+4))
  }
  const vertex=layer.material.vertexShader
  const contact=await page.evaluate(({vertex,points,crowd})=>{
    const gl=document.createElement('canvas').getContext('webgl2')
    const compile=(type,src)=>{
      const s=gl.createShader(type)
      gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+src)
      gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
      return s
    }
    const p=gl.createProgram()
    const header='in vec3 position,normal;uniform mat4 modelMatrix,modelViewMatrix,projectionMatrix;uniform vec3 cameraPosition;out float handX;\n'
    const body=vertex.replaceAll('attribute ','in ').replaceAll('varying ','out ').replace('  if(id!=7.&&id!=12.)','  handX=p.x*part.y;\n  if(id!=7.&&id!=12.)')
    gl.attachShader(p,compile(gl.VERTEX_SHADER,header+body))
    gl.attachShader(p,compile(gl.FRAGMENT_SHADER,'out vec4 color;void main(){color=vec4(1.);}'))
    gl.transformFeedbackVaryings(p,['handX'],gl.INTERLEAVED_ATTRIBS)
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
    gl.useProgram(p)
    for(const id of ['modelMatrix','modelViewMatrix','projectionMatrix'])gl.uniformMatrix4fv(gl.getUniformLocation(p,id),false,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])
    for(const [name,data,width,offset,n,step] of [['position',points,5,0,3,0],['part',points,5,3,2,0],['traits',crowd,8,4,4,1],['seat',crowd,8,0,4,1]]){
      const slot=gl.getAttribLocation(p,name)
      if(slot<0)throw Error('attribute '+name)
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW)
      gl.enableVertexAttribArray(slot)
      gl.vertexAttribPointer(slot,n,gl.FLOAT,false,width*4,offset*4)
      gl.vertexAttribDivisor(slot,step)
    }
    const scalar=(k,v)=>gl.uniform1f(gl.getUniformLocation(p,k),v)
    scalar('paired',1);scalar('energy',1.12)
    const n=crowd.length/8,size=points.length/5
    const out=new Float32Array(n*size)
    const tf=gl.createTransformFeedback()
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,tf)
    const buffer=gl.createBuffer()
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,buffer)
    gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,out.byteLength,gl.STREAM_READ)
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,buffer)
    gl.enable(gl.RASTERIZER_DISCARD)
    const sample=age=>{
      scalar('reaction',age);scalar('clock',3.06+age)
      gl.beginTransformFeedback(gl.POINTS)
      gl.drawArraysInstanced(gl.POINTS,0,size,n)
      gl.endTransformFeedback()
      gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,out)
      const gap=[]
      for(let i=0;i<n;i++){
        let l=1,r=1
        for(let j=0;j<size;j++)if(points[j*5+4]<0)l=Math.min(l,out[i*size+j]);else r=Math.min(r,out[i*size+j])
        gap.push((l+r)*1000)
      }
      return gap
    }
    const series=Array.from({length:42},(_,i)=>sample(.19+i*.01))
    const ranges=Array.from({length:n},(_,j)=>series.map(x=>x[j]))
    const minima=ranges.map(row=>Math.min(...row)),maxima=ranges.map(row=>Math.max(...row))
    const one=ranges.map(row=>.19+.01*row.slice(0,18).indexOf(Math.min(...row.slice(0,18))))
    const two=ranges.map(row=>.19+.01*(18+row.slice(18).indexOf(Math.min(...row.slice(18)))))
    scalar('paired',0)
    let minimum=Infinity
    for(let i=0;i<351;i++)minimum=Math.min(minimum,...sample(i*.033))
    return {n,size,minimum,over:minima.filter(x=>x<-.5).length,min:Math.min(...minima),max:Math.max(...minima),opened:Math.min(...maxima),one:[Math.min(...one),Math.max(...one)],two:[Math.min(...two),Math.max(...two)],error:gl.getError()}
  },{vertex,points,crowd})
  assert.equal(contact.error,0)
  assert.equal(contact.over,0)
  assert.ok(contact.n>=60&&contact.size>=90)
  assert.ok(contact.min>=-.1&&contact.max<1.5&&contact.opened>160)
  assert.ok(contact.minimum>=-.1)
  assert.ok(contact.one[0]>.23&&contact.one[1]<.28&&contact.two[0]>.47&&contact.two[1]<.53)
  console.log('Palmas',contact.n,contact.min.toFixed(2),contact.max.toFixed(2),'mm')
}

// Use the game's actual transient mixer with no music scheduler or device output.
const fx=buildSync({entryPoints:['src/puerto/sound.js'],format:'iife',globalName:'JuegosTV',bundle:true,write:false}).outputFiles[0].text
const code=readFileSync('src/base/pu.js','utf8')
const graph=code.slice(code.indexOf('  var jo = (i)'),code.indexOf('  var Y = hd()'))
assert.match(graph,/club = new JuegosTV\.BoxingAudio/)
const data=readFileSync('src/props/pulso-fx.mp3').toString('base64')
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
try{
 const p=await browser.newPage({offline:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await validatePalms(p)
 await p.addScriptTag({content:fx+';const PULSO_FX='+JSON.stringify(data)+',Y={harbor:false};'+graph+';window.Mixer=qc;'})

 const checks=[
   ['rookie',0,{}],['mid',9,{}],['final',17,{}],
   ['firstCheer',0,{react:true}],['lastCheer',17,{react:true}],
   ['earlierWins',1,{wins:16}],['sameChapter',1,{}],
   ['mute',17,{react:true,mute:true}],['fxOff',17,{react:true,fxOff:true}],
   ['shutter',17,{snap:true}],['reverse',17,{snap:true,opposite:true}],
   ['noFlash',17,{snap:true,off:true}],['warning',17,{snap:true,cue:true}],
   ['pause',17,{snap:true,pause:true}],['practice',17,{snap:true,practice:true}],
   ['rapid',17,{react:true,rapid:true}]
 ]
 for(const rate of [44100,48000]){
   const row=await p.evaluate(async({checks,rate})=>{
     const result={}
     for(const [name,i,test] of checks){
       let seed=8712
       Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
       const ac=new OfflineAudioContext(2,Math.round(rate*1.53),rate)
       const m=new Mixer(ac),club=m.club
       clearInterval(m.pollId)
       await club.ready
       if(!club.bank?.stands)throw Error('Missing stands')
       m.mix(test.mute?0:.85,0,test.fxOff?0:.89)
       const opts={mode:test.practice?'practice':'campaign',rival:i,seed:311,
         grada:{cleared:i,wins:test.wins??i}}
       club.audience(opts,!test.off)
       m.scene('fight',.3)
       if(test.snap)for(const g of [...club.levels,m.bed]){
         g.gain.cancelScheduledValues(0)
         g.gain.value=0
       }
       const clock=ac.suspend(.265),out=ac.startRendering()
       await clock
       const start=Math.round(ac.currentTime*rate)
       if(test.pause)m.scene('pause',0)
       if(test.cue)m.lastCue=ac.currentTime
       if(test.react){
         club.cheer(ac.currentTime,.98)
         if(test.rapid)for(let j=0;j<12;j++)club.cheer(ac.currentTime+j*.031,.96)
       }
       if(test.snap){
         const frame=test.opposite?304:303
         const last={contact:'clean',force:1.05,frame:frame-3}
         const f={opts,frame,state:'fight',duel:{last,steps:[{lift:0},{lift:0}]}}
         for(let j=0;j<5;j++){club.motion(f);f.frame++}
       }
       const count=club.active.size,side=club.press.side
       await ac.resume()
       const buffer=await out,l=buffer.getChannelData(0),r=buffer.getChannelData(1)
       let left=0,right=0,peak=0
       for(let j=start;j<l.length;j++){
         left+=l[j]*l[j]
         right+=r[j]*r[j]
         peak=Math.max(peak,Math.abs(l[j]),Math.abs(r[j]))
       }
       result[name]={rms:Math.sqrt((left+right)/(2*(l.length-start))),peak,count,side,left,right}
     }
     return result
   },{checks,rate})
   for(const [id,r] of Object.entries(row))assert.ok(r.peak<.65&&Number.isFinite(r.rms),id)
   assert.ok(row.mid.rms>1.25*row.rookie.rms&&row.final.rms>1.18*row.mid.rms)
   assert.ok(row.lastCheer.rms>2*row.firstCheer.rms)
   assert.ok(row.earlierWins.rms>row.sameChapter.rms)
   assert.equal(row.rapid.count,row.lastCheer.count)
   for(const id of ['mute','fxOff','noFlash','warning','pause','practice'])assert.ok(row[id].peak<1e-5,id)
   for(const id of ['shutter','reverse']){
     const r=row[id]
     assert.equal(r.count,2)
     assert.ok(r.peak>.012&&r.peak<.11)
     assert.ok((r.right-r.left)*r.side>0)
   }
   assert.notEqual(row.shutter.side,row.reverse.side)
   console.log(rate,'Hz',checks.length,'renders · RMS',...['rookie','mid','final','lastCheer'].map(id=>row[id].rms.toFixed(5)))
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
