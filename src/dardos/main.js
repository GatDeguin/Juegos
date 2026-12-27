// «La Última Ronda» — orquestación: estados, cámara, tiro, rival, webcam e interfaz
import * as T from 'three';
import{loadPack}from'./assets.js';import{makeRenderer,buildScene,lights,captureEnv,Post,ContactView,U}from'./render.js';import{Cast,Thrower,REL,KEND}from'./people.js';import{Hand,ease}from'./hand.js';import GR from'./grip.json';
import{dartMesh,SKINS,solveAim,stepDart,newState,tipOf,DT,TIP}from'./dart.js';import{makeBoard,Glow,Reticle,atmos}from'./board.js';import*as RU from'./rules.js';import{Audio}from'./audio.js';import{Webcam}from'./webcam.js';import{handMenu}from'./hand-menu.js';import{RIV,ORDEN,palabra}from'./data.js';
const{BY}=RU,V=T.Vector3,$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
const sm=(a,b,t)=>{t=clamp((t-a)/(b-a),0,1);return t*t*(3-2*t)};
let seed=(Date.now()%2147483000)+1;const rnd=()=>{seed=(seed*48271)%2147483647;return seed/2147483647};const gauss=()=>Math.sqrt(-2*Math.log(1-rnd()*.999999))*Math.cos(6.28318*rnd());
// ---------------------------------------------------------------- guardado
const KEY='ultima-ronda-1',S0={wins:[],bestStreak:0,bestOut:0,n180:0,tut:0,skin:'casa',set:{q:'auto',mira:'aro',dif:'normal',mano:'der',estable:false,cine:true,detalle:true,ayuda:true,fx:1,amb:.8,mus:.55,gan:1.35},names:['Vos','Ana','Beto','Caro']};
let SV=structuredClone(S0);try{const r=JSON.parse(localStorage.getItem(KEY)||'null');if(r)SV={...SV,...r,set:{...SV.set,...r.set}}}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(SV))}catch(e){}};const set=SV.set;
if(!(set.fx>0||set.amb>0)){set.fx=S0.set.fx;set.amb=S0.set.amb}
const A=new Audio;
const G={st:'carga',t:0,gt:0,ts:1,q:[],aim:new V(0,0,0),raw:{x:0,y:0},sway:new V,press:0,ring:.03,hold:-1,cam:null,cur:null,input:'mouse',stuck:[],loose:[],wc:null,menuShot:0};window.UR=G;
let R,scene,cam,post,W,L,cast,hand,glow,ret,atm,thr={},darts=[],chalk,P,board,dynScale=1,ftE=16;
const after=(s,f)=>G.q.push({t:G.gt+s,f});
// ---------------------------------------------------------------- pizarra de tantos
function mkChalk(){const c=document.createElement('canvas');c.width=540;c.height=960;const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;const o=document.createElement('canvas');o.width=540;o.height=960;const m=W.M['Ppizarra'];m.map=t;m.needsUpdate=true;const base=document.createElement('canvas');base.width=540;base.height=960;const g=base.getContext('2d');g.fillStyle='#15120e';g.fillRect(0,0,540,960);let s=9;const r=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<120;i++){g.save();g.translate(r()*540,r()*960);g.rotate(r()*3);const q=60+r()*150,d=g.createRadialGradient(0,0,0,0,0,q);d.addColorStop(0,'rgba(215,210,195,.05)');d.addColorStop(1,'rgba(215,210,195,0)');g.scale(1,.32);g.fillStyle=d;g.fillRect(-q,-q,2*q,2*q);g.restore()}return{c,t,o,base}}
function drawChalk(){const{c,t,o,base}=chalk,g=o.getContext('2d'),W0=540;g.clearRect(0,0,540,960);g.fillStyle='rgba(243,238,222,.94)';g.strokeStyle='rgba(243,238,222,.85)';g.lineCap='round';g.textBaseline='middle';const tx=(s,x,y,z,al='center',a=1)=>{g.globalAlpha=a;g.font=`400 ${z}px Tiza`;g.textAlign=al;g.fillText(s,x,y);g.lineWidth=z>80?3:1.8;g.strokeText(s,x,y);g.globalAlpha=1},ln=(a,b,d,e,w=4)=>{g.lineWidth=w;g.beginPath();g.moveTo(a,b);g.quadraticCurveTo((a+d)/2+4,(b+e)/2-3,d,e);g.stroke()};
 const gm=G.g;if(!gm){tx('Hoy se juega',270,120,64);ln(90,170,450,166);tx('por la',270,250,56);tx('última',270,330,104);tx('ronda',270,430,104);ln(120,500,420,497);const w=SV.wins.length;ORDEN.forEach((k,i)=>{const y=590+i*82;tx(RIV[k].n.replace('La Doctora ','Dra. ').replace('Maidana','').replace('Funes','').replace('Rosso',''),60,y,50,'left',SV.wins.includes(k)?.5:1);if(SV.wins.includes(k))ln(52,y+4,330,y-4,6)})}
 else{const rows=gm.rows(),n=rows.length,cw=W0/n;
  if(gm.t==='x01'||gm.t==='clock'){tx(gm.t==='clock'?'Reloj':String(gm.s0)+(gm.dbl?'':' libre'),270,58,58);ln(50,98,490,95);for(let i=1;i<n;i++)ln(cw*i,115,cw*i+2,920,3);rows.forEach((r,i)=>{const x=cw*(i+.5),cu=i===gm.cur,z=n>2?.68:1;tx(r.name.split(' ').at(r.name.startsWith('La ')||r.name.startsWith('El ')?1:0).slice(0,8),x,146,60*z,'center',cu?1:.6);if(cu)ln(x-cw*.3,178,x+cw*.3,175,4);const pr=(r.h||[]).slice(-7);let v=r.big;const vals=[];for(let k=pr.length-1;k>=0;k--){vals.unshift(v);v+=pr[k]}vals.unshift(v);if(gm.t==='x01'){const vs=vals.slice(-7),sub=i===gm.cur&&gm.turn.length;vs.forEach((q,k)=>{const y=250+k*82,l=k===vs.length-1;if(l)return;tx(String(q),x,y,66*z,'center',.5);ln(x-50*z,y+6,x+50*z,y-8,4)});tx(String(r.big),x,250+(vs.length-1)*82+16,(n>2?92:132),'center',1)}else tx(String(r.big),x,420,n>2?100:150)})}
  else if(gm.t==='cricket'){tx('Cricket',270,54,56);ln(50,92,490,90);const mid=270;['20','19','18','17','16','15','Bull'].forEach((s,i)=>{const y=236+i*82;tx(s,mid,y,64);ln(60,y+41,480,y+40,2)});rows.slice(0,4).forEach((r,i)=>{const xs=n<=2?[120,420]:n===3?[70,170,430]:[70,170,380,480],x=xs[i];tx(r.name.split(' ').at(r.name.startsWith('La ')||r.name.startsWith('El ')?1:0).slice(0,n>2?4:7),x,148,n>2?38:58,'center',i===gm.cur?1:.6);[20,19,18,17,16,15,25].forEach((k,j)=>{const m=r.mk[k],y=236+j*82,q=24;if(m>0)ln(x-q,y+q,x+q,y-q,6);if(m>1)ln(x-q,y-q,x+q,y+q,6);if(m>2){g.lineWidth=5;g.beginPath();g.arc(x,y,33,0,6.5);g.stroke()}});tx(String(r.big),x,866,n>2?58:92)})}
  else if(gm.t==='streak'){const r=rows[0];tx('Racha',270,72,76);ln(60,122,480,118);tx(String(r.big),270,250,150);r.st&&tx(r.st+' al hilo',270,380,58);Math.max(r.top,SV.bestStreak)&&tx('mejor '+Math.max(r.top,SV.bestStreak),270,450,48,'center',.6);ln(90,510,450,508,3);tx(RU.name(gm.tg),270,620,150);for(let i=0;i<3;i++){const x=165+i*105;if(i<r.lives)ln(x,760,x+8,870,18);else{g.globalAlpha=.3;ln(x-18,790,x+26,840,5);g.globalAlpha=1}}}
  else{const r=rows[0];tx('Práctica',270,64,64);ln(60,110,480,106);tx(String(r.big),270,240,150);(r.h||[]).slice(-6).forEach((v,i)=>tx(String(v),270,390+i*66,56,'center',.55));tx('promedio '+r.avg.toFixed(1),270,850,50)}}
 g.globalCompositeOperation='destination-out';let s=77;const rr=()=>(s=(s*16807)%2147483647)/2147483647;g.fillStyle='rgba(0,0,0,.55)';for(let i=0;i<5200;i++)g.fillRect(rr()*540,rr()*960,rr()*2.6,rr()*2.6);g.globalCompositeOperation='source-over';const k=c.getContext('2d');k.drawImage(base,0,0);k.drawImage(o,0,0);t.needsUpdate=true}
