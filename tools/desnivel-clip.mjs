import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import {blocks,step,createRace} from '../src/desnivel/race.mjs'
const drive=(r,obstacles)=>{
  const next=obstacles.find(([s])=>s>=r.s-1.25&&s<r.s+20)
  const goal=next?(next[1]<0?1:-1)*1.9:0
  return {turn:Math.max(-1,Math.min(1,(goal-r.x)*.66)),go:1,brake:0,jump:r.s>733&&r.s<740&&!r.hold}
}
const r=createRace(),frames=[]
// Versión sin interfaz. Usar 360 fotogramas del juego y 90 de la cámara
// lateral en la repetición, sin escalado ni captura de la cámara física.
const falls=process.argv.includes('--caidas')
const cine=process.argv.includes('--cine')
const pov=process.argv.includes('--pov')
const environment=process.argv.includes('--entorno')
const clean=falls||cine||pov||environment||process.argv.includes('--limpio')
const fullHD=process.argv.includes('--1080')
const width=fullHD?1920:1280,height=fullHD?1080:720
const edit=environment?[[2,60,'pov'],[132,51,'chase'],[244,51,'pov'],[504,51,'chase'],
  [724,69,'pov'],[1086,60,'pov'],[1245,51,'chase']]:
  pov?[[42,75],[133,69],[233,66],[712,105],[920,78],[1082,57]]:
  cine?[[45,51,'chase'],[136,45,'pov'],[236,54,'pov'],[707,57,'pov'],
  [744,51,'chase'],[920,48,'chase'],[952,54,'pov']]:
  [[46,54,'pov'],[137,54,'pov'],[287,60,'chase'],[590,60,'chase'],
  [706,60,'pov'],[745,72,'chase']]
