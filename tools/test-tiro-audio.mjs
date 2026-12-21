// Renderizar el mezclador del partido en Chrome. Sin micrófono ni salida física.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
const game=fs.readFileSync('tiro-libre.html','utf8')
const code=game.slice(game.indexOf('function pressureAtGoal()'),game.indexOf('// ---------- estado del juego'))
const bundle=buildSync({stdin:{contents:`
 import {looseBall} from './src/tiro-lectura.js'
 import {stadiumSound} from './src/tiro-audio.js'
 import {Vector3,Quaternion} from 'three-tenis'
 const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),rand=(a,b)=>(a+b)/2
 const audioFile=f=>'http://localhost/tiro-audio/'+f
 const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)},flags={}
 const ball={p:new Vector3(4,0,-1),v:new Vector3(0,0,-20)},camera={position:new Vector3(),quaternion:new Quaternion()}
 const S={ground:'sur',wet:false,vol:.8,rain:0,pitch:1,terrace:.82}
 const ballSpec={mass:.43,compliance:1}
 const ctx=new OfflineAudioContext(2,10*22050,22050)
 let state='aim'
 ${code.replace('const c=this.ctx=new C();','const c=this.ctx=ctx;')}
 window.testAudio=async()=>{
  sfx.init()
  const m=sfx.mix,ready=await m.ready
  if(!ready.every(Boolean))throw Error('Error de decodificación '+ready)
  const scheduled=[
   [.1,()=>{sfx.at(ball.p,()=>sfx.step(.83))}],
   [.43,()=>sfx.at(ball.p,()=>sfx.kick(29,'empeine'))],
   [1.16,()=>{ball.p.x=-4;sfx.at(ball.p,()=>sfx.kick(29,'exterior'))}],
   [1.96,()=>{S.ground='puerto';sfx.tick();sfx.bounce(9,3,.6)}],
   [2.7,()=>{S.ground='sierra';sfx.tick();sfx.net(18);sfx.roar()}],
   [4.55,()=>{S.terrace=0;S.pitch=0;m.mix()}],
   [4.98,()=>{sfx.at(ball.p,()=>sfx.kick(32,'picada'));sfx.roar()}],
   [6,()=>{m.mood('ready');S.pitch=0;S.terrace=.82;m.mix();state='runup';sfx.tick()}],
   [7,()=>{state='flight';ball.p.set(-2,.5,2);sfx.tick()}],
   [7.61,()=>{flags.saved=true;ball.v.z=3;sfx.glove(18,false,false);sfx.tick()}],
   [8.11,()=>{m.react('shot',-4,.92);sfx.tick()}],
   [8.62,()=>{state='replay';sfx.tick()}]
  ]
  const done=scheduled.map(([t,f])=>ctx.suspend(t).then(()=>{f();return ctx.resume()}))
  const output=await ctx.startRendering()
  await Promise.all(done)
  const stereo=[0,1].map(i=>output.getChannelData(i)),data=new Int16Array(output.length*2)
  const rms=(t,l)=>stereo.map(ch=>{
   const a=ch.subarray(t*22050,(t+l)*22050)
   return Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length)
  })
  let peak=0
  for(let i=0;i<output.length;i++)for(let j=0;j<2;j++){
   peak=Math.max(peak,Math.abs(stereo[j][i]))
   data[i*2+j]=Math.round(clamp(stereo[j][i],-1,1)*32767)
  }
  let wav=''
  const bytes=new Uint8Array(data.buffer)
  for(let i=0;i<bytes.length;i+=16384)wav+=String.fromCharCode(...bytes.subarray(i,i+16384))
  return {peak,right:rms(.43,.19),left:rms(1.16,.19),room:rms(.67,.18),goal:rms(3.4,.9),mute:rms(5.23,.66),approach:rms(6.42,.47),danger:rms(7.42,.78),replay:rms(9.54,.44),wav:btoa(wav)}
 }
`,resolveDir:process.cwd()},bundle:true,write:false,format:'iife'}).outputFiles[0].text
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage()
 await page.route('http://localhost/**',r=>{
  const path=new URL(r.request().url()).pathname
  if(path==='/')return r.fulfill({body:'<body></body>',contentType:'text/html'})
  if(/^\/tiro-audio\/(tribuna\.mp3|gol\.mp3|contactos\.wav)$/.test(path))return r.fulfill({path:'docs'+path})
  return r.fulfill({status:404,body:''})
 })
 await page.goto('http://localhost/')
 await page.addScriptTag({content:bundle})
 const {wav,...s}=await page.evaluate(()=>window.testAudio())
 console.log(s)
 fs.mkdirSync('qa',{recursive:true})
 const pcm=Buffer.from(wav,'base64').subarray(0,22050*4*5)
 const header=Buffer.alloc(44)
 header.write('RIFF');header.writeUInt32LE(36+pcm.length,4);header.write('WAVEfmt ',8)
 header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(2,22)
 header.writeUInt32LE(22050,24);header.writeUInt32LE(22050*4,28);header.writeUInt16LE(4,32)
 header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.length,40)
 fs.writeFileSync('qa/tiro-estereo.wav',Buffer.concat([header,pcm]))
 assert.ok(Math.min(...s.danger)>Math.max(...s.approach)*1.18)
 assert.ok(Math.min(...s.danger)>Math.max(...s.replay)*1.5)
 assert.ok(s.peak<1&&s.peak>.075)
 assert.ok(s.left[0]>s.left[1]*2&&s.right[1]>s.right[0]*2)
 assert.ok(Math.max(...s.room)>.0001)
 assert.ok(Math.min(...s.goal)>.017&&Math.max(...s.mute)<.0001)
}finally{await browser.close()}
