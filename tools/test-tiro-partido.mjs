import assert from 'node:assert/strict'
import fs from 'node:fs'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
fs.mkdirSync('qa',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:{width:1024,height:620}})
const errors=[]
p.on('pageerror',e=>{console.error(e);errors.push(e.message)})
p.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(-850));errors.push(m.text().slice(0,95))}})
try{
const src=fs.readFileSync('tiro-libre.html','utf8').replaceAll('\r\n','\n')
const code=src.split('<script type="module">')[1].split('</script>')[0].replace("docs/tenis/","tenis/").replace('requestAnimationFrame(frame);\n}',`
 window.game={
 tick(n=1,h=1/60){for(let j=0;j<n;j++){real+=h;clock+=h;update(h,h,performance.now());visuals(h,h);cameraUpdate(h);hud(performance.now(),h)}return this.info()},
 info(){return {state,idx:shotIdx,k:play.kind,wind:wind.toArray(),pos:shot.B.toArray(),p:ball.p.toArray(),keeper:kp.z,wall:wall.filter(w=>w.on).length,events:ball.events?.map(e=>e.label),last:lastResult,active:match?.current,goal:goals,score:points,dt:ball.t}},
 render(){camera.updateMatrixWorld();if(composer)composer.render();else renderer.render(scene,camera)},
 start(id,n=1){S.play=id;S.players=n;S.shots=3;S.drill='ronda';startKb();return this.tick(10)},
 kick(x=play.lane,y=play.height,p=.8){aimX=x;aimY=y;startRunup(p,0,0,1);return this.tick(52)},
 stop(){for(let i=0;i<370;i++){if(['result','end','turn'].includes(state))break;this.tick()}return this.info()},
 next(){nextShot();return this.info()},
 // Puntos sintéticos en coordenadas de PoseLandmarker, sin solicitar cámara.
 camTest(){
  this.start('penal',6);setMode('cam')
  const t=performance.now()+1300
  const lm=Array.from({length:33},()=>({x:.5,y:.6,visibility:.99}))
  lm[0].y=.16;lm[11].y=lm[12].y=.29;lm[15].y=.3;lm[27].y=lm[28].y=.94
  for(let j=0;j<12;j++)onPose(lm,null,t+j*33)
  lm[28].y=.68
  for(let j=12;j<18;j++)onPose(lm,null,t+j*33)
  const launched=state==='flight'
  this.stop();nextShot()
  const handoff=state==='turn'
  lm[15].y=lm[16].y=.09
  for(let j=0;j<20;j++){
   const at=t+2500+j*50
   onPose(lm,null,at);clock+=.05;real+=.05;update(.05,.05,at)
  }
  return [match.rows.length,launched,handoff,match.current,state]
 },
 deliver(x,y,power){aimX=x;aimY=y;startRunup(power,0,0,1)},
 get sim(){return {avatar,match,delivery,ball,play,S,shot,field,flags,ballG,THREE,R}},
 }
}`)
const out=buildSync({stdin:{contents:code,resolveDir:process.cwd()},alias:{three:'three-tenis'},format:'esm',bundle:true,write:false,charset:'utf8'}).outputFiles[0].text
const html=fs.readFileSync('docs/tiro-libre.html','utf8').split('<script type="module">')[0]+'<script type="module">'+out.replaceAll('</script','<\\/script')+'</script></body></html>'
await p.route('http://localhost/**',async r=>{
 const name=new URL(r.request().url()).pathname.slice(1)
 if(name==='tiro-libre.html')return r.fulfill({body:html,contentType:'text/html; charset=utf-8'})
 if(name.startsWith('tenis/')||name==='vision/tasks.js')return r.fulfill({path:resolve('docs',name)})
 return r.fulfill({body:''})
})
await p.addInitScript(q=>{localStorage.setItem('tiroLibreCfg',JSON.stringify({q,autoQ:false}));let seed=71;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)},process.env.TL_QUALITY||'baja')
await p.goto('http://localhost/tiro-libre.html')
await p.waitForFunction(()=>window.game&&document.querySelector('#lightSel').dataset.sky,null,{timeout:60000})
const snap=async(name,frames=5)=>{await p.evaluate(n=>{game.tick(n);game.render()},frames);await p.screenshot({path:'qa/tl-new-'+name+'.jpg',quality:90})}

