import assert from 'node:assert/strict'

// Run with TENIS_QA=1 and ONLY=te. All shots use the shipped game's own solver.
export async function testCourts(p,choose){
  const glErrors=[]
  p.on('console',m=>{if(m.type()==='error'&&/WebGL|shader|GL_INVALID/i.test(m.text()))glErrors.push(m.text().slice(-500))})
  const snap=key=>p.screenshot({path:'qa/te-'+key+'.jpg',quality:92,timeout:90000})
  const sky=async time=>{
    await choose('tod',time)
    await p.waitForFunction(t=>__tenis.S.tod===t&&!!__tenis.hdr&&document.querySelector('#skyMsg').classList.contains('hide'),time,{timeout:80000})
    if(time==='din')assert.ok(await p.evaluate(()=>__tenis.hdr.dynamic))
  }
  await choose('wind','sin')
  await choose('replays',0)
  await snap('menu')
  const bounces=[]
  for(const [kind,time] of [['duro','dia'],['arcilla','tarde'],['pasto','noche']]){
    await choose('surface',kind)
    await sky(time)
    await p.click('#play')
    await p.mouse.move(700,407)
    await p.waitForTimeout(1350)
    await snap(kind)
    const result=await p.evaluate(()=>{
      const t=__tenis,dt=1/240,run=(s)=>{for(let i=0;i<1440;i++){const ev=t._t.stepB(s,dt);if(ev)return ev}}
      const strike={x:0,y:.1,z:4,vx:0,vy:-7,vz:22,wx:65,wy:0,wz:0}
      const ev=run(strike)
      let worst=0,net=0,count=0
      for(const side of [-1,1])for(const top of [-150,25,270])for(const tx of [-2.7,0,2.7]){
        const sol=t.solveShot(-1.1,1.18,side*11.5,tx,-side*9.4,19,top,52,.28)
        const b={x:-1.1,y:1.18,z:side*11.5,vx:sol.vx,vy:sol.vy,vz:sol.vz,wx:sol.w.x,wy:sol.w.y,wz:sol.w.z}
        const e=run(b)
        if(e===1)worst=Math.max(worst,Math.hypot(b.x-tx,b.z+side*9.4))
        else net++
        count++
      }
      const tape={x:0,y:.929,z:.03,vx:1,vy:-.3,vz:-18,wx:0,wy:0,wz:0}
      const repeat=()=>{const b={...tape};return [t._t.stepB(b,dt),b.vz,b.vy]}
      return {kind:t.S.surface,ev,y:strike.y,up:strike.vy,pace:strike.vz,net,worst,count,first:repeat(),again:repeat()}
    })
    console.log(JSON.stringify(result))
    assert.equal(result.kind,kind);assert.equal(result.ev,1)
    assert.equal(result.first[0],3);assert.deepEqual(result.first,result.again)
    assert.equal(result.net,0);assert.ok(result.worst<.035)
    bounces.push(result)
    if(kind==='duro'){
      await p.keyboard.press('Space')
      await p.waitForFunction(()=>__tenis.S.toss&&__tenis.S.gt-__tenis.S.toss.t0>.315)
      assert.ok(await p.isVisible('#serveBeat'))
      await snap('lanzamiento')
    }
    await p.keyboard.press('Escape')
  }
  const [hard,clay,grass]=bounces
  assert.ok(grass.up<hard.up&&hard.up<clay.up)
  assert.ok(grass.pace>hard.pace&&hard.pace>clay.pace)
  await sky('din')
  await choose('surface','duro')
  await choose('mode','practice')
  await p.click('#play')
  await p.evaluate(()=>{__tenis.S.dynT=.68})
  await p.waitForFunction(()=>__tenis.S.dynT>.681,null,{timeout:90000})
  await p.waitForTimeout(900)
  await snap('din')
  const report=await p.evaluate(async()=>{
    const t=__tenis,gl=t.renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
    const times=[]
    for(let i=0;i<16;i++)times.push(await new Promise(requestAnimationFrame))
    const deltas=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b)
    return {gpu:info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'?',ms:+deltas[7].toFixed(1),tex:t.renderer.info.memory.textures,programs:t.renderer.info.programs.length}
  })
  console.log('Muestra de 16 cuadros en el estadio',report)
  await p.keyboard.press('Escape')
  await choose('sky','proc')
  await p.waitForFunction(()=>!__tenis.hdr)
  await choose('tod','dia')
  await choose('sky','hdri')
  await p.waitForFunction(()=>!!__tenis.hdr)
  await choose('mode','single')
  await choose('wind','suave')
  assert.deepEqual(glErrors,[])
  console.log('Tenis: 54 remates, tres superficies, cinta y ciclo HDRI OK')
}

export async function testRallies(p){
  const results=await p.evaluate(async()=>{
    const t=__tenis,{ball,S,mouse}=t
    t.stop()
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
    let seed=37
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
    const play=(mode,fps)=>{
      Object.assign(S,{mode,diff:'normal',games:1,voice:false,replays:false,wind:'sin'})
      t.startMatch()
      const hits=new Set(),rolls=new Set()
      let aimed=-1,missed=0,strokes=0
      for(let f=0;f<fps*260&&S.phase!=='over';f++){
        const pl=t._t.humans[0]
        if(S.phase==='serve'&&!S.srv.cpu){
          mouse.x=innerWidth/2
          if(!S.toss||S.gt-S.toss.t0>=.51)S.wantHit=0
        }
        if(ball.live&&S.phase==='rally'&&ball.lastSide===-1&&ball.stamp!==aimed){
          aimed=ball.stamp
          const arrival=t.predictPath(5).find(q=>q.z>=pl.plane&&q.b<2)
          if(arrival){
            mouse.x=innerWidth*(.5+arrival.x/8.23)
            mouse.y=innerHeight*(2.4-arrival.y)/2.2
          }else missed++
        }
        t.tick(1,1/fps)
        if(ball.live&&S.phase==='rally'){
          if(ball.hitter===pl&&pl.strike?.type!=='serve')hits.add(ball.stamp)
          if(ball.bounces===1)rolls.add(ball.stamp)
          strokes=Math.max(strokes,S.rally)
        }
        if(!Number.isFinite(ball.x+ball.y+ball.z+pl.v.rx+pl.v.strain))throw Error('Coordenadas inválidas')
      }
      return {mode,fps,phase:S.phase,balls:t.prac?.n,score:t.prac?.score,returns:t.prac?.ret,hits:hits.size,bounces:rolls.size,missed,strokes}
    }
    return [play('practice',30),play('practice',90),play('single',60)]
  })
  console.log(results)
  for(const r of results){
    assert.equal(r.phase,'over')
    assert.ok(r.bounces>0)
    if(r.mode==='practice'){
      assert.equal(r.balls,20);assert.ok(r.hits>=14);assert.ok(r.returns>0)
    }else assert.ok(r.strokes>=2)
  }
}
