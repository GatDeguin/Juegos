import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {createServer} from 'node:http'
import {extname,resolve,sep} from 'node:path'
import fs from 'node:fs'
const {chromium}=createRequire(import.meta.url)('playwright')
const site=resolve('docs'),dir='qa/tenis-realismo/'
fs.mkdirSync(dir,{recursive:true})
const serve=createServer((req,res)=>{
 const path=resolve(site,'.'+new URL(req.url,'http://localhost').pathname)
 if(!path.startsWith(site+sep)||!fs.existsSync(path)||!fs.statSync(path).isFile()){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.jpg':'image/jpeg','.woff2':'font/woff2'})[extname(path)]||'application/octet-stream')
 fs.createReadStream(path).pipe(res)
})
await new Promise(r=>serve.listen(0,'127.0.0.1',r))
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await browser.newPage({viewport:{width:1280,height:720}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message.slice(0,400)))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))})
p.on("console",m=>{if(m.type()==="error")console.log(m.text().slice(0,400))});p.on('pageerror',e=>console.log('ERROR',e.message.slice(0,300)))
p.setDefaultTimeout(120000)
await p.addInitScript(()=>{let seed=147;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)})
await p.goto('http://127.0.0.1:'+serve.address().port+'/Tenis.html#qa')
await p.waitForFunction(()=>window.__tenis?.hdr&&!document.querySelector('#load'))
const choose=(k,v)=>p.evaluate(([k,v])=>document.querySelector('.seg[data-k="'+k+'"] button[data-v="'+v+'"]').click(),[k,v])
await choose('wind','sin');await choose('replays','0');await choose('gfx','alto')
await p.waitForFunction(()=>__tenis.hdr&&document.querySelector('#skyMsg').classList.contains('hide'))
console.log(await p.evaluate(async()=>{const t=__tenis;t.stop();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const g=t.renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info')
window.snapState=()=>{const {S,ball:b}=t,h=t._t.humans[0],r=h.rig,vec=t.THREE_V,V=(x)=>x.toArray().map(a=>+a.toFixed(4)),v=new vec(b.x,b.y,b.z);
return {phase:S.phase,sex:r.sex,quality:S.gfx,position:[h.x,h.z],position3:[h.x,0,h.z],head:V(r.P[r.A.bi.head].clone().applyMatrix4(r.g.matrixWorld)),wrists:r.hn.map(a=>V(a.position)),ball:V(v),racket:V(h.racket.position),local:V(h.racket.worldToLocal(v.clone())),dist:v.distanceTo(h.racket.position),speed:Math.hypot(b.vx,b.vy,b.vz),gt:S.gt,toss:S.toss?S.gt-S.toss.t0:null,photo:S.photoOpen}}
window.paint=()=>{t.S.paused=true;t.S.dbgCam=null;t.S.snap=2;t.frame(performance.now());t.S.paused=false}
return [e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER),t.S.gfx,t.S.mode,t.S.tod]}))
const snap=async key=>{await p.screenshot({path:dir+key+'.png',timeout:120000})}
const photo=async(key,name)=>{const [data,gt1,gt2]=await p.evaluate(async k=>{const t=__tenis,g=t.S.gt;await t.takePhoto(k);let u=t.photoURL;document.querySelector('#phBack').click();return [u.split(',')[1],g,t.S.gt]},key);assert.equal(gt1,gt2);assert.ok(data.startsWith('iVBOR'));fs.writeFileSync(dir+name+'.png',Buffer.from(data,'base64'));console.log(name,data.length,gt1,gt2)}
const setup=async(surface,tod,mode='single')=>{
await choose('mode',mode);await choose('surface',surface);await choose('tod',tod)
await p.waitForFunction(()=>__tenis.hdr&&document.querySelector('#skyMsg').classList.contains('hide'))
await p.evaluate(()=>{const t=__tenis;t.S.dbgCam=null;t.S.photoOpen=false;t.S.voice=false;t.mouse.x=800;t.mouse.y=475;t.startMatch();t.tick(90);for(let i=0;i<2;i++)paint()})
await p.waitForTimeout(360)
await p.evaluate(()=>paint())
}
const debug=async(key,options)=>{
 await p.evaluate(o=>{const t=__tenis;let c=o;if(o.anchor){const a=snapState()[o.anchor],v=Array.isArray(a[0])?a[o.index||0]:a;for(const k of ['p','l'])c[k]=c[k].map((s,i)=>s+v[i])}
 t.S.dbgCam=c;t.S.paused=true;t.frame(performance.now());t.S.paused=false},options)
 await snap(key)
}
const tests=[]
const doTest=async(hand,n,aim,ts)=>{
 const res=await p.evaluate(({hand,n,aim,ts})=>{
  const t=__tenis,S=t.S;S.hand0=hand;S.dbgCam=null;S.photoOpen=false;S.voice=false;t.startMatch();t.mouse.x=640+aim*250;t.tick(90)
  S.wantHit=0;t.tick(ts,1/240);paint()
  const before=snapState(),a=t._t.humans[0],b=t.ball,now=S.gt
  S.wantHit=0;t.tick(1,0);paint()
  const pressed=snapState()
  if(pressed.gt!==before.gt||pressed.phase!=='serve')throw Error('El golpe se adelantó al movimiento')
  t.tick(14,1/240);paint()
  const at=snapState(),v=new t.THREE_V(b.x,b.y,b.z),z=a.racket.userData.st.worldToLocal(v)
  const x=at.local[0],y=at.local[1],maxY=.147*1.12
  let dmin=Infinity;for(let k=0;k<3600;k++){const angle=k*Math.PI/1800;dmin=Math.min(dmin,Math.hypot(x-.147*.82*Math.cos(angle),y-maxY*Math.sin(angle),z.z))}
  return {n,hand,aim,ts,sex:a.rig.sex,t0:before.gt,t1:at.gt,rally:S.phase,age:at.gt-b.hitT,speed:at.speed,deltaY:Math.abs(y),center:at.dist,distEdge:dmin,freeGap:((x/(.147*.82))**2+(y/maxY)**2<=1?Math.abs(z.z):dmin)-.0335,local:at.local,ball:at.ball,racket:at.racket,move:Math.hypot(...before.racket.map((c,i)=>c-pressed.racket[i]))}
 },{hand,n,aim,ts})
 tests.push(res)
}
await setup('duro','dia')
await p.addStyleTag({content:'body > :not(#gl){visibility:hidden !important}'})
for(const hand of ['right','left'])for(const aim of [0,-1,1])for(const ts of [124,105,144]){
 await doTest(hand,tests.length,aim,ts)
 if(tests.length===1){
   const q=tests[0],x=q.ball[0];await debug('instante',{p:[x+5,2,12.1],l:[x,1.56,12.1],fov:35})
   await debug('instante-zoom',{p:[x+3,2.65,12.15],l:[x,2.4,11.86],fov:23})
 }
}
fs.writeFileSync(dir+'contactos.json',JSON.stringify(tests,null,2));console.table(tests.map(t=>[t.n,t.hand,t.aim,t.ts,t.sex,t.age.toFixed(3),t.center.toFixed(3),t.freeGap.toFixed(3),t.move.toFixed(3)]))
await setup('duro','dia')
await debug('fotografa',{p:[0,1,12.7],l:[3.5,.7,17.78],fov:29})
await debug('banco',{p:[-4.4,1.3,4],l:[-8.55,.6,2],fov:32})
await debug('juez',{p:[2,1.4,3.5],l:[6.6,.87,.6],fov:25})
await debug('silla',{p:[-3,2.0,2.1],l:[-6.8,1.45,0],fov:46})
await debug('pies2',{anchor:'position3',p:[1.23,.31,-1.3],l:[0,.12,0],fov:18})
await debug('mano2',{anchor:'wrists',p:[.58,.01,.25],l:[0,0,-.05],fov:27})
await setup('arcilla','tarde')
await debug('arcilla',{anchor:'position3',p:[.86,.28,-1.33],l:[0,.095,-.1],fov:21})
await setup('pasto','dia')
await debug('pasto',{anchor:'position3',p:[1.12,.18,-1.26],l:[0,.095,-.1],fov:18})

