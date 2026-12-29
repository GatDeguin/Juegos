// A camera gesture in a real fight window. Never start a camera, force
// an opening, freeze the rival or conflate incoming and outgoing contacts.
// --pov also compares the two displayed 3D joints with their projections.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as physics from '../src/vision/ring.mjs'
import {run} from './test-pulso-webcam.mjs'

const src=readFileSync(new URL('../src/base/pu.js',import.meta.url),'utf8')
const Fight=new Function('JuegosTV',src.slice(src.indexOf('var Ge ='),src.indexOf('var Uh ='))+
  'return Yr')(physics)
const opts={mode:'campaign',seconds:90,rounds:3,difficulty:1,seed:724,
  corner:true,rhythm:true,duel:1,arm3d:1,impulse:1,respuesta:1,contacto:1,cuerpo:1,
  esquina:1,distancia:1,cuentaPropia:1,cartel:1,amarre:1,cobertura:1,amague:1}
const techniques=[0,512,1024,4096,8192]
const levels=k=>k<3?[false,true]:[k===4]
function bout(rows,{rival,southpaw,hz,delay,seed}){
  const f=new Fight({...opts,rival,southpaw,seed})
  for(let t=0;t<90+delay;t++)f.step(0,rows[0].frame)
  assert.equal(f.state,'fight')
  if(!f.ring)f.ring=new physics.Ring()
  const hits=[]
  const update=f.ring.update.bind(f.ring)
  f.ring.update=(...args)=>{
    const {raw:previous,lastTarget:before}=f.ring
    const result=update(...args)
    for(const h of result.attacks){
      const i=h.side<0?0:1
      hits.push({h,from:previous.arms[i].fist,to:f.ring.raw.arms[i].fist,before,
        after:f.ring.foe,frame:f.frame,open:f.open,blockedBy:f.player.action})
    }
    return result
  }
  for(const row of rows)for(let n=0;n<60/hz;n++){
    const count=hits.length,thrown=f.stats.thrown
    f.step(0,row.frame)
    if(hits.length!==count){
      const hit=hits.at(-1)
      hit.awarded=f.stats.thrown>thrown
      hit.mark=f.ring.notice
    }
  }
  return {hits,f}
}
const mix=(a,b,t)=>a.map((v,i)=>v+t*(b[i]-v))
const diff=(a,b)=>a.map((v,i)=>v-b[i])
const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0)
const norm=v=>Math.hypot(...v)
const offset=([x,y,z],dx,dy,dz)=>[x+dx,y+dy,z+dz]
function segments({head,chest,hip,arms,yaw,build=1}){
  const d=.112*build
  const targets=[
    [offset(head,0,-.049,0),offset(head,0,.038,0),.112,'head'],
    [mix(hip,chest,.28),offset(chest,0,-.067,0),.161*(1+.46*(build-1)),'body'],
    [offset(chest,-d,-.066,-.11*yaw),offset(chest,d,-.066,.11*yaw),.1*(1+.63*(build-1)),'body']
  ]
  for(const a of arms)targets.push([a.fist,a.fist,.093,'glove'],[a.elbow,mix(a.fist,a.elbow,.15),.061,'arm'])
  return targets
}
// Independent point-to-segment distance at the resolved instant. The
// sphere center can move after the sweep, so use the uncorrected path.
function separation({h,from,to,before,after}){
  const a=segments(before),b=segments(after),p=mix(from,to,h.t)
  const dist=b.map(([x,y,r],i)=>{
    const u=mix(a[i][0],x,h.t),v=mix(a[i][1],y,h.t),d=diff(v,u)
    const t=Math.min(1,Math.max(0,dot(diff(p,u),d)/(dot(d,d)||1)))
    return norm(diff(mix(u,v,t),p))-r-.093
  })
  const gap=h.blocked?dist[3+2*h.guardArm+(h.zone==='arm'?1:0)]:
    h.zone==='head'?dist[0]:Math.min(dist[1],dist[2])
  return {gap,skin:Math.min(...dist.slice(0,3)),guard:Math.min(...dist.slice(3))}
}

