import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import {Vector3} from 'three'
import {pursue,contestFoot,goalMotion,wallMotion} from '../src/tiro-marcha.js'

for(const hz of [30,60,120]){
 const pair=[-1,1].map(s=>({p:new Vector3(s*2,0,0),velocity:new Vector3(-s*6.2,0,0),
  role:s>0?'rebote':'despeje',J:{la:new Vector3(.035,.08,0),ra:new Vector3(.21,.08,.2)}}))
 let closest=Infinity,jumps=0,peak=0,speed=0,air=false
 for(let i=0;i<=5*hz;i++){
  const m=goalMotion(i/hz,'salto')
  if(!air&&m.height>0)jumps++
  air=m.height>0
  peak=Math.max(peak,m.height);speed=Math.max(speed,m.speed)
  for(const o of pair)pursue(o,new Vector3(),6.2,1/hz,pair)
  closest=Math.min(closest,pair[0].p.distanceTo(pair[1].p))
 }
 assert.equal(jumps,1)
 assert.ok(peak>.31&&peak<.33&&closest>.619&&speed<=6.75)
 const boot=new Vector3(.037,.09,0)
 contestFoot(boot,pair[0],pair)
 assert.ok(boot.distanceTo(pair[1].J.la)>.179)
 console.log(hz+' Hz · cruce frontal mínimo '+closest.toFixed(3)+' m · un salto de '+peak.toFixed(3)+' m · carrera '+speed+' m/s')
}
for(const style of ['rodillas','cielo','escudo','avion','salto']){
 const s=goalMotion(4.45,style)
 assert.ok(s.height+s.kneel+s.spread+s.absorb+s.speed<1e-10)
 assert.equal(s.distance,9)
}
for(const h of [.18,.26,.39,.45]){
 const d=Math.sqrt(8*h/9.81)
 assert.equal(wallMotion(d*.5,h,.95,.7,false).up,h)
 assert.equal(wallMotion(d,h,.95,.7,false).up,0)
 assert.equal(wallMotion(d*.5,h,1,.7,true).up,0)
 assert.notEqual(wallMotion(0,h,.92,.4,false).left,wallMotion(0,h,1.15,1.1,false).left)
}
if(process.argv.includes('--unit'))process.exit(0)

