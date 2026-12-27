// Elenco: esqueletos completos con pose base + animación procedural (respiración, mirada, parpadeo, reacción, tiro)
import * as T from 'three';
import {gnmRetarget} from '../gnm/gestos.js'
const Q=T.Quaternion,V=T.Vector3,q1=new Q,q2=new Q,v1=new V,v2=new V,v3=new V;
export class Person{
 constructor(P,W,scene,k){const J=P.J,d=J.char[k];this.k=k;this.d=d;this.g=new T.Group;scene.add(this.g);const n=J.bones.length;this.B=[];this.i=Object.fromEntries(J.bones.map((b,i)=>[b,i]));this.H=d.H.map(h=>new V(...h));this.par=J.par;
  for(let i=0;i<n;i++){const b=new T.Bone;b.name=J.bones[i];const p=J.par[i];b.position.copy(this.H[i]);if(p>=0){b.position.sub(this.H[p]);this.B[p].add(b)}this.B.push(b)}
  this.base=d.q.map(q=>new Q(...q));this.cur=d.q.map(q=>new Q(...q));this.root=new V(...d.root);this.g.add(this.B[0]);
  const inv=this.H.map(h=>new T.Matrix4().makeTranslation(-h.x,-h.y,-h.z));this.sk=new T.Skeleton(this.B,inv);this.mesh={};this.mats=[];
  const [dx,y,z]=d.H[this.i['eye.L']], scale=Math.abs(dx)/.03083
  for(const nm of d.parts){
   if(/_(skin|brow|lash)$/.test(nm)&&W.G[nm].morphTargetsRelative){
    gnmRetarget(W.G[nm],[0,y,z],[scale,scale],[['smile',.67,.73],['blink',.1,.95]])
   }
   const m=W.mk(nm,'C'),o=new T.SkinnedMesh(W.G[nm],m);o.bind(this.sk,new T.Matrix4);o.frustumCulled=false;o.castShadow=false;o.name=nm;this.g.add(o);this.mesh[nm.slice(k.length+1)]=o;this.mats.push(m)}
  this.ph=Math.random()*9;this.bl=1+Math.random()*3;this.joy=0;this.jt=0;this.look=null;this.lk=new V(0,1.6,2.4);this.live=0;this.off={};this.reset()}
 reset(){this.B[0].position.copy(this.root);this.base.forEach((q,i)=>this.B[i].quaternion.copy(q))}
 rot(b,x,y,z){const B=this.B[this.i[b]];q1.setFromEuler(new T.Euler(x,y,z));B.quaternion.multiply(q1)}
 setLive(v){this.live=v;if(this.vaso)this.vaso.visible=!v;for(const m of this.mats)if(!m.userData.fijo)m.userData.uB.value=v?0:1;for(const k in this.mesh)this.mesh[k].castShadow=!!v&&!/brow|lash|eye/.test(k)}
 react(j,d=1.6){this.jt=j;this.jd=d}
 face(joy,blink){for(const p of['skin','brow','lash']){const m=this.mesh[p]?.morphTargetInfluences;if(m){m[0]=joy;m[1]=blink}}}
 update(t,dt,look){
  if(!this.pose){this.reset()}
  const p=t+this.ph,br=Math.sin(p*1.35),sw=Math.sin(p*.43)*.6+Math.sin(p*.71+1)*.4;
  if(this.jd>0){this.jd-=dt}else this.jt=0;this.joy+=(this.jt-this.joy)*Math.min(1,dt*5);
  const j=Math.max(0,this.joy),sad=Math.max(0,-this.joy);
  // Cada cliente sigue su conversación hasta que oye el golpe en el sisal.
  const waiter=this.k==='nando',chat=(p*(waiter?.91:.68)+this.ph)%6.28
  const aside=Math.max(0,Math.sin(chat)),beat=this.beat=(this.beat??3)+dt
  const attending=beat>=0&&beat<1.32
  const nod=attending?Math.sin(beat*9)*Math.exp(-beat*2.7)*this.accent:0
  if(attending)look=this.watchAt
  else if(look&&aside>.24)look=this.nearby
  this.rot('spine02',.037*aside-.055*nod,.064*sw+.068*aside,.042*sw)
  this.rot('spine04',-.065*nod,sw*.051,-.014*aside)
  // El mozo cambia el apoyo y señala con la mano libre; las copas siguen la muñeca.
  const hand=waiter?'R':'L',gesture=aside**3*(waiter?1:.66)
  this.rot('upperarm01.'+hand,-.15*gesture,.09*gesture,0)
  this.rot('lowerarm01.'+hand,-.31*gesture+.086*nod,0,.10*gesture)
  this.rot('wrist.'+hand,.16*gesture,.12*gesture*Math.sin(p*3.1),0)
  this.rot('spine03',br*.010-j*.05+sad*.06,sw*.018,sw*.008);this.rot('spine01',br*.008,-sw*.01,0);
  for(const s of['L','R']){const f=s==='L'?1:-1;this.rot('clavicle.'+s,0,0,f*(br*.012+j*.05));this.rot('lowerarm01.'+s,Math.sin(p*.9+f)*.012,0,f*Math.sin(p*.6)*.012)}
  if(j>.02){const w=Math.sin(t*11+this.ph)*.10*j;this.rot('upperarm01.R',-.75*j,0,-.25*j);this.rot('lowerarm01.R',-.35*j+w,0,0);this.rot('spine04',w*.15,0,0)}
  // mirada con límites anatómicos
  const h=this.i.head;if(look){this.lk.lerp(look,Math.min(1,dt*3.2));this.B[0].updateWorldMatrix(true,true);const H=this.B[h];H.getWorldPosition(v1);v2.copy(this.lk).sub(v1).normalize();H.getWorldQuaternion(q1);v2.applyQuaternion(q1.invert());
   const yaw=T.MathUtils.clamp(Math.atan2(v2.x,v2.z),-1.05,1.05),pit=T.MathUtils.clamp(-Math.asin(T.MathUtils.clamp(v2.y,-1,1)),-.45,.5);const k=.8;for(const[b,w]of[['neck01',.2],['neck02',.2],['neck03',.2],['head',.4]])this.rot(b,pit*w*k+Math.sin(p*.8)*.006,yaw*w*k+Math.sin(p*.37)*.02*w,0)}
  this.rot('head',.15*nod+.032*aside,0,.061*sw)
  for(const side of ['L','R'])this.rot('eye.'+side,.034*nod,.042*Math.sin(p*2.33),0)
  this.bl-=dt;let b=0;if(this.bl<.14)b=Math.sin(Math.max(0,this.bl)/.14*Math.PI);if(this.bl<0)this.bl=1.6+Math.random()*4.2;this.face(Math.min(1,.04+j*.9+.1*aside+.14*Math.max(0,nod)),b);
 }
 world(b,o=new V){return this.B[this.i[b]].getWorldPosition(o)}
}
/** vaso apoyado en la mano: se calcula una vez con la pose base y queda unido a la muñeca */
function vaso(W,p,s,lleno){const g=new T.Group,q=.98,ro=t=>(.030+.011*t)*q,H=.15*q,L=(pts,m)=>{const o=new T.Mesh(new T.LatheGeometry(pts.map(a=>new T.Vector2(...a)),26),m);g.add(o);return o};const vd=W.mk('vidrio_c','V').clone();vd.onBeforeCompile=()=>{};vd.customProgramCacheKey=()=>'vaso';vd.opacity=.16;vd.blending=T.NormalBlending;vd.color.set(0xcfd8d6);const c=new T.MeshStandardMaterial({color:0xc06a10,emissive:0x2c0f01,roughness:.12,envMapIntensity:1}),e=new T.MeshStandardMaterial({color:0xe9dcc0,emissive:0x0c0a07,roughness:.9});
 if(lleno){L([[0,.01],[ro(0)-.003,.01],[ro(lleno)-.003,H*lleno],[0,H*lleno]],c);L([[ro(lleno)-.003,H*lleno],[ro(lleno+.09)-.003,H*(lleno+.09)],[0,H*(lleno+.1)]],e)}L([[0,0],[ro(0),0],[ro(.7)+.002,H*.7],[ro(1),H],[ro(1)-.002,H]],vd).renderOrder=3;
 p.reset();p.B[0].updateWorldMatrix(true,true);const w=n=>p.world(n+'.'+s),a=w('finger2-2').add(w('finger3-2')).add(w('finger4-2')).multiplyScalar(1/3),t=w('finger1-3'),pl=w('wrist').lerp(w('finger3-1'),.75);const cn=a.lerp(t,.42).lerp(pl,.12);cn.y-=.085;const b=p.B[p.i['wrist.'+s]];b.getWorldQuaternion(q1);g.position.copy(b.worldToLocal(cn));g.quaternion.copy(q1.invert());b.add(g);return g}