function hud(){
  const start=src.indexOf('if(e.ring&&e.state==="fight"){')
  const end=src.indexOf('if(c&&this.lesson===3)',start)
  const helpers=src.slice(src.indexOf('function puTechniqueName('),src.indexOf('var cd = "pulso.boxing'))
  assert.ok(start>=0&&end>start)
  const label=new Function('notice','s',helpers+`
    const c=false,e={ring:{notice},frame:0,state:"fight"}
    let p="",contactLabel=""
    ${src.slice(start,end)}
    return [p,contactLabel]`)
  for(const [lang,stop,deflect,clash] of [[0,'Te lo bloqueó','Te lo desvió','Choque de guantes'],
    [1,'Guard caught it','Opponent parried','Glove clash']]){
    const s={lang,hints:true,captions:false}
    for(const [contact,expected] of [['guard',stop],['parry',deflect],['clash',clash]]){
      const h={frame:0,contact,zone:'glove',blocked:true,point:[0,1.6,0],deflect:contact==='parry'}
      const [hint,brief]=label(h,s)
      assert.equal(brief,expected)
      assert.equal(hint,expected+(contact==='clash'?'':lang?' · Try the body':' · Probá al cuerpo'))
      assert.deepEqual(label(h,{lang,hints:false,captions:true}),[expected,expected])
      assert.deepEqual(label(h,{lang,hints:false,captions:false}),["",""])
      assert.ok(label({...h,incoming:true},s)[0].startsWith(contact==='clash'?clash:
        h.deflect?(lang?'Parry':'Desvío'):(lang?'Blocked':'Bloqueo')))
    }
    // Cross both forearms close to guard, then uncross. A small arc stays
    // clear, a larger one brushes Dante and opposing force stays a block.
    for(const hz of [15,30,60])for(const cross of [.075,.115,-.115]){
      const {rows}=run(0,1,false,hz,{cross})
      const {hits}=bout(rows,{rival:3,hz,seed:724,delay:0,southpaw:false})
      if(cross===.075){assert.equal(hits.length,0);continue}
      assert.equal(hits.length,1)
      const h=hits[0].mark
      const expected=cross<0?stop:lang?'Brushed their guard':'Rozaste su guardia'
      const [hint,brief]=label(h,s)
      assert.equal(brief,expected)
      assert.equal(hint,expected+(lang?' · Try the body':' · Probá al cuerpo'))
    }
  }
}

function sweep(){
  const totals={3:{},4:{}},window={open:0,closed:0}
  let total=0,n=0,near=0,high=0,low=0,maxGap=0
  for(let k=0;k<5;k++)for(const body of levels(k))for(const side of [-1,1])for(const hz of [15,30,60]){
    const {rows}=run(k,side,body,hz)
    for(const rival of [3,4])for(const southpaw of [false,true])for(const seed of [724,812])for(let delay=0;delay<120;delay+=12){
      const config={rival,southpaw,seed,hz,delay}
      const id=JSON.stringify([k,body,side,config])
      const {hits,f}=bout(rows,config)
      total++
      assert.ok(hits.length<=1,'Repeated strike '+id)
      const a=hits[0],h=a?.h
      const group=totals[rival]
      const key=!a?'defense':a.awarded?h.contact:'stun'
      group[key]=(group[key]||0)+1
      if(!h){
        assert.equal(f.stats.blocks,1,'Interception '+id)
        assert.ok(f.duel.homeHit?.blocked,id)
        assert.equal(f.stats.thrown,0,id)
        continue
      }
      n++
      assert.equal(h.side,side,id)
      assert.equal(h.technique,techniques[k],id)
      assert.ok(!h.miss,id)
      const {gap,skin,guard}=separation(a)
      maxGap=Math.max(maxGap,gap)
      assert.ok(gap>=-.032001&&gap<=.00001001,'Contact '+gap+' '+id)
      if(!a.awarded){
        assert.equal(a.blockedBy,'stun',id)
        continue
      }
      assert.equal(a.mark.frame,a.frame,id)
      if(a.open>0)window.open++;else window.closed++
      if(h.blocked){
        assert.ok(skin>=0,'Skin before guard '+id)
        assert.ok(h.zone==='arm'||h.zone==='glove',id)
        // An uppercut aimed high can meet a glove below the target.
        assert.equal(h.high,h.point[1]>1.49,id)
      }else{
        assert.equal(h.zone,body?'body':'head',id)
        if(guard<0){
          // A previously overlapping guard moving OFF the line does not
          // steal a later hit. Verify separation increases on this sample.
          const first=separation({...a,h:{...h,t:0}})
          assert.ok(first.guard<guard,'Guard closing '+id)
          near++
        }
      }
      if(body)low++;else high++
    }
  }
  for(const group of Object.values(totals))assert.ok(group.clean&&group.guard&&group.parry)
  assert.ok(window.open&&window.closed)
  console.log('Dante y Teo',totals,{total,n,high,low,near,window,maxGapMM:1000*maxGap})
}
hud()
sweep()