// ---------------------------------------------------------------- cámara
const EYE=new V(-.02,1.685,2.34);
const SHOTS=[{p:[-1.35,1.62,3.75],q:[-1.05,1.60,3.35],t:[.75,1.42,-1.2],f:46},{p:[1.15,1.35,1.55],q:[1.05,1.42,1.25],t:[-.45,1.62,-.4],f:42},{p:[1.42,1.52,-4.15],q:[1.46,1.50,-3.85],t:[3.05,1.34,-2.1],f:40},{p:[-.9,1.5,-1.4],q:[-1.1,1.48,-1.8],t:[-3.6,1.55,-4.2],f:46}];
const RCAM={beto:{p:[-2.15,1.42,-3.75],t:[-3.22,1.12,-2.6],f:34},colo:{p:[-.98,1.52,.42],t:[-1.62,1.36,-1.05],f:36},tano:{p:[1.02,1.47,.95],t:[1.62,1.24,-.6],f:36},doctora:{p:[-2.55,1.30,-2.92],t:[-3.24,1.10,-4.12],f:34}};
const want={p:new V,t:new V,f:50,fo:2.4,ap:.5,k:5},cs={p:new V(0,1.6,3),t:new V(0,1.6,0),f:50,fo:2.4,ap:.5};
function shiftSide(w,k){const d=w.t.clone().sub(w.p),r=new V(-d.z,0,d.x).normalize();w.t.addScaledVector(r,-k*d.length())}
function camera(dt){const st=G.st,w=want;w.k=5;w.ap=.35;const port=cam.aspect<.9;
 if(st==='menu'||st==='carga'){const s=SHOTS[G.menuShot%SHOTS.length],k=(G.t-G.shotT)/16;w.p.set(...s.p).lerp(new V(...s.q),sm(0,1,k));w.t.set(...s.t);w.f=s.f*(port?1.25:1);w.fo=w.p.distanceTo(w.t);if(!port&&G.menuShot%4<4)shiftSide(w,.24);w.k=G.cutTo?999:3;G.cutTo=0;post.fade=Math.max(sm(15.2,16,G.t-G.shotT),1-sm(0,.9,G.t-G.shotT));if(k>=1){G.menuShot++;G.shotT=G.t;G.cutTo=1}}
 else if(st==='rivalsel'){const s=RCAM[G.sel];w.p.set(...s.p);w.t.set(...s.t);w.f=s.f*(port?1.4:1);w.fo=w.p.distanceTo(w.t);if(!port)shiftSide(w,.20);w.p.x+=Math.sin(G.t*.3)*.02;w.ap=.55;w.k=3.2}
 else if(G.cine){const c=G.cine;w.k=30;w.ap=.6;if(c.ph==='fly'&&G.fl){const s=sampleAt(G.fl,G.fl.t);w.p.copy(s.p).addScaledVector(s.d,-.31).add(new V(.105,.060,0));w.t.copy(s.p).addScaledVector(s.d,.10);w.f=40;w.fo=.33;w.k=999}else{const h=c.at;const a=(G.gt-c.t0)*.38;w.p.set(h.x+.17*Math.cos(a+.5),h.y+.085,.235+.03*Math.sin(a));w.t.set(h.x,h.y,.022);w.f=40;w.fo=w.p.distanceTo(w.t)-.02;w.k=7;w.ap=.75}}
 else if(st==='retirar'){
  // La misma fase mueve el peso entre los pies y dispara las pisadas.
  const stride=clamp(G.walk/.39,0,3),u=sm(0,3,stride),a=stride*Math.PI
  const bob=set.estable?0:Math.sin(a/3),contact=G.pl[G.pi]?.tip
  const pull=set.estable?0:sm(.39,.53,G.pt)*(1-sm(.56,.84,G.pt))
  w.p.copy(EYE).lerp(_v.set(clamp(G.rx*.52,-.1,.1),1.70,.67),u)
  w.p.x+=.031*bob*Math.sin(a);w.p.y-=.023*bob*Math.cos(2*a);w.p.z+=.035*pull
  w.t.set(G.rx*.7,mix(BY,G.ry,.6),0)
  if(contact)w.t.lerp(contact,u*.44)
  w.f=port?66:46;w.fo=w.p.distanceTo(w.t)-.032;w.ap=.09;w.k=14
 }
 else if(st==='rival'){const z=G.look>0;w.p.set(-1.50,1.60,3.32);w.t.set(-.10+(port?.35:0),1.50,1.97);w.f=port?74:50;w.fo=2.0;w.ap=.16;w.k=4;if(z){w.p.set(-.95,1.66,1.95);w.t.set(G.ix??0,G.iy??BY,0);w.f=24;w.fo=w.p.distanceTo(w.t);w.k=6.5;w.ap=.35}}
 else if(st==='fin'){const p=G.finP;w.p.set(...(p?RCAM[p].p:[-.9,1.62,3.4]));w.t.set(...(p?RCAM[p].t:[.3,1.55,-.4]));w.f=p?36:46;w.fo=w.p.distanceTo(w.t);w.k=2.6;if(!port&&p){w.f=34;shiftSide(w,.20)}}
 else{
  const watching=G.fl||G.hs?.m==='throw'||G.gt-G.lastHit<.38
  const z=G.zoom=mix(G.zoom||0,G.hold>=0||G.wcHold||watching?1:(G.input==='cam'?.55:0),Math.min(1,dt*4.5))
  const br=set.estable?0:1,focus=z*br
  w.p.copy(EYE).add(new V(Math.sin(G.t*.55)*.006*br,Math.sin(G.t*1.25)*.0035*br,-.02*focus))
  w.t.set(G.aim.x*(.22+.08*focus)*br,mix(1.70,BY+G.aim.y,(.22+.08*focus)*br),0)
  w.f=(port?53:43)-focus*(port?4:3);if(!port)w.f*=clamp(1.78/cam.aspect,.9,1.12)
  w.fo=mix(2.0,2.32,z);w.ap=watching?.045:.15;w.k=9
 }
 const k=w.k>=999?1:1-Math.exp(-w.k*dt/(G.cine?1:1));cs.p.lerp(w.p,k);cs.t.lerp(w.t,k);cs.f+=(w.f-cs.f)*k;cs.fo+=(w.fo-cs.fo)*Math.min(1,k*1.3);cs.ap+=(w.ap-cs.ap)*k;
 G.shake=Math.max(0,(G.shake||0)-dt*5);const sh=set.estable?0:G.shake*.0022;cam.position.copy(cs.p);cam.position.x+=Math.sin(G.t*71)*sh;cam.position.y+=Math.cos(G.t*83)*sh;cam.fov=cs.f;cam.lookAt(cs.t);cam.updateProjectionMatrix();cam.updateMatrixWorld();post.focus=cs.fo;post.ap=cs.ap}
// ---------------------------------------------------------------- trayectoria: se simula entera a 600 Hz y se reproduce (idéntica a cualquier FPS)
const _t=new V,_q=new V;
export function trace(s0,stuck){const s={p:s0.p.clone(),v:s0.v.clone(),d:s0.d.clone(),w:s0.w.clone(),spin:s0.spin,roll:s0.roll},sm_=[{p:s.p.clone(),d:s.d.clone(),r:0}];let t=0,roce=null;const tp=new V;
 while(t<1.6){tipOf(s,_q);const z0=_q.z,x0=_q.x,y0=_q.y;stepDart(s);t+=DT;tipOf(s,tp);
  if(tp.z<.17&&tp.z>0&&!roce)for(const k of stuck){const al=_t.copy(k.tip).sub(tp).dot(k.d),rx=tp.x-(k.tip.x-k.d.x*al),ry=tp.y-(k.tip.y-k.d.y*al),r=Math.hypot(rx,ry);if(al>.015&&al<.135&&r<.0041){const n=r>1e-5?[rx/r,ry/r]:[1,0],u=1-r/.0041;s.p.x+=n[0]*(.0044-r);s.p.y+=n[1]*(.0044-r);s.v.x+=n[0]*(.45+.9*u);s.v.y+=n[1]*(.45+.9*u);s.w.x+=n[1]*5;s.w.y-=n[0]*5;roce=k;break}if(al>=.12&&al<.16&&r<.011){s.v.x+=(rx/(r||1))*.22;s.v.y+=(ry/(r||1))*.22;roce=k;break}}
  if(tp.z<=0){const f=z0/(z0-tp.z);t+=DT*(f-1);const x=mix(x0,tp.x,f),y=mix(y0,tp.y,f);sm_.push({p:s.p.clone().addScaledVector(s.v,-DT*(1-f)),d:s.d.clone(),r:s.roll});return{S:sm_,T:t,x,y,v:s.v.clone(),d:s.d.clone(),roll:s.roll,roce,...where(x,y-BY,s.v.length())}}
  if(tp.y<.01||Math.abs(tp.x)>4){sm_.push({p:s.p.clone(),d:s.d.clone(),r:s.roll});return{S:sm_,T:t,x:tp.x,y:tp.y,v:s.v.clone(),d:s.d.clone(),roll:s.roll,roce,mat:'piso',stick:false,h:{n:0,m:0,pts:0,k:'PARED'}}}
  sm_.push({p:s.p.clone(),d:s.d.clone(),r:s.roll})}return null}
function where(x,y,v){const r=Math.hypot(x,y);if(r<RU.RR.edge){if(r<.1725){const w=RU.wire(x,y);if(w.d<.00026&&r>RU.RR.bull*.5)return{mat:'alambre',stick:false,h:{n:0,m:0,pts:0,k:'REBOTE'},dx:0,dy:0};if(w.d<.0010){const k=.0010-w.d;x+=w.nx*k;y+=w.ny*k;return{mat:'sisal',stick:true,wire:true,h:RU.hit(x,y),dx:w.nx*k,dy:w.ny*k}}}return{mat:'sisal',stick:true,h:RU.hit(x,y)}}
 const Y=y+BY,z={n:0,m:0,pts:0,k:'PARED'};if(r<.341)return{mat:'cuero',stick:true,h:z};if(Math.abs(x)<.47&&Y>1.03&&Y<2.43)return{mat:'madera',stick:true,h:z};return{mat:'ladrillo',stick:false,h:z}}
const _s={p:new V,d:new V,r:0};function sampleAt(f,t){const u=clamp(t/DT,0,f.S.length-1),i=Math.min(f.S.length-2,Math.floor(u)),k=u-i,a=f.S[i],b=f.S[i+1]||a;_s.p.lerpVectors(a.p,b.p,k);_s.d.lerpVectors(a.d,b.d,k).normalize();_s.r=mix(a.r,b.r,k);return _s}
function putDart(m,p,d,r=0){m.position.copy(p);m.up.set(0,1,0);m.lookAt(_t.copy(p).sub(d));m.rotateZ(r)}
// ---------------------------------------------------------------- partidas
const human=p=>p.kind!=='cpu';
function newDart(sk){const id=typeof sk==='string'?sk:'casa',m=dartMesh(SKINS.find(s=>s.id===id)||SKINS[0]);m.traverse(o=>o.layers.enable(1));scene.add(m);return m}
function clearDarts(){G.lastHit=-10;G.detail=null;if(G.fl){scene.remove(G.fl.m);G.fl=null}for(const k of G.stuck)scene.remove(k.m);for(const k of G.loose)scene.remove(k.m);G.stuck=[];G.loose=[];if(G.cur){scene.remove(G.cur);G.cur=null}}
function startMatch(cfg){G.early=false;G.cfg=cfg;G.q=[];clearDarts();G.ts=1;G.cine=null;G.look=0;G.legs=cfg.legs||[0,0];const PL=cfg.players;const K={x01:RU.X01,cricket:RU.Cricket,clock:RU.Clock,streak:RU.Streak,free:RU.Practice}[cfg.mode];G.g=new K(PL,cfg.opt||{});G.finP=null;$('#grito').className='';G.st='corte';G.hs=null;show('hud');A.ui(1);drawChalk();for(const k in cast.p){const c=cast.p[k];if(c.manual&&thr[k])thr[k].exit()}G.sumN=0;fadeCut(()=>beginTurn());if(G.wc?.state==='on')G.input='cam';if(cfg.rival)say(RIV[cfg.rival].cita.replace(/[«»]/g,''),3.4)}
function beginTurn(){const g=G.g,p=g.me;G.turnSt=G.gt;clearDarts();hud();drawChalk();
 if(human(p)){G.st='tiro';G.zoom=0;G.hold=-1;ready(.0);if(g.P.filter(human).length>1){shout(p.name,'Tres dardos');}
  G.wcHold=0;if(G.wc?.state==='on')G.wc.G.reset([G.aim.x,G.aim.y]);tutorial()}
 else{G.st='rival';G.look=0;const k=p.id;const th=thr[k]||(thr[k]=new Thrower(cast.p[k],GR));th.enter();G.th=th;G.rt=-.55;G.rd=0;G.rl=false;plan()}}
