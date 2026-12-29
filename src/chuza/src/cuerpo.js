// Esqueletos: brazo del jugador con cinemática inversa y personas con clips.
import {salidaMano} from './tiro.js';
import * as T from 'three';import {ver,geoQ} from './recursos.js';import {mBrazo,mGente,mPelo} from './pintura.js';
const V=(a)=>new T.Vector3(...a),q1=new T.Quaternion,q2=new T.Quaternion,v1=new T.Vector3,v2=new T.Vector3,v3=new T.Vector3;
function malla(buf,m,material){const g=geoQ(buf,m);g.setAttribute('nq',new T.BufferAttribute(ver(buf,m.nor),4,true));g.setAttribute('aux',new T.BufferAttribute(ver(buf,m.aux),4,true));g.setAttribute('skinIndex',new T.BufferAttribute(ver(buf,m.ji),4));g.setAttribute('skinWeight',new T.BufferAttribute(ver(buf,m.jw),4,true));
  const bones=m.bones.map(()=>{const b=new T.Bone;b.matrixAutoUpdate=false;b.matrixWorldAutoUpdate=false;return b}),inv=m.head.map(h=>new T.Matrix4().makeTranslation(-h[0],-h[1],-h[2]));const s=new T.SkinnedMesh(g,material);s.frustumCulled=false;s.bind(new T.Skeleton(bones,inv),new T.Matrix4);s.bindMode='detached';return s}
export class Hueso{ // cinemática directa: posición y giro global por hueso
  constructor(m){this.m=m;this.ix=Object.fromEntries(m.bones.map((b,i)=>[b,i]));this.h=m.head.map(V);this.t=m.tail.map(V);this.par=m.par.map(p=>p===''?-1:this.ix[p]);this.r=m.bones.map(()=>new T.Quaternion);this.g=m.bones.map(()=>new T.Quaternion);this.p=m.bones.map(()=>new T.Vector3);this.raiz=new T.Vector3}
  resolver(){for(let i=0;i<this.r.length;i++){const a=this.par[i];if(a<0){this.g[i].copy(this.r[i]);this.p[i].copy(this.h[i]).add(this.raiz)}else{this.g[i].multiplyQuaternions(this.g[a],this.r[i]);this.p[i].subVectors(this.h[i],this.h[a]).applyQuaternion(this.g[a]).add(this.p[a])}}}
  global(n,G){const i=this.ix[n],a=this.par[i];if(a<0)this.r[i].copy(G);else this.r[i].copy(this.g[a]).invert().multiply(G);this.resolver()}
  apuntar(n,d,hijo){const i=this.ix[n],a=this.par[i];v1.subVectors(this.h[this.ix[hijo]],this.h[i]);const pg=a<0?q1.identity():q1.copy(this.g[a]);v1.applyQuaternion(pg).normalize();v2.copy(d).normalize();q2.setFromUnitVectors(v1,v2).multiply(pg);this.global(n,q2.clone())}
  // Dos eslabones de longitud fija. Se conserva la torsión de la pose
  // capturada y la orientación final del pie o de la mano.
  cadena(a,b,c,fin,polo){
    const i=this.ix[a],j=this.ix[b],k=this.ix[c]
    const A=this.p[i],B=this.p[j],C=this.p[k],G=this.g[k].clone()
    const r=A.distanceTo(B),s=B.distanceTo(C),u=fin.clone().sub(A)
    const l=T.MathUtils.clamp(u.length(),Math.abs(r-s)+.0001,r+s-.0001)
    u.normalize()
    const h=(r*r+l*l-s*s)/(2*l)
    polo.addScaledVector(u,-polo.dot(u)).normalize()
    const medio=u.clone().multiplyScalar(h).addScaledVector(polo,Math.sqrt(Math.max(0,r*r-h*h)))
    const apuntar=(n,desde,hasta)=>this.global(n,new T.Quaternion()
      .setFromUnitVectors(desde.normalize(),hasta.normalize()).multiply(this.g[this.ix[n]]))
    apuntar(a,B.clone().sub(A),medio.clone())
    apuntar(b,C.clone().sub(B),u.multiplyScalar(l).sub(medio))
    this.global(c,G)
  }
  aplicar(sk){const M=sk.skeleton.bones;for(let i=0;i<M.length;i++)M[i].matrixWorld.makeRotationFromQuaternion(this.g[i]).setPosition(this.p[i])}}
