// Diana reglamentaria: sisal, araña de alambre en volumen y aro de números de alambre
import * as T from 'three';import{mergeGeometries}from'three/addons/utils/BufferGeometryUtils.js';import{patch}from'./render.js';import{BY,ORD,RR,at}from'./rules.js';
const arc=(cx,cy,rx,ry,a,b,n=10)=>Array.from({length:n+1},(_,i)=>{const t=(a+(b-a)*i/n)*Math.PI/180;return[cx+rx*Math.cos(t),cy+ry*Math.sin(t)]});
const DG={0:[[...arc(.3,.5,.27,.5,0,360,22)]],1:[[[.12,.78],[.34,1],[.34,0]]],2:[[...arc(.3,.72,.27,.28,165,-30,12),[.04,0],[.58,0]]],3:[[...arc(.27,.75,.27,.25,150,-85,10),...arc(.27,.27,.30,.27,85,-155,12)]],4:[[[.44,0],[.44,1],[.02,.32],[.60,.32]]],5:[[[.54,1],[.10,1],[.07,.56],...arc(.28,.31,.30,.31,120,-150,14)]],6:[[[.46,1],[.12,.52],...arc(.30,.30,.27,.30,160,-200,20)]],7:[[[.03,1],[.57,1],[.22,0]]],8:[[...arc(.3,.75,.22,.25,-90,270,18)],[...arc(.3,.26,.28,.26,90,450,20)]],9:[[[.14,0],[.48,.48],...arc(.30,.70,.27,.30,-20,340,20)]]};
const tube=(pts,r,closed=false,seg)=>new T.TubeGeometry(new T.CatmullRomCurve3(pts,closed,'catmullrom',.12),seg||pts.length*3,r,6,closed);
export function makeBoard(W,scene){
 const g=new T.Group;g.position.set(0,BY,0);scene.add(g);const D=(o,x={})=>patch(new T.MeshStandardMaterial(o),{direct:true,...x});
 // Aro de latón del gabinete y tornillos ranurados, por fuera del marcador.
 const brass=D({color:0xd9a155,metalness:.82,roughness:.32})
 const frame=new T.Mesh(new T.TorusGeometry(.227,.003,10,112),brass)
 frame.position.z=-.008;g.add(frame)
 const washers=[],slots=[]
 for(let i=0;i<8;i++){
   const a=(i+.5)*Math.PI/4,x=.216*Math.sin(a),y=.216*Math.cos(a)
   washers.push(new T.CylinderGeometry(.0031,.0033,.0015,12).rotateX(Math.PI/2).translate(x,y,.001))
   slots.push(new T.BoxGeometry(.004,.0007,.0005).rotateZ(a*3.7).translate(x,y,.0018))
 }
 g.add(new T.Mesh(mergeGeometries(washers),brass),new T.Mesh(mergeGeometries(slots),D({color:0x25170b})))
 const fg=new T.CircleGeometry(.2255,96),u=fg.attributes.uv,p=fg.attributes.position;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/.46+.5,p.getY(i)/.46+.5);
 const f=new T.Mesh(fg,patch(new T.MeshPhysicalMaterial({specularIntensity:.3,map:W.col('board_d'),normalMap:W.lin('board_n'),roughness:.95,envMapIntensity:.5,normalScale:new T.Vector2(.9,.9)}),{direct:true}));f.receiveShadow=true;g.add(f);
 // The scoring radii drive the contact shadows as well. All the pattern
 // coordinates are board-local, including in the magnifier and replays.
 const fibre=f.material,baseFinish=fibre.onBeforeCompile,key=fibre.customProgramCacheKey()
 fibre.customProgramCacheKey=()=>key+'|pressed-sisal'
 fibre.onBeforeCompile=function(shader,...args){
   baseFinish.call(this,shader,...args)
   shader.vertexShader='varying vec2 faceXY;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfaceXY=position.xy;')
   shader.fragmentShader='varying vec2 faceXY;\n'+shader.fragmentShader
    .replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 xy=faceXY+vec2(.00012,.00036);
      float radius=length(xy),phi=atan(xy.x,xy.y+.000001);
      float footprint=max(.000025,length(fwidth(xy))*.42);
      float wires=min(abs(radius-.2215),min(abs(radius-${RR.bull}),abs(radius-${RR.obull})));
      wires=min(wires,min(abs(radius-${RR.t0}),abs(radius-${RR.t1})));
      wires=min(wires,min(abs(radius-${RR.d0}),abs(radius-${RR.d1})));
      float rib=abs(fract(phi*(10./PI))-.5)*radius*PI*.1;
      if(radius>${RR.obull}&&radius<.1734)wires=min(wires,rib);
      float rim=1.-smoothstep(.00029,.00166+footprint,wires);
      float pressed=1.-smoothstep(.0015,.0046+footprint,wires);
      vec2 tuft=xy*vec2(1545.,1940.);
      vec2 seed=floor(tuft);
      float fiber=fract(52.982*fract(dot(seed,vec2(.06711,.005838))));
      float closeUp=1.-smoothstep(.00031,.00115,footprint);
      float pit=exp(-10.*length(fract(tuft)-.5));
      diffuseColor.rgb*=1.-.46*rim-.12*pressed;
      diffuseColor.rgb*=1.+closeUp*((fiber-.51)*.42-.61*pit);
      diffuseColor.rgb+=vec3(.021,.016,.009)*closeUp*smoothstep(.82,.99,fiber);
    `)
    .replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(.92-.16*pressed+.16*(fiber-.5)*closeUp,.64,1.);
    `)
 }

 const s=new T.Mesh(new T.CylinderGeometry(.2255,.2255,.038,96,1,true),D({color:0x0b0a09,roughness:.9}));s.rotation.x=Math.PI/2;s.position.z=-.019;s.castShadow=true;g.add(s);
 const ws=[];const ring=(r,t,z=.0006)=>{const q=new T.TorusGeometry(r,t,6,120);q.translate(0,0,z);ws.push(q)};for(const r of[RR.bull,RR.obull,RR.t0,RR.t1,RR.d0,RR.d1])ring(r,.00055);
 for(let i=0;i<20;i++){const a=(i*18+9)*Math.PI/180,q=new T.CylinderGeometry(.0005,.0005,.1575,5);q.translate(0,.0159+.07875,0);q.rotateZ(-a);q.translate(0,0,.0009);ws.push(q)}
 ring(.2215,.0013,.0022);const ns=[],ties=[];
 for(let i=0;i<20;i++){const n=String(ORD[i]),a=i*18*Math.PI/180,fl=Math.cos(a)<-.2,h=.0235;let x0=-(n.length*.60+(n.length-1)*.16)/2;for(const c of n){let support=null;for(const st of DG[c]){const pts=st.map(([x,y])=>{let px=(x0+x*.92)*h*1.02,py=(y-.5)*h;if(fl){px=-px;py=-py}py+=.1965;const X=px*Math.cos(a)+py*Math.sin(a),Y=-px*Math.sin(a)+py*Math.cos(a);return new T.Vector3(X,Y,.0024)});ns.push(tube(pts,.00139))
    for(const sample of pts)if(!support||sample.lengthSq()>support.lengthSq())support=sample
   }
   const radial=support.clone().setZ(0).normalize()
   const end=radial.clone().multiplyScalar(.2215).setZ(.0022)
   ties.push(tube([support,end],.00068,false,3))
   ties.push(new T.TorusGeometry(.00172,.00057,5,10).rotateY(Math.PI/2).rotateZ(-Math.atan2(radial.x,radial.y)).translate(end.x,end.y,end.z))
   x0+=.76
  }
 }
 const wm=D({color:0xb9b6ae,metalness:1,roughness:.27,envMapIntensity:1.3}),nm=D({color:0xe1ddcb,metalness:.46,roughness:.37,envMapIntensity:1.4});const w=new T.Mesh(mergeGeometries(ws.map(q=>q.toNonIndexed())),wm),n=new T.Mesh(mergeGeometries(ns.map(q=>q.toNonIndexed())),nm);w.castShadow=n.castShadow=true;w.receiveShadow=true;g.add(w,n);
 // Each number is crimped to the perimeter, with a short mounting tab.
 const fasteners=new T.Mesh(mergeGeometries(ties.map(q=>q.toNonIndexed())),wm)
 fasteners.castShadow=true;g.add(fasteners)
 // La punción queda en la fibra aunque se retire el dardo. Las últimas
 // perforaciones de esta sesión comparten una sola malla y el foco del bar.
 const puncture=new T.CircleGeometry(.00225,12)
 const mat=D({color:0x312114,roughness:1,transparent:true,depthWrite:false})
 const compile=mat.onBeforeCompile
 mat.customProgramCacheKey=()=>'sisal-puncture'
 mat.onBeforeCompile=function(sh,...args){
   compile.call(this,sh,...args)
   sh.vertexShader='varying vec2 sisal;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n sisal=uv*2.-1.;')
   sh.fragmentShader='varying vec2 sisal;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float d=length(sisal);
    float fray=sin(17.*sisal.x+4.*sisal.y);
    float edge=smoothstep(.27,.64,d+.096*fray);
    diffuseColor.rgb=mix(vec3(.006,.003,.002),vec3(.37,.20,.091),edge);
    diffuseColor.a=(1.-smoothstep(.43,.96,d+.11*fray))*(1.-.43*edge);
   `)
 }
 const marks=new T.InstancedMesh(puncture,mat,72)
 marks.name='sisal';marks.count=0;marks.frustumCulled=false;marks.receiveShadow=true;g.add(marks)
 const m=new T.Matrix4()
 let next=0
 function punctureAt(x,y){
   if(Math.hypot(x,y-BY)>.172)return
   m.makeRotationZ(next*2.4).scale(new T.Vector3(.76,1.09,1)).setPosition(x,y-BY,.00015)
   marks.setMatrixAt(next,m)
   marks.count=Math.min(72,marks.count+1);next=(next+1)%72
   marks.instanceMatrix.needsUpdate=true
 }
 return{g,f,w,n,punctureAt}}
/** resalte luminoso de un blanco */
export class Glow{constructor(scene){this.m=new T.MeshBasicMaterial({color:0xffffff,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:0,polygonOffset:true,polygonOffsetFactor:-2});this.o=new T.Mesh(new T.BufferGeometry,this.m);this.o.position.set(0,BY,.0016);this.o.renderOrder=1;scene.add(this.o);this.a=0;this.k=''}
 set(t,wide=false,c=0xffb040){const k=t?t.join()+wide:'';if(k!==this.k){this.k=k;if(t){const[n,m]=t,A=[];const seg=(r0,r1,i,w=18)=>{const g=new T.RingGeometry(r0+.0006,r1-.0006,22,1,Math.PI/2-(i*18+w/2-.35)*Math.PI/180,(w-.7)*Math.PI/180);A.push(g.toNonIndexed())};if(n===25){if(m===2)A.push(new T.CircleGeometry(RR.bull,32).toNonIndexed());else A.push(new T.CircleGeometry(RR.obull,40).toNonIndexed())}else{const i=ORD.indexOf(n);for(const d of wide?[-1,0,1]:[0]){if(m===1){seg(RR.obull,RR.t0,i+d);seg(RR.t0,RR.t1,i+d);seg(RR.t1,RR.d0,i+d);seg(RR.d0,RR.d1,i+d)}else if(m===3)seg(RR.t0,RR.t1,i+d);else seg(RR.d0,RR.d1,i+d)}}this.o.geometry.dispose();this.o.geometry=mergeGeometries(A)}}this.on=!!t;this.m.color.set(c)}
 update(t,dt,k=1){this.a+=((this.on?1:0)-this.a)*Math.min(1,dt*7);this.m.opacity=this.a*k*(.20+.10*Math.sin(t*4.2));this.o.visible=this.a>.01}}
/** aro de luz: dispersión real del tiro */
export class Reticle{constructor(scene){this.u={r:{value:.02},a:{value:0},c:{value:new T.Color(1,.78,.36)},p:{value:0},md:{value:0}};this.o=new T.Mesh(new T.PlaneGeometry(.16,.16),new T.ShaderMaterial({uniforms:this.u,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,polygonOffset:true,polygonOffsetFactor:-4,vertexShader:'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 v;uniform float r,a,p,md;uniform vec3 c;void main(){float d=length(v),w=fwidth(d)*1.5+.0003;float an=atan(v.y,v.x);float ring=smoothstep(w*1.8,0.,abs(d-r))*(md<.5?1.:0.);ring*=.75+.25*step(.0,cos(an*4.));float dot_=smoothstep(.0013+w,.0013-w*.3,d);float in_=smoothstep(r,r*.55,d)*.07*(md<.5?1.:0.);float hal=smoothstep(w*3.6+.0006,0.,abs(d-r))*(md<.5?.62:0.)+smoothstep(.0030+w,.0012,d)*.62;vec3 col=mix(c,vec3(1.,.16,.08),p*.8);float al=clamp(max(max(ring,dot_),hal),0.,1.)*a;gl_FragColor=vec4(col*(ring*2.1+dot_*2.8+in_)*a,al);}`}));this.o.position.z=.0062;this.o.renderOrder=5;scene.add(this.o)}
 set(x,y,r,a,p,md){this.o.position.x=x;this.o.position.y=BY+y;this.u.r.value=r;this.u.a.value=a;this.u.p.value=p;this.u.md.value=md;this.o.visible=a>.01&&md<2}}