function ready(d=.35){G.cur=newDart(G.g.me.skin);G.cur.visible=false;G.hs={m:'fetch',t:-d};if(!G.wcKeep){}plan();hud()}
function plan(){const g=G.g;if(!g)return;const c=g.plan?.(),h=set.ayuda&&human(g.me);let t='';if(g.t==='x01'){t=c?`Para cerrar: <b>${c.map(RU.name).join('</b> <b>')}</b>`:''}else if(g.t==='clock')t=`Buscá el <b>${g.me.at>20?'Bull':g.me.at}</b>`;else if(g.t==='streak')t=`Pegale al <b>${RU.name(g.tg)}</b>`;else if(g.t==='cricket'&&h)t=`Conviene el <b>${RU.name(g.target())}</b>`;$('#plan').innerHTML=t;
 const need=g.t==='streak'||g.t==='clock'||(h&&(c||g.t==='cricket'));glow.set(human(g.me)&&need?g.target():null,g.wide&&g.t==='streak',g.t==='streak'?0xffb040:0x8fd6ff);G.press=g.pressure()}
function hud(){const g=G.g;if(!g)return;const r=g.rows();$('#marc').innerHTML=r.map((q,i)=>`<div class="j ${i===g.cur?'x':''}"><b>${q.big}</b><span>${esc(q.name)}</span>${q.st?`<em>×${Math.min(8,1+Math.floor(q.st/3))}</em>`:''}</div>`).join('')+(G.cfg.best?`<div class="j x"><em>Partidas ${G.legs[0]} a ${G.legs[1]}</em></div>`:'');const t=g.turn;$('#dardos').innerHTML=[0,1,2].map(i=>`<div class="t ${t[i]?'':i===t.length?'v a':'v'}">${t[i]?(t[i].pts?t[i].k:'—'):'0'}</div>`).join('')}
const esc=s=>String(s).replace(/[<>&"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]));
function shout(a,b='',long=false){const e=$('#grito');e.className='';void e.offsetWidth;e.innerHTML=esc(a)+(b?`<small>${esc(b)}</small>`:'');e.className='v'+(long?' l':'')}
let tipT;function say(s,d=3.2){const e=$('#tip');e.innerHTML=s;e.classList.add('v');clearTimeout(tipT);if(d<99)tipT=setTimeout(()=>e.classList.remove('v'),d*1000)}const hush=()=>$('#tip').classList.remove('v');
function tutorial(){if(SV.tut>=3||G.g.t==='x')return;const c=G.input==='cam',tc=G.touch??matchMedia('(pointer:coarse)').matches;const M=c?['Juntá pulgar e índice para agarrar el dardo','Llevá el aro al blanco, adelantá la mano y abrí los dedos','Más decisión en el brazo da más fuerza; si te quedás corto, el dardo cae']:tc?['Arrastrá para apuntar','El aro muestra dónde puede caer: esperá a que se cierre','Levantá el dedo para tirar']:['Mové el mouse para apuntar y mantené apretado','El aro muestra dónde puede caer: esperá a que se cierre y soltá','Si te animás: apretá, bajá el mouse y tirá con un golpe hacia arriba'];say(M[SV.tut],9)}
// ---- lanzamiento
const DIF={relajada:{r:.034,s:.0032,ai:1.28,p:.35},normal:{r:.046,s:.0068,ai:1,p:.6},exigente:{r:.058,s:.0104,ai:.86,p:1}};
function fire(o){if(G.st!=='tiro'||!G.cur||G.hs.m==='throw'||G.fl)return;G.hold=-1;G.wcHold=0;const D=DIF[set.dif];let e;const rr=G.ring;if(o.flick){const s=rr*.36*.45;e=[gauss()*s+clamp(o.slope,-.6,.6)*.022,gauss()*s];o.p=1+(o.pow-1)*D.p}else if(o.cam){const s=D.r*.15;e=[gauss()*s+o.dx*(D.p+.3),gauss()*s+o.dy*(D.p+.2)];o.p=1+(o.pow-1)*D.p*.7}else{let a,b;do{a=gauss()*.46;b=gauss()*.46}while(a*a+b*b>1);e=[a*rr,b*rr];o.p=1}
 G.shot={x:(o.x??G.aim.x)+e[0],y:(o.y??G.aim.y)+e[1],p:o.p,o,aim:[o.x??G.aim.x,o.y??G.aim.y]};G.hs={m:'throw',t:o.cam?.07:o.flick?.04:0};A.cloth(.2);if(navigator.vibrate)try{navigator.vibrate(12)}catch(e){}hush()}
function launch(p,x,y,pow,m,cpu){const a=solveAim(p,x,BY+y,14.2,new V(gauss()*.9,gauss()*.7,0));const s=a.state;s.v.multiplyScalar(pow);s.spin=9+rnd()*8;const f=trace(s,G.stuck.filter(k=>k.mat==='sisal'));f.m=m;f.t=0;f.cpu=cpu;G.fl=f;m.visible=true;G.ix=f.x;G.iy=f.y;
 // ¿momento memorable? se conoce de antemano porque la física ya está resuelta
 const g=G.g,h=f.h;let sp=false;if(set.cine&&f.stick&&!cpu){const last=g.turn.length===2,s0=g.turn.reduce((q,k)=>q+k.pts,0);if(g.t==='x01'&&g.me.rem-h.pts===0&&(!g.dbl||h.m===2))sp=1;else if(h.k==='BULL')sp=1;else if(last&&s0+h.pts>=140&&h.m===3)sp=1;else if(!G.firstT&&h.m===3){sp=1;G.firstT=1}else if(g.t==='streak'&&g.ok(h)&&g.tg[1]>1&&rnd()<.35)sp=1}
 if(sp){G.cine={ph:'fly'};G.ts=.10;G.snapCam=1;A.setTension(1);A.heart(.7)}else if(cpu)G.look=1
 // Alargamos la presentación del vuelo corto sin cambiar el cálculo balístico.
 f.rate=cpu||sp?1:.43
 A.whoosh(Math.min(.34,f.T/(G.ts*f.rate)),p.x)
 return f}
function land(f){const m=f.m,g=G.g,h=f.h;const vx=clamp(f.x*1.3,-1,1);G.fl=null;const sisal=f.mat==='sisal';
 if(f.stick){const x=f.x+(f.dx||0),y=f.y+(f.dy||0),dep=sisal?.0095:f.mat==='cuero'?.012:.050;const d=f.d.clone();d.y+=.035+(sisal?0:.03);d.normalize();const k={m,tip:new V(x,y,-dep),d,r:f.roll,t0:G.gt,amp:.075+.10*rnd(),ph:rnd()*6,mat:f.mat,h};G.stuck.push(k);if(sisal)board.punctureAt(x,y);A.thunk(f.v.length(),vx,f.mat);if(f.wire)A.tink(vx,.25);chips(x,y,sisal?0xcdb48a:0x5a3a22,5)}
 else{A.thunk(f.v.length(),vx,'ladrillo');if(f.mat==='alambre')A.tink(vx,1);const v=new V(f.v.x*.25+gauss()*.35,.25+gauss()*.25,1.05+rnd()*.9);const s=f.S.at(-1);G.loose.push({m,p:s.p.clone(),v,d:s.d.clone(),w:new V(gauss()*9,gauss()*7,gauss()*4),t:0,n:0});if(f.mat==='ladrillo')chips(f.x,f.y,0x8a5a48,9)}
 if(f.roce)A.clatter(vx,.5);G.shake=1;if(!f.cpu&&navigator.vibrate)try{navigator.vibrate([18,30,8])}catch(e){}
 if(G.cine){G.ts=.32;G.cine={ph:'hit',t0:G.gt,at:{x:f.x,y:f.y}};after(.30,()=>G.ts=1);after(f.h.pts?1.15:.7,()=>{G.cine=null;G.ts=1;A.setTension(G.press*.6)})}
 if(!f.cpu&&G.shot){const o=G.shot.o,dx=(f.x-G.shot.aim[0])*1000,dy=(f.y-BY-G.shot.aim[1])*1000;if(o.cam||o.flick){const p=Math.round((o.pow-1)*100);const t=$('#tec');t.textContent=`Fuerza ${p>4?'+'+p+' %':p<-4?p+' %':'justa'} · ${Math.abs(dx)<6&&Math.abs(dy)<8?'bien dirigido':[Math.abs(dy)>=8?(dy>0?'alto':'bajo'):'',Math.abs(dx)>=6?(dx>0?'a la derecha':'a la izquierda'):''].filter(Boolean).join(' y ')}`;t.classList.add('v');setTimeout(()=>t.classList.remove('v'),2300)}}
 G.lastHit=G.gt
 G.detail=sisal&&f.stick&&!G.cine?G.stuck.at(-1):null
 cast.watch(f.x,f.y,h.pts)
 score(g.throw(h),f)}
function score(e,f){const g=G.g,h=e.h,cpu=f.cpu,p=g.P[g.cur];hud();const D=G.cine?.95:.18;const cr=(k,j,d=1.6)=>{A.react(k);cast.react(j,d,cpu?p.id:null)};
 after(D,()=>{A.chalk(e.end?4:2);drawChalk();plan();
  if(e.win){return}
  if(g.t==='streak'){if(e.ok){shout('+'+e.pts,e.mult>1?`Racha de ${g.me.st}, vale por ${e.mult}`:'');if(g.me.st%5===0){cr('bien',.7);A.bell(1)}}else{shout(e.over?'Se terminó la tiza':'Adentro no',e.over?'':`Te ${g.me.lives===1?'queda una tiza':'quedan '+g.me.lives+' tizas'}`);cr('casi',-.5)}}
  else if(f.mat==='alambre'){shout('¡Rebotó!','Pegó en el alambre');cr('mal',-.6)}
  else if(e.bust){shout('Se pasó','Vuelve a '+p.rem);cr('mal',-.7)}
  else if(h.k==='BULL'){shout('¡Al centro!','50');cr('bien',.9)}
  else if(h.m===3&&g.t!=='free'&&!cpu){shout('Triple '+h.n,h.pts+' puntos')}
  else if(g.t==='cricket'&&e.closed){shout(`Cerró ${e.closed===25?'el Bull':'el '+e.closed}`);cr('bien',.5)}
  else if(!h.pts&&!cpu){shout(f.mat==='sisal'?'Afuera':f.mat==='ladrillo'?'A la pared':f.mat==='piso'?'Al piso':'Afuera');if(rnd()<.6)cr('mal',-.4)}
  if(e.end&&e.sum!==undefined&&!e.bust){const s=e.sum;after(.62,()=>{if(s===180){SV.n180+=cpu?0:1;save();shout('¡Ciento ochenta!','',true);cr('gran',1,3.5);A.bell(2)}else if(s>=100){shout('¡'+palabra(s)[0].toUpperCase()+palabra(s).slice(1)+'!');cr(s>=140?'gran':'bien',s>=140?1:.7)}else if(!cpu||s>=60)shout(palabra(s)[0].toUpperCase()+palabra(s).slice(1),cpu?p.name:'')})}});
 if(SV.tut<3&&!cpu){SV.tut++;save()}
 if(e.win){after(G.cine?1.0:.5,()=>win(p,h))}
 else if(e.end){const w=e.over?1.6:(e.sum>=100?2.5:1.65)+(G.cine?.8:0);after(w,()=>e.over?over():endTurn())}
 else if(!cpu)after(G.cine?1.25:.32,()=>ready(.05))}
function endTurn(){G.early=false;if(!human(G.g.me)){G.th.exit();G.look=0;fadeCut(()=>{A.pull();A.pull(.1);next()});return}retrieve(next)}
function next(){G.g.next();beginTurn()}
function retrieve(cb){
 const all=[...G.stuck].sort((a,b)=>b.tip.y-a.tip.y)
 if(!all.length){fadeCut(cb);return}
 G.st='retirar';G.rk=0;G.walk=0;G.pace=1
 G.rx=all.reduce((a,k)=>a+k.tip.x,0)/all.length
 G.ry=all.reduce((a,k)=>a+k.tip.y,0)/all.length
 G.pl=all;G.pi=0;G.pt=-1.14;G.cb=cb
 if(G.cur){scene.remove(G.cur);G.cur=null}glow.set(null)
}
function win(p,h){const g=G.g;const cp=G.cfg;const h0=human(p);G.press=0;A.setTension(0);if(cp.best){G.legs[g.win]++;if(G.legs[g.win]<cp.best){shout('Una partida para '+p.name.split(' ')[0]);A.react('bien');after(2.4,()=>{const c={...cp,legs:G.legs,players:cp.players};if(!h0)G.th?.exit();startMatch(c)});return}}
 shout(h0?(cp.rival?'¡Ganaste!':'¡Gana '+p.name+'!'):'Ganó '+p.name,h.k!=='PARED'&&g.t==='x01'?'Cerró con '+(h.k==='BULL'?'el centro':(h.m===2?'doble ':h.m===3?'triple ':'')+h.n):'',true);A.react('gana');A.bell(3);cast.react(h0?1:.5,4);if(h0&&g.t==='x01'&&p.out)SV.bestOut=Math.max(SV.bestOut,p.out);if(h0&&cp.rival&&!SV.wins.includes(cp.rival))SV.wins.push(cp.rival);save();after(3.1,()=>finish())}
function over(){const p=G.g.me;G.rec=p.top>SV.bestStreak;SV.bestStreak=Math.max(SV.bestStreak,p.top);save();A.bell(1);finish()}
function finish(){const g=G.g,c=G.cfg;if(!human(g.me)&&G.th)G.th.exit();G.st='fin';G.finP=c.rival||null;glow.set(null);const w=g.P[g.win],hw=w&&human(w);let h='';
 if(g.t==='streak'){const p=g.me;h=`<h2>${p.sc} puntos</h2><p class="rel">${G.rec?'Nuevo récord de la casa: ':'Mejor seguidilla: '}${p.top} al hilo. ${G.rec?'Nando lo anotó en el marco del espejo.':'El récord está en '+SV.bestStreak+'.'}</p>`}
 else{h=`<h2>${c.rival?(hw?'Paga '+RIV[c.rival].n:'Pagás vos'):'Gana '+esc(w?.name||'')}</h2>`;if(c.rival)h+=`<p class="rel">${hw?RIV[c.rival].gana:RIV[c.rival].pierde}</p>`;if(g.t==='x01'||g.t==='cricket')h+=`<table><tr><th></th>${g.P.map(p=>`<th>${esc(p.name)}</th>`).join('')}</tr>`+[['Promedio por turno',p=>(p.pts/Math.max(1,p.darts)*3).toFixed(1)],['Mejor turno',p=>g.t==='cricket'?p.best+' marcas':p.best],['Triples',p=>p.tres],...(g.dbl?[['Dobles',p=>p.dblTry?`${p.rem===0?1:0} de ${p.dblTry}`:'—']]:[]),['Dardos',p=>p.darts]].map(([n,f])=>`<tr><td>${n}</td>${g.P.map(p=>`<td>${f(p)}</td>`).join('')}</tr>`).join('')+'</table>'}
 const nx=c.rival&&hw?ORDEN.find(k=>!SV.wins.includes(k)):null;h+=`<div class="fila"><button class="bt" id="fg1">${nx?'Que pase '+RIV[nx].n:c.rival&&!hw?'Revancha':'Otra más'}</button>${nx?'<button class="bt s" id="fg2">Revancha</button>':''}<button class="lk" data-a="salir">Volver al bar</button></div>`;$('#finp').innerHTML=h;show('fin');$('#fin').classList.toggle('r',!!c.rival);$('#fg1').onclick=()=>{if(nx){G.sel=nx;rivals()}else again()};const f2=$('#fg2');if(f2)f2.onclick=again;$('#fg1').focus({preventScroll:true});if(G.input==='cam')$('#fin [data-a=salir]').scrollIntoView({block:'nearest'})}
const again=()=>startMatch({...G.cfg,legs:null});
function fadeCut(f){G.cut={t:0,f}}
// ---------------------------------------------------------------- partículas de impacto
let chipM,chipA=[];function chips(x,y,c,n){if(!chipM){chipM=new T.InstancedMesh(new T.BoxGeometry(.0011,.0011,.0045),new T.MeshStandardMaterial({roughness:.9}),48);chipM.frustumCulled=false;scene.add(chipM);for(let i=0;i<48;i++)chipM.setColorAt(i,new T.Color(c))}for(let i=0;i<n;i++){const k=(G.cp=((G.cp||0)+1)%48);chipA[k]={p:new V(x,y,.004),v:new V(gauss()*.35,.1+gauss()*.35,.35+rnd()*.7),r:rnd()*6,l:.9};chipM.setColorAt(k,new T.Color(c))}chipM.instanceColor.needsUpdate=true}
const _m=new T.Matrix4,_e=new T.Euler,_qq=new T.Quaternion,_sc=new V;
function stepChips(dt){if(!chipM)return;for(let i=0;i<48;i++){const c=chipA[i];if(c&&c.l>0){c.l-=dt;c.v.y-=9.8*dt;c.v.multiplyScalar(1-dt*2.4);c.p.addScaledVector(c.v,dt);c.r+=dt*9;_m.compose(c.p,_qq.setFromEuler(_e.set(c.r,c.r*.7,i)),_sc.setScalar(Math.min(1,c.l*4)))}else _m.makeScale(0,0,0);chipM.setMatrixAt(i,_m)}chipM.instanceMatrix.needsUpdate=true}
// ---------------------------------------------------------------- mano
const cv=(sx,sy,z)=>{const h=Math.tan(cam.fov*Math.PI/360),a=Math.min(cam.aspect,1.9);return new V(sx*h*a*z,sy*h*z,-z).applyMatrix4(cam.matrixWorld)};
const dirC=(x,y,z)=>new V(x,y,z).transformDirection(cam.matrixWorld);
function doHand(dt){const s=G.hs,H=hand;const lf=set.mano==='izq'?-1:1;H.setLeft(lf<0);if(!s||(G.st!=='tiro'&&G.st!=='retirar')){H.g.visible=false;return}
 if(G.st==='retirar'){
  const k=G.pl[G.pi]
  if(!k){H.g.visible=false;if(G.rk<1){G.rk=1;fadeCut(G.cb)}return}
  const before=G.walk
  G.walk+=dt*G.pace;G.pt+=dt*G.pace
  for(const beat of [.39,.78,1.17])if(before<beat&&G.walk>=beat)A.step(beat===.78?.52:.42)
  const T0=.28,T1=.46,T2=.81,t=G.pt
  H.g.visible=t>-.22
  if(!H.g.visible)return
  const gc=k.tip.clone().addScaledVector(k.d,-TIP)
  const off=new V(lf*.15,-.34,.28)
  const reach=sm(G.pi?0:-.22,T0,t),op=.67*(1-sm(T0-.10,T0+.065,t))
  gc.addScaledVector(off,1-reach)
  if(t>=T0){
   if(!k.held){k.held=1;A.grip()}
   if(t>=T1){
    if(!k.out){k.out=1;A.pull(k.tip.x)}
    gc.addScaledVector(k.d,-.096*sm(T1,T1+.16,t)).addScaledVector(off,sm(T1+.11,T2,t))
   }
   putDart(k.m,gc,k.d,k.r)
  }
  H.cx=0
  const e=gc.clone().add(new V(lf*.10,-.20,.20))
  H.solve(gc,k.d,new V(.35*lf,1,.45),e,1-op*.3,op,0)
  if(t>T2){scene.remove(k.m);G.stuck=G.stuck.filter(q=>q!==k);G.pi++;G.pt=0;if(G.pi>=G.pl.length)A.step(.4)}
  return
 }
 s.t+=dt/ (G.cine?G.ts:1)*(G.cine?1:1);const z=G.zoom||0,t=s.t;let sx=.47,sy=-.55,dp=mix(.50,.62,z),gr=1,op=0,up=new V(.30*lf,1,.42),tilt=.10,drop=0;
 const wx=G.input==='cam'&&G.wc?clamp(G.wc.G.st==='open'?.12:0,0,1):0;
 if(s.m==='fetch'){const u=sm(0,.34,t);drop=1-u;if(t>=0&&G.cur){if(!G.cur.visible){G.cur.visible=true;A.grip()}}if(t>.36){s.m='aim';s.t=0;if(G.early){G.early=false;say(G.input==='cam'?'Listo · Volvé a hacer la pinza':'Mano lista · Ya podés lanzar',1.15)}}}
 if(s.m==='aim'||s.m==='fetch'){const pl=G.hold>=0?Math.max(sm(0,.35,G.hold)*.35,G.pull||0):(G.wcHold?.25+clamp((G.wc.G.e||0)*-.15,0,.4):0);dp-=.10*pl;sy+=.05*pl;sx-=.03*pl;sx+=(G.sway.x+G.raw.vx*.02)*1.4;sy+=G.sway.y*1.4;tilt+=.05*pl;op=wx}
 if(s.m==='throw'){const RL=.085;if(t<RL){const u=t/RL,q=u*u;dp=mix(dp-.10,.76,q);sx=mix(.44,.20,q);sy=mix(-.50,-.20,q);tilt=mix(.15,.04,q);up.set(.28*lf,1,mix(.55,-.25,q))}else{const u=sm(RL,.30,t),d=sm(.34,.62,t);dp=.76+.05*u;sx=.20-.02*u;sy=-.20-.10*u;drop=d;op=1;tilt=.04-.55*u;up.set(.2*lf,1-.55*u,-.25-.9*u);if(!s.rel){s.rel=1}}
 }
 sy-=drop*1.25;sx*=lf;const gc=cv(sx,sy,dp);const aimP=new V(G.aim.x,BY+G.aim.y,0),D=aimP.sub(gc).normalize();D.y+=tilt;D.normalize();H.cx=cam.position.x;
 const Upw=dirC(up.x,up.y,up.z),el=cv(sx*1.02,sy,dp).add(dirC(.075*lf,-.235,s.m==='throw'?.10+.1*sm(.05,.2,t):.11));H.g.visible=drop<.98;
 const sho=s.rel&&!s.done;if(s.m!=='throw'||!s.rel||sho){}H.solve(gc,D,Upw,el,gr,op,G.t*3);
 if(G.cur&&s.m!=='throw'){putDart(G.cur,gc,D,.6)}
  if(s.m==='throw'){if(!s.done&&G.cur){putDart(G.cur,gc,D,.6);if(s.rel){s.done=1;const m=G.cur;G.cur=null;const q=G.shot;const f=launch(gc.clone(),q.x,q.y,q.p,m,false);f.t=Math.max(0,t-.085)*G.ts*f.rate}}}}
// ---------------------------------------------------------------- rival
function pickAim(r,g){const t=g.target();let[x,y]=RU.at(...t);const D=DIF[set.dif];let s=r.sig*D.ai*(1+.35*G.press*(r.niv<4?1:.3))*(1+.12*Math.min(1,g.round/18));if(g.t==='x01'&&g.P.length===2){const o=g.P[1-g.cur];const lead=o.rem-g.me.rem;s*=clamp(1+lead/1400,.88,1.16)}
 for(const k of G.stuck)if(k.mat==='sisal'&&Math.hypot(k.tip.x-x,k.tip.y-BY-y)<.010){const a=Math.atan2(x,y);const q=k.tip.x>x?-.012:.012;x+=Math.cos(a)*q;y-=Math.sin(a)*q}
 if(rnd()<r.wild)s*=2.6;return{x:x+gauss()*s,y:y+gauss()*s*1.1,p:1+gauss()*.012}}
function doRival(dt){const th=G.th,g=G.g,r=RIV[g.me.id];G.look=Math.max(0,(G.look||0)-(G.fl?0:dt*.95));if(!G.fl&&!(G.rd>=3||G.ended))G.rt+=dt*r.tempo*(G.rt>.42&&G.rt<1.02?clamp(1.25-G.press*.45,.6,1.3):1);else if(G.rt>0)G.rt=Math.min(KEND,G.rt+dt*r.tempo);
 const t=clamp(G.rt,0,KEND);const lk=G.fl||G.look>0?new V(0,BY,0):new V(0,BY,0);th.pose(t,G.gt,lk,dt);const gc=th.grip(new V);
 if(G.rt>.12&&!G.rl&&!G.cur&&G.rd<3){G.cur=newDart(g.me.skin);A.grip()}
 if(G.cur){const D=new V(0,BY+.02,0).sub(gc).normalize();const u=sm(.1,.42,G.rt);D.lerp(new V(-.2,-.75,-.6).normalize(),1-u).normalize();putDart(G.cur,gc,D,.6);if(G.rt>=REL&&!G.rl){G.rl=true;const m=G.cur;G.cur=null;const q=pickAim(r,g);A.cloth(.1);launch(gc.clone(),q.x,q.y,q.p,m,true);G.rd++}}
 if(G.rt>=KEND&&!G.fl){const go=g.turn.length&&g.turn.length<3&&g.win<0&&!G.bustEnd;if(go&&G.rl&&G.look<=0){G.rt=0;G.rl=false}}}
// ---------------------------------------------------------------- entrada
function setInput(k){if(G.input!==k){G.input=k;if(k!=='cam')G.wcHold=0}}
function earlyThrow(){if(G.st==='tiro'&&['fetch','throw'].includes(G.hs?.m)&&!G.early){G.early=true;say('Esperá a tener el dardo en la mano',1.4)}}
function press(){if(G.st==='tiro'&&G.hs?.m==='aim'&&G.hold<0&&G.cur&&!G.fl){G.hold=0;G.lock={x:G.raw.x,y:G.raw.y,ax:G.aim0.x,ay:G.aim0.y};G.pull=0;G.tr=[]}else if(G.st==='retirar')G.pace=1.6;else earlyThrow()}
function release(){if(G.hold<0)return;const tr=G.tr||[],n=performance.now();let fl=null;if(G.pull>.12&&tr.length>2){const r=tr.filter(q=>n-q.t<130);if(r.length>1){const a=r[0],b=r.at(-1),dt=Math.max(8,b.t-a.t)/1000,vy=-(b.y-a.y)/dt,vx=(b.x-a.x)/dt;if(vy>.55)fl={pow:clamp((vy/2.1)**.32,.76,1.28),slope:vx/Math.max(.4,vy)}}}
 if(fl)fire({flick:1,...fl});else if(G.pull>.12){G.hold=-1;say('Para el tiro técnico, tirá con un golpe hacia arriba',2.4)}else if(G.hold<.10)G.hold=-1;else fire({})}
function inputs(){const c=$('#c');c.addEventListener('pointermove',e=>{const H=innerHeight,x=e.clientX/H-innerWidth/H/2,y=.5-e.clientY/H;if(e.pointerType==='touch'){if(!G.td)return;G.raw.x=clamp(G.td.ax+(x-G.td.x)*1.15,-.42,.42);G.raw.y=clamp(G.td.ay+(y-G.td.y)*1.15,-.42,.42);return}if(Math.abs(e.movementX)+Math.abs(e.movementY)>2&&G.input!=='cam')setInput('mouse');if(G.input==='cam')return;const ox=G.raw.x,oy=G.raw.y;G.raw.x=clamp(x,-.75,.75);G.raw.y=clamp(y,-.5,.5);if(G.hold>=0){G.tr.push({t:performance.now(),x,y:-y});if(G.tr.length>30)G.tr.shift();const d=G.lock.y-G.raw.y;G.pull=clamp(Math.max(G.pull*(d>.01?1:.985),(d-.035)/.14),0,1);}});
 c.addEventListener('pointerdown',e=>{A.init();A.pause(false);if(G.st==='menu')return;if(e.pointerType==='touch'){G.touch=1;setInput('touch');const H=innerHeight;G.td={x:e.clientX/H-innerWidth/H/2,y:.5-e.clientY/H,ax:G.aim0.x/.62,ay:G.aim0.y/.62};G.raw.x=G.td.ax;G.raw.y=G.td.ay;press();return}if(G.input==='cam')setInput('mouse');c.setPointerCapture?.(e.pointerId);press()});
 const up=e=>{if(e.pointerType==='touch'){G.td=null;if(G.hold>=0)fire({});return}release()};c.addEventListener('pointerup',up);c.addEventListener('pointercancel',()=>{G.hold=-1;G.td=null});
 const K=G.keys={};addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;const k=e.code;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(k)&&playing()){e.preventDefault();A.init();if(k==='Space'&&!e.repeat){setInput('keys');press()}else if(k!=='Space')setInput('keys')}K[k]=1;if(!playing()&&['ArrowUp','ArrowDown'].includes(k)&&e.target.type!=='range'){e.preventDefault();navF(k==='ArrowDown'?1:-1)}if(e.repeat)return;
  if(k==='Escape'){if(playing())pause();else if(G.st==='pausa'||panel)act(panel?'cerrar':'seguir')}if(k==='KeyP')photo();if(k==='KeyV')clip();if(k==='KeyC')camOpen();if(k==='KeyF')(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.())?.catch?.(()=>{});if(k==='KeyM'){A.init();G.mute=!G.mute;A.m.gain.value=G.mute?0:.9}if(k==='F3'||k==='KeyQ'){G.fps=!G.fps;$('.fps')||document.body.insertAdjacentHTML('beforeend','<div class="fps"></div>');$('.fps').style.display=G.fps?'':'none'}});
 addEventListener('keyup',e=>{K[e.code]=0;if(e.code==='Space'&&G.input==='keys')release()});addEventListener('resize',resize);addEventListener('blur',()=>{for(const k in K)K[k]=0});document.addEventListener('visibilitychange',()=>{if(document.hidden){if(playing())pause();A.pause(true)}else A.pause(false)})}
