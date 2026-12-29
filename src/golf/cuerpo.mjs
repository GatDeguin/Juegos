// Golfista articulado. Recibe posiciones de articulaciones (swing, espera o
// ragdoll) y deforma una única malla. Suma pelo, toalla y pollera simulados.
import * as T from 'three'
import {gnmRetarget} from '../gnm/gestos.js'
import {J,NB,grip,buildBody,buildHair} from './malla.mjs'
import {accessories,merge} from './accesorios.mjs'
import {makeMaterials} from './materiales.mjs'
import {Cloth,Strands} from './tela.mjs'
import {DEFAULT_LOOK} from './guardado.mjs'

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),UP=V(0,1,0)
const {clamp,smoothstep:smooth}=T.MathUtils,{sin,cos,PI,abs,exp}=Math
export const L={upper:.32,fore:.29,thigh:.45,shin:.45}

const qa=new T.Quaternion(),qb=new T.Quaternion(),ma=new T.Matrix4(),mb=new T.Matrix4(),one=V(1,1,1)
const X=V(1,0,0)
const va=V(),vb=V(),vc=V()
function basis(dir,side,out){ // y sigue el hueso, x el costado
 const y=va.copy(dir).normalize(),x=vb.copy(side).addScaledVector(y,-side.dot(y))
 if(x.lengthSq()<1e-8)x.set(1,0,0).addScaledVector(y,-y.x)
 x.normalize();return out.makeBasis(x,y,vc.crossVectors(x,y))
}
const restSeg=(a,b,side)=>({a:a.clone(),len:a.distanceTo(b),inv:basis(V().subVectors(b,a),side,new T.Matrix4()).clone().transpose()})
const shift=(m,v)=>m.multiply(mb.makeTranslation(-v.x,-v.y,-v.z))
const place=(m,v)=>m.premultiply(mb.makeTranslation(v.x,v.y,v.z))
function segment(out,r,from,to,side){
 const l=from.distanceTo(to)/r.len
 basis(V().subVectors(to,from),side,ma)
 out.copy(ma).scale(vc.set(1,l,1)).multiply(r.inv);shift(out,r.a);return place(out,from)
}
const bend=(a,b,c)=>V().subVectors(b,a).cross(V().subVectors(c,b)).normalize()
export function solve(a,c,l1,l2,pole){ // cinemática inversa de dos huesos
 const d=V().subVectors(c,a),dist=clamp(d.length(),abs(l1-l2)+.002,(l1+l2)*.999);d.normalize()
 const h=(dist*dist+l1*l1-l2*l2)/(2*dist),r=Math.sqrt(Math.max(0,l1*l1-h*h)),p=V().copy(pole).addScaledVector(d,-pole.dot(d))
 if(p.lengthSq()<1e-8)p.set(0,-1,0)
 p.normalize()
 return {mid:a.clone().addScaledVector(d,h).addScaledVector(p,r),end:a.clone().addScaledVector(d,dist)}
}