/** haz volumétrico + polvo en suspensión */
export function atmos(scene,U,q=1){const G=new T.Group;scene.add(G);const cone=(p,t,r0,r1,c,k)=>{const L=new T.Vector3(...t).sub(new T.Vector3(...p)),h=L.length(),g=new T.CylinderGeometry(r1,r0,h,40,1,true);g.translate(0,h/2,0);const m=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{t:U.t,c:{value:new T.Color(...c)},k:{value:k}},vertexShader:'varying vec3 n,e,w;varying float h;void main(){h=uv.y;vec4 q=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=-q.xyz;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*q;}',fragmentShader:`varying vec3 n,e,w;varying float h;uniform float t,k;uniform vec3 c;float H(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}float N(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(H(i),H(i+vec3(1,0,0)),f.x),mix(H(i+vec3(0,1,0)),H(i+vec3(1,1,0)),f.x),f.y),mix(mix(H(i+vec3(0,0,1)),H(i+vec3(1,0,1)),f.x),mix(H(i+vec3(0,1,1)),H(i+vec3(1,1,1)),f.x),f.y),f.z);}void main(){float hh=clamp(h,0.,1.);float f=pow(clamp(abs(dot(normalize(n),normalize(e))),0.,1.),2.2);float s=N(w*vec3(5.,3.,5.)+vec3(t*.10,-t*.05,t*.07))*.6+N(w*12.-vec3(0.,t*.12,0.))*.4;float near=smoothstep(.15,.7,length(e));gl_FragColor=vec4(c*f*k*(.35+s)*pow(max(1.-hh,0.),1.7)*smoothstep(0.,.04,hh)*near,1.);}`}));m.position.set(...p);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),L.normalize());m.renderOrder=6;G.add(m);return m};
 G.diana=cone([0,2.38,.54],[0,1.62,.02],.10,.40,[1,.62,.30],.040);for(const z of[.75,-1.15,-3.05])cone([2.28,2.05,z],[2.28,1.11,z],.16,.62,[1,.58,.27],.05);cone([-1.95,2.65,-.62],[-1.95,.98,-.62],.16,.95,[1,.58,.27],.035);cone([-3.35,1.79,-3.35],[-3.35,.77,-3.35],.16,.6,[1,.58,.27],.05);cone([.62,2.55,2.75],[.62,.0,2.75],.16,1.3,[1,.58,.27],.022);
 const N=420,pos=new Float32Array(N*3),sd=new Float32Array(N);for(let i=0;i<N;i++){pos.set(i<220?[(Math.random()-.5)*1.1,1.2+Math.random()*1.3,.05+Math.random()*1.0]:[(Math.random()-.5)*4,.7+Math.random()*2,-2+Math.random()*4],i*3);sd[i]=Math.random()}
 const g=new T.BufferGeometry;g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('s',new T.BufferAttribute(sd,1));const P=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t:U.t,h:{value:720}},vertexShader:`attribute float s;uniform float t,h;varying float b;void main(){vec3 p=position;p+=vec3(sin(t*.13+s*40.)*.14,sin(t*.09+s*70.)*.10-mod(t*.006+s,1.)*.12,cos(t*.11+s*55.)*.12);vec3 L=vec3(0.,2.38,.54),d=normalize(vec3(0.,1.62,.02)-L),q=p-L;float a=dot(normalize(q),d);b=smoothstep(.80,.95,a)*.9/(.25+dot(q,q))+.05;vec4 m=modelViewMatrix*vec4(p,1.);b*=smoothstep(.12,.5,-m.z)*(.4+s*.6);gl_Position=projectionMatrix*m;gl_PointSize=clamp(h*(.0011+.0016*s*s)/-m.z,1.,9.);}`,fragmentShader:'varying float b;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.74,.44)*b*smoothstep(.5,.1,d)*.55,1.);}'}));P.frustumCulled=false;P.renderOrder=7;G.add(P);G.dust=P;return G}
