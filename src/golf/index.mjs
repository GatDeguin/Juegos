// Punto de entrada de la ampliación de Golf: une escenarios, jugadores,
// avatares, efectos y cámaras con el juego original.
import * as T from 'three'
import {st} from './estado.mjs'
import {COURSES,N} from './canchas.mjs'
import {courseUniforms,ground,nearPatch,movePatch} from './suelo.mjs'
import {makeWater,splash} from './agua.mjs'
import {Post} from './post.mjs'
import {Match} from './partida.mjs'
import {loadSaved,saveAll,cleanLook} from './guardado.mjs'
import {Avatar,poseFromDriver,idlePose} from './cuerpo.mjs'
import {polishClubs,adapt} from './materiales.mjs'
import {Effects} from './efectos.mjs'
import {World,Body,Ragdoll,blend} from './fisica.mjs'
import {dressCourse} from './salida.mjs'
import {finishFlag} from './bandera.mjs'
import {galleries} from './publico.mjs'
import {environment} from './entorno.mjs'
import {buildProps} from './utileria.mjs'
import {frameCameras,cameraTick} from './camaras.mjs'
import {openMenu,scoreCard,turnSign,pauseButton,styles} from './menu.mjs'

export {courseUniforms,ground,Post}
export {horizon} from './suelo.mjs'
export {puttLaunch,puttEstimate} from './putt.mjs'
export {MAX_TRACE,startTrace,traceFrame} from './estela.mjs'
export {followBall} from './camaras.mjs'
export const noise=(...f)=>{const n=N(...f);st.perlin=n.perlin;return n}
export const savedQuality=()=>{try{return loadSaved(localStorage).quality}catch{return null}}
// Los árboles no crecen en el mar, en la playa ni en paredes de roca.
export function plantable(x,z,h){
 const c=st.course,y=h(x,z),s=Math.hypot(h(x+1.5,z)-h(x-1.5,z),h(x,z+1.5)-h(x,z-1.5))/3
 return s<.75&&(c.sea===undefined||y>c.sea+3.5)
}
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),BODY=['skin','shirt','collar','pants','belt','buckle','shoe','sole','glove','cap','hair','lens','frame']

