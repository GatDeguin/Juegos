// Optional browser regression. Run node tools/test-pulso-repeticion-malla.mjs
// against the built page. No camera, persistent browser context or screenshots.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {contactMs,freezeAt,insertMs,replayAge} from '../src/vision/impact-replay.mjs'
import {ringWorld} from '../src/vision/ring.mjs'
import {gestures,bodyGestures} from './pulso-rsi/poses-caida.mjs'

// Pairs straddling the old support-direction flips in the slow insert (ms).
const flips={
  2:[[1488.519,1488.522],[1502.776,1502.779],[1508.274,1508.278]],
  5:[[734.408,734.411]],
  10:[[891.894,891.897]]
}
function cuts(id,release){
  let lo=0,hi=insertMs
  for(let i=0;i<40;i++){
    const mid=(lo+hi)/2
    if(replayAge(mid)<release)lo=mid
    else hi=mid
  }
  return [[contactMs-.001,contactMs],...(flips[id]||[]),[hi-.001,hi+.001]]
}
const deep=process.argv.includes('--wide')
const motions=deep?gestures().concat(bodyGestures()):gestures()
const trials=motions.map(row=>({...row,cuts:cuts(row.id,3.49)}))
const southpaw=process.argv.includes('--zurda')
const keys=[1,2,4,8,513,514,516,520,1025,1026,1028,1032,4097,4098,8196,8200]
for(const rival of [0,4,17])for(const bits of keys){
  const id='K'+bits+'/'+rival
  trials.push({id,rival,bits,southpaw,side:bits&5?-1:1,low:!!(bits&12),technique:bits&~15,seed:501,cuts:cuts(id,5.8)})
}

