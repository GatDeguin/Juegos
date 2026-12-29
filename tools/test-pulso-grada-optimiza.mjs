// Deterministic parameter search, independent of frame rate and device.
// No images, audio or snapshots written. Run with --optimize to fit the
// same budgets against the denser reference integrals again.
import assert from 'node:assert/strict'
import * as T from 'three'
import {ringside,mistCurve,prepareBout} from '../src/ringside.js'
import {spillBanks,seatExposure,exposure,temperature,wavelengths,dilutionCurve,chordSample,moteCurve,practicals} from '../src/puerto/luz-grada.js'
globalThis.RING_SKIN={}
const scene=new T.Scene()
ringside(scene)
const seats=scene.children.find(o=>o.name.startsWith('Platea')).geometry.attributes.seat.array

// Precompilation uses the same context and does not mutate or reparent
// anything. An immediate bout must not wait for the idle callback.
{
  const root=new T.Group(),rival=new T.Group(),body=new T.Mesh()
  const canvasMat=new T.MeshStandardMaterial(),canvas=new T.Mesh(new T.PlaneGeometry(),canvasMat)
  root.add(canvas,rival);rival.add(body)
  const w={arena:{root,canvasMat},renderer:{},previewHero:true,scene,camera:new T.PerspectiveCamera(),quality:2}
  const rays={receive(mat,gloss,ground){assert.notEqual(mat,canvasMat);assert.ok(!gloss&&ground)}}
  assert.equal(prepareBout(w,rival,rays),null)
  const before=globalThis.requestIdleCallback
  let run,complete,trials=0,released=0
  globalThis.requestIdleCallback=f=>{run=f}
  w.renderer={
    getContext:()=>({isContextLost:()=>false}),
    extensions:{has:k=>k==='KHR_parallel_shader_compile'},
    compileAsync(batch,camera,target){
      assert.equal(camera,w.camera);assert.equal(target,scene)
      const list=[]
      batch.traverse(o=>{if(o.isMesh)list.push(o)})
      assert.equal(list[0],body)
      assert.equal(list[1].geometry,canvas.geometry)
      assert.ok(list[1].material.userData.crossLight)
      list[1].material.addEventListener('dispose',()=>released++)
      trials++
      return new Promise(resolve=>{complete=resolve})
    }
  }
  try{
    const skip=prepareBout(w,rival,rays)
    skip();run()
    assert.equal(trials,0)
    const release=prepareBout(w,rival,rays)
    run();release()
    assert.equal(trials,1)
    assert.equal(released,0)
    complete()
    await new Promise(r=>setImmediate(r))
    assert.equal(released,1)
    assert.equal(canvasMat.userData.crossLight,undefined)
    assert.equal(body.parent,rival);assert.equal(rival.parent,root)
  }finally{
    if(before)globalThis.requestIdleCallback=before
    else delete globalThis.requestIdleCallback
  }
}
const samples=[]
const evaluate=(name,start,bounds,loss,production)=>{
  const initial=loss(start,false),validation=loss(start,true)
  if(process.argv.includes('--optimize')){
    let seed=6754321
    const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
    let best=start,value=initial,accepted=0,radius=.37
    const tested=new Set()
    for(let n=0;n<100;n++){
      const k=n%best.length
      const trial=best.map((v,i)=>{
        const [lo,hi]=bounds[i]
        let x=v+(hi-lo)*(2*rand()-1)*radius*(k===i?1:n%4===3?.36:0)
        if(x<lo)x=lo+(lo-x)
        if(x>hi)x=hi-(x-hi)
        return x
      })
      tested.add(JSON.stringify(trial))
      const candidate=loss(trial,false)
      assert.ok(Number.isFinite(candidate))
      if(candidate<value){value=candidate;best=trial;accepted++;radius=Math.min(.43,radius*1.12)}
      else radius=Math.max(.00003,radius*.894)
    }
    assert.equal(tested.size,100)
    const check=loss(best,true)
    assert.ok(check<validation,name+' failed to generalize')
    console.log({name,rounds:tested.size,accepted,best:best.map(x=>+x.toFixed(6)),initial,value,validation,check})
  }
  if(production){
    const check=loss(production,true)
    assert.ok(check<validation,name+' regressed on the holdout')
    samples.push([name,validation,check])
  }
}

