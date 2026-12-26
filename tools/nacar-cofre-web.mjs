// Real browser input for chest-specific paths not covered by the two full dives.
// Only the swim before the last pearl is shortened. The pickup, lock and lid
// are always driven by the same game loop and real browser events as in play.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'

const [source='Nacar.html',out='qa/nacar/cofre/dispositivos']=process.argv.slice(2)
fs.mkdirSync(out,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const report={errors:[],runs:[]}
async function start(mode,width,height,index){
  const touch=mode==='touch'
  const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,offline:true})
  p.on('pageerror',e=>report.errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')report.errors.push(m.text().slice(0,250))})
  await p.addInitScript(pad=>{
    localStorage.setItem('nacar.quality','eco')
    localStorage.setItem('nacar.muted','yes')
    if(pad){
      window.testPad={axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false})),connected:true}
      navigator.getGamepads=()=>[window.testPad]
    }
  },mode==='gamepad')
  await p.goto(pathToFileURL(source).href+'?qa')
  await p.click('#manual')
  await p.waitForFunction(()=>diveState().state==='play')
  await p.evaluate(index=>{
    const g=diveState().game,target=g.objects.filter(o=>o.kind==='pearl')[index]
    Object.assign(g,{x:target.x,y:target.y,distance:target.z-1.91,speed:4,pearls:8,chain:8,air:1.15})
    for(const o of g.objects)if(o.z<target.z)o.done=true
    document.getElementById('ocean').dispatchEvent(new PointerEvent('pointermove',{
      isPrimary:true,clientX:innerWidth*(.5+g.x/3.8*.4),clientY:innerHeight*(.5-g.y/2.35*.4)}))
    if(window.testPad)window.testPad.buttons[0].pressed=true
  },index)
  await p.waitForSelector('body[data-chest=pry] #lever')
  const snapshot=()=>p.evaluate(()=>{
    const {game:g,state}=diveState()
    return {state,phase:g.chest.phase,strokes:g.chest.strokes,stats:[g.time,g.air,g.points,g.pearls]}
  })
  const first=await snapshot()
  assert.ok(first.stats[1]<1.15&&first.stats[1]>0)
  assert.equal(first.strokes,0)
  const shot=async label=>{
    const clipped=await p.evaluate(()=>[...document.querySelectorAll('#hud button,#lockMeter')].filter(el=>{
      const b=el.getBoundingClientRect()
      return b.width&&(b.left<-.5||b.top<-.5||b.right>innerWidth+.5||b.bottom>innerHeight+.5)
    }).map(el=>el.id))
    assert.deepEqual(clipped,[])
    await p.screenshot({path:out+'/'+mode+'-'+width+'-'+label+'.jpg',quality:94})
  }
  const count=n=>p.waitForFunction(n=>diveState().game.chest.strokes===n,n,{timeout:3300})
  await shot('candado')
  if(touch){
    const session=await p.context().newCDPSession(p)
    const swipe=async(d,cancel=false)=>{
      const x=width*.62,y=height*.5
      const contact=(type,delta)=>session.send('Input.dispatchTouchEvent',{
        type,touchPoints:delta===undefined?[]:[{id:7,x,y:y+delta}]
      })
      await contact('touchStart',0)
      for(let k=1;k<=7;k++)await contact('touchMove',d*height*.3*k/7)
      await contact(cancel?'touchCancel':'touchEnd')
    }
    await swipe(-1)
    await swipe(.32,true)
    await p.waitForTimeout(370)
    assert.equal((await snapshot()).strokes,0)
    await swipe(1);await count(1)
    await p.touchscreen.tap(width*.5,height*.5);await count(2)
    await p.tap('#pause')
    assert.equal((await snapshot()).state,'pause')
    await p.tap('#actions .primary')
    await p.tap('#lever')
    await count(3)
    await p.waitForSelector('body[data-chest=lift] #lever')
    await shot('tapa')
    await swipe(-1)
  }else if(mode==='gamepad'){
    const control=async v=>{
      await p.evaluate(v=>{window.testPad.axes[1]=v;window.testPad.buttons[0].pressed=false},v)
      await p.waitForTimeout(160)
    }
    await p.waitForTimeout(420)
    assert.equal((await snapshot()).strokes,0)
    await control(0)
    await control(.95);await count(1)
    await p.waitForTimeout(580)
    assert.equal((await snapshot()).strokes,1)
    await control(0)
    await p.evaluate(()=>window.testPad.buttons[0].pressed=true)
    await count(2)
    await control(0)
    await control(.89);await count(3)
    await control(0)
    await p.waitForSelector('body[data-chest=lift] #lever')
    await control(-.91)
  }else{
    await p.keyboard.down('Space')
    await count(1)
    await p.keyboard.down('Space')
    await p.waitForTimeout(525)
    assert.equal((await snapshot()).strokes,1)
    await p.keyboard.up('Space')
    await p.keyboard.press('Space')
    await p.keyboard.press('Space')
    await count(3)
    await p.waitForSelector('body[data-chest=lift] #lever')
    await p.keyboard.press('Space')
  }
  await p.waitForFunction(()=>diveState().game.chest.phase==='treasure',null,{timeout:5500})
  await shot('abierto')
  await p.waitForSelector('#result')
  if(touch)await p.tap('#result')
  else await p.keyboard.press('Enter')
  await p.waitForSelector('body[data-state=end] #title')
  const last=await snapshot()
  assert.deepEqual(last.stats,first.stats)
  assert.equal(last.strokes,3)
  assert.equal(last.phase,'done')
  report.runs.push({mode,width,height,index,first,last})
  await p.close()
  console.log(mode,width,height,'OK')
}
try{
  await start('touch',390,844,8)
  await start('touch',740,360,11)
  await start('gamepad',1280,720,9)
  await start('keys',1024,768,12)
  assert.deepEqual(report.errors,[])
}finally{
  fs.writeFileSync(out+'/dispositivos.json',JSON.stringify(report,null,2))
  await browser.close()
}