const limits=[[.94,1.08],[1.20,.84],[1.04,.96]]
function signals(){
  const cues=[]
  function add(k,side,low,opt={},delay=0,id=side<0?3:4){
    const hz=30,southpaw=side<0
    const rows=run(k,side,low,hz,opt).rows.map(({frame,ms,s:{world}})=>({frame,ms,world}))
    cues.push({k,side,low,hz,id,delay,southpaw,seed:724,rows,opt})
  }
  for(let k=0;k<5;k++)for(const low of levels(k))for(const side of [-1,1])add(k,side,low)
  for(const equipo of ['1000000','3000000'])for(const [povWidth,nearGloves] of limits){
    const look={equipo,povWidth,nearGloves}
    for(const side of [-1,1]){
      add(1,side,false,{...look,distance:1.8})
      add(0,side,false,{...look,cross:-side*.115})
      add(0,side,false,{...look,cover:[.067,.198,.093]})
    }
  }
  for(const [povWidth,nearGloves] of limits)for(const seed of [724,812]){
    for(const cover of [[.067,.198,.093],[.093,.154,.105],[.13,.19,.12]]){
      add(0,1,false,{equipo:'3000000',povWidth,nearGloves,cover},45,3)
      cues.at(-1).seed=seed
    }
  }
  return cues
}