export class Cast{constructor(P,W,scene){this.p={};for(const k in P.J.char)this.p[k]=new Person(P,W,scene,k);this.p.colo.vaso=vaso(W,this.p.colo,'R',.62);this.p.amigo.vaso=vaso(W,this.p.amigo,'R',.8);this.p.nando.vaso=vaso(W,this.p.nando,'L',0)
  const nearby={tano:'nando',nando:'tano',colo:'amigo',amigo:'colo',beto:'doctora',doctora:'beto'}
  for(const [k,other] of Object.entries(nearby)){
   this.p[k].nearby=this.p[other].world('head')
   this.p[k].watchAt=new V()
  }
 }
 watch(x,y,points){
  for(const person of Object.values(this.p))if(!person.manual){
   person.watchAt.set(x,y,0)
   person.beat=-.055-Math.random()*.26
   person.accent=(points>=25?1:points?.58:-.72)*(.65+.35*Math.random())
  }
 }
 update(t,dt,look){for(const k in this.p){const c=this.p[k];if(c.g.visible&&!c.manual)c.update(t,dt,look)}}
 react(j,d,ex){for(const k in this.p)if(k!==ex)this.p[k].react(j*(.6+Math.random()*.4),d*(.7+Math.random()*.6))}}
// ------------------------------------------------ oponente en la línea: pose por direcciones y tiro con cadena cinética
const TAIL={upperarm01:'lowerarm01',upperarm02:'lowerarm01',lowerarm01:'wrist',lowerarm02:'wrist',wrist:'finger3-1',upperleg01:'lowerleg01',upperleg02:'lowerleg01',lowerleg01:'foot',lowerleg02:'foot'};
const lerpD=(a,b,t)=>new V(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t).normalize();
const KF=[ // [t, brazo sup., antebrazo, mano, apertura]
 [0,[.10,-.93,-.30],[.0,-.55,-.85],[0,-.6,-.8],0],[.42,[.06,-.10,-1],[-.10,.90,-.42],[-.04,.96,-.05],0],[1.02,[.06,-.08,-1],[-.10,.90,-.40],[-.04,.96,-.02],0],
 [1.26,[.05,.02,-1],[-.12,.99,.16],[-.05,.86,.50],0],[1.355,[.02,.12,-1],[-.02,.62,-.80],[.0,.86,-.45],0],[1.375,[.02,.13,-1],[-.02,.50,-.87],[.0,.72,-.68],1],[1.48,[.0,.12,-1],[.0,-.02,-1],[.0,-.55,-.84],1],[1.78,[.02,-.02,-1],[.02,-.10,-1],[.0,-.60,-.80],.8],[2.25,[.10,-.93,-.30],[.0,-.55,-.85],[0,-.6,-.8],0]];
