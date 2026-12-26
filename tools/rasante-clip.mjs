import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {seed,dt,start} from '../src/rasante/flight.mjs'
import {newCanopy,steer,finalTick} from '../src/rasante/parachute.mjs'
import {atTime} from '../src/rasante/ghost.mjs'
import {run} from './rasante-flight.mjs'
import {soundtrack,audioTrack} from './rasante-audio.mjs'
import {exitFrame} from '../src/rasante/exit.mjs'
const descent=process.argv.includes('--descent')
const pairs=process.argv.includes('--pairs')
const pov=process.argv.includes('--pov')
const sound=pov||descent||process.argv.includes('--sound')
const tour=pov||pairs||descent||process.argv.includes('--tour')
const duel=process.argv.includes('--duel')
const revision=process.argv.includes('--rsi4')
const replay=tour||duel||revision||process.argv.includes('--replay')
const folder=pov?(process.env.RASANTE_CLIP_DIR||'qa/rasante/guantes/video/'):pairs?process.env.RASANTE_CLIP_DIR:sound?(process.env.RASANTE_CLIP_DIR||(descent?'qa/rasante/descenso/':'qa/rasante/rsi7/')):tour?'qa/rasante/rsi5/':revision?'qa/rasante/rsi4/':duel?'qa/rasante/rsi3/':replay?'qa/rasante/rsi2/':'qa/rasante/'
fs.mkdirSync(folder,{recursive:true})
const name=folder+(descent?'Descenso.mp4':sound&&!tour?'Ojo-de-Hielo.mp4':'Rasante.mp4')
const hash=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const file=process.env.RASANTE_CAPTURE_BUILD||'Rasante-Offline.html'
const build=hash(file)
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 p.on('pageerror',e=>console.log(e))
 await p.goto(pathToFileURL(file).href+'?qa=1')
 await p.click('[data-do=ice]');await p.click('[data-do=keys]')
 await p.waitForSelector('.ready')
 await p.waitForTimeout(500)
 if(replay){
  const capture=JSON.parse(fs.readFileSync(duel?'qa/rasante/rsi3/duelo.json':'informes/rasante/teclas.json'))
  if(!duel){
   const expected=JSON.parse(fs.readFileSync('informes/rasante/vuelo-rsi5.json'))
   capture.f=expected.f
   capture.inputs=capture.inputs.slice(0,expected.frames-1)
  }
  if(duel)await p.evaluate(track=>window.rival=track,capture.inputs.map((_,i)=>atTime(capture.opponent,i*dt)))
  await p.evaluate(capture=>{
   const g=__flight,{history,f,inputs}=g.current
   for(const [turn,dive] of capture.inputs){
    g.step(f,{turn,dive});history.push(g.frame(f));inputs.push([turn,dive])
   }
   if(!f.done||Math.abs(f.best-capture.f.best)>1e-6)throw Error('La repetición difiere de la toma')
   g.finish()
  },capture)
 }else{
 // Keyboard run in the actual page. The replay reads recorded physics states.
 await p.evaluate(()=>{
  const key=(code,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}))
  key('Space',true);key('Space',false)
  let last=''
  function act(){
   const {f,state}=__flight.current
   if(state==='pull'){key('Space',true);key('Space',false);return}
   if(state!=='flight')return
   const s=f.s
   const code=s>1498&&s<1534?'ArrowLeft':s>1541&&s<1624?'ArrowRight':s>1720&&s<1762?'ArrowLeft':s>1859&&s<1868?'ArrowUp':''
   if(last!==code){
    if(last)key(last,false)
    if(code)key(code,true)
    last=code
   }
   requestAnimationFrame(act)
  }
  act()
 })
 }
 await p.waitForFunction(()=>__flight.current.state==='finish',null,{timeout:75000})
 const log=await p.evaluate(()=>{const {history,inputs,f}=__flight.current;return {f,inputs,frames:history.length}})
 if(log.f.crashes)throw Error('Pasada con un impacto. Revisar antes de grabar.')
 console.log(replay?'Repetición del teclado':'Juego real, teclas automatizadas',log.frames,log.f.arc,log.f.best)
 fs.writeFileSync(folder+'teclas.json',JSON.stringify({seed,dt,initial:start('ice'),...log}))
 await p.exposeFunction('still',(s,img)=>fs.writeFileSync(folder+s+'.jpg',Buffer.from(img.split(',')[1],'base64')))
 const data=[],sync=[]
 let avc
 await p.exposeFunction('save',({key,chunk,desc})=>{
   data.push(Buffer.from(chunk,'base64'))
   if(key)sync.push(data.length)
   if(desc)avc=Buffer.from(desc,'base64')
 })
 if(tour){
  const {frames,f}=run('valley')
  if(!f.done||f.crashes)throw Error('Revisar recorrido completo')
  const leap=Array.from({length:66},(_,i)=>exitFrame(frames[0],i-66))
  const c=newCanopy(),turns=[{...c}]
  while(c.ticks<finalTick){
   const turn=descent?(c.ticks<190?0:c.ticks<414?.54:c.ticks<685?-.46:0):(c.ticks<288?.81:-.63)
   steer(c,turn);turns.push({...c})
  }
  await p.evaluate(([frames,turns,descent])=>{window.longRun=frames;window.brakes=turns;window.descent=descent},[leap.concat(frames),turns,descent])
  await p.evaluate(x=>window.pairs=x,pairs)
  await p.evaluate(x=>window.onlyHelmet=x,pov)
 }
 await p.evaluate(async()=>{
  const b64=b=>{let s=''; for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)}
  window.writes=[];window.mix=[]
  const enc=window.enc=new VideoEncoder({output(chunk,meta){
     const out=new Uint8Array(chunk.byteLength);chunk.copyTo(out)
     const desc=meta.decoderConfig?.description
     writes.push(save({chunk:b64(out),key:chunk.type==='key',desc:desc?b64(new Uint8Array(desc)):null}))
  },error:e=>{throw e}})
  enc.configure({codec:'avc1.4d401f',width:1280,height:720,bitrate:12500000,framerate:30,latencyMode:'realtime',avc:{format:'avc'},hardwareAcceleration:'prefer-software'})
  const {current:{history:h,view}}=__flight
  const world=document.querySelector('#world')
  view.resize('high')
  const stillAt=async(n,m,name)=>{
   const j=h.findIndex(a=>a.s>=n)
   view.render(h[j],m,false,0,{ghost:window.rival?.[j]})
   await still(name,world.toDataURL('image/jpeg',.96))
  }
  await stillAt(1612,'chase','giro')
  await stillAt(1651,'chase','arco')
  await stillAt(1651,'pov','casco')
  await stillAt(1915,'chase','espejo')
  await stillAt(1930,'front','ras')
  const k=h.length-1441
  // A 12 second cut of the long route. Keep 1:1 simulation speed within each shot.
  const cuts=window.onlyHelmet?[[0,1538,'pov']]:window.pairs?[[0,1490,'chase'],[120,1815,'chase'],[240,3000,'chase']]:[[0,-10,'chase'],[26,310,'chase'],[52,1098,'pov'],[72,1604,'chase'],[96,1653,'pov'],
   [124,1862,'chase'],[160,1910,'front'],[181,2084,'pov'],[219,3050,'chase'],[253,3980,'chase']]
  const tour=window.longRun
  const shots=tour&&cuts.map(([start,s,mode])=>({start,mode,index:tour.findIndex(a=>a.s>=s)}))
  let prev
  for(let i=0;i<360;i++){
   let shot
   if(tour){
    shot=window.descent?{mode:'chase'}:shots.findLast(a=>a.start<=i)
    const last=tour.length-1
    const index=window.descent?last+window.brakes.length-1-(359-i)*4:shot.index+(i-shot.start)*4
    const f=tour[Math.min(index,last)]
    view.render(f,shot.mode,false,Math.max(0,index-last)*__flight.dt,{sail:window.brakes[index-last]})
    if(window.descent&&[169,304,358].includes(i))await still('planeo-'+i,world.toDataURL('image/jpeg',.96))
    const sail=window.brakes[index-last]
    window.mix.push({f,mode:shot.mode,landed:index>last,bank:sail?.bank,brake:sail?.brake})
   }else{
    const f=h[k+4*i]
    shot=__flight.highlight(f.s,i/30,true)
    window.mix.push({f,mode:shot.mode,landed:false})
    view.render(f,shot.mode,false,0,{ghost:window.rival?.[k+4*i],orbit:shot.orbit})
   }
   const frame=new VideoFrame(world,{timestamp:Math.round(i*1e6/30),duration:33333})
   enc.encode(frame,{keyFrame:i%60===0||shot.mode!==prev})
   frame.close()
   prev=shot.mode
   if(enc.encodeQueueSize>6)await new Promise(r=>enc.addEventListener('dequeue',r,{once:true}))
   if(i%24===0)await new Promise(r=>setTimeout(r,0))
  }
  await enc.flush();await Promise.all(writes);enc.close()
 })
 if(!avc||data.length!==360)throw Error('Faltan cuadros en la exportación')
 const audio=sound?await soundtrack(p):null
 // Same 30 fps AVC container layout as the Desnivel QA utility.
 const cat=(...xs)=>Buffer.concat(xs.map(x=>Buffer.isBuffer(x)?x:Buffer.from(x)))
 const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
 const u16=n=>{const b=Buffer.alloc(2);b.writeUInt16BE(n);return b}
 const z=n=>Buffer.alloc(n)
 const box=(type,...xs)=>{const data=cat(type,...xs);return cat(u32(4+data.length),data)}
 const full=(type,...xs)=>box(type,z(4),...xs)
 const M=cat(u32(65536),z(12),u32(65536),z(12),u32(1073741824))
 const n=data.length
 const ftyp=box('ftyp','isom',u32(512),'isomiso2avc1mp41')
 const mvhd=full('mvhd',z(8),u32(30),u32(n),u32(65536),u16(256),z(10),M,z(24),u32(audio?3:2))
 const tkhd=box('tkhd',u32(7),z(8),u32(1),z(4),u32(n),z(16),M,u32(1280*65536),u32(720*65536))
 const mdhd=full('mdhd',z(8),u32(30000),u32(n*1000),u16(0x55c4),z(2))
 const hdlr=full('hdlr',z(4),'vide',z(12),'Rasante',z(1))
 const vmhd=box('vmhd',u32(1),z(8)),dinf=box('dinf',full('dref',u32(1),box('url ',u32(1))))
 const desc=box('avc1',z(6),u16(1),z(16),u16(1280),u16(720),u32(4718592),u32(4718592),z(4),u16(1),z(32),u16(24),u16(65535),box('avcC',avc))
 function movie(offset){
   const table=box('stbl',full('stsd',u32(1),desc),full('stts',u32(1),u32(n),u32(1000)),
     full('stss',u32(sync.length),...sync.map(u32)),full('stsc',u32(1),u32(1),u32(n),u32(1)),
     full('stsz',z(4),u32(n),...data.map(b=>u32(b.length))),full('stco',u32(1),u32(offset)))
   const track=audio?audioTrack(audio,offset+data.reduce((sum,d)=>sum+d.length,0),{cat,box,full,u32,u16,z,M,dinf,n}):z(0)
   return box('moov',mvhd,box('trak',tkhd,box('mdia',mdhd,hdlr,box('minf',vmhd,dinf,table))),track)
 }
 fs.writeFileSync(name,cat(ftyp,movie(ftyp.length+movie(0).length+8),box('mdat',...data,...(audio?.packets||[]))))
 if(audio){
  const bytes=fs.readFileSync(name)
  await p.evaluate(async src=>{
   const ctx=new OfflineAudioContext(2,1,48000)
   const audio=await ctx.decodeAudioData(Uint8Array.from(atob(src),ch=>ch.charCodeAt(0)).buffer)
   if(audio.numberOfChannels!==2||Math.abs(audio.duration-12)>.1||!audio.getChannelData(0).some(x=>Math.abs(x)>.015))throw Error('Falló la comprobación del audio')
  },bytes.toString('base64'))
 }
 await p.goto(pathToFileURL(name).href)
 const result=await p.evaluate(async()=>{
  const v=document.querySelector('video');v.muted=true
  if(!v.readyState)await new Promise(ok=>v.onloadedmetadata=ok)
  for(const t of [.1,v.duration/2,v.duration-.12]){
    await new Promise(ok=>{v.onseeked=ok;v.currentTime=t})
  }
  return [v.videoWidth,v.videoHeight,v.duration,v.error?.message]
 })
 console.log(result)
 if(tour&&(sound||pairs)){
  assert(result[0]===1280&&result[1]===720&&Math.abs(result[2]-12)<.1&&!result[3])
  assert.equal(hash(file),build,'El juego cambió durante la captura')
  fs.writeFileSync(folder+(descent?'descent.json':'clip.json'),JSON.stringify({build,hash:hash(name),duration:result[2],stereo:!!sound}))
 }
}finally{await browser.close()}