await setup('duro','dia')
await photo('tele','tele')
await photo('pov','pov')
const result=await p.evaluate(()=>{
const t=__tenis,S=t.S,vec=t.THREE_V,res=[],obj=new vec(),foots=[]
for(let i=0;i<12;i++){
 if(i){t.startMatch();t.tick(90);paint()}
 let p=t._t.humans[0];t.scene.updateMatrixWorld(true)
 for(const g of (i?[p.rig.g]:t.scene.children)){
 const m=g.children.find(c=>c.isSkinnedMesh&&c.name==='shoes')
 if(!m||!g.visible)continue;
 const v=m.geometry.attributes.position;let min=100,max=-100,mn=[100,100],feet=[100,100]
 for(let j=0;j<v.count;j++){m.getVertexPosition(j,obj);let s=obj.x>0?0:1;obj.applyMatrix4(m.matrixWorld);min=Math.min(min,obj.y);max=Math.max(max,obj.y);mn[s]=Math.min(mn[s],obj.y)}
 const rec={pos:g.position.toArray().map(x=>+x.toFixed(2)),winner:g===p.rig.g,sex:g===p.rig.g?p.rig.sex:undefined,layers:m.layers.mask,vertices:v.count,min,max,mn};res.push(rec);if(rec.winner)foots.push(rec)
 }
}
return {res,foots}
})
fs.writeFileSync(dir+'apoyos.json',JSON.stringify(result,null,2));console.table(result.res.map(r=>[r.pos.join(' '),r.sex||'-',r.layers,r.vertices,r.min.toFixed(4),r.max.toFixed(4)]))

