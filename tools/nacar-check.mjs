import {chromium} from 'playwright'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const [source='Nacar.html',out='qa/nacar/inmersion/pruebas']=process.argv.slice(2)
fs.mkdirSync(out,{recursive:true})
const report={errors:[],screens:[],profiles:{},controls:[],players:[]}
const browser=await chromium.launch({channel:'chrome'})
async function page(options={}){
  const p=await browser.newPage({viewport:{width:1280,height:720},offline:true,...options})
  p.on('pageerror',e=>report.errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')report.errors.push(m.text().slice(0,300))})
  p.on('request',q=>{if(/^https?:/.test(q.url()))report.errors.push(q.url())})
  await p.addInitScript(()=>{
    window.streams=[];window.cameraCalls=0
    navigator.mediaDevices.getUserMedia=async()=>{cameraCalls++;throw new Error('Manual only')}
    const Real=window.MediaRecorder
    window.MediaRecorder=class extends Real{
      constructor(stream,options){
        super(stream,options)
        streams.push(stream.getTracks().map(track=>[track.kind,track.getSettings().channelCount||0]))
      }
    }
  })
  await p.goto(pathToFileURL(source).href+'?qa')
  await p.evaluate(()=>document.fonts.ready)
  return p
}
async function shot(p,filename){
  await p.screenshot({path:out+'/'+filename+'.png'})
  const state=await p.evaluate(()=>{
    const d=document.querySelector('.sheet'),panel=!document.querySelector('#overlay').hidden
    const boxes=Array.from(document.querySelectorAll('button:not([hidden]),input,select,a')).map(el=>[el.id,el.getBoundingClientRect()]).filter(([,r])=>r.width&&r.height)
    return {panel,overflow:d.scrollWidth-d.clientWidth,height:d.scrollHeight-d.clientHeight,
      clipped:boxes.filter(([,r])=>r.left< -1||r.right>innerWidth+1||(!panel&&(r.top< -1||r.bottom>innerHeight+1))).map(([name])=>name)}
  })
  report.screens.push({filename,...state})
  assert.equal(state.overflow,0)
  assert.deepEqual(state.clipped,[])
}
const wait=(p,state)=>p.waitForFunction(s=>diveState().state===s,state)
async function mix(p){
  await p.click('#setup')
  await p.click('#listen')
  await p.waitForFunction(()=>diveState().audioReady===4)
  await p.locator('#music').press('Home')
  await p.locator('#sea').press('End')
  await p.locator('#fx').press('ArrowLeft')
  assert.equal(await p.locator('#musicValue').textContent(),'0 %')
  assert.equal(await p.locator('#seaValue').textContent(),'100 %')
  await p.click('#resetMix')
  assert.equal(await p.locator('#musicValue').textContent(),'55 %')
  await shot(p,'mezclador')
  await p.click('#listen')
  await p.click('[data-tab=party]')
  await p.selectOption('#players','4')
  await p.locator('#names input').nth(0).fill('Sol')
  await p.locator('#names input').nth(1).fill('Mar')
  await p.locator('#names input').nth(2).fill('Leo')
  await p.locator('#names input').nth(3).fill('Luz')
  await p.selectOption('#route','current')
  await shot(p,'turnos')
  await p.click('[data-tab=look]')
  await p.selectOption('#quality','eco')
  await p.selectOption('#accent','aqua')
  await p.check('#stable')
  await shot(p,'imagen')
  await p.click('#actions .primary')
  await p.reload()
  await p.click('#summary')
  assert.equal(await p.locator('#players').inputValue(),'4')
  assert.equal(await p.locator('#route').inputValue(),'current')
  await p.keyboard.press('Escape')
  await p.click('#manual')
  await wait(p,'play')
  await p.waitForFunction(()=>diveState().game.time>.32&&diveState().audioReady===4)
  await shot(p,'corriente')
}
async function media(p){
  await p.keyboard.press('KeyP')
  await wait(p,'pause')
  await shot(p,'pausa')
  const snap=p.waitForEvent('download')
  await p.click('#photo')
  await (await snap).saveAs(out+'/foto.png')
  await p.click('#movie')
  await wait(p,'play')
  await p.waitForFunction(()=>diveState().recording)
  await p.mouse.move(419,223)
  await p.waitForTimeout(2600)
  await p.keyboard.press('Escape')
  await wait(p,'pause')
  const video=p.waitForEvent('download')
  await p.click('#movie')
  const file=await video
  report.video=file.suggestedFilename()
  await file.saveAs(out+'/'+report.video)
  report.sources=await p.evaluate(()=>streams)
  assert.deepEqual(report.sources[0].map(t=>t[0]).sort(),['audio','video'])
  assert.equal(await p.evaluate(()=>cameraCalls),0)
  assert.ok(fs.statSync(out+'/foto.png').size>50000)
  assert.ok(fs.statSync(out+'/'+report.video).size>50000)
}
async function qualities(p){
  for(const profile of ['medium','ultra','high','eco']){
    await p.click('#actions button:has-text("Ajustes")')
    await p.click('[data-tab=party]')
    assert.ok(await p.isDisabled('#route'))
    await p.click('[data-tab=look]')
    await p.selectOption('#quality',profile)
    await p.click('#actions .primary')
    await p.click('#actions .primary')
    await wait(p,'play')
    await p.waitForTimeout(300)
    const info=await p.evaluate(()=>[diveState().quality,document.getElementById('ocean').width,document.getElementById('ocean').height])
    report.profiles[profile]=info.slice(1)
    assert.equal(info[0],profile)
    await shot(p,profile)
    await p.keyboard.press('Escape')
  }
}
async function team(){
  const p=await page()
  await p.evaluate(()=>{
    let jobs=new Map(),id=1,now=0
    performance.now=()=>now
    window.requestAnimationFrame=fn=>{jobs.set(++id,fn);return id}
    window.cancelAnimationFrame=i=>jobs.delete(i)
    window.playSlice=()=>{
      for(let i=0;i<18&&diveState().state==='play';i++){
        const g=diveState().game
        const c=g.chest
        const t=g.objects.find(o=>o.kind==='pearl'&&!o.done)
        if(c){
          if(!c.stroke&&!c.queued&&c.time-c.hit>.36&&(c.phase==='pry'||c.phase==='lift')){
            const code=c.phase==='pry'?'ArrowDown':'ArrowUp'
            window.dispatchEvent(new KeyboardEvent('keydown',{code}))
            window.dispatchEvent(new KeyboardEvent('keyup',{code}))
          }
        }else if(t){
          document.getElementById('ocean').dispatchEvent(new PointerEvent('pointermove',{
            isPrimary:true,pointerId:1,clientX:1280*(.5+t.x/3.8*.4),clientY:720*(.5-t.y/2.35*.4)}))
        }
        now+=1000/15
        const all=jobs;jobs=new Map()
        for(const fn of all.values())fn(now)
      }
      return diveState().state
    }
  })
  const click=selector=>p.evaluate(s=>document.querySelector(s).click(),selector)
  await click('#setup');await click('[data-tab=party]')
  await p.evaluate(()=>{
    const change=(id,value)=>{const el=document.getElementById(id);el.value=value;el.onchange()}
    change('players','2')
    change('route','current')
    const fields=[...document.querySelectorAll('#names input')]
    fields.forEach((field,i)=>{field.value=i?'<b>Mar</b>':'Sol';field.oninput()})
    change('quality','eco')
  })
  await click('#actions .primary')
  await click('#manual')
  await p.waitForFunction(()=>diveState().state==='play',null,{polling:25})
  for(let i=0;i<2;i++){
    await p.keyboard.down('Space')
    for(let n=0;n<70;n++)if(await p.evaluate(()=>playSlice())==='end')break
    await p.keyboard.up('Space')
    const result=await p.evaluate(()=>{
      const {game:g}=diveState()
      return {end:g.result,lock:g.chest?.phase,strokes:g.chest?.strokes,points:g.points,pearls:g.pearls,route:g.route,name:document.getElementById('playerResult')?.textContent}
    })
    report.players.push(result)
    assert.equal(result.route,'current')
    assert.equal(result.end,'won')
    assert.equal(result.lock,'done')
    assert.equal(result.strokes,3)
    assert.ok(result.points>1000)
    await shot(p,'meta-'+(i+1))
    if(!i){
      await click('#actions .primary')
      assert.equal(await p.evaluate(()=>diveState().state),'turn')
      await shot(p,'cambio')
      await click('#actions .outline')
    }
  }
  assert.equal(await p.locator('.results b').count(),0)
  assert.equal(await p.locator('.results div').count(),2)
  assert.ok(report.players[1].name.startsWith('<b>Mar</b>'))
  await click('#actions .primary')
  assert.equal(await p.evaluate(()=>diveState().state),'turn')
  await click('#close')
  assert.equal(await p.evaluate(()=>diveState().state),'home')
  await p.close()
}
try{
  const p=await page()
  await shot(p,'portada')
  await p.click('#audio');assert.equal(await p.getAttribute('#audio','aria-label'),'Activar sonido')
  await p.click('#audio')
  await p.click('#help');await shot(p,'ayuda')
  await p.keyboard.press('Escape')
  await mix(p);await media(p);console.log('OK · opciones, foto y grabación',report.sources)
  await qualities(p)
  await p.evaluate(()=>{
    const pad=window.fake={buttons:Array.from({length:16},()=>({pressed:false})),axes:[0,0],connected:true}
    navigator.getGamepads=()=>[pad]
    dispatchEvent(new Event('gamepadconnected'))
  })
  await p.evaluate(()=>fake.buttons[9].pressed=true)
  await wait(p,'play')
  await p.evaluate(()=>{fake.buttons[9].pressed=false;fake.axes=[.78,-.74];fake.buttons[0].pressed=true})
  await p.waitForFunction(()=>diveState().control.fast&&diveState().game.x>1.95&&diveState().game.y>1.1)
  await p.evaluate(()=>{fake.buttons[0].pressed=false;fake.axes=[-.76,.83]})
  await p.waitForFunction(()=>!diveState().control.fast&&diveState().game.x< -1.8&&diveState().game.y< -1)
  await p.evaluate(()=>fake.buttons[9].pressed=true)
  await wait(p,'pause')
  await p.evaluate(()=>fake.connected=false)
  report.gamepad='OK'
  await p.click('#actions button:last-child')
  await wait(p,'home')
  await p.close()
  console.log('OK · perfiles',report.profiles)
  for(const [width,height] of [[390,844],[320,568],[844,390],[1920,1080]]){
    const small=width<1000
    const q=await page({viewport:{width,height},isMobile:small,hasTouch:small})
    await shot(q,'inicio-'+width)
    await q.click('#setup')
    await shot(q,'ajustes-'+width)
    await q.click('[data-tab=party]')
    await q.selectOption('#players','4')
    await shot(q,'jugadores-'+width)
    await q.keyboard.press('Escape')
    await q.click('#manual')
    await wait(q,'play')
    await q.waitForFunction(()=>diveState().game.time>.5)
    await shot(q,'inmersion-'+width)
    if(small){
      await q.touchscreen.tap(width*.775,height*.64)
      await q.waitForFunction(()=>diveState().game.x>1.5&&diveState().game.y<-.45)
      const input=await q.context().newCDPSession(q)
      await input.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:3,x:width*.51,y:height*.4},{id:4,x:width*.81,y:height*.8}]})
      await q.waitForFunction(()=>diveState().control.fast)
      await input.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await q.waitForFunction(()=>!diveState().control.fast)
      report.multiTouch=true
    }
    await q.click('#pause');await shot(q,'pausa-'+width)
    report.controls.push({width,height,touch:small})
    await q.close()
  }
  console.log('OK · cuatro tamaños, vertical, horizontal y táctil')
  await team()
  console.log('OK · dos turnos, clasificación, ronda y salida',report.players)
  assert.deepEqual(report.errors,[])
}finally{
  fs.writeFileSync(out+'/interfaz.json',JSON.stringify(report,null,2))
  await browser.close()
}
