// node tools/brava-clip.mjs [ruta-a-ffmpeg] [--ola] [--limpio | --duo]. Pose simulada y mezcla del juego.
import {soundtrack} from './brava-audio.mjs'
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {pathToFileURL} from 'node:url'
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {create,step,smooth} from '../src/brava/surf.mjs'
import {Pose,measure} from '../src/brava/pose.mjs'

const extended=process.argv.includes('--ola')
const seconds=extended?12:8
const duo=process.argv.includes('--duo')
assert.ok(!duo||!process.argv.includes('--limpio'),'Usá --duo o --limpio')
const dir='qa/brava/'
mkdirSync(dir,{recursive:true})
function gesture(time){
 const right=smooth(5.26,5.83,time)-smooth(6.27,6.91,time)
 const crouch=smooth(6.25,6.92,time)-smooth(11.41,12.03,time)
   +smooth(12.98,13.51,time)-smooth(14.45,14.94,time)
   +smooth(15.21,15.62,time)-smooth(16.21,16.86,time)
 const arm=smooth(8.49,9.28,time)-smooth(10.7,11.42,time)
   +(extended?smooth(14.79,15.09,time)-smooth(15.55,15.88,time):0)
 const p=[],x=.5+.115*right+.041*arm,y=.255+.181*crouch
 function point(i,x,y){p[i]={x:1-x,y}}
 point(0,x,y-.093)
 for(const r of [-1,1]){
   const d=r===1?1:0,theta=.053*right*r
   point(11+d,x+.104*r,y+theta)
   point(13+d,x+(.146+.12*arm)*r,y+.075+theta*1.6)
   point(15+d,x+(.17+.20*arm)*r,y+.135-.088*arm+theta*2)
   point(23+d,.5+.036*right+.077*r,.525+.14*crouch)
   point(25+d,.5+(.13+.064*crouch)*r,.718+.009*crouch)
   point(27+d,.5+.159*r,.922)
 }
 return p
}
const pose=new Pose(),s=create(),samples=[]
for(let i=-132;i<300+seconds*60;i++){
 const t=i/60,p=gesture(t),now=(i+132)*1000/60
 pose.feed(measure(p),now)
 if(i<0)continue
 if(i>=300&&i%2===0)samples.push({s:{...s},p,pov:i>=539&&i<811})
 step(s,pose.read(now))
 if(i>=300&&i%2===0)samples.at(-1).next={...s}
 assert.ok(!s.failed,s.failed)
}
assert.ok(s.graze>1&&s.best>3)
assert.equal(samples.length,seconds*30)
if(extended){assert.equal(s.landed,1);assert.equal(s.grabs,1)}
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},offline:true})
 await page.goto(pathToFileURL(process.env.BRAVA_HTML||'Brava-Offline.html').href+'#qa')
 await page.waitForFunction(()=>window.brava)
 const issues=[]
 page.on('pageerror',e=>issues.push(e.message))
 page.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,480))})
 await page.evaluate(async({clean,duo})=>{
  await document.fonts.load('italic 900 78px Race')
  await document.fonts.load('800 18px Archivo')
  document.querySelector('main').hidden=true
  const output=document.createElement('canvas');output.width=1920;output.height=1080
  const c=output.getContext('2d'),game=document.querySelector('#world')
  window.renderSample=({s,next,p,pov})=>{
    brava.expose(s,next,pov,true)
    c.drawImage(game,0,0)
    const encode=()=>output.toDataURL('image/jpeg',.966).split(',')[1]
    const raw=(duo||clean)?encode():null
    if(clean)return [raw]
    c.save()
    const shade=c.createLinearGradient(0,0,0,227)
    shade.addColorStop(0,'rgba(0,19,27,.55)');shade.addColorStop(1,'rgba(0,19,27,0)')
    c.fillStyle=shade;c.fillRect(0,0,1920,227)
    c.fillStyle='#fff8e6';c.font='italic 900 88px Race';c.fillText('BRAVA',60,110)
    c.fillStyle='#ff542c';c.fillRect(63,133,48,6)
    c.font='800 21px Archivo';c.letterSpacing='2px';c.fillStyle='#fff8e6'
    c.fillText(pov?'POV':'3.ª PERSONA',125,145)
    c.translate(1596,51)
    c.beginPath();c.roundRect(0,0,263,276,20);c.fillStyle='rgba(0,20,27,.80)';c.fill()
    c.strokeStyle='rgba(221,255,246,.43)';c.lineWidth=2;c.stroke()
    c.fillStyle='#89ffce';c.beginPath();c.arc(33,246,5,0,Math.PI*2);c.fill()
    c.fillStyle='#fff9ec';c.font='800 18px Archivo';c.letterSpacing='1.3px';c.fillText('POSE SIMULADA',49,253)
    const xy=i=>[(1-p[i].x)*263,p[i].y*221+9]
    const line=(a,b,w,col)=>{
      c.strokeStyle=col;c.lineCap='round';c.lineWidth=w
      c.beginPath();c.moveTo(...xy(a));c.lineTo(...xy(b));c.stroke()
    }
    const circle=(i,r,col)=>{c.beginPath();c.arc(...xy(i),r,0,Math.PI*2);c.fillStyle=col;c.fill()}
    for(let d=0;d<2;d++){
      line(11+d,23+d,6,'#91a9ae')
      line(11+d,13+d,8,'#ff582c');line(13+d,15+d,7,'#ff582c')
      line(23+d,25+d,8,'#fff5e5');line(25+d,27+d,7,'#fff5e5')
      circle(15+d,6,'#89ffce')
    }
    line(11,12,7,'#ff582c');line(23,24,6,'#91a9ae')
    circle(0,13,'#fff5e5')
    c.restore()
    return duo?[encode(),raw]:[encode()]
  }
 },{clean:process.argv.includes('--limpio'),duo})
 const file=dir+(process.env.BRAVA_CLIP||(extended?'BRAVA-Ola-12s.mp4':'BRAVA-X.mp4'))
 const wav=file.slice(0,-4)+'.wav'
 await soundtrack(page,samples,wav)
 const files=duo?[file,file.slice(0,-4)+'-Cine.mp4']:[file]
 const writers=files.map(file=>{
   const ff=spawn(process.argv.slice(2).find(s=>!s.startsWith('--'))||'ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0','-i',wav,'-c:a','aac','-b:a','192k','-c:v','libx264','-threads','4','-preset','medium','-crf','18','-maxrate','16M','-bufsize','20M','-pix_fmt','yuv420p','-movflags','+faststart',file],{windowsHide:true,stdio:['pipe','ignore','inherit']})
   return {file,ff,done:once(ff,'close')}
 })
 try{
   for(let i=0;i<samples.length;i++){
     const pictures=await page.evaluate(data=>renderSample(data),samples[i])
     assert.deepEqual(issues,[])
     for(const [j,{ff,file}] of writers.entries()){
       const buf=Buffer.from(pictures[j],'base64')
       assert.ok(buf.length>54000,'Captura vacía')
       if([0,35,78,114,120,143,165,210,239,266,291,310,317,330,358].includes(i))writeFileSync(file.slice(0,-4)+'-'+i+'.jpg',buf)
       if(!ff.stdin.write(buf))await once(ff.stdin,'drain')
     }
     if(i%60===0)console.log(i,'/',samples.length)
   }
 }finally{
   for(const {ff} of writers)ff.stdin.end()
 }
 for(const {file,done} of writers){
   assert.equal((await done)[0],0)
   console.log(file,seconds,'s · 30 fps · 1080p · contacto',s.graze.toFixed(2))
 }
}finally{await browser.close()}
