// moto articulada y piloto con esqueleto propio (cinematica inversa sobre cinco apoyos)
import * as T from 'three'
import {instalarMandos} from './mandos.js'
export {discoRueda} from './mandos.js'
import {brumar} from './luz.js'
import {clamp,mix,sstep,perlin} from './mate.js'
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const a=V(),b=V(),c=V(),d=V(),M=new T.Matrix4()
// base ortonormal: x sigue la direccion, y se acerca a "arriba"
function base(x,y,o=new T.Matrix4(),p){const X=x.clone().normalize(),Y=y.clone().addScaledVector(X,-y.dot(X)).normalize(),Z=X.clone().cross(Y);o.makeBasis(X,Y,Z);if(p)o.setPosition(p);return o}
export function ik(A,C,l1,l2,polo,E){d.subVectors(C,A);let L=d.length();const m=(l1+l2)*.996;if(L>m){C.copy(A).addScaledVector(d,m/L);L=m}d.normalize();const x=(l1*l1-l2*l2+L*L)/(2*L),h=Math.sqrt(Math.max(0,l1*l1-x*x));c.copy(polo).addScaledVector(d,-polo.dot(d)).normalize();return E.copy(A).addScaledVector(d,x).addScaledVector(c,h)}
export function materialMoto(tx,pal){const m=new T.MeshStandardMaterial({map:tx,roughness:1,metalness:1,side:T.DoubleSide});m.userData.u={uPal:{value:pal.map(x=>new T.Color(x))},uSu:{value:0},uPov:{value:0},tDe:{value:null}}
  return brumar(m,{clave:'moto',previo:s=>{s.vertexShader='attribute vec4 aC,aM;varying float vManga;varying vec4 vC;varying vec3 vMm;varying vec3 vPl;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvC=aC;vMm=aM.rgb;vPl=position;vManga=0.;\n#ifdef USE_SKINNING\n vManga=step(2.5,skinIndex.x)*(1.-step(6.5,skinIndex.x));\n#endif\n')
    s.fragmentShader='varying float vManga;varying vec4 vC;varying vec3 vMm;varying vec3 vPl;uniform vec3 uPal[4];uniform float uSu,uPov;uniform sampler2D tDe;float gTi=0.;\n'+s.fragmentShader.replace('#include <color_fragment>',`if(uPov>.5&&vMapUv.y>.612&&vMapUv.y<.856)discard;float k=floor(vC.a*255./60.+.5);vec3 bc=k<.5?pow(vC.rgb,vec3(2.2)):k<1.5?uPal[0]:k<2.5?uPal[1]:k<3.5?uPal[2]:uPal[3];diffuseColor.rgb*=bc;
      float t1=texture2D(tDe,vPl.xy*2.3+vPl.z*.7).r,t2=texture2D(tDe,vPl.xz*7.+vPl.y).r;gTi=clamp((smoothstep(.62-uSu*.42,.92-uSu*.3,t1*.6+t2*.55+(1.-vMm.r)*.28))*uSu*1.25,0.,.94);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.135,.072),gTi);
      // Trama de la manga y rayado del aluminio en el espacio de reposo.
      float weaveLod=1.-smoothstep(.00038,.0022,length(fwidth(vPl)));
      float textile=(1.-smoothstep(.06,.51,vMm.b))*(1.-gTi);
      vec2 loom=vPl.xy+vPl.z*vec2(.73,-.56);
      vec3 brazo=vec3(vPl.xy,abs(vPl.z))-vec3(.031,1.447,.473);
      float largo=dot(brazo,vec3(.638,-.522,-.566));
      float pliegue=sin(133.*largo+2.4*sin(55.*brazo.z+19.*brazo.x)+sin(111.*brazo.y));
      float cercaTela=1.-smoothstep(.0016,.007,length(fwidth(vPl)));
      float zona=vManga*cercaTela*smoothstep(-.018,.054,largo);
      float canal=1.-smoothstep(.001,.004,abs(dot(brazo,vec3(0.,.735,-.679))-.021));
      float vaina=1.-smoothstep(.003,.008,abs(largo-.231));
      float corte=1.-smoothstep(.015,.019,abs(largo-.203));
      float puntada=canal*smoothstep(.3,.61,fract(147.*largo));
      diffuseColor.rgb=mix(diffuseColor.rgb,uPal[1]*.47,zona*corte*.86);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.81,.807,.757),zona*max(vaina,puntada*.72)*.89);
      diffuseColor.rgb*=1.+zona*(.14*pliegue-.17*canal-.175*pliegue*pliegue);
      
      // El polvo se junta en los pliegues y en el lado protegido del
      // manillar. Los golpes descubren aluminio en los bordes pulidos.
      vec2 huella=mat2(.83,.558,-.558,.83)*loom;
      float grit=texture2D(tDe,huella*vec2(4.2,7.9)).r;
      float trail=texture2D(tDe,huella*vec2(1.17,27.3)+t2*.057).r;
      float dust=clamp(.22+.61*uSu+.21*(1.-vMm.r),.0,.82)*cercaTela;
      float speck=dust*smoothstep(.47,.72,grit+.11*t1);
      float lip=smoothstep(.35,.82,vMm.b)*smoothstep(.56,.8,trail)*cercaTela;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.164,.087),speck*(.64-.28*pliegue));
      diffuseColor.rgb+=lip*vec3(.145,.127,.098);
      diffuseColor.rgb*=1.-.27*zona*(1.-smoothstep(.02,.09,abs(largo-.17)));
      vec2 fiber=sin(loom*vec2(1750.,1420.));
      float seam=sin(477.*(vPl.x+.36*vPl.z)+2.*sin(278.*vPl.y));
      diffuseColor.rgb*=1.+weaveLod*mix(.065*seam,.18*fiber.x*fiber.y+.078*seam,textile);
      `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      vec3 dTela=normalize(normal+vec3(.0001))*0.;
      vec3 rxTela=dFdx(-vViewPosition),ryTela=dFdy(-vViewPosition);
      vec3 tgX=cross(ryTela,normal),tgY=cross(normal,rxTela);
      float aTela=dot(rxTela,tgX);
      float altura=.00061*speck-.00017*lip+zona*(.0026*pliegue+.0008*canal-.0005*puntada)+.00011*weaveLod*textile*seam;
      dTela=dFdx(altura)*tgX+dFdy(altura)*tgY;
      normal=normalize(normal-clamp(dTela*sign(aTela)/(abs(aTela)+1.e-8),vec3(-.33),vec3(.33)));
      `).replace('#include <opaque_fragment>',`
      float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.4);
      float skyT=.57+.43*clamp((uVI*normal).y,-1.,1.);
      outgoingLight+=rim*skyT*(vec3(.065,.079,.108)+diffuseColor.rgb*.155)*(.45+.55*textile);
      outgoingLight+=diffuseColor.rgb*skyT*(.032+(1.-uBr)*.107);
      #include <opaque_fragment>
      `).replace('#include <dithering_fragment>','gl_FragColor.a=0.;')
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(mix(vMm.g,.94,gTi)+weaveLod*(.068*seam+.026*fiber.x)-.073*vMm.b+.22*speck-.095*lip,.175,1.);').replace('#include <metalnessmap_fragment>','float metalnessFactor=vMm.b*(1.-gTi);').replace('#include <aomap_fragment>','gAo*=vMm.r;reflectedLight.indirectDiffuse*=gAo;reflectedLight.indirectSpecular*=gAo;reflectedLight.directDiffuse*=mix(.72,1.,vMm.r);')}})}
const UA=.30,FA=.275,TH=.43,SH=.42,s15=[1,-1]
const lado=k=>k==='L'?-1:1 // z hacia la derecha
// posturas en el marco de la moto (x adelante, y arriba, z derecha)
export const P0={pel:[-.36,1.13,0],cue:[.04,1.47,0],lat:[0,0,-1],cla:[0,0,-1],mira:[1,-.12,0],ari:[0,1,0]}
const POS={ataque:P0,bajo:{...P0,pel:[-.46,1.02,0],cue:[0,1.33,0]},aire:{...P0,pel:[-.46,1.22,0],cue:[-.06,1.56,0]},sentado:{...P0,pel:[-.20,1.03,0],cue:[.02,1.50,0]},pov:{...P0,pel:[-.56,1.06,0],cue:[-.30,1.45,0]},
  superman:{...P0,pel:[-.70,1.72,0],cue:[-.20,1.53,0],mira:[1,.02,.1]},parado:{...P0,pel:[-.34,1.22,0],cue:[-.16,1.72,0],mira:[1,.05,.06]}}
export const POSTURAS=POS
class Resorte3{constructor(k,z){this.v=V();this.x=V();this.k=k;this.z=z}paso(o,dt,f){const n=Math.min(6,Math.ceil(dt/.012));const h=dt/n;for(let i=0;i<n;i++){this.v.x+=((o.x-this.x.x)*this.k-this.v.x*this.z+(f?f.x:0))*h;this.v.y+=((o.y-this.x.y)*this.k-this.v.y*this.z+(f?f.y:0))*h;this.v.z+=((o.z-this.x.z)*this.k-this.v.z*this.z+(f?f.z:0))*h;this.x.addScaledVector(this.v,h)}return this.x}}
export class Rig{
  constructor(res,mat,op={}){this.res=res;this.K=res._;this.raiz=new T.Group();this.mat=mat;this.g={};this.lod=-1;const K=this.K,v=k=>V(...k);this.fa=v(K.fa);this.ra=v(K.ra);this.piv=v(K.piv);this.cab=v(K.cab);this.eje=v(K.eje)
    for(const k of['cuerpo','basc','frente','barra','ruedaD','ruedaT','rayosD','rayosT','casco','manoL','manoR','manoAL','manoAR']){const m=new T.Mesh(res.cuerpo,mat);m.castShadow=m.receiveShadow=true;m.matrixAutoUpdate=false;m.frustumCulled=false;this.g[k]=m;this.raiz.add(m)}
    this.h=[];for(let i=0;i<15;i++){const o=new T.Bone();o.matrixAutoUpdate=false;this.h.push(o)}
    this.disco=op.crear();for(const k of['D','T']){const m=new T.Mesh(op.gDisco,this.disco);m.matrixAutoUpdate=false;m.frustumCulled=false;this.g['vel'+k]=m;this.raiz.add(m)}
    this.pose={pel:V(...P0.pel),cue:V(...P0.cue),lat:V(0,0,-1),cla:V(0,0,-1),mira:V(1,-.12,0),ari:V(0,1,0),man:{L:null,R:null},pie:{L:null,R:null},codo:{L:null,R:null},rod:{L:null,R:null}}
    this.J={};this.pose.pel.set(...K.pel);this.pose.cue.set(...K.neck);this.resolver(this.pose,0,true);this.inv=this.h.map(o=>o.matrix.clone().invert());this.esq=new T.Skeleton(this.h,this.inv)
    this.sk={};for(const k of['jer','pant','botas','cuello']){const m=new T.SkinnedMesh(res[k],mat);m.bindMode='detached';m.bind(this.esq,new T.Matrix4());m.bindMatrixInverse.identity();m.matrixAutoUpdate=false;m.frustumCulled=false;m.castShadow=m.receiveShadow=true;this.sk[k]=m;this.raiz.add(m)}
    this.raiz.matrixAutoUpdate=false;this.rp=new Resorte3(190,17);this.rp.x.copy(this.pose.pel);this.rc=new Resorte3(230,18);this.rc.x.copy(this.pose.cue);this.w={};this.nivel(0);this.dir=0}
  equipar(){this.mandos??=instalarMandos(this)}
  nivel(l,pro=l===0){const cl=l*2+(pro?1:0);if(cl===this.lod)return;this.lod=cl;const s=l?'1':'',h=pro?'':'1',R=this.res,g=this.g;for(const k of['cuerpo','basc','frente','barra','ruedaD','ruedaT','rayosD','rayosT','casco'])g[k].geometry=R[k+s];g.manoL.geometry=g.manoR.geometry=R['mano'+h];g.manoAL.geometry=g.manoAR.geometry=R['manoA'+h];if(this.sk)for(const k in this.sk)this.sk[k].geometry=R[k+s]}
  nuevo(){this.w={};this.dir=0;this.vy0=undefined;for(const[r,k]of[[this.rp,'pel'],[this.rc,'cue']]){r.v.set(0,0,0);r.x.set(...P0[k])}for(const k of['L','R'])for(const o of[this.pose.man[k],this.pose.pie[k]])if(o)o.k=0}
  // manos y pies -> articulaciones -> huesos (todo en el marco de la moto)
  resolver(p,giro,reposo){const K=this.K,J=this.J,H=this.h,Rg=new T.Matrix4().makeRotationAxis(this.eje||V(...K.eje),giro),cab=V(...K.cab);const fr=v=>v.sub(cab).applyMatrix4(Rg).add(cab);this.mFr=new T.Matrix4().makeTranslation(cab.x,cab.y,cab.z).multiply(Rg).multiply(new T.Matrix4().makeTranslation(-cab.x,-cab.y,-cab.z))
    ;['L','R'].forEach((k,i)=>{const q=lado(k)
      // mano
      let R=J['mR'+k]||(J['mR'+k]=new T.Matrix4());const g0=V(...K.grips[k][0]),ge=V(...K.grips[k][1]);fr(g0);ge.applyMatrix4(Rg);const y=ge.clone().multiplyScalar(-q),f=V(1,-.30,0).applyMatrix4(Rg);if(k==='R'&&p.gas)f.applyAxisAngle(ge,-p.gas*.55*q);const X=f.addScaledVector(y,-f.dot(y)).normalize(),Z=X.clone().cross(y)
      // marco python: x adelante, y a la izquierda, z arriba. En tres: (X, Z', -Y)
      R.makeBasis(X,Z,y.clone().negate());R.setPosition(g0);const ab=p.man[k];if(ab&&ab.k>0){const N_=base(ab.f,ab.u);const q1=new T.Quaternion().setFromRotationMatrix(R),q2=new T.Quaternion().setFromRotationMatrix(N_),pp=g0.clone().lerp(ab.p,ab.k);q1.slerp(q2,ab.k);R.makeRotationFromQuaternion(q1).setPosition(pp)}
    })
    // Al estirar el brazo, el torso sigue a la empuñadura. Corregir sólo
    // la muñeca despegaba todo el guante al girar en primera persona.
    if(!reposo){
      const eje=V(),frente=V(),mu=V(),ho=V(),dif=V()
      for(let n=0;n<5;n++){
        eje.subVectors(p.cue,p.pel).normalize()
        frente.crossVectors(p.cla,eje).normalize()
        let comodo=true
        for(const k of ['L','R']){
          if(p.man[k]?.k>0)continue
          mu.set(-.105,.034,0).applyMatrix4(J['mR'+k])
          ho.copy(p.cue).addScaledVector(p.cla,.178*-lado(k)).addScaledVector(eje,-.045).addScaledVector(frente,.02)
          dif.subVectors(mu,ho)
          const l=dif.length(),limite=(UA+FA)*.972
          if(l>limite){
            comodo=false
            dif.multiplyScalar((l-limite)/l)
            p.cue.add(dif)
            p.pel.addScaledVector(dif,.24)
          }
        }
        if(comodo)break
      }
    }
    const sp=a.subVectors(p.cue,p.pel).normalize().clone(),adel=p.lat.clone().cross(sp).normalize(),cAd=p.cla.clone().cross(sp).normalize()
    base(sp,adel,H[0].matrix,p.pel);base(sp,cAd,H[1].matrix,p.cue)
    const cz=p.cue.clone().addScaledVector(sp,.085).addScaledVector(adel,.075);cz.y+=.075;if(p.cab)cz.lerp(p.cab,p.cabK??1);J.cabeza=cz;base(p.mira,p.ari,H[2].matrix,cz)
    ;['L','R'].forEach((k,i)=>{const q=lado(k),R=J['mR'+k]
      const mu=V(-.105,.034,0).applyMatrix4(R),ho=p.cue.clone().addScaledVector(p.cla,.178*-q).addScaledVector(sp,-.045).addScaledVector(cAd,.02),co=J['co'+k]||(J['co'+k]=V());const pc=p.codo[k]||V(-.25,.35,q);ik(ho,mu,UA,FA,pc,co);const cm=V(-.105,.034,0).applyMatrix4(R);if(cm.distanceToSquared(mu)>1e-6){const e=mu.clone().sub(cm);R.elements[12]+=e.x;R.elements[13]+=e.y;R.elements[14]+=e.z}
      J['ho'+k]=ho;J['mu'+k]=mu;const ua=b.subVectors(co,ho).clone(),fa=b.subVectors(mu,co).clone();base(ua,fa,H[3+i].matrix,ho);base(fa,ua.clone().negate(),H[5+i].matrix,co);H[7+i].matrix.copy(R)
      // pie
      let F=J['pR'+k]||(J['pR'+k]=new T.Matrix4());const pg=V(...K.peg[k]);pg.z+=q*.012;const ry=6*Math.PI/180;F.makeRotationY(-q*8*Math.PI/180).multiply(M.makeRotationZ(-ry));F.setPosition(0,0,0);const an=V(-.055,.098,0).applyMatrix4(F).add(pg);F.setPosition(an);const pf=p.pie[k];if(pf&&pf.k>0){const N_=base(pf.f,pf.u),q1=new T.Quaternion().setFromRotationMatrix(F),q2=new T.Quaternion().setFromRotationMatrix(N_);q1.slerp(q2,pf.k);an.lerp(pf.p,pf.k);F.makeRotationFromQuaternion(q1)}
      const ca=p.pel.clone().addScaledVector(p.lat,.092*-q).addScaledVector(sp,-.02),ro=J['ro'+k]||(J['ro'+k]=V());const pr=p.rod[k]||V(1,.25,q*.35);ik(ca,an,TH,SH,pr,ro);F.setPosition(an);J['ca'+k]=ca;J['an'+k]=an;const th=b.subVectors(ro,ca).clone(),sh=b.subVectors(an,ro).clone();base(th,sh.clone().negate(),H[9+i].matrix,ca);base(sh,V(1,0,0).applyMatrix4(M.extractRotation(F)),H[11+i].matrix,ro);H[13+i].matrix.copy(F)})}
  // e: {m: moto fisica, pov, dt, s: escala de tiempo}
  actualizar(m,dt,op={}){
    const p=this.pose,W=this.w,sua=(k,o,v)=>W[k]=(W[k]??o)+(o-(W[k]??o))*(1-Math.exp(-v*dt)),v=m.vel
    const aire=sua('aire',m.aire?1:0,9),pre=sua('pre',m.pre||0,16),lean=m.aire?0:m.roll,cur=sua('cur',clamp(Math.abs(lean)*1.9-.45)*(m.aire?0:1)*(v>3?1:0),6),sg=W.sg=Math.abs(lean)>.12?Math.sign(lean):W.sg||1,ac=sua('ac',clamp((m.gx||0)-(op.freno||0),-1,1),6),gol=sua('gol',m.aire?0:clamp((m.cf+m.cr-.26)*3),12),pv=sua('pv',op.pov?1:0,30),fl=sua('fl',op.flip?1:0,8),qu=sua('qu',v<1.2&&!m.aire?1:0,4)
    const O=V(...P0.pel),C=V(...P0.cue),mz=(P,k)=>{O.lerp(a.set(...P.pel),k);C.lerp(a.set(...P.cue),k)}
    mz(POS.sentado,clamp(cur*.85+qu*.8));mz(POS.aire,aire*(1-fl));mz(POS.bajo,clamp(Math.max(gol,pre*1.15,fl*.7)));O.x+=ac*.05;C.x+=ac*.07;C.y-=Math.max(0,ac)*.05
    mz(POS.pov,pv*.84);if(op.fiesta){mz(POS.parado,op.fiesta)}
    const tr=m.trP>0?sstep(0,1,m.trP):0,id=m.tr;if(id===3)mz(POS.superman,tr);if(id===4){O.x-=.1*tr;O.y+=.24*tr;C.y+=.1*tr}if(id===2){O.y-=.1*tr;C.x-=.13*tr;C.y+=.07*tr}
    // inercia: el cuerpo va atras del golpe
    const golpe=clamp(-(m.vy-(this.vy0??m.vy))/Math.max(dt,.006),-68,20)
    this.vy0=m.vy
    const fv=V(golpe*-.055,golpe*.32,0)
    p.pel.copy(this.rp.paso(O,dt,fv))
    p.cue.copy(this.rc.paso(C,dt,fv.multiplyScalar(1.16)))
    if(pv>.5){
      p.cue.x=mix(p.cue.x,-.241+pre*.041+gol*.046,.68)
      p.cue.y=mix(p.cue.y,1.455-.086*pre-.063*gol,.42)
    }
    // el piloto queda mas vertical que la moto
    const ro=(m.roll||0)*(m.aire?1:1)+(m.ro||0),con=clamp(-ro*.42,-.5,.5)*(1-pv*.6),cy=(m.yo||0);p.lat.set(0,-Math.sin(con*.35),-Math.cos(con*.35));p.cla.set(Math.sin(cy*.35),-Math.sin(con),-Math.cos(con)).normalize();p.cue.z+=Math.sin(-con)*-.22*(1-pv*.5);p.pel.z+=Math.sin(con)*-.05
    const gm=clamp((m.g0||0)*.8+cy*.0,-1,1);p.mira.set(1,-.12-.5*aire*(1-tr)*.4+(op.flip?.5:0),gm*.45-cy*1.0).normalize();p.ari.set(0,1,clamp(ro*.75,-.9,.9)).normalize();if(op.mira)p.mira.copy(op.mira)
    // pierna interior en curva
    for(const k of['L','R']){const q=lado(k),int=q===sg&&cur>.02&&id!==3&&id!==4,pf=p.pie[k]||(p.pie[k]={k:0,p:V(),f:V(1,0,0),u:V(0,1,0)});const ob=int?cur:0;pf.k+=(ob-pf.k)*(1-Math.exp(-9*dt));if(int){pf.p.set(.40,.33,q*.46);pf.f.set(1,-.10,q*.15);pf.u.set(.1,1,0)}p.rod[k]=pf.k>.05?V(.6+.4*(1-pf.k),.25+pf.k*.75,q*.4):null
      if(id===3&&tr>0){pf.k=Math.max(pf.k,tr);pf.p.set(k==='L'?-1.50:-1.47,k==='L'?1.92:1.78,q*.19);pf.f.set(-.75,.62,0);pf.u.set(-.62,-.75,0);p.rod[k]=V(0,-1,q*.3)}
      if(id===4&&k==='R'&&tr>0){pf.k=Math.max(pf.k,tr);pf.p.set(-.62,1.10,-.46);pf.f.set(.35,.1,-.9);pf.u.set(.1,1,.1);p.rod[k]=V(1,.6,.3)}
      const h=p.man[k]||(p.man[k]={k:0,p:V(),f:V(1,0,0),u:V(0,1,0)});let hk=0;if(id===1&&k==='L'&&tr>0){hk=tr;h.p.set(-.02,1.98,q*.66);h.f.set(.15,.72,q*.7);h.u.set(-.8,.35,q*-.2)}if(id===2&&tr>0){hk=tr;h.p.set(-.16,1.86,q*.80);h.f.set(-.1,.42,q*.9);h.u.set(-.2,.9,q*-.3)}if(op.fiesta&&k==='L'){hk=op.fiesta;h.p.set(.0,2.36,q*.42);h.f.set(.1,1,q*.15);h.u.set(-1,.1,0)}h.k=hk;this.g['mano'+k].visible=hk<.45;this.g['manoA'+k].visible=hk>=.45;p.codo[k]=id===3&&tr>.3?V(0,.2,q):hk>.3?V(-.3,.1,q):cur>.3&&q!==sg?V(-.1,.8,q):null}
    p.gas=m.gx;this.dir+=(clamp((m.g0||0)*(v<6?.5:.17)-cy*.75,-.6,.6)-this.dir)*(1-Math.exp(-12*dt));const giro=-this.dir
    // Al rozar una valla, recostarse hacia la pista y plegar el codo
    // exterior sin soltar el puño ni alterar los anclajes del manubrio.
    for(const k of ['L','R']){
      const codo=p.codo[k]??=V()
      codo.set(-.25,.34+.14*gol-.08*pre,lado(k))
    }
    if(m.apoyo&&!m.aire&&!m.cai){
      const k=m.apoyo>0?'R':'L',w=Math.abs(m.apoyo)
      p.cue.z-=.115*m.apoyo
      p.pel.z-=.055*m.apoyo
      p.codo[k].lerp(V(-.53,.28,.06*lado(k)),w)
    }
    if(op.pose)op.pose(p);this.resolver(p,giro)
    // moto: suspension, direccion, ruedas
    const cf=clamp(m.cf,0,.3),cr=clamp(m.cr,0,.3),g=this.g;W.cf=(W.cf??cf)+(cf-(W.cf??cf))*(1-Math.exp(-60*dt));W.cr=(W.cr??cr)+(cr-(W.cr??cr))*(1-Math.exp(-60*dt))
    g.cuerpo.matrix.identity();g.frente.matrix.copy(this.mFr);const B=M.makeTranslation(this.eje.x*W.cf,this.eje.y*W.cf,this.eje.z*W.cf);g.barra.matrix.multiplyMatrices(this.mFr,B);g.ruedaD.matrix.copy(g.barra.matrix).multiply(M.makeTranslation(this.fa.x,this.fa.y,this.fa.z)).multiply(new T.Matrix4().makeRotationZ(-(m.spinF||0)))
    const l=a.subVectors(this.ra,this.piv).length(),a0=Math.atan2(this.ra.y-this.piv.y,this.piv.x-this.ra.x),a1=Math.asin(clamp((this.ra.y-this.piv.y+W.cr)/l,-.9,.9)),dA=-(a1-a0);g.basc.matrix.makeTranslation(this.piv.x,this.piv.y,0).multiply(new T.Matrix4().makeRotationZ(dA)).multiply(M.makeTranslation(-this.piv.x,-this.piv.y,0));g.ruedaT.matrix.copy(g.basc.matrix).multiply(M.makeTranslation(this.ra.x,this.ra.y,this.ra.z)).multiply(new T.Matrix4().makeRotationZ(-(m.spin||0)))
    const rap=clamp((v-4)/5);this.disco.userData.u.uVelo.value=clamp((v-7.5)/12);g.rayosD.visible=g.rayosT.visible=rap<.7;g.rayosD.matrix.copy(g.ruedaD.matrix);g.rayosT.matrix.copy(g.ruedaT.matrix);g.velD.visible=g.velT.visible=rap>=.7;g.velD.matrix.copy(g.ruedaD.matrix).multiply(new T.Matrix4().makeScale(.272,.272,1));g.velT.matrix.copy(g.ruedaT.matrix).multiply(new T.Matrix4().makeScale(.248,.248,1))
    g.casco.matrix.copy(this.h[2].matrix);const esp=new T.Matrix4().makeScale(1,1,-1);for(const k of['L','R'])for(const n of['mano','manoA']){g[n+k].matrix.copy(this.h[k==='L'?7:8].matrix);if(k==='R')g[n+k].matrix.multiply(esp)}
    this.mandos?.(this.lod===1,v,m.rpm,dt)
    const pr=op.pov;g.casco.visible=!pr;this.sk.cuello.visible=!pr}
  // coloca la raiz a partir del estado fisico (interpolado)
  ubicar(m){const R=this.raiz.matrix,ro=m.roll+m.ro,ya=m.yaw+m.yo,q=m.aire?1:0;this.w.pv2=(this.w.pv2??q)+(q-(this.w.pv2??q))*.25;const h=(m.hd??.66)+.34,pv=h*this.w.pv2*.85
    R.makeTranslation(m.x,m.y,m.z).multiply(M.makeRotationY(-ya)).multiply(new T.Matrix4().makeRotationZ(m.pit)).multiply(new T.Matrix4().makeTranslation(0,-h+pv,0)).multiply(new T.Matrix4().makeRotationX(ro)).multiply(new T.Matrix4().makeTranslation(0,-pv,0));this.raiz.matrixWorldNeedsUpdate=true}
  sellar(){for(const o of this.h){o.matrixWorld.copy(o.matrix)}this.esq.update();this.raiz.updateMatrixWorld(true)}
}