function measure({trials,contactMs,freezeAt,origin,unit}){
  const {story,world,fight,reel}=window.storyTest
  const rig=story.stage.fighters,hero=rig.vega
  const opponent=world.scene.children.find(o=>o.name.startsWith('Rival'))
  const skin=opponent.children.find(o=>o.isSkinnedMesh)
  const V=()=>world.camera.position.clone()
  const zero=V().fromArray(origin),scale=V().fromArray(unit).sub(zero)
  const toRing=v=>v.sub(zero).divide(scale)
  const distance=(a,b)=>1000*Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
  const points=(mesh,accept=()=>true)=>{
    const out=[],p=V(),{position,skinIndex}=mesh.geometry.attributes
    mesh.updateWorldMatrix(true,true)
    for(let j=0;j<position.count;j++){
      if(!accept(skinIndex?.getX(j)))continue
      mesh.getVertexPosition(j,p).applyMatrix4(mesh.matrixWorld)
      out.push(toRing(p).clone())
    }
    if(!out.length)throw Error('Malla sin vértices de prueba')
    return out
  }
  // The convex supports only choose the projection plane. Use the current
  // anatomy to initialise the search, since the struck surface can move well
  // past the initial point while the scripted glove follows it.
  function normalTo(patch,pad){
    const mean=ps=>ps.reduce((v,p)=>v.add(p),V().setScalar(0)).divideScalar(ps.length)
    const axis=mean(patch).sub(mean(pad)).normalize()
    const normal=V(),bestAxis=axis.clone()
    let best=-Infinity
    for(const r of [.28,.10,.04,.012,.004]){
      const x=V().crossVectors(axis,Math.abs(axis.y)<.85?V().set(0,1,0):V().set(1,0,0)).normalize()
      const y=V().crossVectors(axis,x)
      for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
        normal.copy(axis).addScaledVector(x,i*r).addScaledVector(y,j*r).normalize()
        let front=-Infinity,back=Infinity
        for(const p of pad)front=Math.max(front,p.dot(normal))
        for(const p of patch)back=Math.min(back,p.dot(normal))
        if(back-front>best){best=back-front;bestAxis.copy(normal)}
      }
      axis.copy(bestAxis)
    }
    return axis
  }
  // Project the deformed, indexed triangles onto a shared 1.7 mm grid. The
  // first skin and last leather depths on the same ray preserve concavities.
  const size=193,mid=(size-1)/2,step=.0017
  const front=new Float64Array(size*size),back=new Float64Array(size*size)
  function depth(mesh,vertices,offset,x,y,n,center,buffer,accept){
    const {index,attributes:{position}}=mesh.geometry
    const q=V()
    const projected=Array.from({length:position.count},(_,i)=>{
      const p=vertices[offset+i]
      if(accept&&!accept(p,i))return null
      q.subVectors(p,center)
      return [mid+x.dot(q)/step,mid+y.dot(q)/step,n.dot(q)]
    })
    const ids=index?.array
    for(let k=0;k<(ids?.length??position.count);k+=3){
      const a=projected[ids?ids[k]:k],b=projected[ids?ids[k+1]:k+1],c=projected[ids?ids[k+2]:k+2]
      if(!a||!b||!c)continue
      const x0=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0])))
      const x1=Math.min(size-1,Math.floor(Math.max(a[0],b[0],c[0])))
      const y0=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1])))
      const y1=Math.min(size-1,Math.floor(Math.max(a[1],b[1],c[1])))
      const bx=b[0]-a[0],by=b[1]-a[1],cx=c[0]-a[0],cy=c[1]-a[1]
      const den=bx*cy-cx*by
      if(Math.abs(den)<1e-10)continue
      for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
        const u=((i-a[0])*cy-(j-a[1])*cx)/den
        const v=((j-a[1])*bx-(i-a[0])*by)/den
        if(u<0||v<0||u+v>1)continue
        const z=a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]),slot=j*size+i
        buffer[slot]=buffer===front?Math.max(buffer[slot],z):Math.min(buffer[slot],z)
      }
    }
  }
  function gap(hit,parts,{fist,pad}){
    const center=V().fromArray(fist),vertices=points(skin)
    const accept=(p,i)=>{
      const bone=skin.geometry.attributes.skinIndex.getX(i)
      return (hit.high?bone===5:bone<5)&&p.distanceToSquared(center)<.26**2
    }
    const patch=vertices.filter(accept)
    if(!patch.length)throw Error('Sin piel cerca del impacto')
    const n=normalTo(patch,pad)
    const x=V().crossVectors(n,Math.abs(n.y)<.85?V().set(0,1,0):V().set(1,0,0)).normalize()
    const y=V().crossVectors(n,x)
    front.fill(-Infinity);back.fill(Infinity)
    let offset=0
    for(const part of parts){
      depth(part,pad,offset,x,y,n,center,front)
      offset+=part.geometry.attributes.position.count
    }
    depth(skin,vertices,0,x,y,n,center,back,accept)
    let min=Infinity
    for(let i=0;i<back.length;i++)min=Math.min(min,back[i]-front[i])
    return 1000*min
  }
  // A clean hit must also clear the other boxer's gloves on entry
  // and withdrawal. A common separating plane is sufficient here.
  function guardGap(pad){
    const center=ps=>ps.reduce((v,p)=>v.add(p),V().setScalar(0)).divideScalar(ps.length)
    const origin=center(pad)
    let min=Infinity
    for(const other of rig.awayGloves){
      const rival=['Cuero','Pulgar'].flatMap(name=>points(other.getObjectByName(name)))
      const axis=center(rival).sub(origin)
      if(axis.lengthSq()>.34**2)continue
      axis.normalize()
      const clearance=n=>{
        let a=-Infinity,b=Infinity
        for(const v of pad)a=Math.max(a,v.dot(n))
        for(const v of rival)b=Math.min(b,v.dot(n))
        return b-a
      }
      const first=clearance(axis)
      min=Math.min(min,first>0?first:clearance(normalTo(rival,pad)))
    }
    return 1000*min
  }
  function trial({id,side,low,rival,delay,seed,technique,frames,cuts,bits,southpaw}){
    const f=new fight.constructor(bits?{...fight.opts,rival,seed,southpaw,mode:'arcade',cuerpo:1,contacto:1,
      duel:1,arm3d:1}:{rival,seed,mode:'arcade',rounds:2,seconds:60,difficulty:1,
      arm3d:1,impulse:1,respuesta:1,contacto:1,cuerpo:1,esquina:1,distancia:1,duel:1,cuentaPropia:1,amarre:1})
    const r=new reel.constructor()
    world.select(rival)
    if(bits){
      f.resume();f.enemy.hp=1;f.open=33
      for(let j=0;j<47;j++){
        r.remember(f);f.step(j===9?bits:0)
        if(f.state==='count'&&f.enemy.t>=11)break
      }
    }else{
      const advance=frame=>{r.remember(f);f.step(0,frame)}
      f.enemy.hp=1
      for(let i=0;i<90+delay;i++)advance(frames[0])
      // Reuse the same sample object for the two intervening 60 Hz fight ticks.
      outer:for(const frame of frames)for(let tick=0;tick<2;tick++){
        advance(frame)
        if(f.down==='enemy'){
          for(let n=0;n<11&&f.state==='count'&&f.enemy.t<11;n++)advance(frame)
          break outer
        }
      }
    }
    const hit=f.duel.last
    if(f.enemy.t!==11||!r.begin(f)||r.view.replayShot.tracked!==!!frames||
      hit.side!==side||hit.high!==(!low)||hit.technique!==technique)
      throw Error('No se reprodujo el derribo esperado en el caso '+id)
    // Vega faces the other way. The posing code assigns the tracked left
    // hand to glove 3 and forearm 12, the right to glove 2 and forearm 8.
    const hand=side<0?0:1,glove=hero.contacts[3-hand]
    const parts=['Cuero','Pulgar'].map(name=>glove.getObjectByName(name))
    const forearm=hand?8:12
    function sample(ms,atContact=false){
      const view=r.seek(ms)
      // Evaluate the actual Three rig without sending every subframe to the GPU.
      rig(world,view,false,0,false)
      const {elbow,fist}=view.duel.view.arms[hand]
      const pad=parts.flatMap(m=>points(m))
      const arm=points(hero.body,b=>b===forearm||b===forearm-1)
      // Unlike the raw position attribute, getVertexPosition also includes
      // the brow / jaw morphs and the motion of the head and chest bones.
      const tissue=atContact?points(skin,b=>hit.high?b===5:b<5):null
      return {elbow,fist,pad,arm,tissue,age:view.replayShot.age}
    }
    const approach=[350,450,500].map(ms=>gap(hit,parts,sample(ms)))
    const jumps=[],gaps=[],times=bits?[1250,1810,freezeAt]:[1250,freezeAt]
    for(const [a,b] of cuts){
      while(times.length&&a>times[0])gaps.push(gap(hit,parts,sample(times.shift())))
      const atContact=b===contactMs,prev=sample(a,atContact)
      if(atContact)approach.push(gap(hit,parts,prev))
      const next=sample(b,atContact)
      let skinJump=0
      if(atContact){
        if(!(prev.age<0&&next.age===0))throw Error('El contacto no coincide con la página')
        gaps.push(gap(hit,parts,next))
        const center=V().fromArray(next.fist)
        let count=0
        for(let i=0;i<next.tissue.length;i++){
          if(next.tissue[i].distanceToSquared(center)>.125**2)continue
          count++
          skinJump=Math.max(skinJump,1000*prev.tissue[i].distanceTo(next.tissue[i]))
        }
        if(!count)throw Error('Sin vértices de piel bajo el guante en '+id)
      }
      const release=bits?5.8:3.49
      if(b===cuts.at(-1)[1]&&!(prev.age<release&&next.age>=release))
        throw Error('El desprendimiento no coincide con el reloj de la página')
      let mesh=0
      for(const key of ['arm','pad'])for(let j=0;j<prev[key].length;j++)
        mesh=Math.max(mesh,1000*prev[key][j].distanceTo(next[key][j]))
      jumps.push({ms:b,skinJump,mesh,elbow:distance(prev.elbow,next.elbow),fist:distance(prev.fist,next.fist)})
    }
    const clear=[155,250,contactMs,1250,2030,2120].map(ms=>guardGap(sample(ms).pad))
    r.finish()
    return {id,approach,gaps,jumps,clear}
  }
  return trials.map(trial)
}

