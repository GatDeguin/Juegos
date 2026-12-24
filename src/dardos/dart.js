// Dardo de punta de acero (24 g): geometría detallada, plumas ilustradas y dinámica de vuelo
import * as T from 'three';import{patch}from'./render.js';
export const TIP=.0740; // distancia centro de masa → punta (eje local -Z)
export const SKINS=[
 {id:'casa',n:'De la casa',c:['#7c1010','#d8362a','#ffe2b0'],b:'#c9a24a',need:null},
 {id:'celeste',n:'Domingo',c:['#0f4c75','#58b7e0','#ffffff'],b:'#b8bcc2',need:'colo'},
 {id:'noche',n:'Medianoche',c:['#0b0d1a','#30356e','#e0a93a'],b:'#4a4d57',need:'tano'},
 {id:'verde',n:'Vermú',c:['#0b3b2e','#2f9a6b','#f3d27a'],b:'#c98a4a',need:'beto'},
 {id:'oro',n:'La Doctora',c:['#3a0a1e','#a11d4e','#f7d9a0'],b:'#e2b34c',need:'doctora'}];
function flightTex(c){const cv=document.createElement('canvas');cv.width=cv.height=256;const g=cv.getContext('2d');const q=g.createLinearGradient(0,0,256,256);q.addColorStop(0,c[1]);q.addColorStop(1,c[0]);g.fillStyle=q;g.fillRect(0,0,256,256);
 g.lineCap='round';for(let k=0;k<3;k++){g.strokeStyle=['rgba(0,0,0,.35)',c[2],'rgba(255,255,255,.65)'][k];g.lineWidth=[17,11,3][k];g.save();g.translate([4,0,-2][k],[5,0,-2][k]);g.beginPath();for(let i=0;i<=60;i++){const t=i/60,a=t*7.2,r=58*(1-t*.84);const x=140+Math.cos(a+2.6)*r,y=96+Math.sin(a+2.6)*r;i?g.lineTo(x,y):g.moveTo(x,y)}g.stroke();g.beginPath();g.moveTo(92,122);g.bezierCurveTo(70,190,150,214,226,190);g.stroke();g.beginPath();g.moveTo(84,130);g.bezierCurveTo(60,170,40,200,30,240);g.stroke();g.restore()}
 g.fillStyle=c[2];for(const[x,y,r]of[[140,92,13],[226,190,9],[30,238,8]]){g.beginPath();g.arc(x,y,r,0,7);g.fill()}g.strokeStyle='rgba(0,0,0,.4)';g.lineWidth=6;g.strokeRect(2,2,252,252);
 const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
const lat=(pts,seg=20)=>{const g=new T.LatheGeometry(pts.map(p=>new T.Vector2(p[0],p[1])),seg);g.rotateX(-Math.PI/2);return g}; // y → -z
let GEO;function geo(){if(GEO)return GEO;const P=[];P.push([0,-.0225]);P.push([.0027,-.0225]);P.push([.0031,-.021]);const r0=.0034;
 for(let y=-.0195;y<.0200;y+=.0014){const w=r0-(Math.abs(y)>.012?.0002:0);P.push([w-.00042,y],[w-.00042,y+.00035],[w,y+.0005],[w,y+.0012])}
 P.push([.0031,.0212],[.0023,.0250],[.0013,.0262],[0,.0262]);
 const tip=[[.00115,.0258],[.00115,.058],[.0010,.066],[.0005,.0725],[.00006,TIP]],sh=[[0,-.0215],[.0024,-.0215],[.0027,-.0235],[.0027,-.0275],[.0019,-.0295],[.0017,-.050],[.0022,-.052],[.0023,-.0600],[.0018,-.0610],[0,-.0612]];
 const f=new T.BufferGeometry(),p=[],uv=[],ix=[];const S=[[0,-.0535],[.0165,-.0600],[.0190,-.0660],[.0190,-.0800],[.0170,-.0855],[0,-.0868]];
 for(let k=0;k<4;k++){const a=k*Math.PI/2+Math.PI/4,c=Math.cos(a),s=Math.sin(a),o=p.length/3;for(const[r,y]of S){const b=Math.sin(r/.019*1.4)*.0006;p.push(c*r-s*b,s*r+c*b,-y);uv.push(r/.019,(y+.0868)/.0333)}ix.push(o,o+1,o+2,o,o+2,o+3,o,o+3,o+4,o,o+4,o+5)}
 f.setAttribute('position',new T.Float32BufferAttribute(p,3));f.setAttribute('uv',new T.Float32BufferAttribute(uv,2));f.setIndex(ix);f.computeVertexNormals();
 return GEO={b:lat(P,24),t:lat(tip,14),s:lat(sh,16),f}}
const MC={};function mats(sk){if(MC[sk.id])return MC[sk.id];const D=o=>patch(new T.MeshStandardMaterial(o),{direct:true});
 const fm=patch(new T.MeshPhysicalMaterial({map:flightTex(sk.c),side:T.DoubleSide,roughness:.32,envMapIntensity:.8,clearcoat:.5,clearcoatRoughness:.2}),{direct:true});fm.emissiveMap=fm.map;fm.emissive=new T.Color(.06,.045,.03);
 return MC[sk.id]={b:D({color:new T.Color(sk.b).lerp(new T.Color('#8d8578'),.25),metalness:1,roughness:.30,envMapIntensity:1.5}),t:D({color:0x9a9a9c,metalness:1,roughness:.2,envMapIntensity:1.5}),s:D({color:new T.Color(sk.c[0]).multiplyScalar(.7),metalness:.2,roughness:.35}),f:fm}}
export function dartMesh(sk=SKINS[0]){const G=geo(),M=mats(sk),g=new T.Group;for(const k of['b','t','s','f']){const m=new T.Mesh(G[k],M[k]);m.castShadow=true;m.receiveShadow=k!=='f';g.add(m)}g.userData.sk=sk;return g}
// ------------------------------------------------------------- física
export const G=9.81,KD=.0105,HZ=600,DT=1/HZ;
const V=T.Vector3,_a=new V,_b=new V,_c=new V;
/** estado {p,v,d(eje unitario),w(vel. angular),spin,roll}. Paso fijo a 600 Hz */
export function stepDart(s,dt=DT){
 const sp=s.v.length();const al=_a.copy(s.v).divideScalar(sp||1);
 const ca=Math.min(1,al.dot(s.d)),sa=Math.sqrt(Math.max(0,1-ca*ca));
 // arrastre: crece con el ángulo de ataque; las plumas generan sustentación normal al vuelo
 const k=KD*(1+9*sa*sa)*sp;s.v.addScaledVector(s.v,-k*dt);s.v.y-=G*dt;
 _b.copy(s.d).addScaledVector(al,-ca);s.v.addScaledVector(_b,.030*sp*sp*dt);
 // par restaurador de las plumas + amortiguación aerodinámica
 _c.crossVectors(s.d,al);s.w.addScaledVector(_c,sp*sp*7.5*dt);s.w.multiplyScalar(Math.max(0,1-(.95*sp+.5)*dt));
 _b.crossVectors(s.w,s.d);s.d.addScaledVector(_b,dt).normalize();s.roll+=s.spin*dt;s.p.addScaledVector(s.v,dt)}
export const tipOf=(s,o=new V)=>o.copy(s.p).addScaledVector(s.d,TIP);
export function newState(p,v,d){return{p:p.clone(),v:v.clone(),d:d.clone().normalize(),w:new V,spin:14,roll:0}}
/** simula hasta el plano z=0 de la punta; devuelve impacto y tiempo */
export function fly(s0,max=1.5){const s={p:s0.p.clone(),v:s0.v.clone(),d:s0.d.clone(),w:s0.w.clone(),spin:s0.spin,roll:s0.roll},a=new V,b=new V;let t=0;tipOf(s,a);while(t<max){stepDart(s);t+=DT;tipOf(s,b);if(b.z<=0){const f=a.z/(a.z-b.z);return{x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,t:t-DT+DT*f,s}}if(b.y<0)return{x:b.x,y:b.y,z:b.z,t,s,floor:true};a.copy(b)}return{x:a.x,y:a.y,z:a.z,t,s,floor:true}}
/** resuelve la dirección de lanzamiento que lleva la punta a (x,y) con rapidez sp (Newton con diferencias finitas) */
export function solveAim(p,x,y,sp,w=null){let ax=(x-p.x)/p.z,ay=(y-p.y)/p.z+.5*G*p.z/(sp*sp);const mk=(a,b)=>{const d=new V(a,b,-1).normalize();const s=newState(p,d.clone().multiplyScalar(sp),d);if(w)s.w.copy(w);return s};
 for(let i=0;i<7;i++){const r=fly(mk(ax,ay));const ex=x-r.x,ey=y-r.y;if(Math.hypot(ex,ey)<1e-6)break;const h=1e-3,rx=fly(mk(ax+h,ay)),ry=fly(mk(ax,ay+h));ax+=ex/((rx.x-r.x)/h||p.z);ay+=ey/((ry.y-r.y)/h||p.z)}return{ax,ay,state:mk(ax,ay),mk}}