// Lee las articulaciones que calcula el golfista original durante el swing.
export function poseFromDriver(g,out={}){
 const end=(m,l)=>V(0,l,0).applyQuaternion(m.quaternion).add(m.position)
 out.hip=[g.thighL.position.clone(),g.thighR.position.clone()];out.knee=[g.shinL.position.clone(),g.shinR.position.clone()]
 out.ankle=[g.shoeL.position.clone(),g.shoeR.position.clone()];out.foot=[g.shoeL.quaternion.clone(),g.shoeR.quaternion.clone()]
 out.pelvis=g.pelvis.quaternion.clone();out.chest=g.chest.quaternion.clone()
 // El torso original es simétrico y a veces apunta hacia atrás: lo orientamos con los hombros.
 {const y=V(0,1,0).applyQuaternion(out.chest),x=V().subVectors(g.upperL.position,g.upperR.position);out.chest.setFromRotationMatrix(basis(y,x,ma))}
 out.sho=[g.upperL.position.clone(),g.upperR.position.clone()];out.elb=[g.foreL.position.clone(),g.foreR.position.clone()]
 out.wri=[end(g.foreL,g.L.fore),end(g.foreR,g.L.fore)]
 out.head=g.head.position.clone();out.headQ=g.head.quaternion.clone()
 const club=g.clubs[g.kind].group // la vara va de las manos hacia la cabeza del palo
 out.axis=V(0,-1,0).applyQuaternion(club.quaternion);out.grip=[g.handL.position.clone(),g.handR.position.clone()]
 // En la salida el torso va más erguido: los brazos cuelgan casi rectos.
 const w=1-smooth(abs(g.theta),.2,1.5),hm=V().addVectors(out.hip[0],out.hip[1]).multiplyScalar(.5),lean=qb.setFromAxisAngle(g.T,-.2*w).clone()
 for(const v of [...out.sho,out.head])v.sub(hm).applyQuaternion(lean).add(hm)
 out.chest.premultiply(lean);out.headQ.premultiply(lean)
 const f=V(0,0,1).applyQuaternion(out.headQ),pitch=Math.asin(clamp(-f.y,-1,1));if(pitch>.2)out.headQ.multiply(qb.setFromAxisAngle(X,-(pitch-.2)*.42))
 // Bisagra de cadera: lleva la pelvis hacia atrás hasta que los brazos pasan libres por delante.
 {const reach=out.sho[0].distanceTo(out.wri[0]),back=clamp((.6-reach)*.9,0,.11)*w;for(const v of [...out.hip,...out.sho,out.head])v.addScaledVector(g.F,-back)
  if(back>.001)for(const s of [0,1])out.knee[s].copy(solve(out.hip[s],out.ankle[s],L.thigh,L.shin,V().copy(g.F)).mid)}
 // El eje del codo gira con la cintura escapular. En la terminación
 // se abre hacia el costado mientras la muñeca sube por delante.
 const turn=smooth(abs(g.theta),.05,1.21)*(g.kind==='putter'?0:1)
 for(const s of [0,1]){
  const sign=s?-1:1
  const rest=V(0,-1,0).addScaledVector(g.F,-.5).addScaledVector(g.T,sign*.35)
  const elbow=V(sign*.99,-.94,.13).applyQuaternion(out.chest)
  out.elb[s].copy(solve(out.sho[s],out.wri[s],L.upper,L.fore,rest.lerp(elbow,turn)).mid)
 }
 return out
}

// Postura de quien espera el turno: peso en una pierna, respiración y mirada.
export function idlePose(pos,yaw,t,opt={}){
 const seed=opt.seed||0,q=new T.Quaternion().setFromAxisAngle(UP,yaw),at=(x,y,z)=>V(x,y,z).applyQuaternion(q).add(pos)
 const sh=sin(t*.43+seed)*.025,br=sin(t*1.5+seed)*.004,ch=opt.cheer||0,hop=ch*Math.max(0,sin(t*8.5))*.09
 const o={},y=.955+hop,f=V(0,0,1).applyQuaternion(q)
 o.hip=[at(.095+sh,y,0),at(-.095+sh,y,0)];o.ankle=[at(.13,.085+hop*.7,.02),at(-.15,.085+hop*.7,-.03)]
 o.knee=o.hip.map((h,i)=>solve(h,o.ankle[i],L.thigh,L.shin,f.clone().add(V(i?-.25:.25,0,0).applyQuaternion(q))).mid)
 o.foot=[.22,-.28].map(a=>new T.Quaternion().setFromAxisAngle(UP,yaw+a))
 const look=opt.look?Math.atan2(opt.look.x-pos.x,opt.look.z-pos.z)-yaw:sin(t*.31+seed)*.5
 const turn=clamp(Math.atan2(sin(look),cos(look)),-1.15,1.15),tw=turn*.22
 const E=(x,yy,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,yy,z,'YXZ'))
 o.pelvis=E(0,yaw+tw*.2,-sh*1.6);o.chest=E(.03+br*2-ch*.08,yaw+tw,sh*1.1)
 const cm=at(sh*.75,y+.505+br,-.015),C=(x,yy,z)=>V(x,yy,z).applyQuaternion(o.chest).add(cm)
 o.sho=[C(.195,-.012,0),C(-.195,-.012,0)]
 const clap=seed%2<1,w=sin(t*13)*.5+.5
 const wr=ch>.01?(clap?[C(.05+.05*w,-.12,.33),C(-.05-.05*w,-.12,.33)]:[C(.3,.46+.04*w,.08),C(-.3,.46+.04*(1-w),.08)])
  :opt.hipHand?[C(.27,-.36,-.02),C(-.245,-.53+br,.06)]:[C(.235,-.5,.1),C(-.245,-.53+br,.06)]
 const pole=s=>V(s*(opt.hipHand?1.2:.25),-.2,-1).applyQuaternion(o.chest)
 const a=[solve(o.sho[0],wr[0],L.upper,L.fore,pole(1)),solve(o.sho[1],wr[1],L.upper,L.fore,pole(-1))]
 o.elb=a.map(x=>x.mid);o.wri=a.map(x=>x.end)
 o.head=C(0,.232,.028+.01*sin(t*.7));o.headQ=E(.02+.04*sin(t*.37+seed)-ch*.12,yaw+turn,sh)
 o.smile=ch?1:.4;return o
}

