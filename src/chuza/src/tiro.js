// Pose del brazo a lo largo del tiro. p: 0 bola al pecho · .2 adelante · .4 abajo · .6 atrás · .93 suelta · 1.35 seguimiento
import * as T from 'three';
import {giroInicial} from './fisica.js'
const V=(x,y,z)=>new T.Vector3(x,y,z),sm=(a,b,t)=>{t=Math.min(1,Math.max(0,(t-a)/(b-a)));return t*t*(3-2*t)};
const pch=(X,Y)=>{const n=X.length,h=[],d=[],m=[];for(let i=0;i<n-1;i++){h[i]=X[i+1]-X[i];d[i]=(Y[i+1]-Y[i])/h[i]}m[0]=d[0];m[n-1]=d[n-2];for(let i=1;i<n-1;i++)m[i]=d[i-1]*d[i]<=0?0:2*d[i-1]*d[i]/(d[i-1]+d[i]);return x=>{if(x<=X[0])return Y[0];if(x>=X[n-1])return Y[n-1];let i=0;while(x>X[i+1])i++;const t=(x-X[i])/h[i],a=t*t,b=a*t;return (2*b-3*a+1)*Y[i]+(b-2*a+t)*h[i]*m[i]+(-2*b+3*a)*Y[i+1]+(b-a)*h[i]*m[i+1]}};
const TH=pch([.12,.22,.4,.6,.8,.93,1.1,1.4],[34,50,0,-64,-6,15,74,108]),PASO=pch([0,.12,.24,.42,.62,.82,.96,1.2],[0,.03,.13,.36,.66,.88,.98,1]);
export const Y0=-3.7,Y1=-.40;
export function ojo(p,alto=1.66,estable=false){
  const w=PASO(p),bajar=sm(.37,.94,p),subir=sm(1.04,1.59,p)
  const y=estable?Y0+(Y1-Y0)*sm(0,.95,p):Y0+(Y1-Y0)*w
  const bob=estable?0:Math.abs(Math.sin(w*Math.PI*4))*.015*(1-sm(.87,1,p))
  const pasoFinal=sm(.88,1.08,p)*(1-subir)
  return V(0,y+.257*pasoFinal,alto-.74*bajar+.54*subir-bob)
}
export function mirada(p,e){
  const baja=sm(.06,.38,p),final=sm(.60,.91,p),sube=sm(.98,1.43,p)
  const inclinacion=.136+.144*baja+.307*final-.487*sube
  const o=V(.065*baja,e.y+3.8,e.z-3.8*Math.tan(inclinacion))
  return {o,lente:24-5*baja-3.85*final+6.85*sube}
}