// La muestra de partido debe ser independiente de la última mano de saque
// y del tiempo que el navegador haya pasado animando el menú.
await p.evaluate(()=>{
 let seed=37
 Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 Object.assign(__tenis.S,{hand0:'right',gt:0,assist:true,diff:'normal',games:3})
})
await setup('duro','dia')
const link=await p.evaluate(()=>{
 const {renderer}=__tenis,gl=renderer.getContext()
 return renderer.info.programs.filter(q=>gl.getProgramParameter(q.program,gl.LINK_STATUS)&&(gl.getAttachedShaders(q.program)||[]).some(shader=>{
  const src=gl.getShaderSource(shader)
  return src.includes('#define ARENA_PCSS 1')&&src.includes('#define SHADOWMAP_TYPE_PCF_SOFT')&&src.includes('shadow=pcssShadow(')
 })).length
})
console.log('Programas con penumbra en la cancha',link)
const stats=await p.evaluate(async()=>{
const t=__tenis,{S,ball:b,mouse}=t,pl=t._t.humans[0],rows=[]
let stamp=b.stamp,aimed=-1,got=false
for(let i=0;i<240*160&&rows.length<32&&S.phase!=='over';i++){
 if(S.phase==='serve'&&!S.srv.cpu){mouse.x=innerWidth*.5;if(!S.toss||S.gt-S.toss.t0>=.51)S.wantHit=0}
 if(b.live&&S.phase==='rally'&&b.lastSide===-1&&b.stamp!==aimed){aimed=b.stamp
 const arrival=t.predictPath(5).find(q=>q.z>=pl.plane&&q.b<2);if(arrival){mouse.x=innerWidth*(.5+arrival.x/8.23);mouse.y=innerHeight*(2.4-arrival.y)/2.2}}
 t.tick(1,1/240)
 if(b.stamp!==stamp&&b.hitter?.strike&&S.phase==='rally'){
 stamp=b.stamp;paint()
 let h=b.hitter,u=h.strike,v=new t.THREE_V(u.x,u.y,u.z);const d=v.distanceTo(h.racket.position),local=h.racket.worldToLocal(v.clone()),bound=Math.max(0,d-.147*1.12-.0335-.023)
 rows.push({time:S.gt,type:u.type,cpu:h.cpu,age:S.gt-u.at,dist:d,lb:bound,local:local.toArray(),sex:h.rig.sex})
 if(!h.cpu&&u.type!=='serve'&&!got){
 got=true;await t.takePhoto('lateral');window.volley=t.photoURL;document.querySelector('#phBack').click()
 }
 }
}
return rows
})
fs.writeFileSync(dir+'intercambio.json',JSON.stringify(stats,null,2))
const img=await p.evaluate(()=>window.volley)
if(img)fs.writeFileSync(dir+'devolucion.png',Buffer.from(img.split(',')[1],'base64'))
console.table(stats.map(d=>[d.cpu,d.type,d.dist.toFixed(3),d.age.toFixed(3),d.lb.toFixed(3)]))

await setup('arcilla','dia','practice')
await p.evaluate(()=>{document.querySelector('#phSize').value='1920'})
await photo('alta','practica')
const imgSize=fs.readFileSync(dir+'practica.png')
assert.equal(imgSize.readUInt32BE(16),1920)
assert.equal(imgSize.readUInt32BE(20),1080)
assert.deepEqual(errors,[])
assert.ok(link>0)
for(const hit of stats){
 const [x,y,z]=hit.local
 assert.ok((x/.121)**2+(y/.165)**2<1.01 && Math.abs(Math.abs(z)-.0335)<.005,JSON.stringify(hit))
}
assert.equal(tests.length,18)
for(const hit of tests){
 assert.equal(hit.rally,'rally')
 assert.ok(Math.abs(hit.freeGap)<.005,JSON.stringify(hit))
 assert.ok(hit.move<.005,JSON.stringify(hit))
}
for(const pose of result.res)assert.ok(pose.min>-.002,JSON.stringify(pose))
assert.ok(stats.some(hit=>hit.type!=='serve'&&!hit.cpu))
console.log('Impactos, apoyo y capturas sin errores de ejecución')
}finally{await browser.close();serve.close()}