const RA=[0,1].map(s=>{const n=bend(J.sho[s],J.elb[s],J.wri[s]);return {n,up:restSeg(J.sho[s],J.elb[s],n),fo:restSeg(J.elb[s],J.wri[s],n)}})
const RL=[0,1].map(s=>({th:restSeg(J.hip[s],J.knee[s],X),sh:restSeg(J.knee[s],J.ankle[s],X)}))
const hipMid=V().addVectors(J.hip[0],J.hip[1]).multiplyScalar(.5),shoMid=V().addVectors(J.sho[0],J.sho[1]).multiplyScalar(.5)
// Marco de la mano: eje de agarre y dirección hacia la muñeca.
const RH=[0,1].map(s=>{const k=s?-1:1,c=V(grip.c.x*k,grip.c.y,grip.c.z),a=V(grip.a.x*k,grip.a.y,grip.a.z);return {c,inv:basis(a,V().subVectors(J.wri[s],c),new T.Matrix4()).clone().transpose()}})
const HEAD=V(0,1.722,.045),NECK=V(0,1.555,.012)

export class Avatar{
 constructor(look){
  this.group=new T.Group();this.group.name='avatar'
  this.bones=Array.from({length:NB},()=>new T.Bone())
  this.skeleton=new T.Skeleton(this.bones,this.bones.map(()=>new T.Matrix4()))
  this.n=[V(),V()];this.blink=2;this.time=0;this.smile=0;this.setLook(look)
 }
 clear(){
  for(const m of [...this.group.children]){this.group.remove(m);m.geometry.dispose()}
  if(this.mats)for(const m of Object.values(this.mats))if(m.isMaterial){m.map?.dispose();m.dispose()}
 }
 setLook(look){
  look={...DEFAULT_LOOK,...look};this.clear();this.look=look
  const body=buildBody(look),mats=this.mats=makeMaterials(look),identity=new T.Matrix4()
  this.headMeshes=[];this.cloths=[];this.strands=null
  const own=(m,head)=>{m.frustumCulled=false;m.castShadow=m.material!==mats.glass;m.receiveShadow=true;this.group.add(m);if(head)this.headMeshes.push(m);return m}
  const add=(geo,mat,head)=>{const m=new T.SkinnedMesh(geo,mat);m.bindMode='detached';m.bind(this.skeleton,identity);return own(m,head)}
  for(const g of [body.skin,body.lashes]){ // párpados y sonrisa
   const p=g.attributes.position.array,f=new Float32Array(p.length/3*2)
   for(let i=0;i<p.length;i+=3){
    const x=abs(p[i]),y=p[i+1],z=p[i+2],eye=exp(-((x-.033)**2/.00032+(y-1.717)**2/.00015))*smooth(z,.11,.13)
    f[i/3*2]=g===body.lashes?(y>1.7165?-.0105:0):(y>1.716?-.0118:.004)*eye
    f[i/3*2+1]=exp(-(x*x/.0012+(y-1.638)**2/.00026))*smooth(z,.097,.13)*1.7
   }
   g.setAttribute('face',new T.BufferAttribute(f,2))
  }
  if(look.guante!=='no'){ // el guante reemplaza la piel de la mano izquierda
   const g=body.skin,p=g.attributes.rest.array,hand=[],rest=[],d=V().subVectors(J.wri[0],J.elb[0]).normalize()
   const inHand=i=>p[3*i]>.4&&V(p[3*i],p[3*i+1],p[3*i+2]).sub(J.wri[0]).dot(d)>-.025,ix=g.index.array
   for(let t=0;t<ix.length;t+=3){const tri=[ix[t],ix[t+1],ix[t+2]];(tri.every(inHand)?hand:rest).push(...tri)}
   g.setIndex(rest);const h=g.clone();h.setIndex(hand)
   const q=h.attributes.position.array,n=h.attributes.normal.array;for(let i=0;i<q.length;i++)q[i]+=n[i]*.0014
   add(h,mats.glove)
  }
  gnmRetarget(body.skin,[0,1.717,.13],[1.07,1.07],[['smile',.49],['focus',.51]])
  this.gnmSkin=add(body.skin,mats.skin);add(body.shirt,mats.shirt);if(body.arms)add(body.arms,mats.shirt)
  for(const h of body.hems)add(h,mats.trim)
  for(const h of body.joins||[])add(h,mats.shirt)
  add(body.pants,mats.pants)
  add(body.eyes,mats.eyes,true);add(body.lashes,mats.lash,true)
  const groups=new Map()
  for(const [g,name] of accessories(look,body)){const head=g.attributes.skinIndex.array[0]===7,k=name+'|'+head;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(g)}
  for(const [k,l] of groups){const [name,head]=k.split('|');add(merge(l),mats[name],head==='true')}
  const hair=buildHair(look)
  if(hair){
   add(hair.cap,mats.scalp,true);add(hair.strands,mats.hair,true)
   if(hair.roots.length){this.strands=new Strands(hair.roots,look.pelo==='cola'?.0062:.0085);own(new T.Mesh(this.strands.geo,mats.hair),true)}
  }
  const cloth=(c,mat)=>{own(new T.Mesh(c.geo,mat));this.cloths.push(c)}
  if(look.toalla==='si')cloth(new Cloth({cols:6,rows:9,h:.3,pin:u=>V(-.128-.018*sin(u*PI),1.02,-.02-u*.1),fold:.35}),mats.towel)
  if(look.pantalon==='pollera')cloth(new Cloth({cols:40,rows:9,h:.36,closed:true,flare:.1,pleat:.012,pin:u=>{const a=u*2*PI;return V(sin(a)*.172,1.03,.016+cos(a)*.138)}}),mats.pants)
  this.fresh=true
 }
 setHeadVisible(v){for(const m of this.headMeshes)m.visible=v;this.mats.uHide.value=v?0:1}
 update(p,dt,env={}){
  const M=this.bones.map(b=>b.matrixWorld),hm=V().addVectors(p.hip[0],p.hip[1]).multiplyScalar(.5),sm=V().addVectors(p.sho[0],p.sho[1]).multiplyScalar(.5)
  const upP=UP.clone().applyQuaternion(p.pelvis),upC=UP.clone().applyQuaternion(p.chest),len=hm.distanceTo(sm),rl=shoMid.y-hipMid.y
  const spine=(k,y,z,t)=>{ // curva de Hermite entre cadera y hombros
   const u=clamp((y-hipMid.y)/rl,-.1,1.1),u2=u*u,u3=u2*u
   const c=V().addScaledVector(hm,2*u3-3*u2+1).addScaledVector(upP,(u3-2*u2+u)*len).addScaledVector(sm,-2*u3+3*u2).addScaledVector(upC,(u3-u2)*len)
   qa.copy(p.pelvis).slerp(p.chest,t);M[k].compose(c,qa,vc.set(1,len/rl,1)).multiply(mb.makeTranslation(0,-y,-z))
  }
  spine(0,hipMid.y,hipMid.z,0);spine(1,1.0,0,.03);spine(2,1.09,.004,.28);spine(3,1.153,.008,.5);spine(4,1.218,.012,.72)
  shift(M[5].compose(sm,p.chest,vc.set(.96,len/rl*.5+.5,1)),shoMid);M[8].copy(M[5]);M[12].copy(M[5])
  shift(M[7].compose(p.head,p.headQ,one),HEAD)
  const nb=NECK.clone().applyMatrix4(M[5]),nt=V(0,1.655,.035).applyMatrix4(M[7]),nr=V().subVectors(nt,nb)
  qa.copy(p.chest).slerp(p.headQ,.5)
  qa.premultiply(qb.setFromUnitVectors(V(0,.1,.023).normalize().applyQuaternion(qa),nr.clone().normalize()))
  M[6].compose(nb.clone().lerp(nt,.5),qa,vc.set(1,nr.length()/.1026,1)).multiply(mb.makeTranslation(0,-1.605,-.0235))
  const fwd=V(0,0,1).applyQuaternion(p.pelvis)
  for(let s=0;s<2;s++){
   const a=s*4,hand=M[11+a],H=RH[s];let wri=p.wri[s],elb=p.elb[s]
   if(p.grip){
    const g=p.grip[s],w=V().subVectors(p.wri[s],g);w.addScaledVector(p.axis,-w.dot(p.axis)).normalize()
    basis(p.axis,w,ma);shift(hand.copy(ma).multiply(H.inv),H.c);place(hand,g)
    wri=J.wri[s].clone().applyMatrix4(hand)
    elb=solve(p.sho[s],wri,L.upper,L.fore,V().subVectors(p.elb[s],p.sho[s])).mid
   }
   // Normal del codo con memoria, para que no gire cuando el brazo queda recto.
   const n=V().subVectors(elb,p.sho[s]).cross(V().subVectors(wri,elb)),k=n.length();n.normalize()
   if(this.fresh||this.n[s].lengthSq()<.1)this.n[s].copy(k>.002?n:V(s?1:-1,0,0).applyQuaternion(p.chest))
   else if(k>.0015)this.n[s].lerp(n,clamp(k/.02,.05,1)).normalize()
   const side=this.n[s]
   segment(M[9+a],RA[s].up,p.sho[s],elb,side);segment(M[10+a],RA[s].fo,elb,wri,side)
   if(!p.grip){basis(V().subVectors(wri,elb),side,ma);shift(hand.copy(ma).multiply(RA[s].fo.inv),J.wri[s]);place(hand,wri)}
   const hs=RA[s].n.clone().transformDirection(hand);if(hs.dot(side)<-.6)hs.addScaledVector(side,.8)
   segment(M[22+s],RA[s].fo,elb,wri,hs)
   const kp=V().subVectors(p.knee[s],V().addVectors(p.hip[s],p.ankle[s]).multiplyScalar(.5)),f=V(0,0,1).applyQuaternion(p.foot[s]).lerp(fwd,.35).addScaledVector(kp,8)
   const dt1=V().subVectors(p.knee[s],p.hip[s]),dt2=V().subVectors(p.ankle[s],p.knee[s])
   // El hueso apunta hacia abajo: costado = adelante × dirección del hueso.
   segment(M[16+3*s],RL[s].th,p.hip[s],p.knee[s],V().crossVectors(f,dt1))
   segment(M[17+3*s],RL[s].sh,p.knee[s],p.ankle[s],V().crossVectors(f,dt2))
   M[18+3*s].compose(p.ankle[s],p.foot[s],one).multiply(mb.makeTranslation(-J.ankle[s].x,-.085,-J.ankle[s].z))
  }
  this.mats.uTw.value=clamp(V(1,0,0).applyQuaternion(p.pelvis).cross(V(1,0,0).applyQuaternion(p.chest)).dot(UP)*1.1,-1,1)
  this.time+=dt;this.blink-=dt;if(this.blink<-.16)this.blink=1.6+Math.random()*3.5
  this.mats.uBlink.value=this.blink<0?sin(clamp(-this.blink/.16,0,1)*PI):0
  this.smile+=((p.smile||0)-this.smile)*(1-exp(-dt*6));this.mats.uSmile.value=this.smile
  this.gnmSkin.morphTargetInfluences[0]=this.smile
  this.gnmSkin.morphTargetInfluences[1]=.53*(1-this.smile)
  const wind=env.wind||V(),caps=[[p.hip[0],p.knee[0],.087],[p.hip[1],p.knee[1],.087],[hm,sm,.13]]
  // Retardo de la tela respecto del torso, con resorte amortiguado.
  // La solución analítica se mantiene estable al cambiar el paso de cámara.
  const twist=this.mats.uTw.value
  if(this.fresh||dt>.1){this.fold=twist;this.foldSpeed=0}
  const gap=this.fold-twist,drive=this.foldSpeed+14*gap,decay=exp(-14*dt)
  this.fold=twist+(gap+drive*dt)*decay
  this.foldSpeed=(this.foldSpeed-14*drive*dt)*decay
  const gust=clamp(wind.dot(fwd)*.09,-.66,.66)*sin(this.time*5.7)
  this.mats.uDrape.value.set(clamp(this.fold-twist,-1,1),gust)
  for(const c of this.cloths)c.update(dt,M[0],wind,caps,this.time,this.fresh)
  this.strands?.update(dt,M[7],wind,[[p.head,p.head,.098],[nb,sm,.075],[hm,sm,.128]],this.time,this.fresh)
  this.fresh=false;this.pose=p
 }
 dispose(){this.clear();this.skeleton.dispose()}
}