const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    navigator.mediaDevices.getUserMedia=async()=>{throw Error('Sin cámara en la prueba de malla')}
  })
  await page.goto(new URL('../docs/Pulso.html#qa',import.meta.url).href)
  await page.waitForFunction(()=>window.storyTest)
  await page.evaluate(()=>storyTest.practice(0))
  await page.waitForFunction(()=>storyTest.fight?.state==='fight')
  const results=await page.evaluate(measure,{trials,contactMs,freezeAt,origin:ringWorld([0,0,0]),unit:ringWorld([1,1,1])})
  assert.deepEqual(errors,[])
  assert.equal(results.length,deep?128:64)
  const gaps=[],jumps=[],skinJumps=[],failures=[]
  for(const result of results){
    const {id}=result
    for(const [i,mm] of result.approach.entries()){
      const ms=[350,450,500,contactMs-.001][i]
      if(!Number.isFinite(mm)||mm< -4||i&&mm>=result.approach[i-1])
        failures.push(id+' a '+ms+' ms, aproximación '+mm.toFixed(3)+' mm')
    }
    for(const [i,mm] of result.clear.entries()){
      if(!(mm>=0))failures.push(id+' a '+[155,250,contactMs,1250,2030,2120][i]+' ms, cruce de guantes '+mm.toFixed(2)+' mm')
    }
    const at=typeof id==='number'?[contactMs,1250,freezeAt]:[contactMs,1250,1810,freezeAt]
    assert.equal(result.gaps.length,at.length)
    for(const [i,mm] of result.gaps.entries()){
      if(!(mm>=-4&&mm<=1))failures.push(id+' a '+at[i]+' ms, separación '+mm.toFixed(3)+' mm')
      gaps.push(mm)
    }
    for(const {ms,mesh,elbow,fist,skinJump} of result.jumps){
      const mm=Math.max(mesh,elbow,fist)
      if(!(mm<.05))failures.push(id+' a '+ms+' ms, salto de '+mm.toFixed(3)+' mm')
      jumps.push(mm)
      if(ms===contactMs){
        skinJumps.push(skinJump)
        if(!(skinJump<.05))failures.push(id+' al apoyar, salto de piel de '+skinJump.toFixed(3)+' mm')
      }
    }
  }
  console.log((southpaw?'Teclado zurda':'Teclado diestra')+' y gestos, '+results.length+' derribos, '+gaps.length+' contactos de '+Math.min(...gaps).toFixed(2)+' a '+
    Math.max(...gaps).toFixed(2)+' mm, '+jumps.length+' pares con salto máximo de '+
    Math.max(...jumps).toFixed(4)+' mm en el brazo y '+Math.max(...skinJumps).toFixed(4)+' mm en la piel')
  assert.equal(failures.length,0,failures.join('\n'))
}finally{await browser.close()}
