// Renderizar el mezclador del partido en Chrome. Sin micrófono ni salida física.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
const game=fs.readFileSync('tiro-libre.html','utf8')
const rate=process.argv.includes('--mezcla')?48000:22050
const mix=rate===48000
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
 const sr=${rate},mix=${mix}
 const ctx=new OfflineAudioContext(2,(mix?24:10)*sr,sr)
 let state='aim'
 ${code.replace('const c=this.ctx=new C();','const c=this.ctx=ctx;')}
 window.testAudio=async()=>{
  if(mix)Object.assign(S,{wet:true,rain:1,music:.65,weather:.75})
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
  if(mix){
   const move=(x,z)=>ball.p.set(x,.85,z)
   const solo=key=>{
    for(const channel of ['pitch','terrace','weather','music'])S[channel]=+(channel===key)
    m.mix()
   }
   const events=new Map([
    [0,()=>{move(1,-5);sfx.whistle()}],
    [40,()=>{state='runup';sfx.step(.68)}],
    [45,()=>sfx.step(.83)],
    [49,()=>sfx.step(.92,.8)],
    [52,()=>{state='flight';sfx.at(ball.p,()=>sfx.kick(31,'empeine'))}],
    [67,()=>{move(3,-19);sfx.post(26,'bar',3)}],
    [72,()=>{state='result';m.mood('post')}],
    [83,()=>sfx.bounce(9,3,.66)],
    [107,()=>{state='aim';move(-1,-4);m.mood('ready')}],
    [142,()=>{state='runup';sfx.step(.74)}],
    [147,()=>sfx.step(.85)],
    [152,()=>sfx.step(.91,.7)],
    [155,()=>{state='flight';sfx.at(ball.p,()=>sfx.kick(30,'interior'))}],
    [170,()=>{move(-2,-18);state='result';sfx.net(21);sfx.roar()}],
    [211,()=>{state='replay';move(-1,-4)}],
    [224,()=>sfx.at(ball.p,()=>sfx.kick(27,'interior',.77))],
    [249,()=>{move(-2,-7);sfx.net(18)}],
    [258,()=>{state='end';sfx.whistle(2)}],
    [297,()=>sfx.vol(0)],
    [319,()=>{S.music=S.pitch=S.weather=S.terrace=1;m.mix();sfx.vol(1);state='flight'}],
    [326,()=>{move(.7,-1);sfx.post(32);sfx.kick(34,'nudillos');sfx.roar();sfx.net(28)}],
    [353,()=>{solo('weather');m.mood('ready');state='aim'}],
    [377,()=>{solo('music');state='replay'}],
    [402,()=>{state='flight'}],
    [427,()=>solo('terrace')],
    [448,()=>solo('pitch')],
    [459,()=>sfx.glove(22,false,true)],
    [465,()=>solo(null)]
   ])
   scheduled.length=0
   for(let i=1;i<480;i++)scheduled.push([i/20,()=>{events.get(i)?.();sfx.tick()}])
   events.get(0)();sfx.tick()
  }
  const done=scheduled.map(([t,f])=>ctx.suspend(t).then(()=>{f();return ctx.resume()}))
  const output=await ctx.startRendering()
  await Promise.all(done)
  const stereo=[0,1].map(i=>output.getChannelData(i)),data=new Int16Array(output.length*2)
  const rms=(t,l)=>stereo.map(ch=>{
   const a=ch.subarray(t*sr,(t+l)*sr)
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
  if(mix)return {peak,mute:rms(15.32,.49),rain:rms(18.25,.56),score:rms(19.6,.45),duck:rms(20.48,.56),
   crowd:rms(21.91,.42),fx:rms(22.94,.18),off:rms(23.79,.19),wav:btoa(wav)}
  return {peak,right:rms(.43,.19),left:rms(1.16,.19),room:rms(.67,.18),goal:rms(3.4,.9),mute:rms(5.23,.66),approach:rms(6.42,.47),danger:rms(7.42,.78),replay:rms(9.54,.44),wav:btoa(wav)}
 }
`,resolveDir:process.cwd()},bundle:true,write:false,format:'iife'}).outputFiles[0].text
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage()
 await page.route('http://localhost/**',r=>{
  const path=new URL(r.request().url()).pathname
  if(path==='/')return r.fulfill({body:'<body></body>',contentType:'text/html'})
  if(/^\/tiro-audio\/(tribuna\.mp3|gol\.mp3|cabecera\.mp3|contactos\.wav)$/.test(path))return r.fulfill({path:'docs'+path})
  return r.fulfill({status:404,body:''})
 })
 await page.goto('http://localhost/')
 await page.addScriptTag({content:bundle})
 const {wav,...s}=await page.evaluate(()=>window.testAudio())
 console.log(s)
 fs.mkdirSync('qa',{recursive:true})
 const pcm=Buffer.from(wav,'base64').subarray(0,rate*4*(mix?15.4:5))
 const header=Buffer.alloc(44)
 header.write('RIFF');header.writeUInt32LE(36+pcm.length,4);header.write('WAVEfmt ',8)
 header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(2,22)
 header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*4,28);header.writeUInt16LE(4,32)
 header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.length,40)
 fs.mkdirSync('qa/tiro-mezcla',{recursive:true})
 fs.writeFileSync(mix?'qa/tiro-mezcla/mezcla.wav':'qa/tiro-estereo.wav',Buffer.concat([header,pcm]))
 if(mix){
  assert.ok(s.peak<.87&&s.peak>.3)
  assert.ok(Math.min(...s.rain,...s.score,...s.crowd,...s.fx)>.001)
  assert.ok(Math.min(...s.score)>Math.max(...s.duck)*3)
  assert.ok(Math.max(...s.mute,...s.off)<.0001)
 }else{
 assert.ok(Math.min(...s.danger)>Math.max(...s.approach)*1.18)
 assert.ok(Math.min(...s.danger)>Math.max(...s.replay)*1.5)
 assert.ok(s.peak<1&&s.peak>.075)
 assert.ok(s.left[0]>s.left[1]*2&&s.right[1]>s.right[0]*2)
 assert.ok(Math.max(...s.room)>.0001)
 assert.ok(Math.min(...s.goal)>.017&&Math.max(...s.mute)<.0001)
 }
}finally{await browser.close()}