// Sólo el módulo en memoria recibe estas sondas. Se usa el reloj del
// ensayo para detener la jugada en el último apoyo y el instante del tiro.
const probe=`
window.movement=(portrait)=>{
 const h=1/60,advance=()=>{clock+=h;real+=h;update(h,h,performance.now());visuals(h,h)}
 const shots=[],styles=[]
 S.diff='facil';S.autoQ=false;S.drill='ronda';S.shots=10;shotIdx=1;paused=true;
 S.cam='tv';camera.aspect=portrait?390/844:16/9;camera.updateProjectionMatrix()
 const stats=()=>({frames:0,ballOut:0,keeperOut:0,goalOut:0,ballBlocked:0,keeperBlocked:0,meters:0,peak:0,impact:0,meshImpact:0})
 const tv=stats(),replay=stats(),point=V(),ray=new THREE.Ray(),cross=V()
 const posts=[V(-GW,0,0),V(-GW,GH,0),V(GW,0,0),V(GW,GH,0)]
 const outside=p=>{point.copy(p).project(camera);return Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))>1}
 function sample(report,last,impact=false){
  cameraUpdate(h);camera.updateMatrixWorld(true)
  const distance=last?camera.position.distanceTo(last):0
  report.meters+=distance;report.peak=Math.max(report.peak,distance);report.frames++
  const team=[avatar,...wall.filter(w=>w.on).map(w=>w.rig),...field.map(o=>o.rig),ref.rig,mate.rig,keeper]
  const hidden=(target,skip,margin)=>{
   ray.origin.copy(camera.position);ray.direction.subVectors(target,camera.position).normalize()
   const max=ray.origin.distanceTo(target)-margin
   for(const rig of team){
    if(rig===skip||!rig.g.visible)continue
    const J=rig.J
    if(ray.distanceSqToPoint(J.pel)>2.56)continue
    for(const [a,b,r] of SEGS)
     if(ray.distanceSqToSegment(J[a],J[b],cross)<r*r&&cross.distanceTo(ray.origin)<max)return true
   }
   return false
  }
  const ballHidden=hidden(ballG.position,null,R)
  if(impact&&ballHidden)report.impact++
  if(impact){
   const dir=ballG.position.clone().sub(camera.position)
   const check=new THREE.Raycaster(camera.position,dir.clone().normalize(),.04,dir.length()-R)
   scene.updateMatrixWorld(true)
   const blocked=[avatar,ref.rig,mate.rig].some(rig=>[rig.mesh,rig.upper,rig.portrait].some(mesh=>{
    mesh.boundingSphere=new THREE.Sphere(rig.J.pel.clone(),1.8)
    return check.intersectObject(mesh,false).length>0
   }))
   report.meshImpact+=+blocked
  }
  report.ballBlocked+=+ballHidden;report.keeperBlocked+=+hidden(keeper.J.chest,keeper,.2)
  report.ballOut+=+outside(ballG.position);report.keeperOut+=+outside(keeper.J.chest)
  report.goalOut+=+posts.some(outside)
  return camera.position.clone()
 }
 real=clock=0
 for(const foot of ['R','L'])for(const kind of Object.keys(STROKES)){
  S.foot=foot;S.strike=kind;endReplay();state='aim';stateT=0
  series={x:foot==='L'?-5.5:5.5,z:22,wind:V()}
  setupShot()
  for(let i=0;i<8;i++)advance()
  camCut=1;cameraUpdate(h);let last=camera.position.clone()
  aimX=foot==='L'?2.92:-2.92;aimY=1.85;startRunup(foot==='L'?.74:.87,.25,.5,1)
  const start=clock,boots=foot==='L'?'ra':'la',rise=[],peak=[],keepers=new Set()
  let anchor,maxSlide=0,minGap=99,contact,prior,later
  for(let i=1;i<=137;i++){
   advance()
   if(['runup','flight','result'].includes(state))last=sample(tv,last,i===51)
   if(i===50)prior={state,t:ball.t}
   if(i===51)contact={state,t:ball.t,elapsed:clock-start}
   if(i===52)later={state,t:ball.t}
   if(i>=41&&i<=51){
    const foot=avatar.J[boots];anchor??=foot.clone()
    maxSlide=Math.max(maxSlide,Math.hypot(foot.x-anchor.x,foot.z-anchor.z))
   }
   for(const [j,w] of wall.entries())if(w.on){
    const height=Math.min(w.J.la.y,w.J.ra.y)
    peak[j]=Math.max(peak[j]||0,height)
    if(height>.15)rise[j]??=i
    if(!KEYS.every(k=>w.J[k].toArray().every(Number.isFinite)))throw Error('Barrera')
   }
   if(!KEYS.every(k=>keeper.J[k].toArray().every(Number.isFinite)))throw Error('Arquero')
   keepers.add(kp.mode)
   for(let a=0;a<field.length;a++)for(let b=0;b<a;b++)
    minGap=Math.min(minGap,field[a].p.distanceTo(field[b].p))
  }
  shots.push({foot,kind,maxSlide,prior,contact,later,rise,peak,minGap,keepers:[...keepers]})
  resultT=clock;startReplay('manual');rep.frozen=true;rep.view=0;last=null
  for(let i=-38;i<=63;i++){
   rep.t=Math.max(rep.t0,Math.min(rep.t1,kickT+i*h));rep.seek=true;advance()
   last=sample(replay,last,i===0)
  }
  endReplay()
 }
 resultT=clock;startReplay('manual');rep.frozen=true
 const at=(time,view)=>{rep.view=view;rep.t=time;rep.seek=true;advance();return [ball.p,...KEYS.map(k=>avatar.J[k])].flatMap(v=>v.toArray())}
 const contact=at(kickT,1)
 at(kickT-.05,3);at(kickT+.05,2)
 const same=JSON.stringify(contact)===JSON.stringify(at(kickT,1))
 endReplay()
 for(const style of CELS){
  av.cel=null;av.base=V(0,0,18);celebrate(h,av.J);av.cel.style=style
  let change=0,low=99,prior=V()
  for(let i=1;i<=270;i++){
   clock+=h;celebrate(h,av.J)
   if(!KEYS.every(k=>av.J[k].toArray().every(Number.isFinite)))throw Error(style)
   if(i>130){
    if(i>131)change+=av.J.rw.distanceTo(prior)
    low=Math.min(low,av.J.la.y,av.J.ra.y)
    prior.copy(av.J.rw)
   }
  }
  styles.push({style,change,low})
 }
 return {shots,styles,same,tv,replay}
}`
const raw=readFileSync('tiro-libre.html','utf8').replaceAll('\r','')
const [head,rest]=raw.split('<script type="module">')
const src=rest.split('</script>')[0].replace('requestAnimationFrame(frame);\n}',probe+'\n}')
assert.ok(src.includes('window.movement='))
const js=buildSync({stdin:{contents:src,resolveDir:process.cwd()},bundle:true,write:false,target:'es2022',alias:{three:'three-tenis'},format:'esm'}).outputFiles[0].text
const body=head.replace(/<link .*?>/g,'').replace(/<script type="importmap">.*?<\/script>/,'')+'<script type="module">'+js.replaceAll('</script','<\\/script')+'</script></body></html>'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:800,height:450}}),errors=[]
 await page.addInitScript(()=>{let x=147;Math.random=()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296)})
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,300))})
 await page.route('**/*',r=>{
  const path=new URL(r.request().url()).pathname
  if(path==='/tiro-libre.html')return r.fulfill({body,contentType:'text/html'})
  if(/^\/(docs\/(tenis|tiro-audio)|src)\/[\w.-]+$/.test(path))return r.fulfill({path:path.slice(1)})
  return r.abort()
 })
 await page.goto('http://tiro.test/tiro-libre.html',{timeout:120000})
 await page.waitForFunction(()=>window.movement,null,{timeout:120000})
 const {shots,styles,same,tv,replay}=await page.evaluate(p=>window.movement(p),process.argv.includes('--portrait'))
 console.log({tv,replay,same})
 assert.deepEqual(errors,[])
 const fastest=Math.max(...shots.map(s=>Math.max(...s.rise)-Math.min(...s.rise)))
 console.log('Golpes',shots.length,'máximo desplazamiento del apoyo en mm',1000*Math.max(...shots.map(s=>s.maxSlide)),
  'mínimo entre corredores en m',Math.min(...shots.map(s=>s.minGap)),'desfase máximo en cuadros',fastest,
  'arquero',Array.from(new Set(shots.flatMap(s=>s.keepers))),'festejos',styles)
 assert.equal(shots.length,14)
 for(const s of shots){
  assert.equal(s.prior.state,'runup')
  assert.equal(s.contact.state,'flight')
  assert.ok(s.prior.t===0&&s.contact.t===0&&s.later.t>0)
  assert.ok(Math.abs(s.contact.elapsed-.85)<1e-7)
  assert.ok(s.minGap>.57)
  assert.ok(s.maxSlide<.01)
 }
 assert.ok(fastest>=4)
 assert.ok(styles.every(s=>s.change>.12&&s.low>.069))
 for(const v of [tv,replay]){
  assert.equal(v.ballOut+v.keeperOut+v.goalOut,0)
  assert.ok(v.meters<1&&v.peak<.005)
  assert.ok(v.ballBlocked<v.frames*.015)
 }
 assert.ok(same)
 console.log('Mismo contacto en repetición al retroceder y avanzar')
}finally{await browser.close()}