function pads(dt){const g=navigator.getGamepads?.()?.find?.(p=>p&&p.connected);const K=G.keys;let x=(K.ArrowRight?1:0)-(K.ArrowLeft?1:0),y=(K.ArrowUp?1:0)-(K.ArrowDown?1:0);if(g){const dz=v=>Math.abs(v)<.16?0:v,ax=dz(g.axes[0]||0),ay=-dz(g.axes[1]||0),b=g.buttons[0]?.pressed||g.buttons[7]?.pressed;if(ax||ay||b)setInput('keys');x+=ax*Math.abs(ax)*1.3;y+=ay*Math.abs(ay)*1.3;if(b&&!G.pb)press();if(!b&&G.pb)release();if(g.buttons[9]?.pressed&&!G.p9&&playing())pause();if(!playing()){const u=g.buttons[12]?.pressed||ay>.6,d=g.buttons[13]?.pressed||ay<-.6;if((u||d)&&!G.pn)navF(d?1:-1);G.pn=u||d;if(b&&!G.pb)document.activeElement?.click?.();if(g.buttons[1]?.pressed&&!G.p1&&(panel||G.st==='pausa'))act(panel?'cerrar':'seguir');G.p1=g.buttons[1]?.pressed}G.pb=b;G.p9=g.buttons[9]?.pressed}
 if(G.input==='keys'){const v=G.hold>=0?.13:.42;G.raw.x=clamp(G.raw.x+x*v*dt,-.42,.42);G.raw.y=clamp(G.raw.y+y*v*dt,-.42,.42)}}