async function projection(){
  const {chromium}=await import('playwright')
  const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',
    args:['--enable-unsafe-swiftshader','--disable-background-networking','--disable-gpu-shader-disk-cache']})
  try{
    const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.addInitScript(()=>{
      navigator.mediaDevices.getUserMedia=async()=>{throw Error('Camera disabled')}
      const raf=window.requestAnimationFrame
      window.requestAnimationFrame=f=>raf(t=>{if(!window.stopQA)f(t)})
    })
    await p.goto(new URL('../docs/Pulso.html#qa',import.meta.url).href)
    await p.waitForFunction(()=>window.storyTest&&window.JuegosTV?.ringArt?.()?.ready)
    const {stats,count,maxCatch,maxSlip}=await p.evaluate(([syncSignals,options])=>{
      window.stopQA=true
      pulso.profile.quality=pulso.view.quality=2
      pulso.profile.reduced=pulso.view.reduced=false
      storyTest.practice(0)
      const w=storyTest.world,stage=storyTest.story.stage,camera=w.camera
      const Fight=storyTest.fight.constructor,stats=[]
      stage.prefs.pov=2
      stage.fx.render=()=>{}
      const draw=f=>{w.draw(1/60,f,0);w.scene.updateMatrixWorld(true)}
      const play=(sample,cb)=>{
        const {rows,hz,id,side,delay,seed,southpaw,opt}=sample
        const {equipo='0000000',povWidth=1.04,nearGloves=.96}=opt
        Object.assign(stage.prefs,{povWidth,nearGloves})
        const f=new Fight({...options,rival:id,southpaw,seed,equipo})
        for(let n=0;n<90+delay;n++)f.step(0,rows[0].frame)
        for(const row of rows)for(let n=0;n<60/hz;n++){
          f.step(0,row.frame)
          if(cb(f,row,n,side<0?0:1)===false)return
        }
      }
      const vector=camera.position.clone()
      const screen=v=>[640*(1+v.x),360*(1-v.y)]
      const world=([x,y,z])=>[1.58*x,1.86+(y-1.68)*1.48,1.46-1.58*z]
      const project=point=>screen(vector.set(...world(point)).project(camera))
      const observe=(f,row,i)=>{
       const g=stage.gloves[i]
       const raw=f.ring.raw.arms[i],stop=f.ring.player.arms[i]
       const root=screen(vector.setFromMatrixPosition(g.root.matrixWorld).project(camera))
       const elbow=screen(vector.copy(g.joint).applyMatrix4(g.root.matrixWorld).project(camera))
       const target=project(stop.fist),before=project(raw.fist),joint=project(stop.elbow)
       const dist=(x,y)=>Math.hypot(x[0]-y[0],x[1]-y[1])
       return {t:Math.round(row.ms),root,elbow,target,before,joint,error:dist(root,target),bend:dist(elbow,joint),
         gap:dist(root,before),support:!!f.ring.hands[i].touch,hit:f.ring.notice?.frame===f.frame}
      }
      // Screen coverage of the actual player meshes. Clip triangles against the
      // eye plane before projecting, avoiding a mirrored arm behind the viewer.
      function coverage(g){
       const W=160,H=90,mask=new Uint8Array(W*H)
       const m=camera.matrixWorldInverse.clone()
       const q=camera.projectionMatrix.elements
       let area=0,leather=0
       function tri(a,b,c,skin){
         const ax=(1-q[8]-a[0]*q[0]/a[2])*W/2,ay=(1+q[9]+a[1]*q[5]/a[2])*H/2
         const bx=(1-q[8]-b[0]*q[0]/b[2])*W/2,by=(1+q[9]+b[1]*q[5]/b[2])*H/2
         const cx=(1-q[8]-c[0]*q[0]/c[2])*W/2,cy=(1+q[9]+c[1]*q[5]/c[2])*H/2
         const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),y1=Math.min(H-1,Math.floor(Math.max(ay,by,cy)-.5))
         if(Math.min(ax,bx,cx)>W||Math.max(ax,bx,cx)<0)return
         for(let v=y0;v<=y1;v++){
           const y=v+.5
           let left=W,right=0
           if((ay<y)!==(by<y)){const x=ax+(y-ay)*(bx-ax)/(by-ay);left=Math.min(left,x);right=Math.max(right,x)}
           if((by<y)!==(cy<y)){const x=bx+(y-by)*(cx-bx)/(cy-by);left=Math.min(left,x);right=Math.max(right,x)}
           if((ay<y)!==(cy<y)){const x=ax+(y-ay)*(cx-ax)/(cy-ay);left=Math.min(left,x);right=Math.max(right,x)}
           const x0=Math.max(0,Math.ceil(left-.5)),x1=Math.min(W-1,Math.floor(right-.5))
           for(let x=x0;x<=x1;x++){
             const p=v*W+x
             if(!mask[p])area++
             if(!skin&&mask[p]!==2)leather++
             mask[p]=skin?mask[p]||1:2
           }
         }
       }
       const near=-camera.near
       const intersection=(u,v)=>{const t=(near-u[2])/(v[2]-u[2]);return [u[0]+t*(v[0]-u[0]),u[1]+t*(v[1]-u[1]),near]}
       g.root.traverseVisible(part=>{
         if(!part.isMesh)return
         const skin=part.name===''
         const {attributes:{position},index}=part.geometry
         const verts=[],ix=index?.array
         m.multiplyMatrices(camera.matrixWorldInverse,part.matrixWorld)
         for(let n=0;n<position.count;n++)verts.push(vector.fromBufferAttribute(position,n).applyMatrix4(m).toArray())
         for(let n=0;n<(ix?.length??verts.length);n+=3){
           const a=verts[ix?ix[n]:n],b=verts[ix?ix[n+1]:n+1],c=verts[ix?ix[n+2]:n+2]
           const A=a[2]<=near,B=b[2]<=near,C=c[2]<=near
           if(A&&B&&C)tri(a,b,c,skin)
           else if(A||B||C){
             const poly=[]
             if(A)poly.push(a);if(A!==B)poly.push(intersection(a,b))
             if(B)poly.push(b);if(B!==C)poly.push(intersection(b,c))
             if(C)poly.push(c);if(C!==A)poly.push(intersection(c,a))
             for(let j=2;j<poly.length;j++)tri(poly[0],poly[j-1],poly[j],skin)
           }
         }
       })
       return [area/(W*H),leather/(W*H)]
      }
      // Reference camera projection using original 3D axes, retargeted only by
      // segment length. Dynamics, occlusions and glove support can diverge.
      function reference(f,row,i){
       const a=row.world[11+i],b=row.world[13+i],d=row.world[15+i]
       const dir=(p,q,len)=>{
         const v=[q.x-p.x,p.y-q.y,p.z-q.z],mag=Math.hypot(...v)
         return v.map(x=>x*len/mag)
       }
       const u=dir(a,b,.326),v=dir(b,d,.391)
       const {chest,yaw}=f.ring.raw
       const shoulder=[(i?1:-1)*.195*Math.sqrt(1-yaw*yaw),0,(i?1:-1)*.195*yaw]
       return project(chest.map((x,j)=>x+shoulder[j]+u[j]+v[j]))
      }
      const inside=([x,y])=>x>0&&x<1280&&y>0&&y<720
      const take=(signal,whileFrame)=>{
       const results=[]
       play(signal,(f,r,n,i)=>{
         if(r.ms>661)return false
         if(r.ms<-.1||n)return
         draw(f)
         const g=stage.gloves[i]
         const o=observe(f,r,i)
         const source=reference(f,r,i)
         const [area,pad]=coverage(g)
         results.push({...o,area,pad,source})
         if(whileFrame)whileFrame(f,r,i,results.at(-1))
       })
       return results
      }
      function clearance(g,other){
        // Coarse independent minimum between the posed mesh vertices. A visible
        // 3–8 cm separation used to appear one tick after a stationary catch.
        const slots=new Map(),cell=.014
        const key=(x,y,z)=>x+y*1024+z*1048576
        const each=(group,fn)=>{
          for(const name of ['Cuero','Pulgar']){
            const mesh=group.getObjectByName(name),p=mesh.geometry.attributes.position
            for(let k=0;k<p.count;k++){
              const v=vector.fromBufferAttribute(p,k).applyMatrix4(mesh.matrixWorld)
              fn(v,Math.floor(v.x/cell),Math.floor(v.y/cell),Math.floor(v.z/cell))
            }
          }
        }
        each(g.hand,(v,x,y,z)=>{
          const k=key(x,y,z)
          if(!slots.has(k))slots.set(k,[])
          slots.get(k).push(v.clone())
        })
        let best=Infinity
        each(other,(v,x,y,z)=>{
          for(let a=x-1;a<=x+1;a++)for(let b=y-1;b<=y+1;b++)for(let c=z-1;c<=z+1;c++){
            const bucket=slots.get(key(a,b,c))
            if(bucket)for(const p of bucket)best=Math.min(best,v.distanceToSquared(p))
          }
        })
        return Math.sqrt(best)
      }
      let count=0,maxCatch=0,maxSlip=0
      for(const signal of syncSignals.filter(s=>s.delay)){
        let held=0
        play(signal,(f,r,n,i)=>{
          const hit=f.duel.homeHit
          if(!hit||hit.zone!=='glove')return
          if(f.frame-hit.frame>1)return false
          draw(f)
          const own=stage.gloves[hit.guardArm],rival=stage.fighters.awayGloves[f.ring.shot.i]
          const lateral=own.hand.position.clone().projectOnPlane(own.joint.clone().normalize()).length()
          maxSlip=Math.max(maxSlip,lateral)
          maxCatch=Math.max(maxCatch,clearance(own,rival))
          held++
        })
        if(held!==2)throw Error('No contact at '+signal.seed+' '+signal.id)
        count+=held
      }
      for(const signal of syncSignals.filter(s=>!s.delay)){
        const scale=[],{equipo,povWidth,nearGloves,cross,cover}=signal.opt
        const rows=take(signal,(f,r,i)=>{
          const {root}=stage.gloves[i],depth=-root.position.z
          scale.push({depth,size:root.scale.x})
        })
        // The glove may grow toward the eye, never reverse or accelerate
        // relative to perspective in the compensated part of the stroke.
        const near=scale.filter(s=>s.depth<.46).sort((a,b)=>a.depth-b.depth)
        for(let j=1;j<near.length;j++){
          const a=near[j-1],b=near[j]
          if(a.size/b.size>1.00001||a.size/a.depth<b.size/b.depth-.00001)throw Error("Unstable projected size")
        }
        const peak=rows.reduce((x,y)=>x.area>y.area?x:y)
        const hit=rows.find(r=>r.hit)
        stats.push({id:signal.id,k:signal.k,body:signal.low,side:signal.side,povWidth,equipo,
          kind:cover?'tight':cross?'cross':'strike',n:rows.length,peak:peak.area,
          shown:hit&&inside(hit.root)&&hit.pad>0,error:Math.max(...rows.map(r=>Math.max(r.error,r.bend))),
          cropped:rows.filter(r=>!r.pad).length,source:rows.filter(r=>!inside(r.source)).length,
          minDepth:Math.min(...scale.map(s=>s.depth)),gain:Math.max(...scale.map(s=>s.size/s.depth))})
      }
      return {stats,count,maxCatch,maxSlip}
    },[signals(),opts])
    assert.deepEqual(errors,[])
    assert.equal(count,36)
    assert.ok(maxSlip<.0001,'Guard moved off wrist '+maxSlip)
    assert.ok(maxCatch<.014,'Gloves apart on impact '+maxCatch)
    console.log('Bloqueos recibidos',{count,maxCatch,maxSlip})
    const groups=Object.entries(Object.groupBy(stats,s=>s.kind))
    for(const [kind,group] of groups){
      const total=group.reduce((n,g)=>n+g.n,0)
      const max=Math.max(...group.map(g=>g.peak))
      const error=Math.max(...group.map(g=>g.error))
      assert.ok(error<.01,'Projection error in '+kind)
      if(kind==='strike')for(const g of group){
        assert.ok(g.shown,'Contact outside frame '+JSON.stringify(g))
        if(g.cropped)assert.ok(g.source>0,'Spurious crop '+JSON.stringify(g))
      }
      if(kind==='tight'){
        assert.ok(max<.21,'Close guard blocks POV '+max)
        const magnification=width=>Math.max(...group.filter(g=>g.povWidth===width).map(g=>g.gain))
        assert.ok(magnification(.94)>magnification(1.04)&&magnification(1.04)>magnification(1.2),'Glove setting')
      }
      if(kind==='cross')assert.ok(max<.13,'Cross blocks POV '+max)
      console.log(kind,{total,max,error})
    }
  }finally{await browser.close()}
}

if(process.argv.includes('--pov'))await projection()
