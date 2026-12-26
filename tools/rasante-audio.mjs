import {buildSync} from 'esbuild'

// Render the same Web Audio graph as gameplay at sample time instead of
// wall time. The encoder can take longer than a real flight on a slow GPU.
export async function soundtrack(page){
 const js=buildSync({entryPoints:['src/rasante/sound.js'],bundle:true,write:false,format:'iife',globalName:'RasanteAudio'}).outputFiles[0].text
 await page.addScriptTag({content:js})
 const {frames,description,peak}=await page.evaluate(async()=>{
  const rate=48000,ctx=new OfflineAudioContext(2,12*rate,rate)
  const wind=RasanteAudio.air(()=>ctx)
  wind.start()
  let opened
  window.mix.forEach(({f,landed,bank=0,brake=0,mode},i)=>{
   const time=i/30
   if(f.t<0&&!i)wind.pushOff(time)
   if(landed&&opened==null){wind.deploy(time);opened=time}
   if(landed)wind.glide(time-opened,12-time,bank,f.s,time,brake)
   else wind.update(f,i<354,time,mode)
  })
  const sound=await ctx.startRendering()
  const left=sound.getChannelData(0),right=sound.getChannelData(1)
  let peak=0
  for(let i=0;i<left.length;i++)peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]))
  const frames=[]
  let description,failed
  const base64=array=>btoa(String.fromCharCode(...array))
  const enc=new AudioEncoder({output(chunk,meta){
   if(meta.decoderConfig?.description)description=base64(new Uint8Array(meta.decoderConfig.description))
   const data=new Uint8Array(chunk.byteLength)
   chunk.copyTo(data)
   frames.push(base64(data))
  },error:e=>{failed=e}})
  enc.configure({codec:'mp4a.40.2',numberOfChannels:2,sampleRate:rate,bitrate:160000})
  for(let i=0;i<left.length;i+=1024){
   const size=Math.min(left.length-i,1024),data=new Float32Array(size*2)
   for(let j=0;j<size;j++){
    const gain=Math.min(2,.91/Math.max(.01,peak))*Math.min(1,(left.length-i-j)/4800)
    data[j]=left[i+j]*gain
    data[size+j]=right[i+j]*gain
   }
   const block=new AudioData({format:'f32-planar',sampleRate:rate,numberOfChannels:2,numberOfFrames:size,
    timestamp:Math.round(i*1e6/rate),data})
   enc.encode(block);block.close()
  }
  await enc.flush()
  if(failed)throw failed
  enc.close()
  return {frames,description,peak}
 })
 if(!Number.isFinite(peak)||peak<.001||frames.length<562)throw Error('Audio sin muestra válida')
 console.log('Sonido del motor',frames.length,'bloques AAC · pico original',peak)
 return {packets:frames.map(s=>Buffer.from(s,'base64')),config:description?Buffer.from(description,'base64'):Buffer.from([17,144])}
}

// One AAC-LC track, stereo 48 kHz. The video shares the movie's 30 Hz clock.
export function audioTrack(sound,offset,{cat,box,full,u32,u16,z,M,dinf,n}){
 const {packets,config}=sound
 const descriptor=(tag,...payload)=>{
  const b=cat(...payload)
  if(b.length>=128)throw Error('Descriptor AAC demasiado largo')
  return cat([tag,b.length],b)
 }
 const decoder=descriptor(4,[64,21,0,32,0],u32(192000),u32(160000),descriptor(5,config))
 const esds=full('esds',descriptor(3,u16(2),[0],decoder,descriptor(6,[2])))
 const desc=box('mp4a',z(6),u16(1),z(8),u16(2),u16(16),z(4),u16(48000),z(2),esds)
 const tkhd=box('tkhd',u32(7),z(8),u32(2),z(4),u32(n),z(12),u16(256),z(2),M,z(8))
 const mdhd=full('mdhd',z(8),u32(48000),u32(packets.length*1024),u16(0x55c4),z(2))
 const hdlr=full('hdlr',z(4),'soun',z(12),'Patagonia',z(1))
 const stbl=box('stbl',full('stsd',u32(1),desc),full('stts',u32(1),u32(packets.length),u32(1024)),
  full('stsc',u32(1),u32(1),u32(packets.length),u32(1)),
  full('stsz',z(4),u32(packets.length),...packets.map(p=>u32(p.length))),full('stco',u32(1),u32(offset)))
 return box('trak',tkhd,box('mdia',mdhd,hdlr,box('minf',full('smhd',z(4)),dinf,stbl)))
}