function navF(d){const l=['cam','ayuda','ajustes','pausa','fin','amigos','rival','menu'].find(i=>$('#'+i).classList.contains('on'));if(!l)return;const f=$$('#'+l+' button:not([disabled]),#'+l+' input').filter(x=>x.offsetParent),i=f.indexOf(document.activeElement);const n=f[(i+d+f.length)%f.length];if(n){n.focus();A.ui()}}
const playing=()=>['tiro','rival','retirar','corte'].includes(G.st);
function aiming(dt){const D=DIF[set.dif],pr=G.press;if(G.input==='cam'&&G.wc){const a=G.wc.G.aim;G.aim0=G.aim0||new V;G.aim0.x+=(a[0]-G.aim0.x)*Math.min(1,dt*22);G.aim0.y+=(a[1]-G.aim0.y)*Math.min(1,dt*22)}
 else{let x=G.raw.x*.62,y=G.raw.y*.62;if(G.hold>=0&&G.input!=='keys'){if(G.pull>.02){x=G.lock.ax;y=G.lock.ay}else{x=G.lock.ax+(G.raw.x-G.lock.x)*.62*(G.input==='touch'?.75:.42);y=G.lock.ay+(G.raw.y-G.lock.y)*.62*(G.input==='touch'?.75:.42)}G.off=null}G.aim0.x+=(x-G.aim0.x)*Math.min(1,dt*18);G.aim0.y+=(y-G.aim0.y)*Math.min(1,dt*18)}
 G.raw.vx=0;const A_=D.s*(1+.7*pr)*(G.input==='cam'?.25:1)*(G.hold>=0?1:.7),t=G.gt;G.sway.set((Math.sin(t*1.31)+.6*Math.sin(t*2.17+1.3)+.25*Math.sin(t*5.3))*A_*.62,(Math.sin(t*1.07+.7)+.6*Math.sin(t*1.93+2.1)+.25*Math.sin(t*4.7))*A_*.62,0);G.aim.set(clamp(G.aim0.x+G.sway.x,-.42,.42),clamp(G.aim0.y+G.sway.y,-.42,.42),0);
 if(G.hold>=0)G.hold+=dt;const h=G.hold,b=D.r*(1+.30*pr);const cam_=G.input==='cam';let r=cam_?b*(G.wcHold?.34:.62):h<0?b:b*(.34+.66*Math.exp(-h/.40))+Math.max(0,h-2.6)*.010;if(G.pull>.12)r=b*.30;r*=1+.10*pr*Math.max(0,Math.sin(t*7.2));G.ring=mix(G.ring,r,Math.min(1,dt*14));
 const vis=G.st==='tiro'&&G.hs&&G.hs.m!=='throw'&&!G.fl&&!G.cine&&!(cam_&&!G.wc?.seen);G.ra=mix(G.ra||0,vis?(h>=0||G.wcHold?1:.62):0,Math.min(1,dt*10));ret.set(G.aim.x,G.aim.y,G.ring,G.ra,h>=0?pr:0,set.mira==='aro'?0:set.mira==='punto'?1:2);
 if(pr>.5&&G.st==='tiro'&&!G.fl){G.hb=(G.hb||0)-dt;if(G.hb<=0){A.heart(.32*pr);G.hb=.86-.16*pr}}}