export class Brazo{
  constructor(buf,D,lado){const L=lado,s=L==='R'?'Right':'Left';this.s=s;this.lado=L;this.m=D['brazo'+L];this.H=new Hueso(this.m);this.mat=mBrazo();this.malla=malla(buf,this.m,this.mat);
    // Hornear una máscara por falange en el cuarto canal libre del brazo.
    // El conjunto del público usa ese canal para su ropa. No tocarlo.
    const geo=this.malla.geometry,atrib=geo.attributes.aux.clone(),p=geo.attributes.position
    const flex=new Float32Array(p.count)
    const joints=this.m.bones.flatMap((b,i)=>/Hand(Thumb|Index|Middle|Ring|Pinky)[123]$/.test(b)?[{pivot:this.H.h[i],axis:this.H.t[i].clone().sub(this.H.h[i]).normalize()}]:[])
    for(let i=0;i<p.count;i++)if(atrib.getX(i)===0){
      v1.fromBufferAttribute(p,i)
      let d=1
      for(const {pivot,axis} of joints){
        const sq=v1.distanceToSquared(pivot)
        if(sq<d){d=sq;flex[i]=v2.copy(v1).sub(pivot).dot(axis)}
      }
      atrib.setW(i,Math.exp(-d*3900))
    }
    geo.setAttribute('aux',atrib)
    geo.setAttribute('flexAxis',new T.BufferAttribute(flex,1))
    const h=k=>this.H.h[this.H.ix[s+k]];this.palma=V(D.agarre['palma'+L]);const f=h('HandMiddle1').clone().sub(h('Hand')).normalize(),n=this.palma.clone();f.addScaledVector(n,-f.dot(n)).normalize();this.B=new T.Matrix4().makeBasis(f,n,f.clone().cross(n));this.Bi=this.B.clone().transpose();
    this.largo=h('ForeArm').distanceTo(h('Arm'))+h('Hand').distanceTo(h('ForeArm'));this.l1=h('ForeArm').distanceTo(h('Arm'));this.l2=h('Hand').distanceTo(h('ForeArm'));this.dedos={};
    for(const k in D.dedos){this.dedos[k]=Object.entries(D.dedos[k]).filter(e=>e[0].startsWith(s)).map(([b,q])=>[this.H.ix[b],new T.Quaternion(...q)])}
    this.Cw={bola:V(D.agarre[L==='R'?'R':'L']),chica:V(D.agarre.D)}
    if(L==='R')this.extraer(D.bola.holes)
  }
  // Resolver una sola vez sobre el esqueleto en reposo. Las perforaciones
  // exportadas desde Blender viven en las mismas coordenadas que los dedos.
  extraer(agujeros){
    const H=this.H
    for(const [i,q] of this.dedos.bola)H.r[i].copy(q)
    H.resolver()
    const pose=[]
    for(const [k,dedo] of ['Middle','Ring','Thumb'].entries()){
      const fin=H.ix['RightHand'+dedo+'3'],eje=agujeros[k]
      const salir=V(eje.slice(0,3)).sub(V(eje.slice(3,6))).normalize()
      const punta=()=>H.t[fin].clone().sub(H.h[fin]).applyQuaternion(H.g[fin]).add(H.p[fin])
      const objetivo=punta().addScaledVector(salir,dedo==='Thumb'?.036:.027)
      const indices=[3,2,1].map(n=>H.ix['RightHand'+dedo+n])
      for(let j=0;j<12;j++)for(const i of indices){
        const a=punta().sub(H.p[i]).normalize()
        const b=objetivo.clone().sub(H.p[i]).normalize()
        const delta=new T.Quaternion().setFromUnitVectors(a,b)
        const angulo=2*Math.acos(Math.min(1,delta.w))
        const paso=new T.Quaternion().slerp(delta,Math.min(1,.12/Math.max(.0001,angulo)))
        H.global(H.m.bones[i],paso.multiply(H.g[i]))
      }
      for(const i of indices)pose.push([i,H.r[i].clone()])
    }
    this.dedos.extraer=pose
  }
  orientar(f,n,out=new T.Quaternion){const a=v1.copy(f).normalize().clone(),b=new T.Vector3().copy(n);b.addScaledVector(a,-b.dot(a)).normalize();const M=new T.Matrix4().makeBasis(a,b,a.clone().cross(b)).multiply(this.Bi);return out.setFromRotationMatrix(M)}
  poner(muñeca,G,polo,hombro,mezcla,alcance=.955,pulgar=0,puntas=0){const H=this.H,s=this.s,A=H.ix[s+'Arm'],F=H.ix[s+'ForeArm'],W=H.ix[s+'Hand'];for(const r of H.r)r.identity();
    H.raiz.copy(hombro).sub(H.h[A]);const d=muñeca.clone().sub(hombro),L=d.length(),mx=this.largo*alcance;if(L>mx)H.raiz.addScaledVector(d.normalize(),L-mx);H.resolver();
    const P=H.p[A].clone(),t=muñeca.clone().sub(P),l=Math.min(t.length(),this.largo*.9995);const u=t.normalize(),c=(this.l1**2+l*l-this.l2**2)/(2*this.l1*l),p=polo.clone();p.addScaledVector(u,-p.dot(u)).normalize();const k=P.clone().addScaledVector(u,this.l1*c).addScaledVector(p,this.l1*Math.sqrt(Math.max(0,1-c*c)));
    H.apuntar(s+'Arm',k.clone().sub(P),s+'ForeArm');H.apuntar(s+'ForeArm',muñeca.clone().sub(k),s+'Hand');
    // la torsión se reparte en el antebrazo
    const ax=H.p[W].clone().sub(H.p[F]).normalize(),rel=G.clone().multiply(H.g[F].clone().invert());if(rel.w<0)rel.set(-rel.x,-rel.y,-rel.z,-rel.w);const tw=2*Math.atan2(rel.x*ax.x+rel.y*ax.y+rel.z*ax.z,rel.w);H.global(s+'ForeArm',new T.Quaternion().setFromAxisAngle(ax,tw*.62).multiply(H.g[F]));H.global(s+'Hand',G);
    let first=true
    for(const k in mezcla){
      for(const [i,q] of this.dedos[k]||[]){
        const w=k==='extraer'?(H.m.bones[i].includes('Thumb')?pulgar:puntas):mezcla[k]
        if(w>0){
          if(first)H.r[i].copy(q)
          else H.r[i].slerp(q,w)
        }
      }
      first=false
    }
    H.resolver();H.aplicar(this.malla)}}