await p.click('#teamBtn')
await p.selectOption('#playersSel','2')
await p.selectOption('#lengthSel','7')
await p.selectOption('#playSel','copa')
await p.fill('#nameIn','Luna')
await p.selectOption('#clubSel','2')
await p.locator('#slots button').nth(1).click()
await p.fill('#nameIn','Sol')
await p.selectOption('#legSel','L')
await p.selectOption('#faceSel','4')
await p.selectOption('#skinSel','3')
await p.click('#readyBtn')
await p.click('#kbBtn')
const kinds=['penal','libre','corner','pase','centro','lateral','larga']
const shots=[],contacts=[]
for(let n=0;n<14;n++){
 const state=await p.evaluate(()=>game.tick(3))
 assert.equal(state.state,'aim')
 assert.equal(state.idx,1+Math.floor(n/2))
 assert.equal(state.active,n%2)
 assert.equal(state.k,kinds[n>>1])
 assert.equal(await p.inputValue('#footSel'),n%2?'L':'R')
 assert.ok((await p.textContent('#owner')).includes(n%2?'Sol':'Luna'))
 if(n%2){
  for(const key of ['pos','wind','wall'])assert.deepEqual(state[key],shots[n-1][key])
 }
 shots.push(state)
 if(state.k==='penal'){assert.equal(state.pos[2],11);assert.equal(state.wall,0);assert.ok(state.keeper<.1)}
 if(n===0){
  await p.keyboard.down('ArrowRight');await p.evaluate(()=>game.tick(38));await p.keyboard.up('ArrowRight')
  await p.keyboard.down('Space');await p.evaluate(()=>game.tick(55));await p.keyboard.up('Space')
 }else if(n===1){
  await p.mouse.move(91,77);await p.evaluate(()=>game.tick(1));const pt=await p.locator('#shootBtn').boundingBox()
  await p.mouse.move(pt.x+pt.width/2,pt.y+pt.height/2);await p.mouse.down();await p.evaluate(()=>game.tick(50));await p.mouse.up()
 }else await p.evaluate(()=>game.kick())
 const result=await p.evaluate(()=>game.stop())
 assert.equal(result.state,'result',JSON.stringify(result))
 if(['corner','pase','centro'].includes(state.k))contacts.push(...result.events)
 console.log(n,state.k,result.events.join(','))
 const after=await p.evaluate(()=>{
  for(let i=0;i<160;i++){
   const o=game.tick(1,.05)
   if(['turn','end','replay'].includes(o.state))return o.state
  }
 })
 if(after==='replay'){
  await p.evaluate(()=>game.tick(5));await p.keyboard.press('Enter')
 }
 if(n<13){
  assert.equal(await p.isVisible('#turn'),true)
  if(n===0)await snap('handoff',2)
  if(n%2)await p.keyboard.press('Enter');else await p.click('#nextReady')
 }
}
assert.equal(await p.isVisible('#end'),true)
assert.equal(await p.locator('#finalTable li').count(),2)
assert.ok(contacts.includes('Cabezazo')&&contacts.some(e=>['De primera','Volea'].includes(e)))
assert.deepEqual(await p.evaluate(()=>game.sim.match.rows.map(r=>r.log.length)),[7,7])
await snap('final',1)
await p.click('#againBtn')
assert.deepEqual(await p.evaluate(()=>game.sim.match.rows.map(r=>r.points)),[0,0])
await p.click('#pauseBtn')
await p.click('#backHome')
assert.equal(await p.inputValue('#nameIn'),'Luna')
const miss=await p.evaluate(()=>{game.start('corner');game.kick(4.6,2.4);return game.stop()})
assert.ok(!miss.events.includes('Cabezazo')&&miss.last!=='goal')
console.log('Turnos, 14 jugadas, revancha y centro fuera del alcance OK')

