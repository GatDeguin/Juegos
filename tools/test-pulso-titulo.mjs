import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

const optimize=process.argv.includes('--optimize')
const url=pathToFileURL(process.argv.slice(2).find(s=>!s.startsWith('--'))||'docs/Pulso.html').href+'#qa'
const b=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
const errors=[]
try{
 const p=await b.newPage({offline:true,viewport:{width:1280,height:720}})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,168))})
 await p.addInitScript(()=>{
   window.PERFIL='alto'
   localStorage.setItem('pulso.boxing.v1',JSON.stringify({cleared:17,volume:0,version:1}))
   localStorage.setItem('juegos.pu.historia',JSON.stringify({seen:{17:true},finished:false}))
 })
 await p.goto(url)
 await p.waitForFunction(()=>window.storyTest&&JuegosTV.ringArt().ready)
 if(process.argv.includes('--arc')){
   const code=readFileSync('src/vision/saludo.mjs','utf8').replaceAll('export ','')
   await p.addScriptTag({content:'{'+code+';window.testMotion={salute,lift,arc}}'})
   await p.evaluate(()=>{
     pulso.profile.reduced=false
     const s=storyTest.story
     s.end(()=>{},true);s.cut.paused=true
     s.cut.t=4.2;s.cut.progress=4.2/s.cut.duration
     pulso.view.draw(.016,null,0)
   })
   await p.evaluate(()=>{
  const s=storyTest.story,c=s.cut,w=pulso.view,a=s.stage.fighters.vega,head=w.scene.getObjectByName('Inés · rostro')
     const point=a.root.position.clone(),temp=point.clone()
     const points=[],hands=a.contacts.slice(2,4)
     hands.forEach(h=>h.traverse(o=>{
       if(!o.isMesh)return
       const p=o.geometry.attributes.position
       const stride=Math.ceil(p.count/57)
       for(let i=0;i<p.count;i+=stride)points.push([o,i])
     }))
     const {skinIndex,skinWeight}=a.body.geometry.attributes
     for(let i=0;i<skinIndex.count;i++){
       const b=skinIndex.getX(i)
       if(b>=7&&b<=9&&skinWeight.getX(i)>.35)points.push([a.body,i])
     }
     function update(t){
       c.t=t;c.progress=t/c.duration
       s.stage.block(w,c,false)
       s.stage.fighters(w,null,false,0,false,'anchors')
       s.stage.victory(w,a,c,false,2)
       a.root.updateMatrixWorld(true)
       head.updateWorldMatrix(true,true)
     }
     function clearance(own){
       const camera=w.camera
       if(own)own();else head.skeleton.bones[1].localToWorld(temp.set(.01,.068,.107))
       const distance=-temp.applyMatrix4(camera.matrixWorldInverse).z
       const scale=(own?553:360)*camera.projectionMatrix.elements[5]/distance
       temp.applyMatrix4(camera.projectionMatrix)
       const x=temp.x*640,y=temp.y*360
       let nearest=1e4,subject=''
       for(const [o,i] of points){
         o.getVertexPosition(i,point)
         point.applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
         if(-point.z>=distance||point.z>=-.01)continue
         point.applyMatrix4(camera.projectionMatrix)
         const dx=(point.x*640-x)/(.084*scale),dy=(point.y*360-y)/(.118*scale)
         const d=dx*dx+dy*dy
         if(d<nearest){nearest=d;subject=o.name||'arm'}
       }
       return [Math.round(Math.sqrt(nearest)*100)/100,Math.round(x+640),Math.round(360-y),Math.round(.084*scale),subject]
     }
     window.distances=()=>{
       const own=()=>a.body.skeleton.bones[5].localToWorld(temp.set(0,1.28,.208))
       return [clearance()[0],clearance(own)[0]]
     }
     window.holdPose=update
   })
      const result=await p.evaluate(iterations=>{
    const w=pulso.view,s=storyTest.story,a=s.stage.fighters.vega
    const {arc,salute,lift}=window.testMotion
    const play=a.pose,base=[.081,.258,2.21,0,0,0,6.18,7.25]
    let route
    a.pose=(p,f,...args)=>{
      const t=f.frame/60
      for(let i=0;i<2;i++){
        const {x,y,z,pole,glide}=salute(t,i,.022*Math.sin(1.87*t),lift,route)
        p.arms[i]={fist:[-x/1.58,1.68+(y-1.86)/1.48,(1.46+z)/1.58],pole,glide}
      }
      return play(p,f,...args)
    }
    const ranges=[[.034,.148],[.181,.33],[.45,2.62],[-.092,.146],[-.831,.703],[-.061,.085],[5.87,6.56],[7.08,7.71]]
    const cases=[2.82,2.97,3.1,3.2,3.28,3.36,3.45,3.56,3.65,3.82,4.29,5.33,5.92,6.25,6.45,6.57,6.68,6.76,6.85,6.92,7.04,7.16,7.33]
    function judge(spec,full=false){
      route=spec
      let sum=0,covered=0,worst=10,when=0,own=10,n=0
      const times=full?Array.from({length:242},(_,i)=>2.48+.025*i):cases
      for(const t of times){
        holdPose(t)
        const [trainer,player]=distances()
        n++
        if(trainer<worst){worst=trainer;when=t}
        if(trainer<1)covered++
        if(player<own)own=player
        sum+=Math.max(0,1.46-trainer)**2+Math.max(0,1.33-player)**2
      }
      const deviation=base.reduce((m,v,j)=>m+((v-route[j])/(ranges[j][1]-ranges[j][0]))**2,0)
      const loss=sum/n+.164*Math.max(0,1.43-worst)**2+.251*Math.max(0,1.23-own)**2+.0021*deviation
      return {loss,worst,own,when,covered,n}
    }
    const before=judge(base,true)
    let keep=base,score=judge(keep),passed=0
    for(let r=0;r<iterations;r++){
      const k=r%8,start=keep,[lo,hi]=ranges[k]
      const step=(hi-lo)*.382*.79**Math.floor(r/8)
      for(const sign of [-1,1]){
        const trial=[...start]
        trial[k]=+Math.max(lo,Math.min(hi,start[k]+sign*step)).toFixed(5)
        if(trial[7]-trial[6]<.93)continue
        const attempt=judge(trial)
        if(attempt.loss<score.loss){keep=trial;score=attempt;passed++}
      }
   
    }
    const after=judge(keep,true),actual=judge(arc,true)
    a.pose=play
    return {before,keep,passed,score,after,actual}
   },optimize?100:0)
      assert.equal(result.actual.covered,0)
   assert.ok(result.actual.own>1.1)
   assert.ok(result.actual.worst>1.1)
   console.log('Arco del saludo',result)
 }
 else if(optimize){
   const code=readFileSync('src/vision/saludo.mjs','utf8').replaceAll('export ','')
   await p.addScriptTag({content:'{'+code+';window.testMotion={salute,lift}}'})
   const result=await p.evaluate(()=>{
    const {salute,lift}=window.testMotion
    pulso.profile.reduced=false
    const s=storyTest.story
    s.end(()=>{},true)
    const c=s.cut,w=pulso.view
    const take=t=>{
      c.t=t;c.progress=t/c.duration
      w.draw(.016,null,0)
    }
    take(0)
    const a=s.stage.fighters.vega
    const {body}=a,{position,skinIndex,skinWeight}=body.geometry.attributes
    const m=body.skeleton.bones.map(b=>b.matrix.elements)
    const points=[],map=new Set(),edges=[]
    const index=body.geometry.index.array
    const inside=i=>Math.abs(position.getX(i))>.15&&Math.abs(position.getX(i))<.512&&position.getY(i)>.683&&position.getY(i)<1.097
    for(let j=0;j<index.length;j++){
      const i=index[j],k=index[j%3===2?j-2:j+1]
      if(!inside(i)||!inside(k)||k<i)continue
      const key=i*position.count+k
      if(map.has(key))continue
      map.add(key)
      const length=Math.hypot(position.getX(i)-position.getX(k),position.getY(i)-position.getY(k),position.getZ(i)-position.getZ(k))
      if(length<.006)continue
      for(const h of [i,k])if(!points[h])points[h]=new Float64Array(3)
      edges.push([points[i],points[k],1/(length*length)])
    }
    const vertices=[]
    points.forEach((point,i)=>vertices.push({point,i}))
    const strain=()=>{
      for(const {point,i} of vertices){
        const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
        let X=0,Y=0,Z=0
        for(let j=0;j<4;j++){
          const w=skinWeight.array[i*4+j]
          if(!w)break
          const e=m[skinIndex.array[i*4+j]]
          X+=w*(x*e[0]+y*e[4]+z*e[8]+e[12])
          Y+=w*(x*e[1]+y*e[5]+z*e[9]+e[13])
          Z+=w*(x*e[2]+y*e[6]+z*e[10]+e[14])
        }
        point[0]=X;point[1]=Y;point[2]=Z
      }
      let sum=0,collapsed=0
      for(const [a,b,d] of edges){
        const f=Math.sqrt(((a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2)*d)
        sum+=(f-1)**2+4*Math.max(0,.69-f)**2
        if(f<.4||f>1.7)collapsed++
      }
      return [sum/edges.length,collapsed]
    }
    const times=[2.39,2.76,3.04,3.19,3.63,4.32,5.61,7.07,8.26]
    const check=[2.08,2.53,2.87,3.34,3.77,3.96,4.94,6.35,6.92,7.36,7.92]
    const pose=a.pose,examples=[]
    a.pose=(p,f,...args)=>{if(p)examples.push({p,f,args});return pose(p,f,...args)}
    for(const t of [...times,...check])take(t)
    const score=(fit,hold=false)=>{
      const start=hold?times.length:0,end=hold?examples.length:times.length
      let error=0,bad=0
      for(let k=start;k<end;k++){
        const {p,f,args}=examples[k],t=f.frame/60
        for(let i=0;i<2;i++){
          const {x,y,z,pole,glide}=salute(t,i,.022*Math.sin(1.87*t),fit)
          p.arms[i]={fist:[-x/1.58,1.68+(y-1.86)/1.48,(1.46+z)/1.58],pole,glide}
        }
        pose(p,f,...args)
        const [e,n]=strain()
        error+=e
        bad+=n
      }
      return [error/(end-start),bad]
    }
    const bounds={rise:[.062,.123],inset:[.002,.058],reach:[.018,.079],back:[-.026,.053],
      out:[.5,1.1],bend:[.124,.255],lateral:[.51,.635],wave:[.48,1.49],sweep:[.061,.423],fold:[.045,.181]}
    const keys=Object.keys(bounds)
    let fit={rise:.098,inset:.028,reach:.056,back:.042,out:.53,bend:.209,lateral:.57,wave:.961,sweep:.36,fold:.13}
    const before=score(fit,true)
    const base=score({...fit,rise:0,inset:0,back:0},true)
    let best=score(fit),accepted=0
    for(let r=0;r<100;r++){
      const key=keys[r%keys.length],[a,b]=bounds[key],step=(b-a)*.382*.73**Math.floor(r/keys.length)
      const old=fit
      for(const sign of [-1,1]){
        const candidate={...old,[key]:Math.max(a,Math.min(b,old[key]+step*sign))}
        const grade=score(candidate)
        if(grade[0]<best[0]){accepted++;fit=candidate;best=grade}
      }
    }
    return {edges:edges.length,examples:examples.length,accepted,fit,best,base,before,actual:score(lift,true),after:score(fit,true)}
   })
   console.log(result)
   assert.ok(result.after[0]<result.before[0]&&result.edges>1000)
 }
 else{
   const boot=async(mode,id,won)=>{
    await p.evaluate(([mode,id,won])=>{
      pulso.go('home')
      const s=storyTest.story
      s.progress.finished=false;s.progress.seen[id]=true;pulso.profile.cleared=id
      pulso.profile.reduced=false;pulso.profile.quality=2
      if(mode==='campaign')storyTest.start(id)
      else pulso.start(mode,id,-1,47)
      pulso.fight.end(won?'player':'enemy','PTS')
    },[mode,id,won])
    await p.waitForFunction(()=>pulso.screen==='results'||!!storyTest.story.cut)
    return p.evaluate(()=>!!storyTest.story.cut?.award)
   }
   assert.equal(await boot('campaign',16,true),false)
   assert.equal(await boot('arcade',17,true),false)
   assert.equal(await boot('campaign',17,false),false)
   assert.equal(await boot('campaign',17,true),true)
   await p.waitForFunction(()=>storyTest.story.cut?.t>.23)
   await p.locator('#holdFilm').click()
   const snapshot=()=>p.evaluate(()=>{
     const s=storyTest.story,c=s.cut,v=s.stage.fighters.vega
     const belt=v.root.getObjectByName('Cinturón de la Liga Local')
     return [pulso.profile.cleared,s.progress.pending,c?.paused,c?.t,!!belt?.visible,
       s.stage.fighters.rival.root.visible,pulso.view.arena.root.visible,pulso.fight.frame]
   })
   const paused=await snapshot()
   await p.waitForTimeout(245)
   assert.deepEqual(paused,await snapshot())
   assert.deepEqual(paused.slice(0,3),[18,true,true])
   assert.deepEqual(paused.slice(4,7),[true,false,true])
   assert.equal(await p.locator('#speech').isVisible(),false)
   await p.locator('#holdFilm').click()
   await p.waitForFunction(()=>storyTest.story.cut?.t>3.22)
   assert.equal(await p.locator('#champion').isVisible(),true)
   assert.equal((await snapshot()).at(-1),paused.at(-1))
   await p.waitForFunction(()=>storyTest.story.cut?.index===0&&!storyTest.story.cut.award)
   assert.equal(await p.locator('#speech').isVisible(),true)
   assert.equal(await p.locator('#champion').isVisible(),false)
   assert.deepEqual((await snapshot()).slice(4,7),[false,false,false])
   await p.locator('#skipBoutFilm').click()
   assert.equal(await p.evaluate(()=>pulso.screen),'results')
   assert.deepEqual(await p.evaluate(()=>[pulso.profile.cleared,storyTest.story.progress.finished,storyTest.story.progress.pending]),[18,true,false])
   await p.evaluate(()=>{
      pulso.go('home')
      pulso.profile.reduced=true
      pulso.activate('chapters');pulso.activate('chapter18')
   })
   await p.waitForFunction(()=>storyTest.story.cut?.t>.22)
   assert.deepEqual(await p.evaluate(()=>{
      const s=storyTest.story,w=pulso.view
      return [s.cut.readOnly,s.cut.duration,w.scene.getObjectByName('Papel picado · Liga local')?.visible,
        s.stage.fx.flashesCrowd[0].visible]
   }),[true,4.1,false,false])
   await p.keyboard.press('s')
   await p.waitForFunction(()=>pulso.screen==='chapters'&&!storyTest.story.active)
   console.log('Título · desenlaces, pausa, continuidad, capítulos, movimiento reducido y guardado OK')
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}
