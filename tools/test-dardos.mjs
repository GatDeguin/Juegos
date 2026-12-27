// Juega La Última Ronda en Chrome: partidas completas, física a distintos FPS, aro de dispersión e interfaz.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const file=process.env.TEST_URL||pathToFileURL(process.env.OFFLINE?'Ultima-Ronda-Offline.html':'docs/Ultima-Ronda.html').href
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:640,height:360}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(!file.startsWith('http')&&/^https?:/.test(r.url()))errors.push('red: '+r.url())})
  await page.goto(file)
  await page.waitForFunction(()=>window.UR?.ready,null,{timeout:120000})
  await page.evaluate(()=>{
    UR.manual=true;UR.SV.tut=3
    window.person=(name,skin='casa')=>({name,kind:'hum',skin})
    window.step=(s,h=1/60)=>{for(let i=0,n=Math.round(s/h);i<n;i++)UR.tick(h)}
    // Apunta al blanco sugerido con error humano y suelta con el aro cerrado.
    window.play=(cfg,seed)=>{
      UR.seed(seed);UR.startMatch(cfg);let t=0,q=11,wait=0
      const random=()=>(q=q*16807%2147483647)/2147483647-.5
      while(UR.st!=='fin'&&t<2400){
        UR.tick(1/60);t+=1/60
        if(UR.st!=='tiro'||UR.hs?.m!=='aim'||!UR.cur||UR.fl||UR.g.win>=0)continue
        if(UR.hold<0&&!wait){const [x,y]=UR.RU.at(...UR.g.target());UR.raw.x=(x+random()*.02)/.62;UR.raw.y=(y+random()*.02)/.62;wait=t}
        else if(wait&&UR.hold<0&&t-wait>.5){UR.hold=0;UR.lock={x:UR.raw.x,y:UR.raw.y,ax:UR.raw.x*.62,ay:UR.raw.y*.62};UR.pull=0}
        else if(UR.hold>.85){UR.fire({});wait=0}
      }
      return {end:UR.st==='fin',win:UR.g.win,darts:UR.g.P.map(p=>p.darts)}
    }
  })
  // Deliberate early press during the pickup. No buffered or free dart.
  await page.evaluate(()=>{
    UR.startMatch({mode:'free',players:[person('A')]})
    for(let i=0;i<90&&UR.hs?.m!=='fetch';i++)UR.tick(1/60)
  })
  await page.keyboard.press('Space')
  assert.match(await page.textContent('#tip'),/Esperá/)
  await page.evaluate(()=>step(1.4))
  assert.match(await page.textContent('#tip'),/Mano lista/)
  assert.equal(await page.evaluate(()=>UR.g.P[0].darts),0)
  for(const id of ['beto','colo','tano','doctora']){
    const r=await page.evaluate(id=>{const r=UR.RIV[id];return play({mode:r.mode,opt:r.opt,rival:id,best:id==='doctora'?2:0,players:[person('Vos'),{name:r.n,kind:'cpu',id,skin:'casa'}]},77)},id)
    assert.ok(r.end&&r.win>=0,id+' '+JSON.stringify(r));console.log('La noche ·',id,r.darts.join(' y '),'dardos')
  }
  for(const [name,cfg] of [['Racha',"{mode:'streak',players:[person('A')]}"],['Cricket de cuatro',"{mode:'cricket',players:['A','B','C','D'].map(n=>person(n))}"],['Reloj',"{mode:'clock',players:[person('A')]}"]]){
    const r=await page.evaluate(cfg=>play(eval('('+cfg+')'),9),cfg)
    assert.ok(r.end,name);console.log(name,'OK')
  }
  const hits=await page.evaluate(()=>[30,60,120,144].map(fps=>{
    UR.startMatch({mode:'free',players:[person('A')]});step(1.5);UR.seed(42)
    const f=UR.launch(new UR.T.Vector3(.1,1.62,1.7),.02,.1,1.03,UR.newDart('casa'),true);while(UR.fl)UR.tick(1/fps)
    return f.x.toFixed(6)+' '+f.y.toFixed(6)
  }))
  assert.equal(new Set(hits).size,1);console.log('Mismo impacto a 30, 60, 120 y 144 FPS')
  const ring=await page.evaluate(()=>{
    UR.set.cine=false;UR.startMatch({mode:'free',players:[person('A')]});let n=0,worst=0,t=0
    while(n<120&&t<4000){UR.tick(1/60);t+=1/60
      if(UR.st!=='tiro'||UR.hs?.m!=='aim'||!UR.cur||UR.fl||UR.hold>=0)continue
      UR.raw.x=(n%7-3)*.08;UR.raw.y=(n%5-2)*.08;step(.3);UR.hold=0;UR.lock={x:UR.raw.x,y:UR.raw.y,ax:UR.aim0.x,ay:UR.aim0.y};UR.pull=0;step(.2+n%6*.25)
      const x=UR.aim.x,y=UR.aim.y,r=UR.ring;UR.fire({});while(!UR.fl)UR.tick(1/60)
      if(!UR.fl.roce)worst=Math.max(worst,Math.hypot(UR.fl.x-x,UR.fl.y-UR.RU.BY-y)/r);n++}
    return [n,worst]
  })
  assert.ok(ring[0]===120&&ring[1]<=1.001,ring.join());console.log('120 tiros dentro del aro')
  const contact=await page.evaluate(()=>{
    const g=UR,steps=[],grips=[],pulls=[],original={step:g.A.step,grip:g.A.grip,pull:g.A.pull}
    g.startMatch({mode:'free',players:[person('A')]});step(1.6);g.seed(42)
    const fov=g.camObj().fov
    g.hold=0;g.pull=0;g.lock={x:0,y:0,ax:.05,ay:.072};g.raw.x=g.raw.y=0;step(1)
    const zoom=fov-g.camObj().fov
    g.A.step=()=>steps.push(g.walk)
    g.A.grip=()=>{if(g.st==='retirar')grips.push(g.pt)}
    g.A.pull=()=>pulls.push(g.pt)
    let frames=0
    for(let i=0;i<3;i++){
      g.fire({})
      for(let n=0;n<90&&g.g.me.darts===i;n++){
        g.tick(1/60)
        if(g.fl){
          if(g.lastHit===g.gt||g.g.me.darts!==i)throw Error('Sumó durante el vuelo')
          if(!frames++)g.draw()
        }
      }
      if(g.g.me.darts!==i+1||g.lastHit!==g.gt||g.detail!==g.stuck.at(-1))throw Error('Impacto y marcador desfasados')
      g.draw()
      if(!g.post.contact.opacity.value)throw Error('Sin detalle de la punta')
      step(1)
    }
    step(5)
    Object.assign(g.A,original)
    return {zoom,frames,steps,grips,pulls}
  })
  assert.ok(contact.zoom>=0&&contact.zoom<4.5&&contact.frames>=30)
  assert.equal(contact.steps.length,4)
  assert.equal(contact.grips.length,3)
  assert.equal(contact.pulls.length,3)
  assert.ok(contact.pulls.every((t,i)=>t-contact.grips[i]>.14))
  console.log('Encuadre, vuelo, impacto, pasos, agarre y extracción OK')
  await page.evaluate(()=>{window.iv=setInterval(()=>UR.tick(.016),16);UR.startMatch({mode:'free',players:[person('A')]})})
  await page.waitForFunction(()=>UR.st==='tiro'&&UR.hs?.m==='aim')
  await page.mouse.move(320,120);await page.waitForTimeout(500);await page.mouse.down();await page.waitForTimeout(700);await page.mouse.up()
  await page.waitForFunction(()=>UR.g.P[0].darts===1)
  await page.waitForFunction(()=>UR.hs?.m==='aim'&&UR.cur&&!UR.cine)
  await page.keyboard.down('Space');await page.waitForTimeout(600);await page.keyboard.up('Space')
  await page.waitForFunction(()=>UR.g.P[0].darts===2)
  await page.keyboard.press('Escape');await page.click('#pausa [data-a=ajustes]');await page.click('#ajustes [data-a=cerrar]')
  await page.click('#pausa [data-a=salir]');await page.waitForFunction(()=>UR.st==='menu')
  await page.waitForTimeout(700);await page.keyboard.press('ArrowDown');assert.match(await page.evaluate(()=>document.activeElement.textContent),/La noche/)
  console.log('Mouse, teclado, pausa y menú OK')
  assert.deepEqual(errors,[])
}finally{await browser.close()}