assert.deepEqual(await p.evaluate(()=>game.camTest()),[6,true,true,1,'aim'])
console.log('Seis perfiles, patada con puntos sintéticos y relevo levantando las manos OK')
// El compañero debe tocar con la superficie animada que corresponde al
// remate. Volver al inicio conserva la semilla y limpia los cambios de vestuario.
await p.reload()
await p.waitForFunction(()=>window.game&&document.querySelector('#lightSel').dataset.sky,null,{timeout:90000})
const finishes=await p.evaluate(()=>{
 const result=[]
 for(const foot of ['R','L'])for(const type of ['corner','centro','pase']){
  for(const [x,y,power] of [[0,1.93,.82],[0,1.45,.81],[0,.25,.8],[0,.83,.8],[.85,1.85,.86],[-.52,.28,.79]]){
   game.sim.S.squad[0].foot=foot
   game.start(type)
   game.deliver(x,y,power)
   game.tick(55)
   const {delivery,field,flags,ball,ballG,THREE,R}=game.sim
   if(!delivery?.valid){result.push({type,foot,miss:'fuera'});continue}
   for(let i=0;i<180&&ball.t<delivery.time-.32;i++)game.tick(1)
   let turn=0,prior
   const direction=()=>field.map(o=>o.rig.J.rs.clone().sub(o.rig.J.ls).setY(0).normalize())
   const track=()=>{
    const axes=direction()
    if(prior)for(let k=0;k<axes.length;k++)if(k!==1)turn=Math.max(turn,axes[k].angleTo(prior[k]))
    prior=axes
   }
   for(let j=0;j<18&&ball.t<delivery.time-.066;j++){game.tick(1);track()}
   for(let j=0;j<27&&!flags.assist;j++){
    game.tick(1,1/240)
    track()
   }
   if(!flags.assist){result.push({type,foot,miss:flags.block?'desvío':'sin contacto'});continue}
   const rig=field[1].rig,head=flags.assist==='Cabezazo',mesh=head?rig.portrait:rig.mesh
   rig.g.updateMatrixWorld(true);mesh.skeleton.update();ballG.updateMatrixWorld(true)
   const inv=ballG.matrixWorld.clone().invert().multiply(mesh.matrixWorld)
   const g=mesh.geometry,cache=[],origin=new THREE.Vector3(),pt=origin.clone(),tri=new THREE.Triangle()
   const at=k=>{const i=g.index.getX(k);return cache[i]??=mesh.getVertexPosition(i,new THREE.Vector3()).applyMatrix4(inv)}
   let nearest=Infinity,hit=Infinity,material
   for(const group of g.groups)for(let j=group.start;j<group.start+group.count;j+=3){
    tri.set(at(j),at(j+1),at(j+2)).closestPointToPoint(origin,pt)
    const d=pt.length()
    if(d<nearest){nearest=d;material=group.materialIndex}
    if(group.materialIndex===(head?3:5))hit=Math.min(hit,d)
   }
   result.push({type,foot,finish:flags.assist,material,turn,mm:(nearest-R)*1000,surface:(hit-R)*1000})
   for(let j=0;j<30;j++){game.tick(1);track()}
   result.at(-1).turn=turn
  }
 }
 return result
})
fs.writeFileSync('qa/tiro-remates.json',JSON.stringify(finishes,null,2))
const completed=finishes.filter(x=>x.finish)
assert.equal(finishes.length,36)
for(const s of finishes.filter(x=>!x.finish))assert.equal(s.miss,'desvío',JSON.stringify(s))
for(const name of ['Cabezazo','Volea','De primera'])assert(completed.some(x=>x.finish===name),name)
for(const foot of ['R','L'])assert.ok(completed.filter(x=>x.foot===foot).length>=12,JSON.stringify(finishes))
for(const s of completed){
 assert.ok(Math.abs(s.mm)<10&&Math.abs(s.surface)<10,JSON.stringify(s))
 assert.ok(s.turn<25*Math.PI/180,JSON.stringify(s))
 if(s.finish!=='Cabezazo')assert.equal(s.material,5)
}
console.log('Recepciones con contacto en la malla',completed.length,'de',finishes.length)
if(errors.length)throw Error('Browser errors: '+errors.join())
}finally{await browser.close()}