// Sample the overhead rectangle and the real tilted 24-cup arrays.
// Resolve diffuse irradiance for a cheek, a brow and a turned head.
// Fit one incident direction and one irradiance value per instance.
const cases=[]
for(let venue=0;venue<3;venue++){
  const emitters=[0,1,2,3].map(i=>{
    const q=new T.Object3D(),side=i<2?-1:1,far=i%2
    q.position.set(side*(far?7.36:[2.92,3.39,3.55][venue]),far?3.75:[3.18,3.01,3.02][venue],far?-7.3:-4.12)
    q.rotation.set(.235,-side*.33,side*[.13,1.24,-.16][venue])
    q.scale.setScalar([1,.7,.77][venue])
    q.userData.radiance={w:1-(2-venue)*(far?.16:.055)}
    q.updateMatrix()
    return q
  })
  const banks=spillBanks({emitters}),grid=[]
  for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++)grid.push({x:i*.52,y:4.1,z:.25+j*.52,power:26/81})
  emitters.forEach((panel,i)=>{
    const {n,power}=banks[1+i]
    for(let row=-1;row<=1;row++)for(let col=0;col<8;col++){
      const {x,y,z}=new T.Vector3((col-3.5)*.22,row*.22,0).applyMatrix4(panel.matrix)
      grid.push({x,y,z,n,power:power/24})
    }
  })
  for(let i=0;i<seats.length;i+=4){
    const yaw=seats[i+3]
    const rays=[[-.38,.23,.63],[0,.04,.55],[.4,-.08,.48]].map(([turn,pitch,height])=>{
      const nx=-Math.sin(yaw+turn)*Math.cos(pitch),ny=Math.sin(pitch),nz=Math.cos(yaw+turn)*Math.cos(pitch)
      let expectation=0
      for(const {x,y,z,n,power} of grid){
        const a=x-seats[i],b=y-seats[i+1]-height,c=z-seats[i+2]
        const inv=1/Math.hypot(a,b,c)
        const spread=n?.25+.75*Math.max(0,-(a*n.x+b*n.y+c*n.z)*inv):1
        expectation+=power*spread*Math.max(0,nx*a+ny*b+nz*c)*inv**3
      }
      return {nx,ny,nz,expectation}
    })
    cases.push({i,banks,rays,test:venue===1})
  }
}
const field=new Float32Array(seats.length)
function irradiance(settings,test){
  let e=0,n=0
  for(const c of cases)if(c.test===test){
    const {i,banks,rays}=c
    seatExposure(field,i,seats,banks,settings)
    for(const {nx,ny,nz,expectation} of rays){
      const sample=field[i+3]*Math.max(0,nx*field[i]+ny*field[i+1]+nz*field[i+2])
      e+=(sample-expectation)**2;n++
    }
  }
  return Math.sqrt(e/n)
}
evaluate('platea',[1,2,.54],[[.7,1.3],[0,8],[.3,.76]],irradiance,exposure)

// Integrate three broad, overlapping virtual RGB filters. This is a
// daylight-balanced artistic approximation, not a display calibration.
function spectral(k,peak,width){
  let e=0
  for(let nm=380;nm<=770;nm+=2)e+=Math.exp(-.5*((nm-peak)/width)**2)/(nm**5*Math.expm1(14387769/(nm*k)))
  return e
}
const hues=[]
for(let k=4150;k<=9610;k+=70){
  const rgb=[[610,40],[550,36],[455,26]].map(([p,w])=>spectral(k,p,w)/spectral(6500,p,w))
  hues.push({k,ref:rgb.map(x=>x/Math.max(...rgb)),test:hues.length%4===1})
}
function chroma(settings,test){
  let e=0,n=0
  for(const q of hues)if(q.test===test){
    const got=temperature(q.k,settings).toArray()
    got.forEach((v,i)=>{e+=(v-q.ref[i])**2;n++})
  }
  return Math.sqrt(e/n)
}
evaluate('temperatura',[610,550,455],[[588,626],[532,568],[443,465]],chroma,wavelengths)