// ---------------------------------------------------------------- webcam
const handNav=handMenu($('#handNav'))
function camEv(e){if(e.k==='cuadro'){
 camPanel(e)
 const layer=panel||($('#pausa').classList.contains('on')?'pausa':LAY.find(k=>$('#'+k).classList.contains('on')))
 if(G.wc?.state==='on'&&(panel==='cam'||G.input==='cam'))handNav.update(G.wc,layer)
 else handNav.reset()
 return
}
 if(e.k==='desconectada'){handNav.reset();G.wcHold=0;G.input='mouse';$('#vis').classList.remove('v');$('#vist').classList.remove('v');say('Se desconectó la cámara. Podés seguir con el mouse o volver a encenderla.',5);return}
 if(panel==='cam'){const p=$$('#pasos div');if(e.k==='agarra'){G.cs=Math.max(G.cs,2);A.grip()}if(e.k==='tiro'){G.cs=3;A.thunk(14);$('#cams').textContent='Listo. Señalá A jugar con la mano abierta hasta llenar el aro.';$('#camgo').textContent='A jugar'}return}
 if(G.st!=='tiro'||G.input!=='cam')return;
 if(e.k==='agarra'){G.wcHold=1;A.grip();if(SV.tut<1){SV.tut=1;tutorial()}}if(e.k==='suelta'||e.k==='perdida'){G.wcHold=0;if(e.k==='suelta'&&SV.tut<3)say('Para tirar, llevá la mano hacia adelante mientras abrís los dedos',2.6)}
 if(e.k==='tiro'){if(G.hs?.m!=='aim')earlyThrow();else{fire({cam:1,pow:e.pow,dx:e.dx,dy:e.dy,x:G.aim0.x*0+clamp(e.x,-.42,.42),y:clamp(e.y,-.42,.42)})}}}
function camPanel(e){const w=G.wc;if(panel==='cam'){if(e.seen)G.cs=Math.max(G.cs,1);$$('#pasos div').forEach((d,i)=>d.className=i<G.cs?'ok':i===G.cs?'a':'');if(w.lum<.16)$('#came').textContent='Hay poca luz sobre la mano. Prendé una lámpara delante tuyo.';else if(!w.err)$('#came').textContent=''}
 else{const v=$('#vist');let s='';if(!w.seen)s='No veo tu mano. Llevala al centro de la imagen.';else if(w.lum<.16)s='Poca luz: puede costar seguir la mano.';else if(G.input==='cam'&&G.st==='tiro'&&w.G.st==='open')s='Juntá pulgar e índice.';G.wm=s===G.ws?(G.wm||0)+1:0;G.ws=s;if(G.wm===12||!s){v.textContent=s;v.classList.toggle('v',!!s)}}}