export const REL=1.372,KEND=2.25;
export class Thrower{
 constructor(p,gr){this.p=p;this.gr=gr;const n=p.B.length;this.R=Array.from({length:n},()=>new Q);this.X=Array.from({length:n},()=>new V);this.t=0;const q=(k,b)=>gr[k][b]?new Q(...gr[k][b]):null;this.fg=p.B.map(b=>b.name.startsWith('finger')&&b.name.endsWith('.R')?{g:q('grip',b.name),o:q('open',b.name)}:null)}
 enter(){this.p.manual=true;this.p.setLive(1);this.t=0}
 exit(){this.p.manual=false;this.p.setLive(0);this.p.reset()}
 /** t: tiempo del gesto (0..KEND); alivio entre dardos en 0 */
 pose(t,time,look,dt,lean=1){const p=this.p,I=p.i,H=p.H;let k=0;while(k<KF.length-2&&t>=KF[k+1][0])k++;const A=KF[k],B=KF[k+1];let s=Math.min(1,Math.max(0,(t-A[0])/(B[0]-A[0])));s=k===3?s*s*(1.6-.6*s):k===4||k===5?s:s*s*(3-2*s);
  const sway=Math.sin(time*1.7)*.012,ua=lerpD(A[1],B[1],s),fa=lerpD(A[2],B[2],s),ha=lerpD(A[3],B[3],s),op=A[4]+(B[4]-A[4])*s;const up=Math.min(1,Math.max(0,t/.42))*(t>1.8?Math.max(0,1-(t-1.8)/.45):1);
  ua.x+=sway*up;fa.x-=sway*up;const yaw=4.10-(t>1.26&&t<1.8?.10*Math.sin((t-1.26)/.54*Math.PI):0);const E=(x,y,z)=>q2.setFromEuler(new T.Euler(x,y,z));
  const br=Math.sin(time*1.4)*.010,ln=.045*up*lean,D={};
  const dirs={'upperarm01.R':ua,'upperarm02.R':ua,'lowerarm01.R':fa,'lowerarm02.R':fa,'wrist.R':ha,'upperarm01.L':new V(-.18,-.95,.22),'upperarm02.L':new V(-.18,-.95,.22),'lowerarm01.L':new V(-.42,-.42,-.80),'lowerarm02.L':new V(-.42,-.42,-.80),'wrist.L':new V(-.35,-.2,-.9),
   'upperleg01.R':new V(-.10,-1,-.20),'upperleg02.R':new V(-.10,-1,-.20),'lowerleg01.R':new V(.02,-1,.03),'lowerleg02.R':new V(.02,-1,.03),'upperleg01.L':new V(-.04,-1,.26),'upperleg02.L':new V(-.04,-1,.26),'lowerleg01.L':new V(0,-1,.12),'lowerleg02.L':new V(0,-1,.12)};
  const place=(ry)=>{for(let i=0;i<p.B.length;i++){const n=p.B[i].name,pa=p.par[i],R=this.R[i],X=this.X[i];if(pa<0){R.setFromAxisAngle(v3.set(0,1,0),yaw);X.set(.34,ry,2.62)}else{R.copy(this.R[pa]);X.copy(H[i]).sub(H[pa]).applyQuaternion(this.R[pa]).add(this.X[pa])}
    if(n.startsWith('spine'))R.multiply(E(br*(n==='spine03'?1:0),-.045*up,-ln*.9));
    const d=dirs[n];if(d){const b=n.slice(0,-2),tl=TAIL[b]+n.slice(-2);v1.copy(H[I[tl]]).sub(H[i]).normalize().applyQuaternion(R);q1.setFromUnitVectors(v1,v2.copy(d).normalize());R.premultiply(q1)}
    if(n==='foot.R'||n==='foot.L'){R.setFromAxisAngle(v3.set(0,1,0),yaw+(n==='foot.R'?-.75:.25))}
    const f=this.fg[i];if(f&&f.g){q2.copy(f.g).slerp(f.o,op);R.multiply(q2)}
    if(/^(neck|head)/.test(n)&&look){v1.set(0,0,1).applyQuaternion(R);const y0=Math.atan2(v1.x,v1.z);v2.copy(look).sub(X);let dy=Math.atan2(v2.x,v2.z)-y0;dy=Math.atan2(Math.sin(dy),Math.cos(dy));const w={neck01:.18,neck02:.25,neck03:.33,head:.72}[n]||.2;dy=Math.max(-.5,Math.min(.5,dy*w));R.premultiply(q2.setFromAxisAngle(v3.set(0,1,0),dy))}}};
  place(H[0].y);const low=Math.min(this.X[I['foot.R']].y,this.X[I['foot.L']].y);place(H[0].y-(low-H[I['foot.R']].y));
  for(let i=0;i<p.B.length;i++){const pa=p.par[i];if(pa<0){p.B[i].position.copy(this.X[i]);p.B[i].quaternion.copy(this.R[i])}else p.B[i].quaternion.copy(q1.copy(this.R[pa]).invert().multiply(this.R[i]))}
  p.joy+=(p.jt-p.joy)*Math.min(1,dt*5);if(p.jd>0)p.jd-=dt;else p.jt=0;p.bl-=dt;let b=0;if(p.bl<.14)b=Math.sin(Math.max(0,p.bl)/.14*Math.PI);if(p.bl<0)p.bl=2+Math.random()*4;p.face(.08+Math.max(0,p.joy)*.9,b);this.op=op}
 grip(o){const i=this.p.i['wrist.R'],k=this.p.H[this.p.i['finger3-1.R']].distanceTo(this.p.H[i])/.0965;return o.copy(v1.set(...this.gr.G).multiplyScalar(Math.min(1.1,Math.max(.85,k)))).applyQuaternion(this.R[i]).add(this.X[i])}
}