// The custom audience shader should attenuate like the seats next to
// it. Fit the low-degree transfer at the actual seated viewing distances.
const ranges=[]
for(const [x,y,z,test] of [[0,1.81,1.89,false],[-2.47,1.96,3.47,false],[-.96,2.04,2.56,true]]){
  const cam=new T.PerspectiveCamera(64,16/9,.1,60)
  cam.position.set(x,y,z)
  cam.lookAt(0,1.45,.28)
  cam.updateMatrixWorld()
  for(let i=0;i<seats.length;i+=4){
    const v=new T.Vector3().fromArray(seats,i).applyMatrix4(cam.matrixWorldInverse)
    const d=(.042*v.z)**2
    if(v.z<0)ranges.push({d,test,ref:-Math.expm1(-d)})
  }
}
function fog([a,b],test){
  let e=0,n=0
  for(const r of ranges)if(r.test===test){
    e+=(r.d/(1+r.d*(a+b*r.d))-r.ref)**2;n++
  }
  return Math.sqrt(e/n)
}
evaluate('niebla',[1,0],[[.41,1],[0,.18]],fog,mistCurve)

// Geometric dilution of the 24 sources along each beam. The axial
// origin is the virtual apex of the actual frustum, behind the panel.
const beams=[],falloff=[]
for(let arena=0;arena<3;arena++)for(let far=0;far<2;far++){
  const scale=[1,.7,.77][arena],a=.681*scale,b=far?1.67:1.96
  const length=far?Math.hypot(7.36-2.21,3.75-.091,7.24-1.7):
    Math.hypot([2.92,3.39,3.55][arena]-.54,[3.18,3.01,3.02][arena]-.091,4.06+1.28)
  const apex=length*a/(b-a),test=arena===1
  const grid=z=>{
    let sum=0
    for(let row=-1;row<=1;row++)for(let col=0;col<8;col++)
      sum+=1/((apex+z)**2+(.22*scale)**2*((col-3.5)**2+row**2))
    return sum
  }
  for(let i=1;i<=120;i++){
    const z=i*length/120
    falloff.push({z,u:z/apex,ref:grid(z)/grid(0),test})
  }
  beams.push({length,apex,a,b,test})
}
function dilution([a,b],test){
  let e=0,n=0
  for(const r of falloff)if(r.test===test){
    e+=(1/(1+r.u*(a+b*r.u))-r.ref)**2;n++
  }
  return Math.sqrt(e/n)
}
evaluate('caída',[1,1],[[.25,2.25],[.5,1.5]],dilution,dilutionCurve)

// Recover two samples on the visible chord from a 64-point integral.
// Chords include entry at an end cap and at the tapered sides.
const chords=[]
function density(ray,t){
  const z=ray.z+t*ray.dz,r=ray.a+z*ray.slope
  const q=T.MathUtils.smoothstep(z/ray.length,.68,1)
  const radial=Math.max(0,1-((ray.x+t*ray.dx)**2+(ray.y+t*ray.dy)**2)/(r*r))
  const u=z/ray.apex
  return (1-q)*radial**2/(1+u*(dilutionCurve[0]+u*dilutionCurve[1]))
}
for(const beam of beams)for(let i=0;i<160;i++){
  const {a,b,length}=beam,slope=(b-a)/length
  const z=(i*.619%1)*length
  const h=i%7===0?0:i%5===0?length:(i*.327%1)*length
  const x=a+slope*z,r=(a+slope*h)*(h===0||h===length?.41:1)
  const dx=r*Math.cos(i*1.754)-x,dy=r*Math.sin(i*1.754),dz=h-z
  const ray={...beam,x,y:0,z,slope,dx,dy,dz,len:Math.hypot(dx,dy,dz),ref:0}
  for(let j=0;j<64;j++)ray.ref+=density(ray,(j+.5)/64)/64
  chords.push(ray)
}
function volume([t],test){
  let n=0,e=0
  for(const q of chords)if(q.test===test){
    e+=((.5*(density(q,t)+density(q,1-t))-q.ref)*q.len)**2;n++
  }
  return Math.sqrt(e/n)
}
evaluate('volumen',[.29],[[.11,.42]],volume,[chordSample])