// La pelota es un cuerpo blando: se aplasta al golpe y en cada pique, y vuelve vibrando.
let squash=null,fell=0
const squashTick=(b,last,dt)=>{
 const fly=st.api.A.state==='flight',vy=dt>0?(b.y-last.y)/dt:0
 if(fly&&fell<-3&&vy>-.2)squash={t:0,k:Math.min(.32,-fell*.014),n:V(0,1,0)}
 fell=fly?vy:0;if(squash&&(squash.t+=dt)>.4)squash=null
}
export function install(api){
 st.api=api;st.quality=api.quality
 let storage;try{storage=localStorage}catch{}
 const saved=loadSaved(api.test?undefined:storage),params=new URLSearchParams(location.search),courseOf=id=>COURSES.find(c=>c.id===id)||COURSES[0]
 st.preferences=saved
 let match,avatars=[],fx,world,props,garden,crowd,gallery,probe,marks=[],mood={},last=V(),started=false,choice,before='',posed=false
 const A=()=>api.A,g=()=>api.golfer

 const setPlayers=list=>{
  list.forEach((p,i)=>{if(avatars[i]){if(JSON.stringify(cleanLook(p.look))!==JSON.stringify(cleanLook(avatars[i].look)))avatars[i].setLook(p.look)}else avatars[i]=new Avatar(p.look)})
  for(const a of avatars.splice(list.length)){a.group.removeFromParent();a.dispose()}
  match=new Match({players:list,mode:saved.mode,pars:st.course.holes.map(h=>h.par)});plus.match=match
 }
 const seat=()=>{ // el avatar activo acompaña al golfista; los demás esperan en la cancha
  avatars.forEach((a,i)=>{(i===match.current?g().group:crowd).add(a.group);a.fresh=true})
  marks.forEach((m,i)=>{const b=match.players[i]?.ball;m.visible=!!b&&i!==match.current&&!match.players[i].done;if(m.visible)m.position.set(b.x,b.y,b.z)})
 }
 const load=()=>{
  const p=match.player,a=A();a.strokes=p.strokes;a.scores=p.scores;a.autoClub=true;a.onTee=!p.ball
  if(p.ball)api.place(p.ball.x,p.ball.z,p.ball.lie)
  else{const t=api.holes[a.hole].tee;api.place(t.c[0]-Math.sin(t.ang)*2,t.c[1]-Math.cos(t.ang)*2,'tee')}
  api.hud.setTotal(match.toPar(match.current));seat();turnSign(match,api)
 }
 const spots=()=>{ // lugares de espera, detrás y al costado de quien juega
  const d=g(),o=[];if(!d.G)return o
  for(const [f,r] of [[2.1,3.5],[3.4,4.3],[.7,4.6]]){const p=d.G.clone().addScaledVector(d.T,f).addScaledVector(d.F,-r);for(let k=0;k<6&&api.surface(p.x,p.z)==='water';k++)p.addScaledVector(d.F,.7);p.y=api.height(p.x,p.z);o.push(p)}
  return o
 }
 // Vestidor: el avatar posa en la salida y la cámara lo rodea con el sol de costado.
 const fitting=dt=>{
  const v=plus.edit,d=g(),D=api.director,s=st.light.sunDir,az=Math.atan2(s.x,s.z)+.62,t=api.holes[0].tee.c,p=V(t[0],api.height(t[0],t[1]),t[1]);if(v.spin)v.yaw+=dt*.2
  d.clubs[d.kind].group.visible=false;crowd.visible=true;api.ball.visible=false
  avatars.forEach((a,i)=>{a.group.visible=i===v.i;if(i===v.i){a.setHeadVisible(true);a.update(idlePose(p,az+v.yaw,st.time,{seed:1}),dt,{wind:V(st.wind.x,0,st.wind.z)})}})
  v.k=T.MathUtils.lerp(v.k??0,v.zoom,1-Math.exp(-dt*5));const cam=api.camera,wide=cam.aspect>1,fov=30,h=Math.tan(fov*Math.PI/360),L=(a,b)=>T.MathUtils.lerp(a,b,v.k),r=L(wide?4.1:8.6,wide?1.35:2.1),b=V(Math.sin(az),0,Math.cos(az)),side=V().crossVectors(b,V(0,1,0))
  D.mode='free';D.tLook.copy(p).add(V(0,L(.95,1.68)-(wide?0:h*r*.52),0)).addScaledVector(side,wide?-h*cam.aspect*r*.4:0);D.tPos.copy(D.tLook).addScaledVector(b,r);D.tPos.y=p.y+L(1.15,1.7)-(wide?0:h*r*.52);D.tFov=fov;D.focusTarget=p.clone().add(V(0,1.5,0));D.cut()
 }
 const plus={
  edit:null,
  st,courses:COURSES,saved,get match(){return match},set match(v){},get avatars(){return avatars},get fx(){return fx},get physics(){return world},get mood(){return mood},
  boot(){styles();st.course=courseOf(params.get('cancha')||saved.course);api.setCourse(st.course);setPlayers(api.test?[saved.players[0]]:saved.players)},
  light(sky,c){
   const q=c.sun,e=Math.max(.02,sky.sunDir.y),soft=Math.pow(e/Math.max(e,.3),.55)
   sky.sunColor.multiply(new T.Color(...q.tint));sky.sunIntensity*=q.power*soft
   // Con el sol bajo, la exposición también cuida lo que recibe la luz de frente.
   const E=sky.sunIntensity*(e*.45+.275)+Math.PI*sky.Lsky,fog=new T.Color(...c.fog.color);sky.fogColor.multiply(fog);sky.sunFogColor.multiply(fog).multiplyScalar(c.fog.sunGlow)
   st.light={sunDir:sky.sunDir,sunColor:sky.sunColor,sunIntensity:sky.sunIntensity,fogColor:sky.fogColor,sunFogColor:sky.sunFogColor,skyAvg:sky.skyAvg,E,exposure:c.exposure*E_REF/E}
   {const k=sky.sunColor,l=k.r*.3+k.g*.6+k.b*.1;adapt.value.setRGB(...[k.r,k.g,k.b].map(v=>Math.min(1.5,Math.max(.6,Math.sqrt(l/Math.max(v,.02))))))}
   st.hideInMirror=[];return sky
  },
  water(o){st.height=o.height;return st.waters=makeWater(o)},
  particles(P){fx=st.fx=new Effects(api.scene);P.burst=(p,k,n,a)=>fx.burst(p,k,n,a);P.update=dt=>fx.update(dt)},
  world(o){
   st.noise=o.noise;const s=api.scene,patch=nearPatch(o.near,o.height);if(patch){s.add(patch);st.hideInMirror.push(patch)}
   const d=g(),club=polishClubs(d.mats),swap=new Map(Object.entries(club).filter(x=>x[1]).map(([k,m])=>[d.mats[k],m]))
   for(const k of BODY)d.mats[k].visible=false
   for(const c of Object.values(d.clubs))c.group.traverse(m=>{if(m.isMesh&&swap.has(m.material))m.material=swap.get(m.material)})
   crowd=new T.Group();crowd.name='espera';s.add(crowd)
   marks=avatars.map(()=>{const m=api.ball.clone();m.visible=false;s.add(m);return m})
   garden=dressCourse(api,o.markers)
   finishFlag(api.flag,st.light)
   world=new World();props=buildProps({scene:s,world,Body});frameCameras(api.director)
   gallery=galleries(api)
   probe=environment(api,[d.group,crowd,api.ball,api.tee,fx.mesh,fx.cm,...o.helpers,
    ...st.waters,...st.hideInMirror,...api.grass.map(l=>l.mesh)])
  },
  refreshEnvironment(){probe?.refresh()},
  dispose(scene){
   probe?.dispose()
   gallery?.dispose()
   for(const texture of api.flag.flagTex)texture.dispose()
   for(const a of avatars)a.group.removeFromParent()
   const seen=new Set(),drop=x=>{if(x&&!seen.has(x)&&x.dispose){seen.add(x);x.dispose()}}
   const mat=m=>{for(const v of Object.values(m))if(v?.isTexture)drop(v);for(const u of Object.values(m.uniforms||{}))if(u?.value?.isTexture){drop(u.value.renderTarget);drop(u.value)}drop(m)}
   scene.traverse(o=>{drop(o.geometry);if(o.material)[o.material].flat().forEach(mat);if(o.isInstancedMesh||o.isLight||o.isSkinnedMesh)drop(o)})
   drop(scene.environment?.renderTarget);drop(scene.environment)
   // Follaje, corteza y versiones lejanas de los árboles: no cuelgan todas de la escena.
   const visit=new Set(),walk=(o,d)=>{if(!o||typeof o!=='object'||visit.has(o)||d>5)return;visit.add(o);if(o.isTexture){drop(o.renderTarget);drop(o)}else if(o.isMaterial)mat(o);else if(o.isBufferGeometry||o.isRenderTarget)drop(o);else if(!o.isObject3D)for(const v of Array.isArray(o)?o:Object.values(o))walk(v,d+1)}
   walk(api.trees,0);walk(api.uniforms,0);scene.clear()
  },
  ready(){if(marks.length!==avatars.length){marks.forEach(m=>m.removeFromParent());marks=avatars.map(()=>{const m=api.ball.clone();m.visible=false;api.scene.add(m);return m})}started=true},
  startHole(h){document.body.classList.remove('gpEnd');match.startHole(h);mood={};A().scores=match.player.scores;api.hud.setTotal(match.toPar(match.current));seat();props.hole(h);if(api.post)api.post.reset=3},
  settle(){return mood.fall?4.6:match.solo?1.6:2.5},
  next(){
   const a=A(),b=a.ball;mood={}
   match.save({x:b.x,y:b.y,z:b.z,lie:a.lie},a.strokes,api.distance());const was=match.current
   if(match.next()===was){a.onTee=false;api.address(false);return}
   load();api.address(true)
  },
  nextAfterHole(){
   const a=A();if(!match.player.done)match.finish(a.scores[a.hole]??a.strokes)
   if(match.next()<0)return false
   mood={};load();api.address(true);return true
  },
  scorecard(end,again){scoreCard(match,end,again,api)},
  cardTime:()=>match.solo?3500:5200,
  restart(){for(const p of match.players)p.scores=[]},
  result(r){
   const a=A(),par=api.holes[a.hole].par,d=a.strokes-par
   if(r==='holed'){mood={joy:d<=0?1:.35,t:0,best:d<0||a.strokes===1};if(mood.best)fx.confetti(V(a.ball.x,0,a.ball.z).set(api.holes[a.hole].pin[0],api.height(...api.holes[a.hole].pin)+.2,api.holes[a.hole].pin[1]))}
   else if(r==='water'||r==='oob')plus.fall()
   else if(a.strokes>=9)plus.fall()
  },
  // Ragdoll activo: cae con músculos flojos y se levanta solo. No toca el puntaje.
  fall(force=1){
   const d=g();if(!d.G||mood.fall)return
   const pose=poseFromDriver(d),back=d.F.clone().multiplyScalar(-1.5*force).addScaledVector(d.T,.5*(Math.random()-.3)).add(V(0,.7*force,0))
   const c=d.clubs[d.kind],b=new Body({position:c.group.position.clone(),quaternion:c.group.quaternion.clone(),updateMatrix(){}},V(.03,c.len/2,.04),.45,V(0,c.len/2,0))
   b.v.copy(d.T).multiplyScalar(1.6).addScaledVector(d.F,1.1).add(V(0,3.4,0));b.w.set(Math.random()*5,2,Math.random()*7-3);b.sleep=false
   mood={...mood,fall:new Ragdoll(pose,back,(Math.random()-.5)*1.5),club:b,t:0}
  },
  follow(dt=1/25){avatars[match.current].update(poseFromDriver(g()),dt,{})}, // copia en el avatar la postura actual
  ballShape(){
   if(!squash)return
   const b=api.ball,s=b.scale.x,f=squash.k*Math.exp(-squash.t*11)*Math.cos(squash.t*62);b.quaternion.setFromUnitVectors(V(0,1,0),squash.n);b.scale.set(s*(1+f*.55),s*(1-f),s*(1+f*.55))
  },
  hit(power){
   mood={};const c=A()
   squash={t:0,k:.1+.34*power,n:V(Math.sin(c.aim),0,Math.cos(c.aim))}
   if(c.club.putter)return
   if(c.lie==='tee')fx.brush(c.ball,power,c.aim)
   else if(st.course.id==='desierto')fx.burst(c.ball,'grass',20*power,c.aim)
  },
  event(e){
   if(e.type==='leaves'){const b=api.ball.position;fx.leaves(e.x===undefined?b:V(e.x,e.y??b.y,e.z))}
   if(e.type==='splash')splash(e.x,e.z,e.y,18)
  },
  tick(dt){
   if(!started)return
   const a=A(),d=g(),cam=api.camera,w=a.wind;st.time+=dt;mood.t=(mood.t||0)+dt
   const gust=1+.35*Math.sin(st.time*.8)+.2*Math.sin(st.time*2.1+1);st.wind.x=w[0]*gust;st.wind.z=w[1]*gust
   const wind=V(st.wind.x,0,st.wind.z),intro=a.state==='intro'&&!a.title
   if(d.ball&&!intro){
    const me=avatars[match.current];let p=poseFromDriver(d),c=d.clubs[d.kind]
    if(mood.fall){
     const f=mood.fall,k=T.MathUtils.smoothstep(f.t,2.3,3.9),q=f.update(Math.min(dt,.05),p,f.t<.35?1.6:f.t<1.6?.25:1.2);p=blend(q,{...p,grip:undefined},k)
     if(f.t<3.7){mood.club.step(dt);mood.club.sync();c.group.position.copy(mood.club.mesh.position);c.group.quaternion.copy(mood.club.mesh.quaternion)}
     if(f.t>4.4){mood.fall=null}
    }else if(a.state==='holed'&&mood.joy>.5){
     const k=T.MathUtils.smoothstep(mood.t,.5,1.1),yaw=Math.atan2(d.T.x,d.T.z)+1.1,q=idlePose(d.G,yaw,st.time,{seed:1,cheer:k})
     if(k>0){p=blend({...p,grip:undefined},q,k);const h=p.wri[1];c.group.position.copy(h).add(V(0,.1,0).addScaledVector(d.T,.02));c.group.quaternion.setFromEuler(new T.Euler(2.7+.15*Math.sin(st.time*8),yaw,.2));c.group.position.sub(V(0,c.len-.12,0).applyQuaternion(c.group.quaternion))}
    }
    for(const s of d.footShadows||[])s.visible=!mood.fall&&!(a.state==='holed'&&mood.joy>.5);me.setHeadVisible(d.head.visible);me.update(p,dt,{wind})
   }
   if(a.state==='address'&&before==='intro')turnSign(match,api)
   if(a.state!==before){
    const flight=a.state==='flight'
    const distance=document.getElementById('hDist'),lie=document.getElementById('hLie')
    distance.previousElementSibling.textContent=flight?'Dist. inicial':'Al hoyo'
    lie.previousElementSibling.textContent=flight?'Suelo inicial':'Suelo'
    if(a.state==='settle'||a.state==='holed'){
     const sunk=a.state==='holed'&&a.sim?.result==='holed'
     api.hud.setDist(sunk?0:api.distance())
     if(sunk)lie.textContent='En el hoyo'
     else api.hud.setLie(a.lie)
    }
   }
   before=a.state;d.clubs[d.kind].group.visible=true;if(plus.edit&&a.title){posed=true;fitting(dt);return}
   if(posed){posed=false;api.ball.visible=true;seat();avatars.forEach(v=>v.group.visible=true)}
   crowd.visible=!intro&&(a.state!=='photo');const at=crowd.visible&&avatars.length>1?spots():[];let j=0
   avatars.forEach((v,i)=>{
    if(i===match.current||!crowd.visible)return
    const p=at[j++];v.group.visible=!!p;if(!p)return
    const look=a.state==='flight'||a.state==='settle'?api.ball.position:d.ball,yaw=Math.atan2(look.x-p.x,look.z-p.z),q=idlePose(p,yaw,st.time,{seed:i*2.4,look,cheer:a.state==='holed'&&mood.joy>.5?T.MathUtils.smoothstep(mood.t,.4,1):0,hipHand:i%2===0})
    v.setHeadVisible(true);v.update(q,dt,{wind})
   })
   const b=api.ball.position;if(a.state==='flight'){const h=world.ball(last,b,Math.max(dt,1e-3));if(h){api.audio.trunk();fx.burst(b,'grass',12,0)}}
   squashTick(b,last,dt);last.copy(b)
   world.update(dt);props.update(dt,cam);garden(cam);st.waves?.update(dt)
   gallery.update(dt)
   for(const m of st.waters||[])m.material.uniforms.time.value+=dt
   cameraTick(api,mood,dt,match);const dir=V();cam.getWorldDirection(dir);dir.y=0;dir.normalize();movePatch(cam.position,dir,b)
  },
  // Aplica lo elegido en el menú. Si cambió la cancha, rearma el mundo.
  async begin(choice){
   Object.assign(saved,choice);saveAll(saved,storage);const c=courseOf(choice.course)
   if(c!==st.course){st.course=c;setPlayers(choice.players);await api.load(c)}
   else{setPlayers(choice.players);plus.ready();api.startHole(0,true)}
  },
  preparePlayers(list){setPlayers(list);plus.ready();seat()},
  openMenu(root){choice=openMenu({plus,root});pauseButton(api,plus)},play:()=>plus.begin(choice()),save(){saveAll(saved,storage)}
 }
 return plus
}
const E_REF=31.2
