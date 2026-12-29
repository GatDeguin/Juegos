// Sesión de Chrome aislada. Compila en memoria sin publicar ni leer partidas.
// Se prueban planos del montaje y su continuidad con el motor del combate.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
const read=f=>readFileSync(f,'utf8'),data=f=>readFileSync('src/props/'+f).toString('base64')
const script=read('src/guion.txt').split('# pu')[1].split('# ')[0].trim().split(/\r?\n/)
const chapters=[]
for(const row of script){
 if(!row)continue
 const [who,es,en]=row.split('|')
 if(!isNaN(+who))chapters.push({no:+who,title:es,en,lines:[]})
 else chapters.at(-1).lines.push({who,es,en,time:4,audio:''})
}
const common=buildSync({entryPoints:['src/story.js'],target:'es2022',format:'iife',globalName:'JuegosTV',bundle:true,write:false,minify:true,charset:'utf8'}).outputFiles[0].text
const props={PLATEA_MAP:'data:image/webp;base64,'+data('platea.webp'),PULSO_FX:data('pulso-fx.mp3'),RING_KIT:data('esquina.bin'),RING_MESH:data('ring.bin'),RING_SKIN:JSON.parse(read('src/props/ring-textures.json')),PROP:data('pu.glb'),CHAPTERS:chapters,RADIO:{}}
const inline=Object.entries(props).map(([k,v])=>'const '+k+'='+JSON.stringify(v)+';').join('\n')
const base=read('src/base/pu.js').replaceAll('requestAnimationFrame(Ad);','')
 .replace('view: Qt, go: at,','view: Qt, stage:story.stage, go: at,')
