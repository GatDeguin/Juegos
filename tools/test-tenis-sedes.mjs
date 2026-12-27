import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {checkGrip} from './test-tenis-grip.mjs'
import {mkdirSync} from 'node:fs'
mkdirSync('qa',{recursive:true})
const b=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({viewport:{width:1280,height:720}})
const errors=[]
p.on('pageerror',e=>{console.error(e.message,e.stack?.slice(0,260));errors.push(e.message)})
p.on('console',m=>{if(m.type()==='error'||/GL_INVALID/.test(m.text())){console.log(m.text().slice(-630));errors.push(m.text().slice(-450))}})
const snap=async k=>{await p.waitForTimeout(350);await p.screenshot({path:'qa/tv-'+k+'.jpg',quality:94,timeout:90000})}
const click=async sel=>p.locator(sel).click({timeout:90000})
const choose=async (k,v)=>click('[data-k="'+k+'"] [data-v="'+v+'"]')
const go=async()=>{await p.goto(pathToFileURL(resolve('Tenis-Offline.html')).href);await p.waitForFunction(()=>window.__tenis?.hdr&&!document.querySelector('#load'),null,{timeout:90000})}
const option=(k,i)=>click('[data-option="'+k+'"]:nth-child('+(i+1)+')')
try{
await go()
await click('#avatarBtn')
await p.fill('#nick','Paz')
await option('sex',1)
await option('face',2)
await option('hand',1)
await option('style',2)
await option('pattern',1)
await option('hair',2)
await option('color',4)
await option('bottom',3)
await option('skin',3)
await option('frame',7)
await click('#modelRight')
await snap('perfil')
await click('#modelZoom')
await click('#modelZoom')
assert.equal(await p.textContent('#modelZoom'),'Cuerpo entero')
await snap('rostro')
await click('#modelZoom')
await option('slot',1)
await p.fill('#nick','Nico')
await option('sex',0)
await option('face',3)
await option('style',0)
await option('color',5)
await click('#kitSave')
await click('#avatarBtn')
await click('#kitReset')
await p.keyboard.press('Escape')
await go()
await click('#avatarBtn')
assert.equal(await p.inputValue('#nick'),'Paz')
assert.equal(await p.textContent('[data-option="face"][aria-pressed="true"]'),'03')
await p.setViewportSize({width:390,height:844})
await p.waitForTimeout(220)
assert.ok(await p.evaluate(()=>['dressing','modelOpts','modelSlot','modelActions'].every(k=>{
  const e=document.getElementById(k)
  return e.scrollWidth<=e.clientWidth+1
})))
await snap('movil')
await click('#kitCancel')
await p.setViewportSize({width:1280,height:720})
await choose('mode','vs')
await click('#play')
await click('#viewBtn')
await snap('partido')
const info=await p.evaluate(()=>{
 const t=window.__tenis
 return {names:t.sc.names,follow:t.S.follow,players:t.players.map(p=>[
  p.rig.sex,p.hand,p.color,p.rig.opts.style,p.rig.opts.skin,p.racket.userData.fm.color.getHex(),
  p.povR.opts.trim===p.rig.opts.trim,p.rig.rostro.geometry.userData.gnm.id,p.rig.rostro.mesh.isSkinnedMesh,p.rig.rostro.mesh.morphTargetInfluences.length])}
})
assert.deepEqual(info.names,['Paz','Nico'])
assert.ok(info.follow)
assert.deepEqual(info.players[0],['f','left',0x00ae88,'tail',0xdcb79c,0xe82571,true,8,true,5])
assert.deepEqual(info.players[1],['m','right',0x8246bd,'short',0xeed2bd,0x38d1ff,true,6,true,5])
console.log('Agarre con perfiles personalizados',await p.evaluate(checkGrip))
await p.keyboard.press('Escape')
await choose('mode','single')
await choose('gfx','alto')
for(const [v,t,s] of [['andes','dia','arcilla'],['ciudad','noche','pasto'],['bahia','tarde','duro'],['central','dia','duro']]){
 await choose('venue',v)
 await choose('surface',s)
 await choose('tod',t)
 await p.waitForFunction(()=>!!__tenis.hdr&&document.querySelector('#skyMsg').classList.contains('hide'),null,{timeout:90000})
 await click('#play')
 await p.mouse.move(784,389)
 await p.waitForTimeout(380)
 await snap(v+'-alto')
 assert.equal(await p.evaluate(()=>__tenis.scene.children.filter(o=>o.name.startsWith('Sede ·')&&o.visible).length),1)
 await p.keyboard.press('v')
 assert.equal(await p.evaluate(()=>__tenis.S.follow),false)
 await snap(v+'-pov')
 await p.keyboard.press('v')
 await p.keyboard.press('Escape')
}
assert.deepEqual(errors,[])
console.log('Vestuario, persistencia, 4 sedes, cámara individual y dividida OK')
}finally{await b.close()}