// Curva con posiciones y velocidades impuestas en los dos extremos.
// La velocidad tangente de la bola coincide con la de la primera fase libre.
const arco=(a,b,va,vb,u,d)=>a+(b-a)*u*u*(3-2*u)+d*u*(1-u)*((1-u)*va-u*vb)
export function salidaMano(tiro,tiempo,mano=1){
  const a=tiro.ang*Math.PI/180,v=tiro.v,vx=mano*v*Math.sin(a),vy=v*Math.cos(a)
  const t=Math.max(0,tiempo),r=.60
  const giro=Math.min(2.32,v*t/r/(1+2.16*t))
  const avance=r*Math.sin(giro)-.15*sm(.055,.251,t)
  return V(vx*avance/v-.092*sm(.08,.38,t),
    .05+vy*avance/v,tiro.z+tiro.vz*t*Math.exp(-14*t)+r*(1-Math.cos(giro)))
}
export function brazo(M,p,e,{chico=false,t=0,tiro=null,destino=.235,mano=1,carga=6.8,estable=false}={}){
  const R=M.R,agarre=chico?'chica':'bola',Cw=R.Cw[agarre]
  const peso=carga/6.8,resp=Math.sin(t*1.5)*.0034
  const balanceo=sm(.103,.305,p),bajar=sm(.36,.93,p),recuperar=sm(.97,1.41,p)
  const empuje=sm(.025,.173,p)
  const centro=V(chico?.157:.143,e.y+.558+.058*empuje,e.z-.135-.036*peso+resp+.022*empuje)
  const hombro=V(.19+.056*bajar,e.y-.03+.16*bajar-.177*sm(.76,.91,p),e.z-.261-.132*bajar)
  const inicial=chico?R.orientar(V(-.16,.86,.61),V(-.79,.42,.19))
                      :R.orientar(V(-.23,.88,.25),V(-.86,.77,.27))
  // Hacer descansar la carga sobre la base de la palma, sin mover las
  // perforaciones con respecto a las falanges.
  if(!chico)inicial.premultiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),.51+.09*peso))
  // Al cargar el peso el codo cede y la muñeca queda detrás de la bola.
  const ang=TH(p)*Math.PI/180,dir=V(.014,Math.sin(ang),-Math.cos(ang)).normalize()
  const reloj=tiro?(p-.93)*(p<.93?tiro.tiempo/.33:.8):-1
  const rodar=(tiro?.eje??0)*mano*Math.PI/180
  const postura=(fase,tau)=>{
    const giro=rodar*(.18*sm(.62,.79,fase)+.65*sm(-.145,.036,tau))
    const flexion=TH(fase)*Math.PI/180-.095*peso*sm(.22,.44,fase)+.20*sm(-.096,.065,tau)
    const dedos=V(.014,Math.sin(flexion),-Math.cos(flexion)).normalize()
    const palma=V(-.19,Math.cos(flexion),Math.sin(flexion))
    palma.applyAxisAngle(dedos,-giro-.24*recuperar)
    return R.orientar(dedos,palma)
  }
  const G=inicial.slerp(postura(p,reloj),balanceo)
  // Los dedos terminan de imprimir las rpm. Igualar la velocidad angular
  // en la separación, incluso si el eje va invertido o la mano está reflejada.
  if(tiro&&reloj>-.025&&reloj<.14){
    const {wx,wy,wz}=giroInicial(tiro)
    const eje=V(wx,mano*wy,mano*wz),omega=eje.length()
    const d=Math.min(.025,.66/Math.max(1,omega))
    const u=Math.max(0,Math.min(1,1+reloj/d))
    const peso=sm(0,1,u)*(1-sm(0,.06,reloj))
    G.slerp(postura(.93,0),peso)
    const angulo=omega*(d*.5*u*u+Math.max(0,reloj)*Math.exp(-reloj/.008))
    G.premultiply(new T.Quaternion().setFromAxisAngle(eje.normalize(),angulo*(1-sm(.014,.14,reloj))))
  }
  const C=hombro.clone().addScaledVector(dir,R.largo*.967).add(Cw.clone().applyQuaternion(G))
  C.x+=.031*sm(.29,.58,p)
  C.lerp(centro,1-balanceo)
  if(p>=.6){
    const base=ojo(.6,1.66,estable),q=sm(.36,.93,.6)
    const f=V(.014,Math.sin(TH(.6)*Math.PI/180),-Math.cos(TH(.6)*Math.PI/180)).normalize()
    const j=TH(.6)*Math.PI/180-.095*peso
    const g=R.orientar(V(.014,Math.sin(j),-Math.cos(j)),V(-.19,Math.cos(j),Math.sin(j)))
    const inicio=V(.221+.056*q,base.y-.03+.16*q,base.z-.261-.132*q)
      .addScaledVector(f,R.largo*.967).add(Cw.clone().applyQuaternion(g))
    const tr=tiro||{v:7.7,ang:0,vz:0,z:chico?.115:.178,tiempo:.337}
    if(p<=.93){
      const u=(p-.6)/.33,a=tr.ang*Math.PI/180,d=tr.tiempo
      C.set(arco(inicio.x,destino,0,mano*tr.v*Math.sin(a),u,d),
        arco(inicio.y,.05,2.9,tr.v*Math.cos(a),u,d),
        arco(inicio.z,tr.z,-1.04,tr.vz,u,d))
    }else{
      C.copy(salidaMano(tr,reloj,mano));C.x+=destino
    }
  }
  const w=C.clone().sub(Cw.clone().applyQuaternion(G))
  // Al terminar, el codo vuelve a flexionarse. La mano deja de seguir
  // el centro libre y la escápula recupera su posición junto al torso.
  if(reloj>0){
    const alcance=R.largo*(.997-.23*sm(.11,.39,reloj))
    const a=w.clone().sub(hombro)
    if(a.length()>alcance)w.lerp(hombro.clone().add(a.setLength(alcance)),sm(0,.08,reloj))
  }
  // Pulgar primero. Medio y anular transmiten el último par y se extienden
  // juntos. En la bola chica se abre la palma completa.
  const abrir=chico?sm(-.012,.062,reloj):sm(.021,.104,reloj)
  const pulgar=chico?0:sm(-.062,-.014,reloj)
  const puntas=chico?0:sm(-.019,.004,reloj)
  R.poner(w,G,V(.79,-.48,-1).lerp(V(.65,-1,-.26),balanceo),hombro,
    {[agarre]:1,extraer:1,abierta:abrir,suelta:.83*sm(.029,.168,reloj)},.984,pulgar,puntas)
  const I=M.L,sal=sm(.145,.33,p)
  I.malla.visible=!chico&&sal<1
  if(I.malla.visible){
    const Gi=I.orientar(V(.16,.82,.54),V(.95,.09,.37))
    const wi=C.clone().sub(I.Cw.bola.clone().applyQuaternion(Gi))
    const hi=V(-.19,e.y-.03,e.z-.267)
    const li=V(-.68,e.y+.11,e.z-.60)
    I.poner(wi.lerp(li,sal),Gi.slerp(I.orientar(V(-.6,.3,-.7),V(.3,.2,-.8)),sal),
      V(-1,-.6,-1),hi,{apoyo:1,suelta:sal})
  }
  return {C,G,w}}