export class Persona{
  constructor(buf,D,id,ropa={}){const m=this.m=D[id];this.id=id;this.mano=m.mano==='Left'?-1:1;this.H=new Hueso(m);this.mat=mGente();const U=this.mat.uniforms;for(const k in ropa)if(U[k])U[k].value.set(...ropa[k]);this.malla=malla(buf,m,this.mat);this.grupo=new T.Group;this.grupo.add(this.malla);this.clips={};for(const c in m.clips){const q=ver(buf,m.clips[c].q),r=ver(buf,m.clips[c].r);this.clips[c]={n:m.clips[c].n,q,r}}
    this.Cw=V(m.Cw);this.w=this.H.ix[(this.mano<0?'Left':'Right')+'Hand'];this.pelo=[];const g=this.malla.geometry,ax=ver(buf,m.aux),id2=ver(buf,m.idx),I=[];for(let i=0;i<id2.length;i+=3)if(ax[id2[i]*4]===5)I.push(id2[i],id2[i+1],id2[i+2]);const pg=g.clone();pg.setIndex(I);const N=11;for(let k=0;k<N;k++){const mt=mPelo();mt.uniforms.uCapa.value=k/(N-1);mt.uniforms.uLargo.value=ropa.largo||.03;mt.uniforms.uPelo.value.set(...(ropa.uPelo||[.02,.011,.006]));const s=new T.SkinnedMesh(pg,mt);s.frustumCulled=false;s.bind(this.malla.skeleton,new T.Matrix4);s.bindMode='detached';this.pelo.push(s);this.grupo.add(s)}
    this.mats=[this.mat,...this.pelo.map(p=>p.material)];this.qa=new T.Quaternion;this.previo=null}
  muestra(c,t,out){const C=this.clips[c],f=Math.max(0,Math.min(C.n-1.001,t*24)),i=f|0,u=f-i,nb=this.H.r.length;for(let b=0;b<nb;b++){const o=(i*nb+b)*4,p=o+nb*4;const r=out.r[b];r.set(C.q[o],C.q[o+1],C.q[o+2],C.q[o+3]);this.qa.set(C.q[p],C.q[p+1],C.q[p+2],C.q[p+3]);r.x+=(this.qa.x-r.x)*u;r.y+=(this.qa.y-r.y)*u;r.z+=(this.qa.z-r.z)*u;r.w+=(this.qa.w-r.w)*u;r.normalize()}out.raiz.set(0,1,2).fromArray(C.r,i*3);v3.fromArray(C.r,(i+1)*3);out.raiz.lerp(v3,u)}
  poner(clip,t,mezcla){const H=this.H,C=this.clips[clip],D=C.n/24,reloj=t;if(clip==='espera'||clip==='cruzado')t%=(D-.05);this.muestra(clip,t,H);
    if(mezcla&&mezcla.w>0){const A={r:H.r.map(q=>q.clone()),raiz:H.raiz.clone()};this.muestra(mezcla.clip,mezcla.t,H);for(let i=0;i<H.r.length;i++)H.r[i].slerp(A.r[i],1-mezcla.w);const z=H.raiz.clone();H.raiz.lerp(A.raiz,1-mezcla.w)}
    if(this.id==='zurda')this.gesto(clip,reloj,mezcla?.preparar,mezcla?.variante||0,mezcla?.seguir)
    H.resolver()
    if(clip==='tiro'&&mezcla?.tiro)this.entregar(t-2,mezcla.tiro)
    H.aplicar(this.malla)}
  // Acercar la cadera y flexionar el torso para entregar la bola a la altura
  // simulada. Mantener el pie de apoyo en el lugar que indica el clip.
  entregar(t,tr){
    const k=T.MathUtils.smoothstep(t,-.235,-.072)*(1-T.MathUtils.smoothstep(t,.042,.31))
    if(!k)return
    const H=this.H,s=this.mano<0?'Left':'Right',ix=H.ix
    const brazo=s+'Arm',ante=s+'ForeArm',mano=s+'Hand'
    const hombro=H.p[ix[brazo]],w=H.p[this.w],giro=H.g[this.w].clone()
    const largo=hombro.distanceTo(H.p[ix[ante]])+w.distanceTo(H.p[ix[ante]])
    const pie=(this.mano<0?'Right':'Left'),apoyo=H.p[ix[pie+'Foot']].clone()
    const atras=H.p[ix[s+'Foot']].clone(),rodilla=H.p[ix[s+'Leg']].clone()
    const cadera=H.p[ix[s+'UpLeg']],longitud=cadera.distanceTo(rodilla)+rodilla.distanceTo(atras)
    const eje=atras.clone().sub(cadera).normalize(),polo=rodilla.sub(cadera)
    polo.addScaledVector(eje,-polo.dot(eje)).normalize()
    const cabeza=H.g[ix.Head].clone()
    const c0=w.clone().add(this.Cw.clone().applyQuaternion(giro))
    const espejo=this.grupo.matrix.determinant()<0?-1:1
    const a=tr.ang*Math.PI/180
    const centro=t>0?salidaMano(tr,t):new T.Vector3(
      Math.sin(a)*tr.v*t,.05+Math.cos(a)*tr.v*t+6*t*t,tr.z+tr.vz*t+12*t*t)
    centro.x+=tr.x
    centro.applyMatrix4(this.grupo.matrix.clone().invert())
    const rot=new T.Quaternion().setFromEuler(new T.Euler(-.53*k,.19*k*this.mano,0))
    // La altura de la cadera sigue la longitud del brazo del personaje.
    // Preparar la flexión antes del fondo del péndulo y sostenerla al salir.
    const caida=Math.max(0,hombro.z-largo-tr.z-.21)
    H.raiz.z-=caida*k
    H.raiz.y+=.138*k
    H.global('Spine',rot.multiply(H.g[ix.Spine]))
    H.global('Head',cabeza)
    const palma=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),
      -.24*espejo*tr.eje*Math.PI/180*k).multiply(giro)
    const meta=c0.lerp(centro,k).sub(this.Cw.clone().applyQuaternion(palma))
    const delta=meta.clone().sub(hombro)
    // Al soltar se deja de arrastrar el tronco con el movimiento de la mano.
    const ajuste=Math.max(0,delta.length()-.97*largo)
    H.raiz.addScaledVector(delta.normalize(),ajuste*k*(1-T.MathUtils.smoothstep(t,.006,.065)))
    H.resolver()
    H.cadena(pie+'UpLeg',pie+'Leg',pie+'Foot',apoyo,new T.Vector3(-.13*this.mano,1,.25))
    // Al bajar la cadera el pie de atrás se desliza hacia el apoyo.
    // Limitar el alcance en planta para que la zapatilla conserve su altura.
    const dx=atras.x-cadera.x,dz=atras.z-cadera.z
    const alcance=Math.sqrt(Math.max(0,(longitud-.0005)**2-dz*dz-dx*dx))
    atras.y=Math.max(atras.y,cadera.y-alcance)
    H.cadena(s+'UpLeg',s+'Leg',s+'Foot',atras,polo)
    H.cadena(brazo,ante,mano,meta,new T.Vector3(.38*this.mano,-1,-.26))
    H.global(mano,palma)
  }
  gesto(clip,t,fase,variante,seguir){
    // El pulso sigue al torso y a la mano que sostiene la bola. La espera
    // termina en la pose exacta del primer fotograma del lanzamiento.
    const H=this.H,u=this.mat.uniforms.uRostro.value
    const espera=clip==='espera',previa=fase!==undefined
    const k=previa?1-T.MathUtils.smoothstep(fase,.52,1):espera?1:0
    const s=previa?fase:((t%4.62)+4.62)%4.62
    const respiracion=Math.sin(s*(previa?4.85:2.72)+variante)
    const mirada=Math.sin(2.72*s+.2+.73*variante)
    const parpadeo=1-T.MathUtils.smoothstep(Math.abs(s-(previa?.26:1.54)),.008,.085)
    u.set((espera?.0028:.0013)*k*mirada,-.001*k,k*parpadeo,espera?.52+.32*mirada:0)
    if(seguir!==undefined&&clip==='tiro'&&t>2){
      // The arm settles once the ball is clear. Use the same timestamp and
      // ball position in the replay, including when the user rewinds.
      const ease=T.MathUtils.smoothstep(t,2.48,3.72)
      const side=T.MathUtils.clamp(seguir,-.6,.6)
      const breath=Math.sin(3.61*(t-2))
      const turn=(name,x,y,z)=>{
        const rot=this.qa.setFromEuler(new T.Euler(x*ease,y*ease,z*ease))
        H.r[H.ix[name]].multiply(rot)
      }
      turn('Head',.026*breath,.21*side,.046*side)
      turn('Spine',.06+.013*breath,-.035*side,.036*side)
      turn('Spine2',.032,.044*side,.014*breath)
      turn('LeftShoulder',-.074,.02*side,.068)
      turn('RightShoulder',.045,.054*side,-.078)
      turn('LeftForeArm',-.095,.023*breath,.021)
      u.set(.004*ease*side,-.001*ease,ease*(1-T.MathUtils.smoothstep(Math.abs(t-3.86),.013,.092)),0)
    }
    if(!k)return
    const girar=(nombre,x,y,z)=>{
      const r=this.qa.setFromEuler(new T.Euler(x*k,y*k,z*k))
      H.r[H.ix[nombre]].multiply(r)
    }
    girar('Spine',.019*respiracion,.026*mirada,espera?-.105:.032*respiracion)
    girar('Spine2',.025*respiracion,0,.028*mirada)
    girar('Head',-.034+.035*respiracion,.045*mirada,espera?-.43+.115*mirada:.095*mirada)
    girar('LeftShoulder',.027*respiracion,0,.024*mirada)
    girar('RightShoulder',.015*respiracion,0,-.02*mirada)
  }
  bola(pos,quat){pos.copy(this.Cw).applyQuaternion(this.H.g[this.w]).add(this.H.p[this.w]).applyMatrix4(this.grupo.matrix);quat.copy(this.grupo.quaternion).multiply(this.H.g[this.w])}
  pies(){return ['LeftFoot','RightFoot'].map(b=>this.H.p[this.H.ix[b]].clone().applyMatrix4(this.grupo.matrix))}}