function camOpen(){if(playing())pauseSt();openP('cam');$('#camgo').focus();$('#camgo').scrollIntoView({block:'nearest'});G.cs=0;$('#came').textContent='';const on=G.wc?.state==='on';$('#camgo').textContent=on?'A jugar':'Encender la cámara';if(on)G.wc.cv=$('#camv')}
async function camGo(){if(G.wc?.state==='on'){G.input='cam';G.wc.G.gain=set.gan;const v=$('#vis');v.classList.add('v');G.wc.cv=v;closeP();if(G.st==='menu'&&!G.g)say('Señalá una opción hasta llenar el aro. Para pausar, apuntá abajo a la derecha.',5);return}const w=G.wc=G.wc||new Webcam(camEv);$('#camgo').disabled=true;try{await w.start($('#camv'),s=>$('#cams').textContent=s);$('#cams').textContent='Con la mano abierta, apuntá con el índice y esperá a que se llene el aro. Para desplazar el panel, llevá el índice al borde de la pantalla.';$('#camgo').scrollIntoView({block:'nearest'});$('#camgo').textContent='A jugar';w.err=null}catch(e){$('#came').textContent=e.message;$('#cams').textContent='También podés jugar con mouse, teclado, mando o pantalla táctil.'}$('#camgo').disabled=false}
function camOff(){handNav.reset();G.wcHold=0;G.wc?.stop();$('#vis').classList.remove('v');$('#vist').classList.remove('v');if(G.input==='cam')G.input='mouse'}
// ---------------------------------------------------------------- interfaz
let panel=null;const LAY=['hud','menu','rival','amigos','ajustes','ayuda','cam','pausa','fin'];
function show(k){for(const l of LAY)$('#'+l).classList.toggle('on',l===k||(l==='hud'&&(k==='hud'||k==='pausa')));panel=null;document.body.style.cursor=k==='hud'?'none':''}
function openP(k){panel=k;for(const l of['ajustes','ayuda','cam'])$('#'+l).classList.toggle('on',l===k);if(k==='ajustes')settings();document.body.style.cursor='';$('#'+k+' .bt')?.focus({preventScroll:true})}
function closeP(){for(const l of['ajustes','ayuda','cam'])$('#'+l).classList.remove('on');panel=null;if(G.st==='pausa'&&!$('#pausa').classList.contains('on'))resume();else if(playing())document.body.style.cursor='none'}
function pauseSt(){if(!playing())return;G.wcHold=0;G.prev=G.st;G.st='pausa';G.hold=-1}
function pause(){pauseSt();$('#pausa').classList.add('on');document.body.style.cursor='';A.ui()}
function resume(){$('#pausa').classList.remove('on');G.st=G.prev||'tiro';document.body.style.cursor='none'}
function menu(){G.g=null;G.q=[];G.cine=null;G.ts=1;G.press=0;A.setTension(0);clearDarts();if(G.th){G.th.exit()}G.hs=null;glow.set(null);G.st='menu';G.shotT=G.t;G.cutTo=1;decoDarts();show('menu');const nx=ORDEN.find(k=>!SV.wins.includes(k));$('#ops').innerHTML=[['noche','La noche',nx?`Sigue ${RIV[nx].n}`:'Les ganaste a todos. Piden revancha'],['racha','Racha','Blancos encendidos y tres tizas'+(SV.bestStreak?`. Récord: ${SV.bestStreak}`:'')],['amigos','Entre amigos','De una a cuatro personas, por turnos'],['practica','Práctica','Sin apuro y sin rival']].map(([a,b,c])=>`<button class="op" data-a="${a}">${b}<small>${c}</small></button>`).join('');drawChalk()}
function decoDarts(){for(const[n,m,o]of[[20,3,[.004,.001]],[20,3,[-.011,-.0015]],[20,1,[.006,-.012]]]){const m_=newDart('casa');const[x,y]=RU.at(n,m);const d=new V(.02*gauss(),.07+.02*gauss(),-1).normalize();G.stuck.push({m:m_,tip:new V(x+o[0],BY+y+o[1],-.0095),d,r:rnd()*2,t0:-99,amp:0,ph:0,mat:'sisal',h:{}})}}
function rivals(){G.g=null;clearDarts();decoDarts();if(G.th)G.th.exit();G.st='rivalsel';if(!G.sel)G.sel=ORDEN.find(k=>!SV.wins.includes(k))||'doctora';post.fade=0;show('rival');const r=RIV[G.sel],i=ORDEN.indexOf(G.sel),lock=i>0&&!SV.wins.includes(ORDEN[i-1])&&!SV.wins.includes(G.sel);$('#rv').innerHTML=`<h2>${r.n}</h2><div class="of">${r.of}</div><div class="cita">${r.cita}</div><dl><dt>Juego</dt><dd>${r.reg}${G.sel==='doctora'?', al mejor de tres':''}</dd><dt>Estilo</dt><dd>${r.est}</dd><dt>Puntería</dt><dd><span class="punt">${[1,2,3,4].map(k=>`<i class="${k<=r.niv?'x':''}"></i>`).join('')}</span></dd><dt>Estado</dt><dd>${SV.wins.includes(G.sel)?'Te debe una ronda':lock?`Primero ganale a ${RIV[ORDEN[i-1]].n}`:'Te está esperando'}</dd></dl>`;const b=$('#rgo');b.disabled=lock;b.style.opacity=lock?.4:1;b.onclick=()=>{const k=G.sel;startMatch({mode:r.mode,opt:r.opt,rival:k,best:k==='doctora'?2:0,players:[{name:SV.names[0]||'Vos',kind:'hum',skin:SV.skin},{name:r.n,kind:'cpu',id:k,skin:SKINS.find(s=>s.need===k)?.id||'casa'}]})}}
let AM={n:2,mode:'x01',start:501,dbl:true};
function friends(){show('amigos');const s=(k,o,v)=>`<div class="seg" data-k="${k}">${o.map(([a,b])=>`<button data-v="${a}" class="${String(v)===String(a)?'x':''}">${b}</button>`).join('')}</div>`;$('#am').innerHTML=`<div class="l">Juego</div>${s('mode',[['x01','501'],['301','301'],['cricket','Cricket'],['clock','Reloj']],AM.mode==='x01'&&AM.start===301?'301':AM.mode)}<div class="l">Salida</div>${s('dbl',[[true,'Con doble'],[false,'Libre']],AM.dbl)}<div class="l">Jugadores</div>${s('n',[[1,'1'],[2,'2'],[3,'3'],[4,'4']],AM.n)}`+Array.from({length:AM.n},(_,i)=>`<label for="nm${i}">Jugador ${i+1}</label><input id="nm${i}" type="text" maxlength="12" value="${esc(SV.names[i]||'Jugador '+(i+1))}">`).join('');$$('#am .seg button').forEach(b=>b.onclick=()=>{A.ui();const k=b.parentNode.dataset.k,v=b.dataset.v;keepN();if(k==='mode'){AM.mode=v==='301'?'x01':v;AM.start=v==='301'?301:501}else if(k==='dbl')AM.dbl=v==='true';else AM.n=+v;friends()})}
const keepN=()=>{for(let i=0;i<4;i++){const e=$('#nm'+i);if(e)SV.names[i]=e.value.trim()||'Jugador '+(i+1)}save()};
function settings(){const s=(k,l,o)=>`<div class="l">${l}</div><div class="seg" data-k="${k}">${o.map(([a,b])=>`<button data-v="${a}" class="${String(set[k])===String(a)?'x':''}">${b}</button>`).join('')}</div>`,r=(k,l,a,b,st)=>`<label for="s${k}">${l}</label><input id="s${k}" data-k="${k}" type="range" min="${a}" max="${b}" step="${st}" value="${set[k]}">`;
 $('#aj').innerHTML=s('dif','Dificultad',[['relajada','Relajada'],['normal','Normal'],['exigente','Exigente']])+s('mano','Mano de tiro',[['der','Derecha'],['izq','Izquierda']])+s('mira','Mira',[['aro','Aro de luz'],['punto','Punto'],['nada','Sin mira']])+s('ayuda','Sugerir blancos',[[true,'Sí'],[false,'No']])+s('cine','Cámara lenta en tiros memorables',[[true,'Sí'],[false,'No']])+s('detalle','Detalle del impacto',[[true,'Sí'],[false,'No']])+s('estable','Cámara estable',[[false,'No'],[true,'Sí']])+s('q','Gráficos',[['auto','Automáticos'],['eco','Eco'],['medio','Medio'],['alto','Alto'],['ultra','Ultra']])+`<div class="l">Dardos</div><div class="sk">${SKINS.map(k=>{const ok=!k.need||SV.wins.includes(k.need);return`<button data-sk="${k.id}" class="${SV.skin===k.id?'x':''}" ${ok?'':`disabled title="Ganale a ${RIV[k.need].n}"`}><i style="background:linear-gradient(135deg,${k.c[1]},${k.c[0]})"></i>${k.n}</button>`}).join('')}</div>`+r('gan','Sensibilidad de la webcam',.7,2.2,.05)+r('fx','Volumen de efectos',0,1.2,.05)+r('amb','Volumen del bar',0,1.2,.05)+r('mus','Volumen de la música',0,1.2,.05)+(G.wc?.state==='on'?'<div class="l">Webcam</div><div class="seg"><button id="soff">Apagar la cámara</button></div>':'');
 $$('#aj .seg[data-k] button').forEach(b=>b.onclick=()=>{A.ui();const k=b.parentNode.dataset.k,v=b.dataset.v;set[k]=v==='true'?true:v==='false'?false:v;save();if(k==='q')quality();settings()});$$('#aj input').forEach(i=>i.oninput=()=>{const k=i.dataset.k;set[k]=+i.value;if(k==='gan'){if(G.wc)G.wc.G.gain=set.gan}else{A.init();A.setVol(k,set[k])}save()});$$('#aj [data-sk]').forEach(b=>b.onclick=()=>{SV.skin=b.dataset.sk;save();A.grip();settings()});const o=$('#soff');if(o)o.onclick=()=>{camOff();settings()}}
