// Deterministic macro insert. Exercise the real page offline and inspect
// the two registered GPU layers, in addition to the animated mouthguard.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {insertMs,contactMs} from '../src/vision/impact-replay.mjs'

function inspect({insertMs,contactMs}){
  const check=(v,msg)=>{if(!v)throw Error(msg)}
  const {story,world:w,reel:r}=storyTest
  const profile=pulso.profile
  profile.quality=2;profile.reduced=false;profile.flashes=false
  story.options.cinematic=true
  w.draw(0,null,0)
  const rig=story.stage.fighters
  const renderer=w.renderer,gl=renderer.getContext()
  const {root,body}=rig.rival
  const guard=root.getObjectByName('Protector bucal')
  const {atlasPoint:bind}=body.geometry.attributes
  const local=guard.matrixWorld.clone(),p=guard.position.clone()
  const arch=guard.geometry.attributes.position
  const v=()=>p.clone().set(0,0,0)
  const a=v(),b=v(),n=v(),dir=v(),offset=v()
  const set=[],staticPoints=[]
  const selected=i=>Math.abs(bind.getX(i))<.076&&bind.getY(i)>1.13&&bind.getY(i)<1.249&&bind.getZ(i)>.163
  const tri=body.geometry.index.array
  for(let i=0;i<tri.length;i+=3){
    const x=tri[i],y=tri[i+1],z=tri[i+2]
    if(!selected(x)||!selected(y)||!selected(z))continue
    for(const j of [x,y,z])staticPoints[j]??=v()
    set.push([x,y,z])
  }
  const mobile=staticPoints.flatMap((q,i)=>q?[i]:[])
  const samples=[]
  for(let k=0;k<arch.count;k++)if(k%9>=4&&k%9<=6){
    const q=v().fromBufferAttribute(arch,k)
    // Bright lateral flanges are hidden behind the cheeks. The middle
    // remains intentionally visible when the mouth opens.
    if(Math.abs(q.x)>.022)samples.push(q)
  }
  let frames=0,intersections=0,maxProjection=0,worst=[],probes=0
  function measure(id,code,t){
    root.updateMatrixWorld(true)
    local.copy(guard.matrixWorld).invert().multiply(body.matrixWorld)
    for(const i of mobile)body.getVertexPosition(i,staticPoints[i]).applyMatrix4(local)
    ++frames
    for(const s of samples){
      probes++
      // A skin point between the centre of the dental arch and a lateral
      // flange means the polymer has cut through the cheek. Test rays in
      // the guard's own frame against each deformed skin triangle.
      dir.set(s.x,0,s.z+.039).normalize()
      let front=-Infinity,site
      for(const row of set){
        const [i,j,k]=row,x=staticPoints[i],y=staticPoints[j],z=staticPoints[k]
        if(Math.min(x.y,y.y,z.y)>s.y||Math.max(x.y,y.y,z.y)<s.y)continue
        a.subVectors(y,x);b.subVectors(z,x);n.crossVectors(dir,b)
        const det=a.dot(n)
        if(Math.abs(det)<1e-11)continue
        offset.subVectors(s,x)
        const u=offset.dot(n)/det
        if(u<0||u>1)continue
        n.crossVectors(offset,a)
        const h=dir.dot(n)/det
        if(h<0||h+u>1)continue
        const length=b.dot(n)/det
        if(length>-Math.hypot(s.x,s.z+.039)&&length>front){
          front=length
          site=Math.abs(bind.getX(i)*(1-u-h)+bind.getX(j)*u+bind.getX(k)*h)
        }
      }
      if(site>.031&&front<-.0003){
        intersections++
        if(-front>maxProjection){maxProjection=-front;worst=[id,code,t,s.x,s.y,site]}
      }
    }
  }
  function begin(id,code){
    pulso.start('arcade',id,-1,501)
    const f=pulso.fight
    f.resume();f.enemy.hp=1;f.open=33
    for(let i=0;i<60;i++){r.remember(f);f.step(i===9?code:0);if(f.state==='count'&&f.enemy.t>=11)break}
    check(r.begin(f),'Derribo ausente '+[id,code])
    return f
  }
  const seen=new Set(),details=[]
  let layers=[]
  const render=renderer.render
  renderer.render=function(scene,camera){
    const result=render.apply(this,arguments)
    const target=this.getRenderTarget()
    const name=target?.texture.name
    if(name==='Pulso · fascículos'||name==='Pulso · anatomía'){
      const pixels=new Uint8Array(target.width*target.height*4)
      this.readRenderTargetPixels(target,0,0,target.width,target.height,pixels)
      const alpha=new Set()
      let hit=0
      for(let i=3;i<pixels.length;i+=4)if(pixels[i]){
        ++hit;alpha.add(pixels[i])
      }
      check(hit>.04*target.width*target.height&&alpha.size>12,'Capa sin profundidad '+name+' '+[hit,alpha.size])
      layers.push({name,size:target.width})
    }
    return result
  }
  const draw=(t,active)=>{
    layers=[]
    w.draw(1/60,r.seek(t),0)
    check(layers.length===(active?2:0),'Capas en '+t+' '+JSON.stringify(layers))
    check(story.stage.fx.lens.u.lensOpen.value===true,'Enfoque de repetición en '+t)
    if(active)check(layers[0].name!==layers[1].name&&layers[0].size===layers[1].size,'Registro incompleto')
    check(gl.getError()===gl.NO_ERROR,'Error GL')
  }
  function propagation(study){
    // Capture only in memory. Require motion inside the aperture at
    // several points in the second, and identical camera and bone poses.
    let pose,last
    const changes=[]
    const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight
    const x=new Uint8Array(width*height*4),y=new Uint8Array(x.length)
    const skin=renderer.properties.get(body.material).uniforms
    const start=study.peak
    check(study.release-start===1000,'Reloj de la pausa')
    for(const dt of [0,217,505,765,1000]){
      draw(start+dt,true)
      const {xFrame}=skin
      const shape=xFrame.value,rad=.5*width/shape.z
      const cx=(1+shape.x)*width*.5,cy=(1+shape.y)*height*.5
      const current=JSON.stringify([r.view.frame,w.camera.matrixWorld.elements,w.camera.projectionMatrix.elements,
        ...[rig.rival,rig.vega].flatMap(k=>k.body.skeleton.bones.map(b=>b.matrixWorld.elements))])
      pose??=current
      check(current===pose,'La postura cambió durante el segundo congelado, '+dt)
      check(r.view.replayShot.frozen&&r.view.replayShot.injury===dt/1000,'Fase de la lesión '+dt)
      const sample=last===x?y:x
      gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,sample)
      if(last){
        let near=0,outside=0
        for(let k=0,i=0;i<sample.length;i+=4,k++){
          const d=Math.abs(sample[i]-last[i])+Math.abs(sample[i+1]-last[i+1])+Math.abs(sample[i+2]-last[i+2])
          if(d<=28)continue
          if((k%width-cx)**2+(Math.floor(k/width)-cy)**2<1.56*rad**2)near++
          else if(d>52)outside++
        }
        check(outside<16,'Movimiento fuera de RX '+[dt,near,outside])
        changes.push(near)
      }
      last=sample
    }
    check(changes.slice(1).every(n=>n>30),'No se ve propagación en '+[study.index,...changes])
    return changes
  }
  try{
    check(JuegosTV.canScan(),'Faltan los datos de anatomía')
    for(const [code,id] of [[514,4],[1025,1],[513,0],[8196,4],[4100,17]]){
      const f=begin(id,code),{study}=r.view.replayShot
      const stamp=()=>JSON.stringify([f.frame,f.state,f.enemy.t,f.player.hp,f.enemy.hp,f.down,f.timer,f.score])
      const score=stamp()
      check(study.start>contactMs+1000,'Inicio anticipado')
      story.options.anatomy=true
      draw(contactMs,false);draw(study.start,false)
      const advance=propagation(study)
      seen.add(study.index)
      story.options.anatomy=false;draw(study.peak,false)
      story.options.anatomy=true;draw(study.end,false);draw(insertMs,false)
      check(stamp()===score,'Cambio en pelea durante repetición')
      details.push([code,id,study.index,study.start,study.end,study.kind,advance])
      r.finish()
    }
    check(seen.size===5,'No se agotaron las cinco tomas')
  }finally{renderer.render=render}
  for(let id=0;id<18;id++)for(const code of [1,2,513,514,1025,1026,4097,4098]){
    begin(id,code)
    for(const t of [0,515,702,905,1080,1150,1190,1230,1270,1310,1370,1440,1590,1670,1790,1950,1980,2480,2980,3090,3167,3270,3350,3450,3550,3650,3730,insertMs]){
      rig(w,r.seek(t),false,0,false)
      measure(id,code,t)
    }
    r.finish()
  }
  return {details,frames,probes,intersections,maxProjectionMm:maxProjection*1000,worst}
}
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,440))})
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await page.goto(new URL('../docs/Pulso.html#qa',import.meta.url).href)
  await page.waitForFunction(()=>window.storyTest&&JuegosTV.ringArt().ready,null,{polling:40})
  const data=await page.evaluate(inspect,{insertMs,contactMs})
  console.log(data)
  assert.deepEqual(errors,[])
  assert.equal(data.intersections,0)
  assert.ok(data.probes>10000)
}finally{await browser.close()}
