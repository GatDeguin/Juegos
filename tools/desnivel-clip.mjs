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
for(let i=0;i<24000&&!r.done;i++){
  step(r,drive(r,blocks),1/120)
  const s=r.s
  if(s>=726&&s<826&&i%4===0)frames.push([r.s-.00001,s<746?'pov':'chase'])
}
for(let i=0;i<160;i++)frames.push([i/60,'replay'])
console.log(frames.length,'imágenes')
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const output=process.env.DESNIVEL_QA||'qa/desnivel/rsi/'
fs.mkdirSync(output,{recursive:true})
const name=output+'Desnivel-Praga-RSI.mp4'
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}})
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
 await p.evaluate(()=>{
  const b64=b=>{let s=''; for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)}
  window.writes=[]
  const enc=window.enc=new VideoEncoder({output(chunk,meta){
     const out=new Uint8Array(chunk.byteLength);chunk.copyTo(out)
     const desc=meta.decoderConfig?.description
     writes.push(save({chunk:b64(out),key:chunk.type==='key',desc:desc?b64(new Uint8Array(desc)):null}))
  },error:e=>{throw e}})
  enc.configure({codec:'avc1.4d401f',width:1280,height:720,bitrate:9000000,framerate:30,latencyMode:'realtime',avc:{format:'avc'},hardwareAcceleration:'prefer-software'})
  window.add=async([img,i,keyFrame])=>{
    const pic=new Image();pic.src=img;await pic.decode()
    const v=new VideoFrame(pic,{timestamp:Math.round(i*1e6/30)});enc.encode(v,{keyFrame});v.close()
  }
 })
 for(let i=0;i<frames.length;i++){
   const f=frames[i]
   await p.evaluate(f=>go(f),f)
   const shot=await p.screenshot({type:'jpeg',quality:94})
   if(i%60===0)console.log(i,Math.round(f[0]))
   if([9,31,38,94,199,240,274,308].includes(i))fs.writeFileSync(output+'clip-'+i+'.jpg',shot)
   await p.evaluate(args=>add(args),['data:image/jpeg;base64,'+shot.toString('base64'),i,i%60===0||Math.abs(f[0]-frames[i-1][0])>5||f[1]!==frames[i-1][1]])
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
 const tkhd=box('tkhd',u32(7),z(8),u32(1),z(4),u32(n),z(16),M,u32(1280*65536),u32(720*65536))
 const mdhd=full('mdhd',z(8),u32(30000),u32(n*1000),u16(0x55c4),z(2))
 const hdlr=full('hdlr',z(4),'vide',z(12),'Desnivel',z(1))
 const vmhd=box('vmhd',u32(1),z(8)),dinf=box('dinf',full('dref',u32(1),box('url ',u32(1))))
 const desc=box('avc1',z(6),u16(1),z(16),u16(1280),u16(720),u32(4718592),u32(4718592),z(4),u16(1),z(32),u16(24),u16(65535),box('avcC',avc))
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
