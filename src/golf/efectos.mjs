// Partículas: agua, arena, césped, terrones, hojas, polvo y motas en el aire.
import * as T from 'three'
import {st} from './estado.mjs'
import {splash} from './agua.mjs'

const N=2200,{random,sin,cos,PI,min,max,sqrt,hypot,floor}=Math
const GOTA=0,PUFF=1,GRANO=2,BRIZNA=3,HOJA=4
const light=()=>({uSunC:{value:new T.Vector3().setFromColor(st.light.sunColor).multiplyScalar(st.light.sunIntensity)},uSky:{value:new T.Vector3().setFromColor(st.light.skyAvg)},uSunD:{value:st.light.sunDir}})

export class Effects{
 constructor(scene){
  this.n=0;this.last=0;const g=this.geo=new T.InstancedBufferGeometry(),q=new T.PlaneGeometry(1,1);g.index=q.index;g.setAttribute('position',q.attributes.position)
  const at=(k,s)=>{const a=new T.InstancedBufferAttribute(new Float32Array(N*s),s);a.setUsage(T.DynamicDrawUsage);g.setAttribute(k,a);return a.array}
  this.P=at('iP',4);this.V=at('iV',4);this.C=at('iC',4);this.A=new Float32Array(N*4) // A: vida, duración, tipo, semilla
  this.mat=new T.ShaderMaterial({uniforms:light(),transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,side:T.DoubleSide,
   vertexShader:`attribute vec4 iP,iV,iC;varying vec2 vQ;varying vec4 vC;varying float vK,vS;varying vec3 vW;
   void main(){float k=floor(iV.w),s=fract(iV.w);vK=k;vS=s;vC=iC;vQ=position.xy*2.;
    vec4 c=viewMatrix*vec4(iP.xyz,1.);vec3 v=mat3(viewMatrix)*iV.xyz;vec2 p=position.xy*iP.w;
    if(k<.5){float l=length(v.xy);vec2 d=l>.01?v.xy/l:vec2(0.,1.);float st=1.+min(l*.35,5.);p=d*p.y*st+vec2(d.y,-d.x)*p.x;}
    else if(k>2.5){float a=iP.x*3.+iP.y*(6.+s*9.)+s*30.;p.x*=k<3.5?.16:.62;p.x*=cos(a*1.7)*.8+.2;p=mat2(cos(a),sin(a),-sin(a),cos(a))*p;}
    else if(k>.5&&k<1.5){float a=s*6.28+iC.a*2.;p=mat2(cos(a),sin(a),-sin(a),cos(a))*p;}
    c.xy+=p;vW=(inverse(viewMatrix)*c).xyz;gl_Position=projectionMatrix*c;}`,
   fragmentShader:`uniform vec3 uSunC,uSky,uSunD;varying vec2 vQ;varying vec4 vC;varying float vK,vS;varying vec3 vW;
   float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
   float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
   void main(){float r=length(vQ),a;vec3 V=normalize(cameraPosition-vW),c;float fs=pow(max(dot(-V,uSunD),0.),5.);
    if(vK<.5){a=1.-smoothstep(.55,1.,r);vec3 N=vec3(vQ,sqrt(max(0.,1.-r*r)));float f=.06+.6*pow(1.-N.z,3.);
     vec3 H=mat3(viewMatrix)*normalize(uSunD+V);
     c=uSky*(.35+f)+uSunC*(pow(max(dot(N,H),0.),40.)*.9+fs*.22);a*=vC.a;gl_FragColor=vec4(c*a,a*.55);return;}
    if(vK<1.5){float n=n2(vQ*2.2+vS*40.)*.6+n2(vQ*5.+vS*17.)*.4;a=(1.-smoothstep(.15,1.,r+.5*(n-.5)))*vC.a*(.4+n);c=vC.rgb*(uSunC*.2*(.6+fs*2.)+uSky*.9);}
    else if(vK<2.5){a=step(r,1.)*vC.a;c=vC.rgb*(uSunC*.26+uSky*.8);}
    else{a=step(abs(vQ.x),1.-pow(abs(vQ.y),vK<3.5?3.:1.6))*vC.a;c=vC.rgb*(uSunC*(.2+fs*.35)+uSky*.8);}
    if(a<.01)discard;gl_FragColor=vec4(c*a,a);}`})
  this.mat.forceSinglePass=true
  this.mesh=new T.Mesh(g,this.mat);this.mesh.frustumCulled=false;this.mesh.renderOrder=6;this.mesh.name='particulas';scene.add(this.mesh)
  const rock=new T.IcosahedronGeometry(.5,1),p=rock.attributes.position
  for(let i=0;i<p.count;i++){const k=.75+.35*Math.abs(sin(p.getX(i)*13+p.getY(i)*7+p.getZ(i)*11));p.setXYZ(i,p.getX(i)*k,p.getY(i)*k*.6,p.getZ(i)*k)}
  rock.computeVertexNormals();this.chunks=[];this.cm=new T.InstancedMesh(rock,new T.MeshStandardMaterial({roughness:.95}),90);this.cm.count=0;this.cm.castShadow=true;this.cm.frustumCulled=false;scene.add(this.cm)
  this.motes(scene)
 }
 add(x,y,z,vx,vy,vz,size,kind,life,c,a=1){
  let i=this.n<N?this.n++:floor(random()*N);const j=4*i
  this.P.set([x,y,z,size],j);this.V.set([vx,vy,vz,kind+random()*.98],j);this.C.set([c[0],c[1],c[2],a],j);this.A.set([life,life,kind,a],j)
 }
 chunk(x,y,z,v,size,c){
  const o={p:new T.Vector3(x,y,z),v,q:new T.Quaternion().random(),w:new T.Vector3(random()-.5,random()-.5,random()-.5).multiplyScalar(24),s:size,t:7,c:new T.Color(...c)}
  if(this.chunks.length>=90)this.chunks.shift();this.chunks.push(o)
 }
 // Rocío al rozar el césped de salida. En suelo seco se desprende polvo.
 brush(p,power,aim){
  const dry=st.course.id==='desierto',dawn=st.course.id==='bosque'
  const count=(dawn?44:22)*power*(st.quality==='low'?.45:1)
  for(let i=0;i<count;i++){
   const a=aim+(random()-.5)*1.6,s=(1+random()*4)*power
   const fleck=i%4===0
   this.add(p.x+sin(a)*.05,p.y-.018,p.z+cos(a)*.05,sin(a)*s,.28+random()*1.62*power,cos(a)*s,
    fleck?.025:dry?.082:.009+random()*.006,fleck?BRIZNA:dry?PUFF:GOTA,.24+random()*.41,
    fleck?st.course.pal.fair:st.course.pal.dirt,fleck?.92:dry?.17:.65)
  }
 }
 burst(p,kind,n,ang=0){
  const pal=st.course.pal,wet=st.course.id==='desierto'
  if(kind==='water'){
   const lev=p.y,pw=min(1,n/90)
   for(let i=0;i<170*pw;i++){const a=i/170*2*PI*7,s=1.1+random()*1.2,u=2.6+random()*2.4;this.add(p.x+sin(a)*.12,lev+.02,p.z+cos(a)*.12,sin(a)*s,u,cos(a)*s,.012+random()*.03,GOTA,1.6,[1,1,1])}
   for(let i=0;i<70*pw;i++)this.add(p.x+(random()-.5)*.1,lev+.02,p.z+(random()-.5)*.1,(random()-.5)*.5,4+random()*3.2,(random()-.5)*.5,.016+random()*.04,GOTA,2,[1,1,1])
   for(let i=0;i<12;i++)this.add(p.x+(random()-.5)*.5,lev+.1+random()*.4,p.z+(random()-.5)*.5,(random()-.5)*2,.7+random()*1.6,(random()-.5)*2,.35+random()*.6,PUFF,1.1,[1,1,1],.055)
   splash(p.x,p.z,lev,26*pw);return
  }
  if(kind==='sand'){
   for(let i=0;i<n*5;i++){const a=ang+(random()-.5)*1.5,s=(.8+random()*3.4)*sqrt(n/80);this.add(p.x+(random()-.5)*.1,p.y,p.z+(random()-.5)*.1,sin(a)*s,1+random()*3.2*sqrt(n/80),cos(a)*s,.005+random()*.009,GRANO,1.6,pal.sand.map(c=>c*(1+random()*.5)))}
   for(let i=0;i<n/6;i++){const a=ang+(random()-.5),s=1+random()*1.6;this.add(p.x,p.y+.08,p.z,sin(a)*s,.8+random()*.9,cos(a)*s,.35+random()*.5,PUFF,1.5,pal.sand,.3)}
   return
  }
  const gr=pal.fair.map(c=>c*1.5)
  for(let i=0;i<n*(kind==='turf'?3:1.5);i++){const a=ang+(random()-.5)*1.6,s=.5+random()*2.6;this.add(p.x+(random()-.5)*.12,p.y,p.z+(random()-.5)*.12,sin(a)*s,.8+random()*2.6,cos(a)*s,.018+random()*.026,wet&&kind!=='turf'?GRANO:BRIZNA,2.2,wet&&kind!=='turf'?pal.rough:gr.map(c=>c*(.7+random()*.6)))}
  if(wet||kind==='turf')for(let i=0;i<(wet?7:3);i++)this.add(p.x,p.y+.04,p.z,sin(ang)*random(),.3+random()*.5,cos(ang)*random(),.25+random()*.4,PUFF,1.3,pal.dirt.map(c=>c*2),.22)
  if(kind==='turf')for(let i=0;i<5+n*.35;i++){const a=ang+(random()-.5)*.8,s=1.5+random()*3.5;this.chunk(p.x,p.y+.03,p.z,new T.Vector3(sin(a)*s,1.3+random()*2.4,cos(a)*s),i?.008+random()*.02:.055,(i%3?pal.dirt:pal.cut).map(c=>c*1.1))}
 }
 leaves(p){for(let i=0;i<46;i++){const c=random()<.5?[.16,.2,.05]:[.24,.17,.05];this.add(p.x+(random()-.5)*1.6,p.y+(random()-.5),p.z+(random()-.5)*1.6,(random()-.5)*2,random()*1.5,(random()-.5)*2,.045+random()*.05,HOJA,5+random()*3,c)}}
 confetti(p){const cs=[[.8,.6,.06],[.75,.12,.1],[.1,.35,.7],[.75,.75,.7]];for(let i=0;i<190;i++){const a=random()*2*PI,s=random()*1.9;this.add(p.x,p.y,p.z,sin(a)*s,3.6+random()*3.4,cos(a)*s,.03+random()*.025,HOJA,5,cs[i%4])}}
 foot(p){for(let i=0;i<7;i++)this.add(p.x,p.y+.02,p.z,(random()-.5)*.7,.2+random()*.4,(random()-.5)*.7,.1+random()*.14,PUFF,.8,st.course.pal.dirt.map(c=>c*2),.16)}
 update(dt){
  const {P,V,C,A}=this,h=st.api.height,wx=st.wind.x,wz=st.wind.z;this.time=(this.time||0)+dt;let rip=0
  for(let i=0;i<this.n;i++){
   const j=4*i,k=A[j+2];A[j]-=dt
   if(A[j]<=0){const l=4*--this.n;if(l!==j)for(const a of [P,V,C,A])a.copyWithin(j,l,l+4);i--;continue}
   const drag=[.15,2.4,.5,3.2,2.6][k],e=Math.exp(-drag*dt),air=[.1,.9,.1,.55,.6][k]
   V[j]=wx*air+(V[j]-wx*air)*e;V[j+2]=wz*air+(V[j+2]-wz*air)*e;V[j+1]=V[j+1]*e-(k===PUFF?-.12:9.81*[1,0,1,.62,.35][k])*dt
   if(k===HOJA){V[j]+=sin(A[j]*5+i)*dt*3;V[j+2]+=cos(A[j]*4.3+i)*dt*3}
   P[j]+=V[j]*dt;P[j+1]+=V[j+1]*dt;P[j+2]+=V[j+2]*dt
   const f=A[j]/A[j+1];C[j+3]=A[j+3]*(k===PUFF?f*min(1,(1-f)*9):min(1,f*5));if(k===PUFF)P[j+3]*=1+dt*1.1
   if(k!==PUFF&&V[j+1]<0){
    const g=h(P[j],P[j+2]),pond=st.api.pond(P[j],P[j+2]),lev=pond&&pond.level>g?pond.level:-1e9
    if(P[j+1]<max(g,lev)){
     if(lev>g&&k===GOTA){if(rip++<3)splash(P[j],P[j+2],lev,.5+P[j+3]*60);A[j]=0}
     else{P[j+1]=max(g,lev)+.004;V[j]*=.2;V[j+1]=0;V[j+2]*=.2;if(k===GOTA)A[j]=min(A[j],.05)}
    }
   }
  }
  this.geo.instanceCount=this.n;this.mesh.visible=this.n>0
  for(const k of ['iP','iV','iC']){const a=this.geo.attributes[k];a.clearUpdateRanges();a.addUpdateRange(0,this.n*4);a.needsUpdate=true}
  // Terrones: giran, rebotan y se apoyan.
  this.chunks=this.chunks.filter(c=>(c.t-=dt)>0);const m=new T.Matrix4(),q=new T.Quaternion(),s=new T.Vector3()
  this.chunks.forEach((c,i)=>{
   c.v.y-=9.81*dt;c.p.addScaledVector(c.v,dt);const g=h(c.p.x,c.p.z)+c.s*.25
   if(c.p.y<g){c.p.y=g;if(c.v.y<-.3)c.v.y*=-.28;else c.v.y=0;c.v.x*=.55;c.v.z*=.55;c.w.multiplyScalar(.5)}
   const w=c.w.length();if(w>.05)c.q.premultiply(q.setFromAxisAngle(s.copy(c.w).divideScalar(w),w*dt))
   this.cm.setMatrixAt(i,m.compose(c.p,c.q,s.setScalar(c.s*min(1,c.t))));this.cm.setColorAt(i,c.c)
  })
  this.cm.count=this.chunks.length;this.cm.instanceMatrix.needsUpdate=true;if(this.cm.instanceColor)this.cm.instanceColor.needsUpdate=true
  if(this.air){const u=this.air.material.uniforms;u.uTime.value+=dt;u.uWind.value.x+=(wx*.5)*dt;u.uWind.value.y+=(wz*.5)*dt}
 }
 // Polen, polvo, rocío marino u hojas: un volumen que se repite alrededor de la cámara.
 motes(scene){
  const o={sierra:[520,.010,[1,.95,.75],.5,0],costa:[420,.012,[1,1,1],.35,0],bosque:[700,.013,[1,.95,.8],.55,.05],desierto:[620,.009,[1,.8,.55],.5,0]}[st.course.id],n=st.quality==='low'?o[0]/3|0:o[0]
  const g=new T.BufferGeometry(),a=new Float32Array(n*3);for(let i=0;i<a.length;i++)a[i]=random()*28
  g.setAttribute('position',new T.BufferAttribute(a,3))
  const m=new T.ShaderMaterial({uniforms:{...light(),uTime:{value:0},uWind:{value:new T.Vector2()},uSize:{value:o[1]},uC:{value:new T.Vector3(...o[2])},uA:{value:o[3]}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`uniform float uTime,uSize;uniform vec2 uWind;varying float vA;varying vec3 vD;
   void main(){vec3 s=position,p=s+vec3(uWind.x,uTime*-.05,uWind.y)+vec3(sin(uTime*.6+s.y*3.),sin(uTime*.45+s.x*2.),cos(uTime*.5+s.z*3.))*.35;
   p=mod(p-cameraPosition+14.,28.)-14.+cameraPosition;vec4 v=viewMatrix*vec4(p,1.);vD=p-cameraPosition;float d=-v.z;gl_Position=projectionMatrix*v;
   float px=uSize*projectionMatrix[1][1]*900./max(d,.1)*.5;gl_PointSize=clamp(px,1.5,9.);vA=min(1.,px/1.5)*smoothstep(.4,1.5,d)*smoothstep(14.,9.,length(vD))*(.4+.6*sin(uTime*1.3+s.x*9.));}`,
   fragmentShader:`uniform vec3 uSunC,uSky,uSunD,uC;uniform float uA;varying float vA;varying vec3 vD;void main(){float r=length(gl_PointCoord-.5)*2.,f=pow(max(dot(normalize(vD),uSunD),0.),6.);gl_FragColor=vec4(uC*(uSunC*(.012+f*.22)+uSky*.05)*uA*max(vA,0.)*smoothstep(1.,.2,r),1.);}`})
  this.air=new T.Points(g,m);this.air.frustumCulled=false;this.air.renderOrder=5;this.air.name='motas';scene.add(this.air);(st.hideInMirror??=[]).push(this.air)
 }
}