const code=inline+common+'\nconst createStory=JuegosTV.createStory;\n'+base
const html=read('src/base/pu.html').replace('</style>',()=>'</style><style>'+read('src/story.css')+'</style>').replace('<!--MODULE-->',()=>'<script>'+code.replaceAll('</script','<\\/script')+'</script>')
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']})
try{
 const page=await browser.newPage({viewport:{width:900,height:506},permissions:[]})
 const errors=[]
 page.on('pageerror',e=>{console.log(e.stack?.slice(0,440));errors.push(e.message)})
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,460))})
 await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort())
 await page.goto('https://pulso.test/#qa')
 await page.waitForFunction(()=>window.pulso?.view,null,{timeout:30000})
 // Hold the signal for the final image even on a warm browser cache. The
 // first visible frame must already contain the face, haircut and skin.
 await page.waitForFunction(()=>JuegosTV.ringArt().ready)
 assert.ok(await page.evaluate(()=>{
  const textures=JuegosTV.ringArt(),scene=document.getElementById('scene')
  const desc=Object.getOwnPropertyDescriptor(textures,'ready')
  try{
   Object.defineProperty(textures,'ready',{get:()=>false})
   pulso.view.draw(.016,null,0)
   return getComputedStyle(scene).opacity==='0'
  }finally{Object.defineProperty(textures,'ready',desc)}
 }),'No presentar un personaje con materiales incompletos')
 const snapshot=async mode=>{
  const report=await page.evaluate(mode=>{
   const {view:w,stage}=pulso
   if(mode==='select')pulso.go('select')
   if(mode==='ring'){pulso.profile.cleared=4;pulso.start('arcade',4,-1,2335)}
   if(mode==='results'){
    const r=pulso.record
    for(let i=0;i<36000&&!r.done;i++)r.tick(0)
    if(!r.done)throw Error('Fin de combate no alcanzado')
    r.commit(pulso.profile)
    pulso.go('results')
   }
   if(mode==='watch'){
    pulso.activate('watch')
    if(!pulso.record.playback)throw Error('No se inició la repetición')
    for(let i=0;i<280&&!pulso.record.done;i++)pulso.record.tick(0)
   }
   if(mode==='finish'){
    const r=pulso.record
    for(let i=0;i<36000&&!r.done;i++)r.tick(0)
    if(!r.done||!r.valid())throw Error('Repetición no válida')
   }
   if(mode==='home')pulso.go('home')
   if(['intro','pair','end'].includes(mode)){
    const n=mode==='intro'?0:mode==='pair'?3:18
    const scene=CHAPTERS.find(c=>c.no===n)
    stage.draw(w,false,{scene,line:scene.lines[0],t:.71,index:0,progress:.39,level:.71,end:n===18},false,1)
   }else w.draw(.016,pulso.fight||null,0)
   const visible=[],all=[]
   w.scene.traverse(o=>{
    if(!o.isSkinnedMesh)return
    const targets=o.geometry.morphAttributes.position||[]
    if(!targets.some(t=>t.name?.startsWith('gnm_')))return
    let v=true
    for(let m=o;m;m=m.parent)v=v&&m.visible
    const item={actor:o.parent.name,id:o.uuid,channels:targets.map(t=>t.name),weights:o.morphTargetInfluences.slice(),verts:o.geometry.attributes.position.count}
    if(v)visible.push(item)
    all.push(item)
   })
   return {mode,visible,rigs:all.length,gl:w.renderer.getContext().getError()}
  },mode)
  if(process.env.PULSO_TEST_PREFIX)await page.screenshot({path:process.env.PULSO_TEST_PREFIX+'-'+mode+'.jpg',quality:91})
  console.log(mode,report.rigs,report.gl,report.visible.map(x=>x.actor))
  assert.equal(report.gl,0)
  return report
 }
 const menu=await snapshot('home')
 assert.ok(await page.evaluate(()=>{
  const {skins,crowd}=JuegosTV.ringArt()
  return getComputedStyle(document.getElementById('scene')).opacity==='1'&&
    !!skins.body&&!!skins.eyes&&Object.keys(skins).length>=6&&
    [crowd,...Object.values(skins)].every(t=>t.image?.naturalWidth>0)
 }),'El primer cuadro visible de Vega debe estar texturizado')
 const avatar=(await snapshot('home')).visible[0]
 console.log(avatar)
 assert.equal(avatar.actor,'Vega · cuadrilátero')
 assert.deepEqual(avatar.channels,['gnm_focus','gnm_strain','gnm_breath','gnm_blink','gnm_smile'])
 assert.equal(avatar.weights[4],0)
 assert.equal((await snapshot('select')).visible[0].actor,'Rival · cuadrilátero')
 const ring=await snapshot('ring')
 const frames=[ring,await snapshot('results'),await snapshot('watch'),await snapshot('finish'),await snapshot('intro'),await snapshot('pair'),await snapshot('end'),await snapshot('home')]
 for(const frame of frames){
  const fighter=frame.visible.find(x=>x.actor===avatar.actor)
  assert.equal(fighter?.id,avatar.id)
  assert.ok(fighter.weights.every(Number.isFinite))
 }
 assert.equal(ring.visible.length,2)
 assert.equal(frames.at(-2).visible.length,6)
 assert.equal(await page.evaluate(()=>pulso.profile.cleared),4)
 assert.ok(frames.some(f=>f.visible.find(x=>x.actor===avatar.actor).weights[2]!==avatar.weights[2]))
 const roster=new Set(),faces=new Set()
 for(let id=0;id<18;id++){
  const pair=[]
  for(const pick of [true,false]){
   const item=await page.evaluate(({pick,id})=>{
    const w=pulso.view
    if(pick){
     pulso.go('home');pulso.activate('practice')
     if(document.querySelector('.pick.chosen')?.dataset.act!=='rival'+id)pulso.activate('rival'+id)
     if(document.querySelectorAll('.pick .headpic').length!==18||document.querySelector('.pick.chosen')?.dataset.act!=='rival'+id)throw Error('Selección '+id)
    }else{
     pulso.start('practice',id,-1,2335)
     for(let i=0;i<260&&!pulso.record.done;i++)pulso.record.tick(0)
    }
    w.draw(.016,pulso.fight||null,0)
    const actors=[]
    w.scene.traverseVisible(o=>{if(o.userData?.rival!=null)actors.push(o)})
    if(actors.length!==1||w.renderer.getContext().getError())throw Error('Actores '+actors.length)
    const a=actors[0],body=a.children.find(o=>o.isSkinnedMesh),ribbon=a.getObjectByName('Cinta')
    const hair=[1,2,4].map(n=>a.getObjectByName('crop'+n)).find(x=>x.visible)
    const tint=a.getObjectByName('Cuero').geometry.attributes.color
    let rgb=[0,0,0]
    for(let i=0;i<tint.count;i++)for(let j=0;j<3;j++)rgb[j]+=tint.getComponent(i,j)
    // Compare the actual jaw, cheek and nose in bind space. Leave the
    // vertical breathing, speaking and blinking channels independent.
    const {position,atlasPoint}=body.geometry.attributes
    const shape=[]
    for(let i=0;i<position.count;i++){
      const y=atlasPoint.getY(i)/.159
      if(y<7.13||y>8.05||atlasPoint.getZ(i)<.17)continue
      shape.push(Math.round(1e4*position.getX(i)),Math.round(1e4*position.getZ(i)))
    }
    if(shape.length<100||!shape.every(Number.isFinite)||!a.getObjectByName('Protector bucal'))
      throw Error('Geometría facial incompleta en '+id)
    return {id:a.userData.rival,actor:body.uuid,skin:body.material.color.getHex(),shape,
     ribbon:ribbon.visible?ribbon.material.color.getHex():null,cut:hair?.name,hair:hair?.material.color.getHex(),rgb}
   },{pick,id})
   if(id===4&&process.env.PULSO_TEST_PREFIX)await page.screenshot({path:process.env.PULSO_TEST_PREFIX+(pick?'-pick-teo':'-spar-teo')+'.jpg',quality:92})
   pair.push(item)
  }
  assert.equal(pair[0].id,id)
  assert.deepEqual(pair[0],pair[1])
  const {hair,skin,rgb,ribbon}=pair[1]
  roster.add(JSON.stringify([hair,skin,rgb,ribbon]))
  faces.add(JSON.stringify(pair[1].shape))
  if(id===4){assert.equal(hair,0xdcaf58);assert.equal(ribbon,0x43c4f6);assert.ok(rgb[2]>rgb[1]&&rgb[1]>rgb[0])}
 }
 assert.equal(roster.size,18)
 assert.equal(faces.size,18)
 console.log('Sparring y selección coinciden en los 18 rivales')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
