// Render exactly the same Web Audio graph as the game, without recording
// hardware, a tab or a microphone. Time here follows the fixed input samples.
import {buildSync} from 'esbuild'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

export async function soundtrack(page,samples,filename){
 const script=buildSync({entryPoints:['src/brava/sound.js'],bundle:true,write:false,
   loader:{'.mp3':'binary'},format:'iife',globalName:'BravaSound',target:'es2022'}).outputFiles[0].text
 await page.addScriptTag({content:script})
 const {pcm,peak,rms,width}=await page.evaluate(async frames=>{
   const sr=48000,n=frames.length*1600
   const ctx=new OfflineAudioContext(2,n,sr)
   const mix=BravaSound.oceanMix(ctx)
   if(!await mix.ready)throw Error('No se pudo decodificar el audio de BRAVA')
   frames.forEach(({s,pov},i)=>mix.update(s,pov,i/30))
   mix.silence((n-7200)/sr)
   const audio=await ctx.startRendering()
   const left=audio.getChannelData(0),right=audio.getChannelData(1)
   const bytes=new Uint8Array(4*n),view=new DataView(bytes.buffer)
   let peak=0,rms=0,width=0
   for(let i=0;i<n;i++){
     const a=left[i],b=right[i]
     peak=Math.max(peak,Math.abs(a),Math.abs(b))
     rms+=(a*a+b*b)*.5
     width+=(a-b)*(a-b)
     view.setInt16(i*4,Math.round(a*32767),true)
     view.setInt16(i*4+2,Math.round(b*32767),true)
   }
   const data=[]
   for(let i=0;i<bytes.length;i+=24576)data.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))))
   return {pcm:data.join(''),peak,rms:Math.sqrt(rms/n),width:Math.sqrt(width/n)}
 },samples.map(({s,pov})=>({s,pov})))
 console.log('Audio estéreo', {peak,rms,width})
 assert.ok(peak<.995&&rms>.018&&rms<.32&&width>.009,'Revisar la mezcla de audio')
 const data=Buffer.from(pcm,'base64')
 assert.equal(data.length,samples.length*6400)
 const h=Buffer.alloc(44)
 h.write('RIFF');h.writeUInt32LE(data.length+36,4);h.write('WAVEfmt ',8)
 h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(2,22)
 h.writeUInt32LE(48000,24);h.writeUInt32LE(192000,28)
 h.writeUInt16LE(4,32);h.writeUInt16LE(16,34)
 h.write('data',36);h.writeUInt32LE(data.length,40)
 writeFileSync(filename,Buffer.concat([h,data]))
}