// Random points must occupy equal volumes, not equal lengths of the
// shaft. A uniform axial parameter clumps dust close to the reflector.
const motes=scene.children.find(o=>o.name.startsWith('Part')).geometry.attributes.position.array
function particles([a,b],test){
  let n=0,e=0
  for(const beam of beams)if(beam.test===test){
    const min=beam.a**3,extent=beam.b**3-min
    for(const sec of test?[1.3,18.9,52.5]:[0,5,15])for(let i=0;i<motes.length;i+=3){
      const t=(motes[i]+sec*(.038+.041*motes[i+2]))%1
      const s=t/(a+t*(1-a+b*(1-t)))
      const enclosed=((beam.a+(beam.b-beam.a)*s)**3-min)/extent
      e+=(enclosed-t)**2;n++
    }
  }
  return Math.sqrt(e/n)
}
evaluate('partículas',[1,0],[[.04,1],[0,.95]],particles,moteCurve)
console.log('Reference RMS (holdout, initial → production):',samples)

// --render needs the current local game bundle. Measure the 24 left
// reflector cups after the actual lens pass, ignoring HUD and gloves.
// Each trial changes that panel and its halo only, leaving light on the
// fighters and the strength of their reflections unchanged.
if(process.argv.includes('--render')||process.argv.includes('--platea')){
  const {chromium}=await import('playwright')
  const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']})
  try{
    const p=await browser.newPage({viewport:{width:1280,height:720},offline:true})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,420))})
    await p.addInitScript(()=>{
      localStorage.setItem('juegos.pu.historia',JSON.stringify({seen:{0:true,8:true,17:true}}))
      localStorage.setItem('pulso.boxing.v1',JSON.stringify({version:1,quality:2,flashes:false}))
    })
    await p.goto(new URL('../docs/Pulso.html#qa',import.meta.url).href)
    await p.waitForFunction(()=>window.pulso&&window.storyTest)
    await p.evaluate(()=>{window.requestAnimationFrame=()=>0})
    await p.waitForTimeout(270)
    if(process.argv.includes('--render'))for(const id of [0,8,17])for(const frame of [137,226]){
      const optimize=frame===137&&process.argv.includes('--optimize')
      const stats=await p.evaluate(({id,frame,optimize,practicals})=>{
        Object.assign(pulso.profile,{quality:2,flashes:false,wins:id,cleared:id})
        storyTest.story.options.pov=2
        pulso.start('campaign',id,-1,750301)
        for(let j=0;j<frame;j++)pulso.advance()
        const {world:w,story:s,fight:f}=storyTest
        // The first-person eye also breathes on a presentation clock.
        // Hold it at the sampled instant so the image cannot drift off
        // the projected cup centres during a search on a slower GPU.
        const draw=()=>{
          const now=performance.now
          try{performance.now=()=>10000+frame*1000/60;w.draw(0,f)}
          finally{performance.now=now}
        }
        draw()
        const gl=w.renderer.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight
        const panel=w.arena.emitters[0],mist=w.arena.mist[0],prod=practicals[w.arenaId]
        const white=panel.material.color.clone().multiplyScalar(1/prod[0])
        const glow=mist.material.opacity/prod[1]
        const pixel=(x,y)=>{
          const v=w.camera.position.clone().set((x/792-.5)*1.816,(.5-y/312)*.707,0)
          panel.localToWorld(v).project(w.camera)
          return [(v.x+1)*W/2,(v.y+1)*H/2]
        }
        const pixels=new Uint8Array(4*W*H),points=[]
        for(let i=0;i<8;i++)for(let j=0;j<3;j++){
          const [x,y]=pixel(60+96*i,60+96*j),[x1,y1]=pixel(150+96*i,60+96*j)
          const spacing=Math.hypot(x1-x,y1-y)
          for(let a=Math.floor(x-spacing);a<x+spacing;a++)for(let b=Math.floor(y-spacing);b<y+spacing;b++){
            const d=Math.hypot(a+.5-x,b+.5-y)/spacing
            const band=[.19,.255,.35,.426,.49,.53].findIndex(r=>d<r)
            if(band>=0&&a>=0&&a<W&&b>=0&&b<H)points.push([4*(b*W+a),band])
          }
        }
        function probe([power,haze]){
          panel.material.color.copy(white).multiplyScalar(power)
          mist.material.opacity=glow*haze
          draw()
          gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
          const sums=new Float64Array(6),counts=new Uint32Array(6)
          let n=0,clipped=0
          for(const [k,b] of points){
            const r=pixels[k],g=pixels[k+1],blue=pixels[k+2]
            sums[b]+=.2126*r+.7152*g+.0722*blue
            counts[b]++
            if(b<3){n++;if(Math.max(r,g,blue)>=254)clipped++}
          }
          // Display-referred targets in eight-bit levels. Retain a
          // bright core and enough separation to resolve lens and rim.
          const [core,inside,outer,louver,shell,rim]=sums.map((v,i)=>v/counts[i])
          const clip=clipped/n
          const loss=Math.hypot((core-241)/6,(inside-228)/12,(outer-198)/18,
            (louver-150)/25,(shell-108)/24,(rim-94)/25,Math.max(0,clip-.12)*3)
          return {loss,core,rim,clip}
        }
        let best=[1.54,.54],initial=probe(best),score=initial.loss
        let seed=1828314,accepted=0,scale=.32
        const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
        const unique=new Set()
        if(optimize)for(let n=0;n<100;n++){
          const k=n%2,c=best.slice(),[lo,hi]=k?[.18,.71]:[.53,1.62]
          let x=c[k]+(hi-lo)*scale*(2*rand()-1)
          if(x>hi)x=2*hi-x
          if(x<lo)x=2*lo-x
          c[k]=x
          unique.add(JSON.stringify(c))
          const value=probe(c).loss
          if(value<score){best=c;score=value;accepted++;scale=Math.min(.4,scale*1.06)}
          else scale=Math.max(.0003,scale*.92)
        }
        const result=probe(prod)
        const crowd=w.scene.children.find(o=>o.name.startsWith('Platea'))
        return {id,frame,initial,result,tested:unique.size,accepted,best,points:points.length,
          flashes:s.stage.flash||!!crowd.material.uniforms.strobe.value.w,error:gl.getError()}
      },{id,frame,optimize,practicals})
      console.log('Panel',stats)
      assert.equal(stats.tested,optimize?100:0)
      assert.equal(stats.error,0)
      assert.ok(!stats.flashes&&stats.points>3000)
      assert.ok(stats.result.loss<stats.initial.loss)
    }
    if(process.argv.includes('--platea')){
      // Keep the game intact. Test the current stand shaders and uniforms
      // on the existing articulated seats, camera, lights and lens.
      const {vertexShader,fragmentShader,uniforms}=scene.children.find(o=>o.name.startsWith('Platea')).material
      const power=uniforms.apron.value.toArray()
      for(const [id,pov,frame,title] of [[0,2,157],[8,0,205],[17,2,151],[17,0,186],[17,0,0,3.5]]){
        const search=frame===186&&process.argv.includes('--optimize')
        const result=await p.evaluate(({id,pov,frame,title,search,vertexShader:v,fragmentShader:frag,power})=>{
          const {world:w,story:s}=storyTest,r=w.renderer
          Object.assign(pulso.profile,{wins:id,cleared:id,quality:2,flashes:false,volume:0})
          s.options.pov=pov
          let f=null
          if(!title){
            pulso.start('campaign',id,-1,750301)
            for(let j=0;j<frame;j++)pulso.advance()
            f=storyTest.fight
          }else{
            s.end(()=>{},true)
            const c=s.cut
            c.t=title;c.progress=title/c.duration
            for(let j=0;j<title;j+=1/30)c.award.tick(j,false)
            c.award.tick(title,false)
          }
          const gl=r.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight
          const now=performance.now
          const draw=()=>{
            try{
              performance.now=()=>10000+1000*(title||frame/60)
              r.info.reset();w.draw(0,f,0)
            }finally{performance.now=now}
          }
          const pixels=()=>{
            draw()
            const data=new Uint8Array(W*H*4)
            gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,data)
            return data
          }
          const automatic=r.info.autoReset
          r.info.autoReset=false
          draw()
          const layer=w.scene.children.find(o=>o.name.startsWith('Platea'))
          const m=layer.material,u=m.uniforms,old=[m.vertexShader,m.fragmentShader,u.apron]
          const {calls,triangles}=r.info.render
          m.visible=false;draw();m.visible=true
          const savings=[calls-r.info.render.calls,triangles-r.info.render.triangles]
          // A differential mask isolates only visible pixels after the lens,
          // excluding ropes, fighters, obstructions and empty seats. Use
          // separate channels for the first two rows, rear rows and fabric.
          const marker='#include <colorspace_fragment>'
          u.apron={value:new JuegosTV.Vector2(...power)}
          m.vertexShader=v.replace('vPortrait=vec2(mod(portrait,4.),floor(portrait/4.));','vPortrait=vec2(seat.y,0.);')
          m.fragmentShader=frag.replace(marker,'gl_FragColor=vec4(0.,0.,0.,1.);')
          m.needsUpdate=true
          const dark=pixels()
          m.fragmentShader=frag.replace(marker,'gl_FragColor=vec4(id==2.?(vPortrait.x<.85?vec3(.65,0.,0.):vec3(0.,.65,0.)):(id==0.||id==6.?vec3(0.,0.,.65):vec3(0.)),1.);')
          m.needsUpdate=true
          const legend=pixels(),masks=[[],[],[]]
          for(let j=0;j<legend.length;j+=4){
            const red=legend[j]-dark[j],green=legend[j+1]-dark[j+1],blue=legend[j+2]-dark[j+2]
            const high=Math.max(red,green,blue)
            if(high>=67)masks[high===red?0:high===green?1:2].push(j)
          }
          m.vertexShader=v;m.fragmentShader=frag;m.needsUpdate=true
          function measure(a,b){
            u.apron.value.set(a,b)
            const data=pixels()
            return masks.flatMap((ids,k)=>{
              const values=ids.map(i=>.2126*data[i]+.7152*data[i+1]+.0722*data[i+2]).sort((a,b)=>a-b)
              return (k===0?[.5,.95,.995]:k===1?[.5]:[.95]).map(p=>values[Math.floor(p*values.length)])
            })
          }
          // Relative artistic targets in display values, not exposure stops.
          // Lift the front median 1.5x and the rear 1.125x while retaining
          // detail in the brighter faces and shirt fronts.
          const before=measure(0,0)
          function probe(a,b){
            const [near,light,peak,rear,shirt]=measure(a,b)
            const loss=Math.hypot(Math.log2(near/before[0])-.58,Math.log2(rear/before[3])-.17,
              .65*(Math.log2(light/before[1])-.4),1.5*Math.max(0,peak/118-1),
              1.5*Math.max(0,shirt/100-1),Math.max(0,1.22-near/rear))
            return {a,b,loss}
          }
          let best=probe(0,0),seed=923817,accepted=0
          const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
          const seen=new Set()
          if(search)for(let i=0;i<100;i++){
            const k=i%2,extent=Math.pow(.025,i/100)
            const a=i<12?.08+.54*rand():k?best.a:Math.min(.67,Math.max(.035,best.a+extent*.44*(rand()-.5)))
            const b=i<12?.75+3.66*rand():k?Math.min(5,Math.max(.45,best.b+extent*3.78*(rand()-.5))):best.b
            const q=probe(a,b)
            seen.add(a+'-'+b)
            if(q.loss<best.loss){best=q;accepted++}
          }
          const after=measure(...power)
          const delta=[r.info.render.calls-calls,r.info.render.triangles-triangles]
          ;[m.vertexShader,m.fragmentShader,u.apron]=old
          m.needsUpdate=true;r.info.autoReset=automatic
          return {id,pov,frame,title,before,after,n:layer.geometry.instanceCount,savings,delta,
            energy:u.energy.value,age:u.reaction.value,strobe:u.strobe.value.w,
            tested:seen.size,fit:search?{best,accepted}:null,error:gl.getError()}
        },{id,pov,frame,title,search,vertexShader,fragmentShader,power})
        const {before,after,n,savings,delta,tested}=result
        assert.equal(result.error,0)
        assert.equal(result.strobe,0)
        assert.equal(tested,search?100:0)
        assert.deepEqual(savings,[1,n*scene.children.find(o=>o.name.startsWith('Platea')).geometry.index.count/3])
        assert.deepEqual(delta,[0,0])
        assert.ok(after[0]>before[0]+5&&after[2]<135&&after[4]<115)
        if(title)assert.ok(result.energy>1&&result.age>.4&&result.age<.5)
        console.log('Platea',id,pov,title||frame,n,before[0].toFixed(1),after[0].toFixed(1),result.fit||'')
      }
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