let segment=0,used=0
for(let i=0;i<24000&&!r.done;i++){
  const u=drive(r,blocks)
  if(pov&&r.s>=54&&r.s<62){u.go=0;u.brake=.84}
  step(r,u,1/120)
  const s=r.s
  if(i%4)continue
  if(clean){
    if(segment<edit.length&&s>=edit[segment][0]){
      frames.push(environment?[r.s,edit[segment][2],{...r}]:pov?[r.s,'pov',{...r}]:[r.s-.00001,edit[segment][2]])
      if(++used===edit[segment][1]){segment++;used=0}
    }
  }else if(s>=726&&s<826)frames.push([r.s-.00001,s<746?'pov':'chase'])
}
if(environment){
  const {incidents}=await import('./desnivel-caidas.mjs')
  const {frames:states,impact}=incidents().block
  const cut=Array.from({length:57},(_,i)=>{
    const state=states[impact-76+3*i]
    return [state.s,'chase',state]
  })
  frames.splice(162,0,...cut)
}
if(!r.done||r.falls||clean&&frames.length!==(pov||environment?450:360))throw Error('Descenso incompleto')
if(!pov&&!environment)for(let i=0;i<(clean?90:160);i++)frames.push([(clean?.91:0)+i/60,'replay'])
if(falls){
  // Un mismo choque desde las dos vistas, al 75 % y sin interfaz.
  const {incidents}=await import('./desnivel-caidas.mjs')
  const shots=incidents()
  frames.length=0
  for(const label of ['block','wall','drop']){
    const {frames:states,impact}=shots[label]
    for(const mode of ['chase','pov'])for(let i=0;i<75;i++){
      const state=states[impact-90+i*3]
      frames.push([state.s,mode,state])
    }
  }
}
console.log(frames.length,'imágenes')
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const output=process.env.DESNIVEL_QA||'qa/desnivel/rsi/'
fs.mkdirSync(output,{recursive:true})
const name=output+(environment?'Desnivel-Entorno':falls?'Desnivel-Caidas':pov?'Desnivel-POV':cine?'Desnivel-Cine':process.argv.includes('--praga')?'Desnivel-Praga':clean?'Desnivel-Relieve':'Desnivel-Praga-RSI')+(fullHD?'-1080p':'')+'.mp4'
try{
 const p=await browser.newPage({viewport:{width,height}})
 p.on('pageerror',console.log)
 await p.goto(pathToFileURL('Desnivel-Offline.html').href+'#qa')
 await p.click('#keyboard');await p.click('#pov');await p.click('#start')
 await p.waitForTimeout(950)
 await p.evaluate(([src,blocks])=>{
  window.requestAnimationFrame=()=>1
  const driver=eval(src)
  const note=document.createElement('aside')
  document.body.append(note)
  note.style.cssText='position:fixed;bottom:40px;left:45px;font:italic 900 18px Race,sans-serif;letter-spacing:.6px;color:#fffef5;background:#080e12df;padding:7px 16px;border-left:5px solid #d5ff21;white-space:nowrap'
  window.go=([s,mode])=>{
    note.textContent='DESNIVEL   /   CONTROL SIMULADO'
    if(mode==='replay'){
      note.style.bottom='112px'
      if(__dh.page==='ride'){
        __dh.simulate(r=>driver(r,blocks),1280)
        document.querySelector('#replay').click()
      }
      const seek=document.querySelector('#scrub')
      seek.value=(.42+s)/4.6*1000
      seek.dispatchEvent(new Event('input'))
      note.textContent+='   /   0,5×'
      return
    }
    if(s>=733&&s<746)note.textContent+='   /   SALTO ↑'
    if(__dh.view!==mode)document.querySelector('#swap').click()
    __dh.simulate(r=>driver(r,blocks),s)
  }
 },[String(drive),blocks])
 await p.waitForTimeout(150)
 const data=[],sync=[]
 let avc
 await p.exposeFunction('save',({key,chunk,desc})=>{
   data.push(Buffer.from(chunk,'base64'))
   if(key)sync.push(data.length)
   if(desc)avc=Buffer.from(desc,'base64')
 })
 await p.evaluate(({width,height,full})=>{
  window.recordFrame=(f,i,keyFrame)=>{
    if(f[2]){
      if(__dh.view!==f[1])document.querySelector('#swap').click()
      delete __dh.r.fall
      Object.assign(__dh.r,f[2])
      __dh.simulate(()=>{},0)
    }else go(f)
    const c=document.querySelector('#world')
    if(c.width!==width||c.height!==height)throw Error('Cambió la resolución')
    if((!f[2]&&__dh.r.falls)||(f[1]!=='replay'&&Math.abs(__dh.r.s-f[0])>.001))throw Error('Toma desfasada')
    const v=new VideoFrame(c,{timestamp:Math.round(i*1e6/30)})
    enc.encode(v,{keyFrame});v.close()
    if(enc.encodeQueueSize>5)return enc.flush()
  }
  const b64=b=>{let s=''; for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)}
  window.writes=[]
  const enc=window.enc=new VideoEncoder({output(chunk,meta){
     const out=new Uint8Array(chunk.byteLength);chunk.copyTo(out)
     const desc=meta.decoderConfig?.description
     writes.push(save({chunk:b64(out),key:chunk.type==='key',desc:desc?b64(new Uint8Array(desc)):null}))
  },error:e=>{throw e}})
  enc.configure({codec:full?'avc1.4d4029':'avc1.4d401f',width,height,bitrate:full?24000000:9000000,framerate:30,latencyMode:'realtime',avc:{format:'avc'},hardwareAcceleration:'prefer-software'})
  window.add=async([img,i,keyFrame])=>{
    const pic=new Image();pic.src=img;await pic.decode()
    const v=new VideoFrame(pic,{timestamp:Math.round(i*1e6/30)});enc.encode(v,{keyFrame});v.close()
  }
 },{width,height,full:fullHD})
 for(let i=0;i<frames.length;i++){
   const f=frames[i]
   const key=i%60===0||Math.abs(f[0]-frames[i-1][0])>5||f[1]!==frames[i-1][1]
   if(clean){
     await p.evaluate(args=>recordFrame(...args),[f,i,key])
     if(key)console.log(i,Math.round(f[0]),f[1])
     continue
   }
   await p.evaluate(f=>go(f),f)
   const shot=await p.screenshot({type:'jpeg',quality:94})
   if(i%60===0)console.log(i,Math.round(f[0]))
   if([9,31,38,94,199,240,274,308].includes(i))fs.writeFileSync(output+'clip-'+i+'.jpg',shot)
   await p.evaluate(args=>add(args),['data:image/jpeg;base64,'+shot.toString('base64'),i,key])
 }
 await p.evaluate(async()=>{await enc.flush();await Promise.all(writes);enc.close()})
 if(!avc||data.length!==frames.length)throw Error('codificación')
 const cat=(...xs)=>Buffer.concat(xs.map(x=>Buffer.isBuffer(x)?x:Buffer.from(x)))
 const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
 const u16=n=>{const b=Buffer.alloc(2);b.writeUInt16BE(n);return b}
 const z=n=>Buffer.alloc(n)
 const box=(type,...xs)=>{const data=cat(type,...xs);return cat(u32(4+data.length),data)}
 const full=(type,...xs)=>box(type,z(4),...xs)
 const M=cat(u32(65536),z(12),u32(65536),z(12),u32(1073741824))
 const n=data.length
 const ftyp=box('ftyp','isom',u32(512),'isomiso2avc1mp41')
 const mvhd=full('mvhd',z(8),u32(30),u32(n),u32(65536),u16(256),z(10),M,z(24),u32(2))
 const tkhd=box('tkhd',u32(7),z(8),u32(1),z(4),u32(n),z(16),M,u32(width*65536),u32(height*65536))
 const mdhd=full('mdhd',z(8),u32(30000),u32(n*1000),u16(0x55c4),z(2))
 const hdlr=full('hdlr',z(4),'vide',z(12),'Desnivel',z(1))
 const vmhd=box('vmhd',u32(1),z(8)),dinf=box('dinf',full('dref',u32(1),box('url ',u32(1))))
 const desc=box('avc1',z(6),u16(1),z(16),u16(width),u16(height),u32(4718592),u32(4718592),z(4),u16(1),z(32),u16(24),u16(65535),box('avcC',avc))
 function movie(offset){
   const table=box('stbl',full('stsd',u32(1),desc),full('stts',u32(1),u32(n),u32(1000)),
     full('stss',u32(sync.length),...sync.map(u32)),full('stsc',u32(1),u32(1),u32(n),u32(1)),
     full('stsz',z(4),u32(n),...data.map(b=>u32(b.length))),full('stco',u32(1),u32(offset)))
   return box('moov',mvhd,box('trak',tkhd,box('mdia',mdhd,hdlr,box('minf',vmhd,dinf,table))))
 }
 fs.writeFileSync(name,cat(ftyp,movie(ftyp.length+movie(0).length+8),box('mdat',...data)))
 await p.goto(pathToFileURL(name).href)
 console.log(await p.evaluate(async()=>{
  const v=document.querySelector('video');v.muted=true
  if(!v.readyState)await new Promise(ok=>v.onloadedmetadata=ok)
  for(const t of [.1,v.duration/2,v.duration-.12]){
    await new Promise(ok=>{v.onseeked=ok;v.currentTime=t})
  }
  return [v.videoWidth,v.videoHeight,v.duration,v.error?.message]
 }))
}finally{await browser.close()}
