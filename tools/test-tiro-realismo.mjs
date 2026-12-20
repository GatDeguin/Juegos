// Medición reproducible del render. Requiere generar docs antes de correr la prueba.
// El reloj y las sondas solo se inyectan en memoria dentro del navegador de ensayo.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {createServer} from 'node:http'
import {extname,resolve,sep} from 'node:path'
import fs from 'node:fs'
const {chromium}=createRequire(import.meta.url)(resolve('node_modules','playwright'))
const site=resolve('docs'),dir='qa/tiro-realismo/'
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
const p=await browser.newPage({viewport:{width:1920,height:1080}})
p.on("console",m=>{if(m.type()==="error")console.log(m.text().slice(0,1100))});p.on('pageerror',e=>console.log('ERROR',e.stack?.slice(0,420)))
p.setDefaultTimeout(155000)
await p.addInitScript(()=>{let seed=147;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)})

const esbuild=createRequire(import.meta.url)(resolve('node_modules','esbuild'))
let code=fs.readFileSync('tiro-libre.html','utf8').replaceAll('\r\n','\n').split('<script type="module">')[1].split('</script>')[0]
code=code.replace('docs/tenis/','tenis/').replace('docs/tiro-audio/','tiro-audio/').replace('requestAnimationFrame(frame);\n}',`
const snapTime=()=>clock-av.runStart;
function syncFrame(cam,cut=true){
 S.cam=cam;camCut=cut?1:0;cameraUpdate(1/60);camera.updateMatrixWorld();
 if(bokeh&&cut)bokeh.uniforms.focus.value=camera.position.distanceTo(focusPt)
}
function tickN(n,h=1/60){
 for(let i=0;i<n;i++){
  clock+=h;real+=h;update(h,h,performance.now());visuals(h,h);cameraUpdate(h);hud(performance.now(),h)
 }
}
function probe(){
 const pos=ballG.position.clone().project(camera),geo=ballMesh.geometry;
 const shift=V(1,0,0).applyQuaternion(camera.quaternion).multiplyScalar(R).add(ballG.position).project(camera);
 return {state,phase:snapTime(),cam:S.cam,sky:loadedSky,q:S.q,wet:S.wet,kp:kp.mode,flags:{...flags},ball:ballG.position.toArray(),sp:ball.v.length(),scale:ballG.scale.toArray(),
  sceneTime:clock,camPos:camera.position.toArray(),fov:camera.fov,camAspect:camera.aspect,px:Math.abs(pos.x-shift.x)*innerWidth,center:[(pos.x+1)/2,(1-pos.y)/2],goal:shot.B.toArray(),av:avatar.J.pel.toArray(),keeper:keeper.J.pel.toArray(),wall:wall.filter(w=>w.on).map(w=>w.p.toArray()),}
}
window.tiro={
 init(){
  S.q='alta';S.autoQ=false;S.diff='facil';S.shots=10;S.view='tv';S.drill='ronda';
  paused=true;real=clock=0;shotIdx=1;this.reset();tickN(120);syncFrame('tv')
 },
 kick(p=.84,c=.25,t=.5){aimX=-2.92;aimY=1.85;startRunup(p,c,t,1)},
 reset(x=5.5,z=22){endReplay();state='aim';stateT=0;series={x,z,wind:V()};setupShot();tickN(8)},
 sampleSet(){
 let all=[];
 const aimPositions=[[-8,19],[2,19],[8,19],[-11,25],[5.5,22],[11,25],[-12,30],[2,30],[12,30]];
 for(const foot of ['R','L'])for(const cam of ['primera','cinematica','tv','tercera','senal'])for(const coord of aimPositions){
  S.foot=foot;this.reset(...coord);syncFrame(cam);tickN(45);const start=probe();this.kick();let total=0,atImpact=null,left=0;
  const angles=[];
  for(let f=1;f<=77;f++){
   tickN(1);
   // En el golpe y el salto, probar ambas orientaciones, los dos pies y las nueve posiciones.
   if(cam==='senal'&&(f===51||f===73)){
    for(const preset of ['frontal','cabecera'])for(const aspect of [16/9,390/844]){
     const source=camera.clone();source.aspect=aspect;
     const c=opticalCamera(preset,source,focusPt,ballG,shot,avatar,GW).camera
     const targets=[ballG.position,avatar.J.head,avatar.J.la,avatar.J.ra]
     for(const s of [-1,1])targets.push(V(s*GW,GH,0),V(s*GW,0,0))
     if(preset==='cabecera')targets.push(V(0,2.44,105),V(0,0,-3.02))
     if(preset==='cabecera')for(const x of [-1,1]){
      // El borde inferior debe pasar por delante de la primera fila.
      const d=V(x,-1,.5).unproject(c).sub(c.position)
      if(c.position.z+d.z*(3.1-c.position.y)/d.y< -7.77)throw Error('Grada en primer plano')
     }
     const bounds=targets.map(target=>target.clone().project(c))
     angles.push({preset,aspect,f,edge:Math.max(...bounds.map(v=>Math.max(Math.abs(v.x),Math.abs(v.y)))),depth:bounds.every(v=>v.z>=-1&&v.z<=1)})
    }
    for(const w of wall)if(w.on){
     const j=w.rig.J;
     if(!KEYS.every(k=>j[k].toArray().every(Number.isFinite))||Math.min(j.la.y,j.ra.y)<0)throw Error('Apoyo inválido en la barrera')
    }
   }
   const b=ballG.position.clone().project(camera),out=Math.abs(b.x)>1||Math.abs(b.y)>1||Math.abs(b.z)>1;
   if(out)total++;if(out&&f<=51)left++;if(f===51||cam==='cinematica'&&f>=42&&f<=68){
   const ray=new THREE.Raycaster()
   scene.updateMatrixWorld(true)
   const obstructions=[]
   for(const rig of f===51?[avatar,mate.rig,ref.rig]:[mate.rig,ref.rig]){
    for(const mesh of [rig.mesh,rig.upper,rig.portrait]){
      if(!mesh.layers.test(camera.layers))continue
      mesh.boundingSphere=new THREE.Sphere(rig.J.pel.clone(),1.8)
      let point=ballG.position.clone(),d=point.sub(camera.position)
      ray.near=.04;ray.far=d.length()-R;ray.set(camera.position,d.normalize())
      if(ray.intersectObject(mesh,false).length>0)obstructions.push(rig===avatar?'avatar':rig===ref.rig?'ref':'mate')
    }
   }
   if(cam==='cinematica'&&obstructions.length)throw Error(JSON.stringify({coord,f,obstructions}))
   if(f===51)atImpact={out,center:probe().center,obstructions,radius:probe().px/(2*innerHeight)}
  }
  }
  all.push({foot,cam,coord,start:start.center,total,left,atImpact,angles})
 }
 return all
},
 measure(){
 const geo=avatar.mesh.geometry,tri=new THREE.Triangle(),pos=geo.attributes.position,group=geo.groups.find(g=>g.materialIndex===5),ix=geo.index.array,foot=[new Set(),new Set()];
 for(let i=group.start;i<group.start+group.count;i++)foot[pos.getX(ix[i])>0?1:0].add(ix[i]);
 const vert=new Map(),p=V(),q=V(),zero=V(),mat=new THREE.Matrix4(),bInv=new THREE.Matrix4();
 const sample=()=>{
  avatar.g.updateMatrixWorld(true);ballG.updateMatrixWorld(true);bInv.copy(ballG.matrixWorld).invert();
  let gap=99,delta=99,sole=[99,99],nearest=V();
  for(let j=0;j<2;j++)for(const i of foot[j]){
   if(!vert.has(i))vert.set(i,V());const v=vert.get(i);avatar.mesh.getVertexPosition(i,v).applyMatrix4(avatar.mesh.matrixWorld);
   if(v.y<sole[j]){sole[j]=v.y}
  }
  let studsMin=1
  const side=shot.sign>0?5:8
  mat.multiplyMatrices(avatar.bones[side].matrix,avatar.mesh.skeleton.boneInverses[side])
  for(let i=0;i<pos.count;i++)if(geo.attributes.skinIndex.getX(i)===side&&pos.getY(i)<.003)studsMin=Math.min(studsMin,p.fromBufferAttribute(pos,i).applyMatrix4(mat).y)
  const inst=avatar.trim;
  for(let k=0;k<inst.count;k++){
   inst.getMatrixAt(k,mat);let j=V().setFromMatrixPosition(mat).distanceTo(avatar.J.la)<.255?0:V().setFromMatrixPosition(mat).distanceTo(avatar.J.ra)<.255?1:-1;
   if(j===-1)continue;
   for(let r=0;r<inst.geometry.attributes.position.count;r++){
    p.fromBufferAttribute(inst.geometry.attributes.position,r).applyMatrix4(mat);
    if(p.y<sole[j]){sole[j]=p.y;if(j===0)soleX=p.clone()}
   }
  }
  for(let i=group.start;i<group.start+group.count;i+=3){
   if(!foot[shot.sign>0?1:0].has(ix[i]))continue;
   tri.set(vert.get(ix[i]),vert.get(ix[i+1]),vert.get(ix[i+2]));tri.closestPointToPoint(ballG.position,q);gap=Math.min(gap,q.distanceTo(ballG.position)-R);
   for(const v of [tri.a,tri.b,tri.c])v.applyMatrix4(bInv);
   tri.closestPointToPoint(zero,q);if(q.length()-R<delta){delta=q.length()-R;nearest.copy(q)}
  }
  const localY=V(0,1,0).applyQuaternion(ballG.quaternion.clone().invert()).multiply(ballG.scale);
  return {studsMin_mm:studsMin*1000,minLeft_mm:sole[0]*1000,minRight_mm:sole[1]*1000,ballMinY_mm:1000*(ballG.position.y-R*localY.length()),gapSphere_mm:1000*gap,gapLocal_mm:1000*delta,axes_mm:ballG.scale.toArray().map(n=>n*220),ankle:avatar.J.la.toArray(),nearest:nearest.toArray()}
 };
 const shots=[],trace=[],cams={};
 for(const side of ['L','R'])for(const kind of Object.keys(STROKES))for(const pwr of [.3,.82,1])for(const spin of [-1,0,1])for(const top of [-.5,.25,1]){
  S.foot=side;this.reset();S.strike=kind;this.kick(pwr,spin,top);tickN(51);shots.push({side,kind,pwr,spin,top,...sample(),state})
 }
 S.strike='empeine';this.reset();this.kick(.84,.25,.5);
 for(let i=1;i<=91;i++){
  tickN(1);if(i>=33)trace.push({i,t:i/60,...sample()})
 }
 for(const how of ['primera','cinematica','tv','tercera','dron','arquero']){
  this.reset();syncFrame(how);tickN(45);this.kick();const trajectory=cams[how]=[];
  for(let k=1;k<=77;k++){
   tickN(1);const m=probe();trajectory.push({k,x:m.center[0],y:m.center[1],diam:m.px,angle:m.fov,state,visible:avatar.mesh.visible});
  }
 }
 const rates=[];
 for(const hz of [30,60,120,240]){
  this.reset();syncFrame('tv');this.kick();
  for(let i=0;i<hz*2&&state!=='flight';i++)tickN(1,1/hz);
  rates.push({hz,age:ball.t,...sample()})
 }
 const cameras=this.sampleSet();
 this.reset();this.kick();tickN(54)
 const frame=rec.find(f=>f.spray?.length&&f.mark.y>0)
 if(!frame)throw Error('No se registraron las partículas del impacto')
 const saved=Array.from(frame.spray)
 pA.fill(0);surface.scuff.value.set(0,0,0);replayFx(frame)
 const check={};recordFx(check)
 const fx={count:saved.length/14,match:saved.length===check.spray.length&&saved.every((v,i)=>v===check.spray[i]),mark:frame.mark.equals(check.mark)}
 const net={color:netMat.alphaTest,depth:netDepth.alphaTest,mask:netDepth.alphaMap===netMat.alphaMap};
 // Volver al impacto después de cambiar de cámara y de instante.
 resultT=clock;startReplay('manual');rep.frozen=true;
 const at=(t,view)=>{
  rep.view=view;rep.t=t;rep.seek=true;tickN(1);sampleGloves(keeper);
  return {pos:camera.position.toArray(),fov:camera.fov,exposure:renderer.toneMappingExposure,
    curl:keeper.fingerCurl,glove:keeper.gloves.l.fingers[1].tip.toArray(),ball:ballG.position.toArray(),
    sky:sky.material.uniforms.uT.value,mark:surface.scuff.value.toArray()}
 }
 const contact=at(kickT,1);at(kickT-.25,3);at(kickT+.02,2);
 const again=at(kickT,1);
 // Visitar tiempos entre dos fotogramas, en ambos sentidos.
 const substeps=[9,3,8,1].map(i=>{
  const key=ballTrack.frames[i]
  if(!key||i>=ballTrack.count)throw Error('Falta el subpaso '+i)
  at(kickT+key.t,1)
  return {t:key.t,dt:key.t-ballTrack.frames[i-1].t,dist:ballG.position.distanceTo(key.b),speed:rep.velocity.distanceTo(key.v)}
 })
 const pauseBackup=paused;
 paused=false;
 const time=Math.min(.04,(rep.t1-kickT)*.5);
 if(time<=0)throw Error('Sin vuelo para probar los eventos')
 ball.events=[{label:'Golpe',time:0},{label:'Desvío',time},{label:'Pique',time}];
 prepareReplay();seekTo(kickT);
 const previousView=rep.view;
 for(const [view,preset] of [[5,'cabecera'],[6,'frontal']]){
  setReviewView(view);seekTo(kickT+time);
  const c=opticalCamera(preset,camera,focusPt,ballG,shot,avatar,GW).camera
  if(c.position.distanceTo(camera.position)>1e-5||c.quaternion.angleTo(camera.quaternion)>1e-5||Math.abs(c.fov-camera.fov)>1e-5)throw Error('La repetición y el PNG difieren en '+preset)
 }
 setReviewView(previousView);seekTo(kickT);
 // La exportación puede ocurrir en el mismo turno que la búsqueda.
 const freeze=()=>({pel:avatar.J.pel.toArray(),foot:avatar.J.ra.toArray(),pos:ballG.position.toArray(),
   orientation:ballMesh.quaternion.toArray(),frame:camera.position.toArray(),scale:ballG.scale.toArray(),
   light:renderer.toneMappingExposure,net:nets[0].p.slice(0,9).join(),wet:filmAge.value})
 const checks=[]
 for(const rig of RIGS)if(rig.g.visible)for(const k of KEYS){
  if(!rig.J[k].toArray().every(Number.isFinite))throw Error('Pose no válida '+k+' en '+rig.variant)
 }
 const teams=[[roster.striker,roster.support],[roster.goalie,...roster.wall]]
 for(const [number,team] of roster.field)teams[team].push(number)
 if(teams.some(list=>list.length!==new Set(list).size))throw Error('Dos jugadores con el mismo dorsal')
 for(const dt of [time,-.28,0]){
  seekTo(kickT+dt)
  setPause(true);const immediate=freeze()
  setPause(false);tickN(1)
  const current=freeze()
  const setup=opticalCamera('prensa',camera,focusPt,ballG,shot,avatar,GW)
  pressFrame(setup,rep.velocity)
  const view=ballG.position.clone().project(setup.camera)
  checks.push({dt,immediate,current,position:setup.camera.position.toArray(),view:view.toArray()})
 }
 const sequence=[1,1,-1,-1].map(direction=>{nextEvent(direction);syncDeck();return eventName.textContent})
 paused=pauseBackup;
 endReplay();state='aim';S.drill='serie';series=null;setupShot();
 const arrangement=()=>({wind:wind.toArray(),point:shot.B.toArray(),error:series.keeperError.slice(),
  wall:wall.filter(w=>w.on).map(w=>[...w.p.toArray(),w.flinch,w.h,w.delay]),field:field.map(f=>f.home.toArray())})
 const original=arrangement();setupShot();const repeated=arrangement();
 const hand=curl=>{
  poseBones(keeper.bones,keeper.J,keeper.gaze,curl);sampleGloves(keeper)
  return ['l','r'].flatMap(s=>keeper.gloves[s].fingers.map(v=>v.base.distanceTo(v.tip)))
 }
 const open=hand(0),closed=hand(.88);
 const pose=newJ()
 body({pel:V(0,.85,0),up:V(0,1,0),fwd:V(0,0,1),fl:V(.2,.07,0),fr:V(-.2,.07,0),
  hl:V(.11,1.73,.406),hr:V(-.11,1.73,.406),catchHigh:true},pose)
 keeper.set(pose,0);hand(.105)
 const palms=['l','r'].map((side,j)=>{
  const hand=j?14:11,g=keeper.gloves[side],m=new THREE.Matrix4().multiplyMatrices(keeper.bones[hand].matrix,keeper.mesh.skeleton.boneInverses[hand])
  const normal=V(j?-1:1,0,0).transformDirection(m)
  return {forward:normal.z,up:g.fingers[1].tip.y-g.center.y,inside:Math.abs(g.center.x)-Math.abs(g.fingers[4].tip.x)}
 })
 return {checks,substeps,sequence,palms,fx,shots,trace,cams,cameras,rates,net,contact,again,original,repeated,open,closed,bootTriangles:group.count/3}

}
}
requestAnimationFrame(frame);
}`)
if(!code.includes('window.tiro='))throw Error('module')
const out=esbuild.buildSync({stdin:{contents:code,resolveDir:process.cwd()},alias:{three:'three-tenis'},target:'es2022',format:'esm',bundle:true,write:false,charset:'utf8'}).outputFiles[0].text
let html=fs.readFileSync('docs/tiro-libre.html','utf8').split('<script type="module">')[0]+'<script type="module">'+out.replaceAll('</script','<\\/script')+'</script></body></html>'
await p.route('**/tiro-libre.html',r=>r.fulfill({body:html,contentType:'text/html; charset=utf-8'}))
await p.goto('http://127.0.0.1:'+serve.address().port+'/tiro-libre.html',{timeout:100000})
await p.waitForFunction(()=>window.tiro,null,{timeout:110000})
await p.waitForFunction(()=>document.querySelector('#lightSel').dataset.sky)
const data=await p.evaluate(()=>{tiro.init();return tiro.measure()})
fs.writeFileSync(dir+'mediciones.json',JSON.stringify(data,null,1))
assert.ok(data.net.mask&&data.net.color===data.net.depth&&data.net.depth>0)
assert.ok(data.fx.count>0&&data.fx.match&&data.fx.mark)
assert.deepEqual(data.again,data.contact)
for(const {immediate,current,position,view} of data.checks){
 assert.deepEqual(immediate,current,'La pausa cambió la pose, los efectos o la cámara')
 assert.ok(Math.abs(position[0])>34||position[2]<0)
 assert.ok(view.every(c=>Math.abs(c)<1),'La pelota sale del encuadre de prensa')
}
assert.deepEqual(data.sequence,['Desvío','Pique','Desvío','Golpe'])
assert.deepEqual(data.original,data.repeated)
for(const key of data.substeps){
 assert.ok(Math.abs(key.dt-1/240)<1e-7,JSON.stringify(key))
 assert.ok(key.dist<.0001&&key.speed<.0001,JSON.stringify(key))
}
assert.equal(data.open.length,10)
for(const g of data.palms)assert.ok(g.forward>.56&&g.up>.04&&g.inside>0,JSON.stringify(g))
assert.ok(data.closed.every((length,i)=>length>0&&length<data.open[i]),JSON.stringify([data.open,data.closed]))
assert.equal(data.shots.length,378)
for(const s of data.shots){
 assert.equal(s.state,'flight')
 assert.ok(s.studsMin_mm>=-4&&s.studsMin_mm<=3,JSON.stringify(s))
 assert.ok(Math.abs(s.gapLocal_mm)<=2&&Math.abs(s.ballMinY_mm)<=2,JSON.stringify(s))
}
for(const t of data.rates){
 assert.equal(t.age,0)
 assert.ok(t.axes_mm.every((v,i)=>Math.abs(v-data.rates[0].axes_mm[i])<2))
}
assert.equal(data.cameras.length,90)
const angles=data.cameras.flatMap(t=>t.angles)
assert.equal(angles.length,144)
for(const frame of angles)assert.ok(frame.depth&&frame.edge<1,JSON.stringify(frame))
console.log('Tiro Libre · 144 encuadres adicionales de cabecera y barrera correctos')
for(const track of data.cameras){
 assert.equal(track.total,0,JSON.stringify(track))
 assert.deepEqual(track.atImpact.obstructions,[],JSON.stringify(track))
 if(track.cam==='primera'){
  const {center,radius}=track.atImpact
  assert.ok(center.every(k=>Math.min(k,1-k)-radius>=.05))
 }
}
console.log('Tiro Libre · 378 contactos, 4 frecuencias, 90 encuadres, sombra, repetición, posición y articulación de los guantes correctos')
}finally{await browser.close();serve.close()}