function act(a){A.init();A.ui(['noche','racha','practica'].includes(a)?1:0);const me={name:SV.names[0]||'Vos',kind:'hum',skin:SV.skin};({noche:()=>{G.sel=ORDEN.find(k=>!SV.wins.includes(k))||'doctora';rivals()},racha:()=>startMatch({mode:'streak',players:[me]}),amigos:friends,practica:()=>startMatch({mode:'free',players:[me]}),cam:camOpen,ayuda:()=>openP('ayuda'),ajustes:()=>openP('ajustes'),cerrar:closeP,menu,salir:()=>{$('#pausa').classList.remove('on');G.st='corte';fadeCut(menu)},seguir:resume,reiniciar:()=>{$('#pausa').classList.remove('on');startMatch({...G.cfg,legs:null})},rprev:()=>{G.sel=ORDEN[(ORDEN.indexOf(G.sel)+3)%4];rivals()},rnext:()=>{G.sel=ORDEN[(ORDEN.indexOf(G.sel)+1)%4];rivals()}})[a]?.()}
function photo(){G.snap=1}
function clip(){if(G.rec_){G.rec_.stop();return}try{const s=$('#c').captureStream(60);if(A.c){const d=A.c.createMediaStreamDestination();A.out.connect(d);d.stream.getAudioTracks().forEach(t=>s.addTrack(t))}const ty=['video/mp4;codecs=avc1,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));const m=new MediaRecorder(s,{mimeType:ty,videoBitsPerSecond:14e6}),b=[];m.ondataavailable=e=>b.push(e.data);m.onstop=()=>{G.rec_=null;dl(new Blob(b,{type:ty}),'ultima-ronda.'+(ty.includes('mp4')?'mp4':'webm'));say('Video guardado',2)};m.start();G.rec_=m;say('Grabando. Apretá V para terminar.',2.5)}catch(e){say('Este navegador no permite grabar el juego.',3)}}
const dl=(b,n)=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)};
// ---------------------------------------------------------------- calidad
const QP={eco:{s:.62,cap:720,ms:0,dof:0,taps:12,sh:1024,at:.0},medio:{s:.82,cap:900,ms:2,dof:0,taps:12,sh:1024,at:1},alto:{s:1,cap:1200,ms:4,dof:1,taps:18,sh:2048,at:1},ultra:{s:1,cap:2160,ms:4,dof:1,taps:32,sh:2048,at:1}};
function quality(){const k=set.q==='auto'?(G.aq=G.aq||(matchMedia('(pointer:coarse)').matches?'medio':'alto')):set.q,q=G.Q=QP[k];G.qn=k;post.msaa=q.ms;post.dof=q.dof;post.setTaps(q.taps);if(L.diana.shadow.mapSize.x!==q.sh){L.diana.shadow.mapSize.set(q.sh,q.sh);L.diana.shadow.map?.dispose();L.diana.shadow.map=null}atm.visible=!!q.at;dynScale=1;resize()}
function resize(){const w=innerWidth,h=innerHeight,q=G.Q||QP.alto,pr=Math.min(devicePixelRatio||1,2),H=Math.min(h*pr*q.s,q.cap)*dynScale,W_=H*w/h;R.setPixelRatio(1);R.setSize(Math.round(W_),Math.round(H),false);post.size(Math.round(W_),Math.round(H));cam.aspect=w/h;cam.updateProjectionMatrix();if(atm)atm.dust.material.uniforms.h.value=H}
let slow=0;function adapt(ms){ftE+=(ms-ftE)*.04;if(set.q!=='auto'||G.st==='carga')return;if(ftE>21){slow++;if(slow>45){slow=0;if(dynScale>.62){dynScale=Math.max(.6,dynScale*.88);resize()}else if(G.qn!=='eco'){G.aq=G.qn==='alto'?'medio':'eco';quality()}ftE=16}}else{slow=Math.max(0,slow-1);if(ftE<12.5&&dynScale<1&&(G.up=(G.up||0)+1)>400){G.up=0;dynScale=Math.min(1,dynScale*1.08);resize()}}}
// ---------------------------------------------------------------- bucle
function loose(k,dt){k.t+=dt;if(k.rest)return;const n=Math.max(1,Math.ceil(dt/.004)),h=dt/n;for(let i=0;i<n&&!k.rest;i++){k.v.y-=9.81*h;k.p.addScaledVector(k.v,h);_t.crossVectors(k.w,k.d);k.d.addScaledVector(_t,h).normalize();const lo=k.p.y-Math.abs(k.d.y)*.07;if(lo<.012&&k.v.y<0){k.p.y+=.012-lo;const e=k.n<1?.36:.24;if(Math.abs(k.v.y)>.35)A.clatter(clamp(k.p.x,-1,1),.5*Math.min(1,Math.abs(k.v.y)/3));k.v.y*=-e;k.v.x*=.62;k.v.z*=.62;k.w.multiplyScalar(.45);k.d.y*=.35;k.d.normalize();k.n++;if(k.n>5||Math.abs(k.v.y)<.12){k.rest=1;k.d.y=0;k.d.normalize();k.p.y=.0125}}}putDart(k.m,k.p,k.d,k.t*3*(k.rest?0:1))}
export function tick(real){const dt0=Math.min(real,.1);G.t+=dt0;U.t.value=G.t;pads(dt0);const run=G.st!=='pausa',dt=run?dt0*G.ts:0;G.gt+=dt;
 for(let i=0;i<G.q.length;i++)if(G.q[i].t<=G.gt&&run){const f=G.q.splice(i,1)[0].f;f();i=-1}
 if(G.cut&&run){const c=G.cut;c.t+=dt0;post.fade=c.t<.20?sm(0,.20,c.t):1-sm(.24,.55,c.t);if(c.t>=.21&&c.f){const f=c.f;c.f=null;f();G.snapCam=1}if(c.t>.56){G.cut=null;post.fade=0}}else if(!['menu','carga'].includes(G.st))post.fade=0;
 if(run){aiming(dt0);if(G.fl){const f=G.fl;f.t+=dt*f.rate;if(f.t>=f.T)land(f);else{const s=sampleAt(f,f.t);putDart(f.m,s.p,s.d,s.r)}}}
 for(const k of G.stuck)if(!k.held){const t=G.gt-k.t0,a=t<1.2?k.amp*Math.exp(-t*7.5):0;const d=_q.copy(k.d);if(a>.0005){d.y+=a*Math.sin(t*150+k.ph*.2);d.x+=a*.45*Math.sin(t*138+k.ph);d.normalize()}putDart(k.m,_sc.copy(k.tip).addScaledVector(d,-TIP),d,k.r)}
 for(const k of G.loose)loose(k,dt);stepChips(dt);
 if(G.st==='rival')doRival(dt);
 camera(G.cine&&G.cine.ph==='fly'?dt0:dt0);if(G.snapCam){G.snapCam=0;camera(9)}
 if(run||G.st==='pausa')doHand(dt);
 const lk=G.fl?_v.set(0,BY,.2):G.st==='tiro'||G.st==='menu'?_v.copy(cam.position):G.st==='rival'?_v.set(.2,1.6,2.4):_v.copy(cam.position);cast.update(G.t,dt0,lk);
 glow.update(G.t,dt0,G.cine?.3:G.g?.t==='streak'?3.6:1.4);
 // luz viva: el tubo de neón titila cada tanto, la lámpara respira
 const n=G.t%23.7;const fk=n<.5?(Math.sin(n*90)>.2||n>.42?1:.25):1;const k=L.base;L.neon.intensity=k.neon*fk;const nm=W.M.EneonR;if(nm)nm.color.copy(nm.userData.base).multiplyScalar(fk*(.97+.03*Math.sin(G.t*50)));L.diana.intensity=k.diana*(1+.006*Math.sin(G.t*9.1))*(G.cine?1.12:1);post.exp=1.42*(G.cine?1.05:1);post.desat=mix(post.desat,G.st==='pausa'?.55:0,.1);post.vig=mix(post.vig,G.hold>=0||G.wcHold||G.cine?1.25:.9,.06);A.setTension&&A.c&&Math.abs((G.tn||0)-G.press)>.05&&!G.cine&&(G.tn=G.press,A.setTension(G.press*.7))}
const _v=new V;
export function draw(){R.info.reset()
 const show=set.detalle&&!G.cine&&(G.st==='tiro'||G.st==='rival')
 const flight=G.fl&&!G.fl.cpu
 post.contact.render(R,scene,show&&(flight?G.fl:G.detail),flight?1:1-sm(.64,.94,G.gt-G.lastHit),cam.aspect)
 post.render(scene,cam);if(G.snap){G.snap=0;$('#c').toBlob(b=>{dl(b,'ultima-ronda.png');say('Foto guardada',1.8)},'image/png')}}
let lastT=0;const stats=[];function frame(now){requestAnimationFrame(frame);if(G.manual)return;const lim=G.qn==='eco'?1000/31:0;if(lim&&now-lastT<lim)return;const ms=now-lastT;lastT=now;if(ms>1000)return;const t0=performance.now();tick(ms/1000);draw();const cpu=performance.now()-t0;stats.push(ms);if(stats.length>600)stats.shift();adapt(ms);
 if(G.fps&&(G.fc=(G.fc||0)+1)%20===0){const s=[...stats].sort((a,b)=>a-b),q=p=>s[Math.floor(s.length*p)]?.toFixed(1);$('.fps').textContent=`${(1000/(stats.reduce((a,b)=>a+b,0)/stats.length)).toFixed(0)} FPS  p50 ${q(.5)}  p95 ${q(.95)}  p99 ${q(.99)} ms  CPU ${cpu.toFixed(1)} ms\n${G.qn} ${post.w}×${post.h}  ${R.info.render.calls} llamadas  ${(R.info.render.triangles/1e3|0)}k tri${G.wc?.state==='on'?`\nmano ${G.wc.hz.toFixed(0)} Hz  ${G.wc.lat.toFixed(0)} ms`:''}`}}
// ---------------------------------------------------------------- arranque
async function boot(){const pr=(k,s)=>{$('#cb').style.width=(k*100)+'%';if(s)$('#ct').textContent=s};
 const c=$('#c');try{R=makeRenderer(c)}catch(e){$('#ct').textContent='Este navegador no pudo iniciar WebGL 2. Probá con Chrome o Edge actualizados y la aceleración gráfica activada.';return}
 P=await loadPack(pr);pr(.72,'Prendiendo el neón');scene=new T.Scene;scene.background=new T.Color(0x020202);cam=new T.PerspectiveCamera(50,1,.025,24);W=buildScene(P,scene,Math.min(8,R.capabilities.getMaxAnisotropy()));L=lights(scene);cast=new Cast(P,W,scene);post=new Post(R);
 board=makeBoard(W,scene);post.contact=new ContactView(scene,board,post,TIP)
 for(const group of [W.grp.P,W.grp.A])group.traverse(o=>o.layers.enable(1))
 glow=new Glow(scene);ret=new Reticle(scene);hand=new Hand(P,W,scene);hand.g.visible=false;G.aim0=new V;
 for(const k in cast.p)cast.p[k].update(0,.016);captureEnv(R,scene);atm=atmos(scene,U);W.grp.E.children.forEach(m=>{});
 await Promise.all(['OleoS','Oleo','Tiza','Barlow'].map(f=>document.fonts.load('40px '+f))).catch(()=>{});chalk=mkChalk();quality();inputs();
 document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)act(b.dataset.a)});document.addEventListener('pointerover',e=>{if(e.target.closest?.('.op,.bt'))A.c&&A.ui()});$('#camgo').onclick=()=>{A.init();camGo()};$('#camno').onclick=()=>{if(G.wc?.state==='on')camOff();closeP()};$('#amgo').onclick=()=>{keepN();const sk=SKINS.map(s=>s.id);startMatch({mode:AM.mode,opt:{start:AM.start,dbl:AM.dbl},players:Array.from({length:AM.n},(_,i)=>({name:SV.names[i],kind:'hum',skin:sk[i]}))})};$('#bcam').onclick=camOpen;$('#bfot').onclick=photo;$('#bpau').onclick=pause;
 A.vol.fx=set.fx;A.vol.amb=set.amb;A.vol.mus=set.mus;
 pr(.84,'Afilando las puntas');await new Promise(r=>setTimeout(r,20));
 // precalentar: se dibuja una vez cada situación para compilar sombreadores antes de jugar
 G.shotT=0;menu();G.t=1;const pre=[()=>{},()=>{G.sel='colo';const s=cast.p.colo;s.setLive(1)},()=>{G.cur=newDart('casa');G.st='tiro';G.g=null;G.hs={m:'aim',t:0}}];G.aim0.set(0,.05,0);for(let i=0;i<pre.length;i++){pre[i]();G.t+=.4;try{camera(9);doHand(.01);ret.set(0,0,.02,1,0,0);glow.m.opacity=.1}catch(e){console.error(e)}post.render(scene,cam);pr(.88+i*.04);await new Promise(r=>setTimeout(r,0))}cast.p.colo.setLive(0);chips(0,0,0xffffff,0);
 G.t=0;menu();G.ready=1;pr(1,'Pasá');Object.assign(G,{tick,draw,SV,set,A,cast,scene,camObj:()=>cam,R,post,W,L,startMatch,menu,rivals,fire,act,show,openP,RU,RIV,trace,launch,solveAim,human,sampleAt,hand,seed:s=>seed=s,resume,beginTurn,shout,say,drawChalk,hud,camEv,Webcam,T,finish,quality,resize,stats,newDart,cs,thr});requestAnimationFrame(t=>{lastT=t;frame(t)});setTimeout(()=>$('#carga').classList.remove('on'),250)}
boot().catch(e=>{console.error(e);$('#ct').textContent='No se pudo abrir el bar: '+e.message});
