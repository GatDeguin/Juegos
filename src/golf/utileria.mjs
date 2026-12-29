// Utilería de cada cancha: lo que cuenta que ahí juega, trabaja y vive gente.
import * as T from 'three'
import {st} from './estado.mjs'
import {V,Kit,rbox,cyl,lathe,sweep,surface,rockGeometry,propMaterial,wind,rnd,reseed,PINTURA,MADERA,PIEDRA,TEJA,LUZ,PLANTA,ROCA,TRONCO} from './piezas.mjs'
const {sin,cos,PI,max,min,abs,hypot,atan2,sqrt,floor}=Math
const H=(x,z)=>st.api.height(x,z),free=(x,z)=>st.api.surface(x,z)==='rough'

// Al pasar a las copas lejanas se conservan las coordenadas del tronco y
// la semilla del rodal. Las sombras y el juego usan los árboles originales.
function foliage(mat,proxy,msaa){
 const base=mat.onBeforeCompile,key=mat.customProgramCacheKey()
 const type=proxy?(proxy.pine?'conifera':'frondosa'):'hojas'
 mat.customProgramCacheKey=()=>key+type+msaa
 mat.alphaToCoverage=msaa
 mat.onBeforeCompile=(shader,r)=>{
  base.call(mat,shader,r)
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
   varying vec3 gpGrove;
  `).replace('#include <project_vertex>',`
   vec2 gpOrigin=instanceMatrix[3].xz;
   float gpStand=.5+.25*sin(dot(gpOrigin,vec2(.041,.076)))+.25*sin(dot(gpOrigin,vec2(.116,-.052)));
   float gpSeed=fract(dot(gpOrigin,vec2(.163,.377)));
   gpGrove=vec3(gpStand,gpSeed,0.);
   ${proxy?`gpGrove.z=dot(instanceMatrix[0].xyz*position.x+instanceMatrix[2].xyz*position.z,
     vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x))/(max(.01,length(instanceMatrix[0].xyz))*${proxy.half.toFixed(4)});`:''}
   #include <project_vertex>`)
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
    varying vec3 gpGrove;`).replace('#include <alphatest_fragment>',`
    // La cobertura por defecto recorta sólo hacia el interior de la hoja.
    // Centrar la rampa mantiene vivas las ramas cuando cambia el nivel mip.
    float gpDistance=length(vViewPosition);
    float gpFar=smoothstep(105.,650.,gpDistance);
    #ifdef ALPHA_TO_COVERAGE
     float gpHalf=clamp(.65*fwidth(diffuseColor.a),.085+.09*gpFar,.43);
     diffuseColor.a=smoothstep(alphaTest-gpHalf,alphaTest+gpHalf,diffuseColor.a);
     if(diffuseColor.a<.012)discard;
    #else
     #include <alphatest_fragment>
    #endif
    vec3 gpTint=mix(vec3(.83,1.,1.13),vec3(1.21,1.02,.82),.69*gpGrove.x+.31*gpGrove.y);
    diffuseColor.rgb*=gpTint*(.84+.26*gpGrove.y);
   `)
  if(!proxy)return
  // Los dos planos cruzados de la copa comparten una envolvente convexa.
  // La dirección de las hojas queda como microdetalle y pierde peso al alejarse.
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   float gpY=vMapUv.y;
   float gpX=gpGrove.z*${proxy.pine?'mix(2.6,7.,gpY)':'1.37'};
   float gpH=(gpY-${proxy.pine?'.51':'.60'})*2.38;
   float gpCrown=smoothstep(.2,.41,gpY);
   vec3 gpEnvelope=normalize(vec3(gpX,.48+gpH,max(.18,.85-.46*(gpX*gpX+gpH*gpH))));
   normal=normalize(mix(normal,gpEnvelope,(.61+.29*gpFar)*gpCrown));
   diffuseColor.rgb*=mix(.73,1.10,smoothstep(.22,.94,gpY));
  `)
 }
}

function distantTrees(forest,imps){
 const m=new T.Matrix4(),c=new T.Color()
 // Sólo fuera de la cancha. Reusar los otros tres atlas del bosque próximo
 // evita volver a hornear mapas y conserva la cantidad de árboles y de caras.
 for(const mesh of [...forest.children]){
  const id=imps.findIndex(p=>p.geo===mesh.geometry),alt=imps[id===4?5:id+2]
  const other=new T.InstancedMesh(alt.geo,alt.mat,mesh.count)
  other.receiveShadow=true;other.count=0
  const count=mesh.count
  mesh.count=0
  for(let i=0;i<count;i++){
   mesh.getMatrixAt(i,m);mesh.getColorAt(i,c)
   const e=m.elements,x=e[12],z=e[14]
   const stand=.5+.25*sin(x*.032+z*.016)+.25*cos(z*.039-x*.028)
   const u=(sin(.512*x+.709*z)+1)*.5
   const tree=stand+.34*u>.69?other:mesh
   const tall=id===4,spread=tall?.77+.48*stand:.68+.52*u+.16*stand
   const height=(.62+.57*stand+.14*u)*(tall?.91:1)
   for(const j of [0,2,8,10])e[j]*=spread
   e[5]*=height;e[4]=e[5]*.055*sin(x*.17);e[6]=e[5]*.041*cos(z*.27)
   c.multiplyScalar(.75+.33*stand+.18*u)
   tree.setMatrixAt(tree.count,m);tree.setColorAt(tree.count++,c)
  }
  mesh.computeBoundingSphere();other.computeBoundingSphere();forest.add(other)
 }
}

function foothills(outer){
 const mat=outer.material,base=mat.onBeforeCompile,key=mat.customProgramCacheKey()
 mat.customProgramCacheKey=()=>key+'serranias'
 mat.onBeforeCompile=(shader,r)=>{
  base.call(mat,shader,r)
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   // Manchones de arbustos en las quebradas y roca desnuda en las crestas.
   // Las coordenadas están fijadas en metros al terreno, incluso en vuelo.
   vec3 gpLand=texture(uNoise,P/575.).rgb;
   vec2 gpSpur=P+77.*(gpLand.rg-.5);
   vec3 gpGully=texture(uNoise,gpSpur/138.).rgb;
   vec3 gpUp=inverseTransformDirection(normalize(vNormal),viewMatrix);
   float gpRock=smoothstep(.17,.49,1.-gpUp.y+.3*gpLand.b+.19*(gpGully.r-.5)+.00045*vWPos.y);
   float gpSlope=.52*gpLand.g+.28*gpGully.b+.20*fn.r;
   vec3 gpStone=uPal[7]*vec3(.83,.82,.88)*(.39+.69*gpSlope);
   vec3 gpBrush=mix(uPal[8]*.67,uPal[1]*.98,smoothstep(.34,.73,gpSlope));
   float gpRange=smoothstep(325.,570.,length(P));
   if(uGrassy<.5){
    // Afloramientos y bancos sedimentarios de la meseta. Las vetas siguen
    // la altura del estrato en lugar de inclinarse con la pared.
    float seam=vWPos.y+.07*gpSpur.x+gpGully.r*3.7;
    vec3 bed=texture(uNoise,vec2(seam/73.,gpSpur.y/1320.)).rgb;
    float scree=smoothstep(.18,.71,1.-gpUp.y+.31*gpLand.g);
    gpRock=clamp(.33+scree,.0,1.);
    gpStone=mix(vec3(.125,.047,.026),vec3(.46,.247,.137),smoothstep(.22,.77,bed.r+.13*gpSlope));
    gpStone*=.65+.37*gpGully.b+.49*bed.b-.19*abs(gpUp.x);
    gpBrush=uPal[1]*(.57+.56*gpSlope);
   }
   if(uForest>.98&&uPal[8].r<.02){
    float drift=smoothstep(275.,360.,vWPos.y+48.*gpSlope+27.*gpUp.y)*(1.-smoothstep(.41,.84,abs(gpUp.x)));
    gpStone=mix(gpStone,vec3(.68,.77,.82),drift);
    gpRock=max(gpRock,smoothstep(149.,258.,vWPos.y));
   }
   diffuseColor.rgb=mix(diffuseColor.rgb,mix(gpBrush,gpStone,gpRock),.89*gpRange);
  `).replace('dn += fN.xy * forestM * 1.6;',`
   dn+=fN.xy*forestM*mix(1.6,.24,gpRange)+(gpGully.rg-.5)*.25*gpRange;`)
 }
}

function landscape(scene,api){
 const trees=api.trees,imps=trees.variantsInfo.imps
 const leaves=new Set(trees.group.children.map(o=>o.material).filter(m=>m.map===trees.variantsInfo.broadTex||m.map===trees.variantsInfo.pineTex))
 for(const m of leaves)foliage(m,null,st.quality!=='low')
 for(const p of imps)foliage(p.mat,p,st.quality!=='low')
 if(st.course.far&&st.quality!=='low')distantTrees(scene.getObjectByName('farForest'),imps)
 foothills(scene.getObjectByName('terrainOuter'))
}

// --- Objetos -------------------------------------------------------------
const WOOD='#7a5a3c',DARK='#33383a',GREEN='#1d4a35'
function bench(k,x,y,z,a){
 const c=cos(a),s=sin(a),P=(u,v,w)=>[x+u*c+w*s,y+v,z-u*s+w*c]
 for(const [v,w,t] of [[.45,-.16,0],[.455,0,0],[.45,.16,0],[.66,-.26,-.2],[.82,-.3,-.2]]){const p=P(0,v,w);k.add(rbox(1.7,.035,.12,.012),WOOD,MADERA,{at:p,rot:[t?PI/2+t:0,a,0,'YXZ'],rough:.75})}
 for(const u of [-.68,.68]){k.bar(V(...P(u,0,.2)),V(...P(u,.43,.16)),.022,DARK,PINTURA,{metal:.8,rough:.45});k.bar(V(...P(u,0,-.28)),V(...P(u,.9,-.33)),.022,DARK,PINTURA,{metal:.8,rough:.45});k.bar(V(...P(u,.43,.2)),V(...P(u,.43,-.28)),.02,DARK,PINTURA,{metal:.8,rough:.45})}
}
function bag(k,x,y,z,a,color){ // bolsa con palos, inclinada sobre sus patas
 const q=new T.Quaternion().setFromEuler(new T.Euler(0,a,0)).multiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),-.3)),P=(u,v,w)=>V(u,v,w).applyQuaternion(q).add(V(x,y,z)),e=new T.Euler().setFromQuaternion(q),rot=[e.x,e.y,e.z]
 k.add(lathe([[0,0],[.125,0],[.13,.03],[.12,.4],[.128,.78],[.135,.84],[.12,.85],[.1,.82],[0,.8]],20),color,PINTURA,{at:P(0,.02,0).toArray(),rot,rough:.75})
 k.add(rbox(.2,.34,.09,.035),color,PINTURA,{at:P(0,.3,.13).toArray(),rot,rough:.8});k.add(rbox(.17,.14,.07,.03),'#e8e6df',PINTURA,{at:P(0,.6,.125).toArray(),rot,rough:.8})
 for(const s of [-1,1])k.bar(P(.06*s,.72,-.1),V(x,y,z).add(V(.24*s,0,-.46).applyEuler(new T.Euler(0,a,0))),.008,'#9a9a98',PINTURA,{metal:.9,rough:.35})
 for(let i=0;i<9;i++){const b=i*2.4,r=.03+.06*((i%3)/2),l=1+.05*(i%4),o=P(sin(b)*r,.7,cos(b)*r),t=P(sin(b)*r*1.5,l+.02,cos(b)*r*1.5);k.bar(o,t,.0055,i<3?'#22262a':'#c8cbcc',PINTURA,{metal:i<3?0:1,rough:.3})
  if(i<3)k.add(new T.SphereGeometry(.052,12,9),['#22262a','#a8322f','#e6e2d8'][i],PINTURA,{at:t.toArray(),scale:[1,.8,1.15],rough:.55});else k.add(rbox(.075,.045,.012,.005),'#d2d4d4',PINTURA,{at:t.toArray(),rot:[0,b,.3],metal:1,rough:.25})}
 k.add(new T.TorusGeometry(.16,.014,6,16,PI*1.2),DARK,PINTURA,{at:P(-.1,.55,-.06).toArray(),rot:[0,a+PI/2,PI/2-.6]})
}
function cart(k,x,y,z,a,color,worn=0){
 const q=new T.Euler(0,a,0),P=(u,v,w)=>V(u,v,w).applyEuler(q).add(V(x,y,z)).toArray(),add=(g,c,kind,u,v,w,o={})=>k.add(g,c,kind,{...o,at:P(u,v,w),rot:[o.rx||0,a,o.rz||0]})
 const body=surface(20,26,(u,v)=>{const t=v*2.35-1.15,b=(u-.5)*2,w=.56-.07*max(0,t-.75)**1.2,yy=t>.45?.62+.1*sin((1.2-t)/.75*PI*.6)-.32*max(0,t-.85)**1.5:t>-.28?.34:.6;return V(Math.sign(b)*abs(b)**.45*w,.3+(yy-.3)*(1-abs(b)**8),t)})
 add(body,color,PINTURA,0,0,0,{rough:.28+worn*.4});add(rbox(1.06,.06,2.1,.03),DARK,PINTURA,0,.27,0,{rough:.8});add(rbox(.9,.12,.05,.02),DARK,PINTURA,0,.36,1.2,{rough:.8})
 add(rbox(1,.13,.5,.05),'#d8cfba',PINTURA,0,.72,-.42,{rough:.65});add(rbox(1,.42,.11,.05),'#d8cfba',PINTURA,0,.99,-.7,{rough:.65,rx:-.14});add(rbox(1.02,.4,.5,.05),color,PINTURA,0,.47,-.5,{rough:.3})
 for(const s of [-1,1]){
  for(const [u,v,w,g] of [[s*.5,.6,.93,-.16],[s*.5,.72,-.8,.05]]){const b=V(...P(u,v,w)),t=V(...P(s*.49,1.86,w+g));k.bar(b,t,.017,'#d9dad6',PINTURA,{metal:.6,rough:.35})}
  for(const w of [.83,-.78]){add(new T.TorusGeometry(.165,.068,10,22).rotateY(PI/2),'#15171a',PINTURA,s*.5,.23,w,{rough:.9});const o=P(s*.5,.23,w);k.add(cyl(.105,.105,.11,16),'#cfd1cf',PINTURA,{at:o,rot:[0,a,PI/2],metal:.8,rough:.3})}
  add(new T.SphereGeometry(.062,14,10),'#f4f0da',PINTURA,s*.33,.6,1.12,{rough:.12,scale:[1,1,.5]});add(rbox(.1,.05,.02,.01),'#8d1f1a',PINTURA,s*.42,.62,-1.14,{rough:.2})
 }
 add(surface(14,14,(u,v)=>{const X=(u-.5)*1.18,Z=(v-.5)*1.95;return V(X,.045*(1-(2*u-1)**4)*(1-(2*v-1)**4),Z)}),'#eceae2',PINTURA,0,1.87,.02,{rough:.4});add(rbox(1.2,.035,1.97,.015),'#75736c',PINTURA,0,1.86,.02,{rough:.4})
 add(new T.TorusGeometry(.17,.015,8,24),DARK,PINTURA,-.25,1.02,.2,{rx:-.95});k.bar(V(...P(-.25,1.02,.2)),V(...P(-.25,.66,.52)),.018,DARK)
 for(const s of [-1,1])bag(k,...P(s*.25,.52,-.98),a+PI,s>0?'#1f3350':'#8f2f2c')
}
function rake(k,x,z,a){const y=H(x,z)+.03,d=V(sin(a),0,cos(a)),e=V(x,y,z).addScaledVector(d,1.55);e.y=H(e.x,e.z)+.04;k.bar(V(x,y,z),e,.013,'#d9d3bd',MADERA);const s=V(d.z,0,-d.x),b=e.clone().addScaledVector(s,.3),c=e.clone().addScaledVector(s,-.3);k.bar(b,c,.018,GREEN);for(let i=0;i<9;i++){const p=b.clone().lerp(c,i/8);k.bar(p,p.clone().add(V(d.x*.02,-.07,d.z*.02)),.005,GREEN,PINTURA,{n:4})}}
function fence(k,pts,color=WOOD){
 let last;for(let i=0;i<pts.length-1;i++){const a=V(pts[i][0],0,pts[i][1]),b=V(pts[i+1][0],0,pts[i+1][1]),n=max(1,Math.round(a.distanceTo(b)/2.6))
  for(let j=i?1:0;j<=n;j++){const p=a.clone().lerp(b,j/n);p.y=H(p.x,p.z);if(!free(p.x,p.z)){last=null;continue}
   k.add(cyl(.06,.07,1.35,9),color,MADERA,{at:[p.x,p.y+.5,p.z],rot:[(rnd()-.5)*.08,rnd()*6,(rnd()-.5)*.08]})
   if(last)for(const h of [.48,.92])k.bar(last.clone().setY(last.y+h+(rnd()-.5)*.05),p.clone().setY(p.y+h+(rnd()-.5)*.05),.045,color,MADERA,{flat:.05})
   last=p}}
}
function boat(k,x,y,z,e,paint,wreck){
 const q=new T.Euler(...e,'YXZ'),o=V(x,y,z),tf=g=>{g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(q));g.translate(x,y,z);return g},L=4.2
 const hull=(u,v,k2=1)=>{const t=v*2-1,w=.72*(1-max(0,t)**2.6)*(1-.28*max(0,-t)**3),a=(u-.5)*PI,d=.6+.16*t*t+.1*max(0,t);return V(sin(a)*w*k2*1,d-cos(a)**.7*(d-.02-.1*max(0,t)**4)*k2,t*L/2)}
 const strakes=(X,Y)=>.8+.2*Math.abs(sin(Y*22))
 k.add(tf(surface(22,34,(u,v)=>hull(min(1,max(0,u)),v))),paint,PINTURA,{rough:.65,shade:strakes});k.add(tf(surface(22,34,(u,v)=>hull(u,v,.94))),'#8a7355',MADERA)
 for(const s of [0,1]){const pts=Array.from({length:12},(_,i)=>hull(s,i/11).applyEuler(q).add(o));k.add(sweep(pts,()=>.035,{n:24,m:7}),'#6a4a2e',MADERA)}
 for(const t of [-.55,.02,.5]){const w=1.3*(1-max(0,t)**2.6)-.06;k.add(tf(rbox(w,.04,.26,.012).translate(0,.46,t*L/2)),WOOD,MADERA)}
 k.add(tf(rbox(1.0,.55,.05,.02).translate(0,.45,-L/2+.02)),paint,PINTURA,{rough:.65})
 for(const s of wreck?[1]:[-1,1]){const a=V(.35*s,.56,.9).applyEuler(q).add(o),b=V(.5*s,.6,-1.5).applyEuler(q).add(o);k.bar(a,b,.022,'#b08a5a',MADERA);k.add(rbox(.13,.5,.02,.01),'#b08a5a',MADERA,{at:b.toArray(),rot:[PI/2+e[0],e[1],0,'YXZ']})}
}
// Veleros de la costa lejana. Las dos velas se curvan sobre sus cabos.
// Una malla por barco, compartida por el reflejo y la vista principal.
function sailboat(trim){
 const k=new Kit()
 k.add(surface(10,16,(u,v)=>{
  const a=PI*u,t=2*v-1,beam=1.62*(1-max(t,0)**2.3)*(.92+.08*t)
  return V(-cos(a)*beam,.97+.3*t*t-1.43*sin(a),5.62*t)
 }),'#efe7d6',PINTURA,{rough:.49})
 k.bar(V(0,.7,1.3),V(0,15,1.3),.085,'#e1e3df',PINTURA,{metal:.61,rough:.37})
 k.bar(V(0,1.81,1.3),V(0,1.81,-4.55),.084,'#624a36',MADERA)
 for(const d of [-1,1]){
  const point=(u,v)=>V((.33*u+.82*sin(u*PI))*(1-v),1.84+(d===1?11.6:12.87)*v,1.3+d*(d===1?4:5.72)*u*(1-v))
  for(const [a,b,c] of [[.01,.49,'#ede4ca'],[.49,.56,trim],[.56,.985,'#f8f4e6']])
   k.add(surface(7,3,(u,v)=>point(u,a+(b-a)*v)),c,PINTURA,{rough:.91})
  k.bar(V(0,14.98,1.3),V(0,1,5*d),.023,'#615e54',PINTURA)
 }
 k.add(rbox(1.93,.74,3.15,.21),'#c5cbc7',PINTURA,{at:[0,1.14,-.62]})
 k.add(rbox(2,.26,2.27,.11),'#23313b',PINTURA,{at:[0,1.23,-.79],rough:.23})
 return k
}

function dock(k,x,z,a,level,len){
 const d=V(sin(a),0,cos(a)),s=V(d.z,0,-d.x),y=level+.5
 for(let i=0;i<len/.22;i++){const p=V(x,y,z).addScaledVector(d,i*.22);k.add(rbox(1.7+rnd()*.08,.05,.19,.012),'#77634b',MADERA,{at:[p.x,p.y+(rnd()-.5)*.012,p.z],rot:[0,a+(rnd()-.5)*.03,0]})}
 for(const u of [-.75,.75]){k.bar(V(x,y-.07,z).addScaledVector(s,u),V(x,y-.07,z).addScaledVector(d,len).addScaledVector(s,u),.06,'#5f4c38',MADERA,{flat:.1})
  for(let t=.6;t<=len;t+=2.2){const p=V(x,0,z).addScaledVector(d,t).addScaledVector(s,u*1.12),b=H(p.x,p.z)-.4,h=y+.45-b;k.add(cyl(.085,.1,h,10),'#54422f',TRONCO,{at:[p.x,b+h/2,p.z]})}}
}
function gable(k,w,d,h,y,color,over=.5){ // techo a dos aguas
 const l=hypot(d/2+over,h)
 for(const s of [-1,1])k.add(rbox(w+over*2,.09,l,.02),color,TEJA,{at:[0,y+h/2,s*(d/2+over)/2],rot:[s*atan2(h,d/2+over),0,0],rough:.8})
 for(const s of [-1,1]){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([s*w/2,y,-d/2,s*w/2,y,d/2,s*w/2,y+h*d/(d+2*over),0],3));g.setIndex([0,1,2]);g.computeVertexNormals();k.add(g,'#d9d2c2',PINTURA,{rough:.9})}
 k.add(rbox(w+over*2,.12,.2,.05),color,TEJA,{at:[0,y+h+.02,0]})
}
function windowAt(k,x,y,z,w,h,ry,lit=.06,frame='#4a3626'){
 const q=new T.Euler(0,ry,0),P=(u,v,n)=>V(u,v,n).applyEuler(q).add(V(x,y,z)).toArray(),A=(g,c,kind,u,v,n,o)=>k.add(g,c,kind,{...o,at:P(u,v,n),rot:[0,ry,0]})
 A(new T.BoxGeometry(w,h,.02),lit?'#ffc27a':'#1a2428',lit?LUZ:PINTURA,0,0,0,{rough:.08,metal:lit||.2})
 for(const s of [-1,1]){A(rbox(.09,h+.18,.1,.015),frame,MADERA,s*(w/2+.02),0,.03);A(rbox(w+.18,.09,.1,.015),frame,MADERA,0,s*(h/2+.02),.03)}
 A(rbox(.045,h,.05,.01),frame,MADERA,0,0,.03);A(rbox(w,.045,.05,.01),frame,MADERA,0,0,.03);A(rbox(w+.3,.06,.2,.02),frame,MADERA,0,-h/2-.1,.08)
}
function clubhouse(k,low){ // base de piedra, galería y tejas; el frente mira a +z
 const W=17,D=8,y0=.5
 k.box(W+.5,y0-low,D+.5,'#8d8577',PIEDRA,0,(y0+low)/2,0);k.box(W+.5,.35+y0-low,3.4,'#8d8577',PIEDRA,0,(y0-.1+low)/2,D/2+1.6);k.box(W,3.1,D,'#e6dfcd',PINTURA,0,y0+1.55,0,{rough:.9,r:.05})
 k.box(W+.06,.9,D+.06,'#8d8577',PIEDRA,0,y0+.45,0);gable(k,W,D,2.7,y0+3.1,'#a4492f',.7)
 k.add(rbox(W+1.2,.08,3.9,.02),'#a4492f',TEJA,{at:[0,y0+2.78,D/2+1.75],rot:[.19,0,0]})
 for(let i=0;i<7;i++){const x=(i/6-.5)*(W-.4);k.add(rbox(.2,2.55,.2,.03),'#5a4130',MADERA,{at:[x,y0+1.2,D/2+3.1]});k.add(rbox(.12,.12,1.1,.02),'#5a4130',MADERA,{at:[x,y0+2.35,D/2+2.75],rot:[.5,0,0]})}
 k.box(W+.1,.2,.2,'#5a4130',MADERA,0,y0+2.5,D/2+3.1)
 for(const x of [-6.4,-3.6,3.6,6.4])windowAt(k,x,y0+1.75,D/2+.03,1.5,1.3,0);for(const s of [-1,1])windowAt(k,s*(W/2+.03),y0+1.75,0,1.6,1.3,s*PI/2)
 k.box(1.9,2.3,.1,'#5d3d26',MADERA,0,y0+1.15,D/2+.05);for(const s of [-1,1])k.box(.6,1.2,.03,'#ffc27a',LUZ,s*.45,y0+1.4,D/2+.11,{metal:.07});k.add(new T.SphereGeometry(.04,10,8),'#c9a14a',PINTURA,{at:[.08,y0+1.1,D/2+.14],metal:1,rough:.25})
 k.box(1.3,3.4,1.1,'#8d8577',PIEDRA,-5,y0+5,-1.2);k.box(1.5,.18,1.3,'#6e675c',PIEDRA,-5,y0+6.75,-1.2)
 for(let i=0;i<3;i++)k.box(3,.17,.9,'#9a9283',PIEDRA,0,y0-.15-i*.17,D/2+3.5+i*.35)
 for(const [i,x] of [-6,-2.6,2.8,6.2].entries()){const z=D/2+6+(i%2)*1.2,y=-.1;k.add(cyl(.5,.5,.04,22),'#e9e4d8',PINTURA,{at:[x,y+.74,z],rough:.4});k.bar(V(x,y-.5,z),V(x,y+2.5,z),.028,'#d8d4c8',PINTURA,{rough:.5})
  k.add(surface(32,5,(u,v)=>{const a=u*2*PI,r=v*1.5*(1-.06*abs(sin(a*4)));return V(sin(a)*r,2.55-v*v*.2-v*.36,cos(a)*r)}),i%2?'#e7dfc9':'#2c5a44',PINTURA,{at:[x,y,z],rough:.9})
  for(let c=0;c<3;c++){const a=c*2.1+i,X=x+sin(a)*.95,Z=z+cos(a)*.95;k.add(rbox(.42,.04,.42,.015),WOOD,MADERA,{at:[X,y+.45,Z],rot:[0,a,0]});k.add(rbox(.42,.42,.035,.015),WOOD,MADERA,{at:[X+sin(a)*.2,y+.72,Z+cos(a)*.2],rot:[-.12,a,0,'YXZ']});for(const [u,w] of [[-.17,-.17],[.17,-.17],[-.17,.17],[.17,.17]])k.bar(V(X+u,y-.3,Z+w),V(X+u,y+.44,Z+w),.015,DARK,PINTURA,{n:6})}}
}
function lighthouse(k){
 const R=h=>2.5-.95*(h/17)**.8;for(let i=0;i<5;i++){const a=i*3.4,b=a+3.4;k.add(lathe(Array.from({length:7},(_,j)=>{const h=a+(b-a)*j/6;return [R(h),h]}),40),i%2?'#b8372c':'#ece6da',PINTURA,{rough:.75})}
 k.add(lathe([[0,-5],[3.6,-5],[3.4,.2],[2.6,.5],[0,.5]],32),'#857c70',PIEDRA);k.add(lathe([[1.5,17],[2.3,17.15],[2.35,17.4],[1.3,17.45]],40),'#ece6da',PINTURA)
 for(let i=0;i<20;i++){const a=i/20*2*PI;k.bar(V(sin(a)*2.22,17.4,cos(a)*2.22),V(sin(a)*2.22,18.4,cos(a)*2.22),.025,DARK,PINTURA,{metal:.7,n:6})}
 for(const h of [17.9,18.4])k.add(new T.TorusGeometry(2.22,.03,6,48),DARK,PINTURA,{at:[0,h,0],rot:[PI/2,0,0],metal:.7})
 k.add(cyl(1.12,1.12,1.9,24,true),'#ffd9a0',LUZ,{at:[0,18.4,0],metal:.45});for(let i=0;i<8;i++){const a=i/8*2*PI;k.bar(V(sin(a)*1.16,17.4,cos(a)*1.16),V(sin(a)*1.16,19.4,cos(a)*1.16),.04,DARK)}
 k.add(lathe([[1.45,19.35],[1.35,19.5],[.9,20.2],[.2,20.7],[.12,21],[.05,21.9],[0,21.9]],32),'#8e2c24',PINTURA,{metal:.4,rough:.45})
 for(const [h,a] of [[4,.4],[8.5,.9],[13,.2]])windowAt(k,sin(a)*(R(h)+.02),h,cos(a)*(R(h)+.02),.6,.95,a,.1)
 k.box(1.1,2.1,.14,'#4c3322',MADERA,0,1.5,2.52);k.box(5,2.7,4,'#ece6da',PINTURA,-5.2,1.1,-.8,{rough:.9});k.box(5.1,3,4.1,'#857c70',PIEDRA,-5.2,-1.4,-.8)
 const h=new Kit();gable(h,5,4,1.5,0,'#8e3a2c',.35);h.p.forEach((v,i)=>k.p.push(v+[-5.2,2.45,-.8][i%3]));const b=k.n.length/3;for(const n of ['n','c','s','q'])for(const v of h[n])k[n].push(v);for(const i of h.i)k.i.push(i+b)
 windowAt(k,-5.2,1.5,1.23,1,.9,0,.09)
}
function cabin(k,low){
 const W=7,D=5.4;k.box(W+.6,.5-low,D+.6,'#6f6a60',PIEDRA,0,(.5+low)/2,0)
 for(let i=0;i<10;i++){const y=.64+i*.27;for(const s of [-1,1]){k.add(cyl(.145,.15,W+.7,12),'#6b4a30',TRONCO,{at:[0,y,s*D/2],rot:[0,0,PI/2]});k.add(cyl(.145,.15,D+.7,12),'#6b4a30',TRONCO,{at:[s*W/2,y+.13,0],rot:[PI/2,0,0]})}}
 k.box(W-.1,2.7,D-.1,'#3b2a1d',MADERA,0,1.9,0,{r:.02});gable(k,W,D,2.3,3.3,'#46382c',.75)
 for(const x of [-2.1,2.1])windowAt(k,x,1.85,D/2+.17,1.05,.95,0,.16);for(const s of [-1,1])windowAt(k,s*(W/2+.17),1.85,0,1.05,.95,s*PI/2,.16)
 k.box(1,2.05,.1,'#4d3320',MADERA,0,1.55,D/2+.16);k.box(1,5.2,.9,'#6f6a60',PIEDRA,W/2+.45,2.6+low/2,-.6);k.box(3.2,.12,1.9,'#6b563e',MADERA,0,.45,D/2+1.1)
 for(let i=0;i<46;i++)k.add(cyl(.085,.085,.5,8),'#8a6a48',TRONCO,{at:[-W/2-.55,.1+floor(i/9)*.165+.08,-1.4+(i%9)*.18+(floor(i/9)%2)*.09],rot:[0,0,PI/2]}) // leña apilada
 for(const s of [-1,1])k.bar(V(s*1.5,.5,D/2+1.9),V(s*1.5,3.1,D/2+1.9),.08,'#5d432c',TRONCO)
}
function mill(k){ // molino de campo: torre reticulada y tanque
 const h=11,C=[[-1,-1],[1,-1],[1,1],[-1,1]],at=(i,t)=>V(C[i%4][0]*(1.5-1.2*t),t*h,C[i%4][1]*(1.5-1.2*t)),M={metal:.75,rough:.6,n:6}
 for(let i=0;i<4;i++){k.bar(at(i,-.04),at(i,1),.05,'#85827a',PINTURA,M);for(let j=0;j<5;j++){k.bar(at(i,j/5),at(i+1,(j+1)/5),.022,'#85827a',PINTURA,M);k.bar(at(i+1,j/5),at(i,(j+1)/5),.022,'#85827a',PINTURA,M);k.bar(at(i,(j+1)/5),at(i+1,(j+1)/5),.028,'#85827a',PINTURA,M)}}
 k.box(1.3,.06,1.3,WOOD,MADERA,0,h,0);k.bar(V(0,0,0),V(0,h,0),.03,'#6f6c66',PINTURA,M)
 k.add(lathe([[0,0],[2.1,0],[2.15,.1],[2.1,1.5],[2.16,1.55],[2,1.56],[1.98,1.3],[0,1.3]],36),'#8f8c84',PINTURA,{at:[5,0,.6],metal:.55,rough:.65});k.add(cyl(1.97,1.97,.02,32),'#14302e',PINTURA,{at:[5,1.32,.6],rough:.05,metal:.3});k.bar(V(0,1.7,0),V(4,1.75,.5),.04,'#85827a',PINTURA,M)
}
function rotor(){const k=new Kit(),M={metal:.75,rough:.5};for(let i=0;i<18;i++){const a=i/18*2*PI;k.add(surface(3,6,(u,v)=>{const r=.45+v*1.25,w=(.1+.13*v)*(u-.5)*2;return V(w,r,.05*w*3+.04*sin(v*PI))}),'#a5a29a',PINTURA,{...M,rot:[0,0,a]})}
 for(const r of [.6,1.45])k.add(new T.TorusGeometry(r,.015,5,40),'#85827a',PINTURA,M);k.add(cyl(.11,.11,.5,12),'#85827a',PINTURA,{...M,at:[0,0,-.15],rot:[PI/2,0,0]});k.bar(V(0,0,-.3),V(0,0,-2),.03,'#85827a',PINTURA,M);k.add(rbox(.02,.75,.95,.005),'#a04432',PINTURA,{at:[0,0,-2.2],rough:.6});return k.geometry()}
function ropeBridge(k,a,b){
 const L=a.distanceTo(b),d=V().subVectors(b,a).setY(0).normalize(),s=V(d.z,0,-d.x),yaw=atan2(d.x,d.z),sag=L*.055,at=t=>a.clone().lerp(b,t).add(V(0,-4*sag*t*(1-t),0)),n=floor(L/.34)
 for(let i=0;i<=n;i++){if(i%23===17)continue;const p=at(i/n);k.add(rbox(1.5+rnd()*.1,.05,.27,.012),'#7d6449',MADERA,{at:p.toArray(),rot:[(rnd()-.5)*.08,yaw+(rnd()-.5)*.05,(rnd()-.5)*.04]})}
 for(const u of [-.8,.8])for(const h of [-.04,1]){const pts=Array.from({length:14},(_,i)=>at(i/13).addScaledVector(s,u).add(V(0,h,0)));k.add(sweep(pts,()=>.03,{n:50,m:6}),'#a18a62',MADERA)}
 for(let i=1;i<n;i+=4)for(const u of [-.8,.8]){const p=at(i/n).addScaledVector(s,u);k.bar(p,p.clone().add(V(0,1,0)),.012,'#a18a62',MADERA,{n:5})}
 for(const e of [a,b])for(const u of [-.85,.85]){const p=e.clone().addScaledVector(s,u);k.add(cyl(.11,.13,2.4,10),'#5d4630',TRONCO,{at:[p.x,p.y+.35,p.z]})}
}
function skull(k,x,y,z,a){k.add(new T.SphereGeometry(.12,14,10),'#e4dcc8',PINTURA,{at:[x,y+.1,z],rot:[.5,a,0],scale:[1,.85,1.1],rough:.85});k.add(cyl(.045,.085,.3,10),'#e4dcc8',PINTURA,{at:[x+sin(a)*.2,y+.06,z+cos(a)*.2],rot:[PI/2,a,0,'YXZ'],rough:.85})
 for(const s of [-1,1]){const r=V(cos(a)*s,0,-sin(a)*s),p=V(x,y+.14,z);k.add(sweep([p.clone().addScaledVector(r,.08),p.clone().addScaledVector(r,.25).add(V(0,.02,0)),p.clone().addScaledVector(r,.38).add(V(0,.14,0))],t=>.03*(1-t*.9),{n:10,m:7}),'#bfb39a',PINTURA)}}

// --- Plantas y piedras ---------------------------------------------------
function blade(k,a,len,w,lean,c,{fold=.25,droop=1,base=0,seg=6}={}){
 const d=V(sin(a),0,cos(a)),s=V(d.z,0,-d.x)
 k.add(surface(2,seg,(u,v)=>{const q=(u-.5)*2,W=w*(1-v)**.55*min(1,v*5+.45),r=base+len*(sin(lean)*v+droop*.35*v*v*v),y=len*(cos(lean)*v-droop*.42*v**2.6);return V().addScaledVector(d,r).addScaledVector(s,q*W).add(V(0,y+abs(q)*W*fold,0))}),c,PLANTA,{rough:.65,shade:(x,y)=>.55+.6*min(1,y/len*1.4)})
}
const PLANTS={
 cortadera(){const k=new Kit();for(let i=0;i<46;i++)blade(k,i*2.399,1.1+rnd()*.7,.012,.25+rnd()*.75,'#6d7a3c',{droop:1.5,base:rnd()*.14});for(let i=0;i<7;i++){const a=i*.9+rnd(),l=.12+rnd()*.28,h=1.9+rnd()*.7,d=V(sin(a),0,cos(a)),e=d.clone().multiplyScalar(l*2).setY(h);k.bar(d.clone().multiplyScalar(.05),e,.007,'#b5a368',PLANTA,{n:4})
   for(let j=0;j<3;j++)k.add(surface(2,7,(u,v)=>{const q=(u-.5)*2;return V(q*.075*sin(PI*min(1,v*.92+.08))**.8,v*.62,.05*v*v)}),'#e9dcc0',PLANTA,{at:e.clone().add(V(0,-.12,0)).toArray(),rot:[.22*cos(a),a+j*1.05,-.22*sin(a)],rough:1})}return k.geometry()},
 helecho(){const k=new Kit();for(let i=0;i<9;i++){const a=i*.698+rnd()*.3,L=.55+rnd()*.25,d=V(sin(a),0,cos(a)),s=V(d.z,0,-d.x),P=t=>V().addScaledVector(d,L*(.25*t+.7*t*t)).add(V(0,L*(1.05*t-.85*t*t),0)),p=[],ix=[]
   for(let j=1;j<17;j++){const t=j/17,o=P(t),w=L*.34*sin(PI*(t*.82+.14))*(1-.2*t);for(const q of [-1,1]){const b=p.length/3,e=o.clone().addScaledVector(s,q*w).addScaledVector(d,w*.3).add(V(0,-w*.22,0)),f=P(t+.045);p.push(o.x,o.y,o.z,e.x,e.y,e.z,f.x,f.y,f.z);ix.push(b,q>0?b+1:b+2,q>0?b+2:b+1)}}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();for(let q=0;q<g.attributes.normal.count;q++)g.attributes.normal.setXYZ(q,0,1,0);k.add(g,'#3f6a26',PLANTA,{rough:.7,shade:(x,y)=>.65+.6*y/L})}return k.geometry()},
 agave(){const k=new Kit();for(let i=0;i<26;i++){const t=i/26;blade(k,i*2.399,.75-.25*t,.075,1.25-1.05*t,'#5f7f6c',{droop:-.35,fold:.75,seg:8})}return k.geometry()},
 saguaro(){const k=new Kit(),rib={ribs:14,depth:.2,m:56},tip=t=>t>.94?sqrt(max(0,1-((t-.94)/.06)**2))*.98+.02:1,C='#4c6238';k.add(sweep([V(0,-.3,0),V(.03,1.8,0),V(-.02,3.6,.03),V(0,5.2,0)],t=>.27*(.82+.25*sin(t*PI*.85))*tip(t),{...rib,n:26}),C,PLANTA,{rough:.75,shade:(x,y,z)=>.5+.62*min(1,hypot(x,z)/.27)})
  for(const [y,a,h,l] of [[1.9,.4,1.7,.62],[2.5,3.4,1.5,.55],[2.9,1.9,.8,.5]]){const d=V(sin(a),0,cos(a));k.add(sweep([V(0,y,0),d.clone().multiplyScalar(l*.7).setY(y+.05),d.clone().multiplyScalar(l).setY(y+.45),d.clone().multiplyScalar(l*1.02).setY(y+.45+h)],t=>.165*tip(t),{...rib,n:22,m:44}),C,PLANTA,{rough:.75,shade:(x,Y,z)=>.75})}
  const g=k.geometry(),s=g.attributes.surf;for(let i=0;i<s.count;i++)s.setX(i,PINTURA);return g},
 barril(){const k=new Kit();k.add(sweep([V(0,-.1,0),V(0,.25,0),V(0,.62,0)],t=>.3*sqrt(max(.02,1-abs(t*2-1)**3)),{n:14,m:80,ribs:20,depth:.2}),'#5b6f35',PINTURA,{rough:.8});for(let i=0;i<9;i++)k.add(new T.SphereGeometry(.035,7,5),'#d2a13a',PINTURA,{at:[sin(i*2.4)*.1,.63,cos(i*2.4)*.1],scale:[1,1.2,1]});return k.geometry()},
 matorral(){const k=new Kit();for(let i=0;i<60;i++)blade(k,i*2.399,.35+rnd()*.4,.008,.2+rnd()*1.1,rnd()<.5?'#8f8452':'#77713f',{droop:.5,base:rnd()*.12,seg:4});return k.geometry()},
 junco(){const k=new Kit();for(let i=0;i<26;i++)blade(k,i*2.399,1.1+rnd()*.8,.011,.04+rnd()*.28,'#55692f',{droop:.35,base:rnd()*.3,seg:5});for(let i=0;i<5;i++){const a=i*1.3,x=sin(a)*.2,z=cos(a)*.2,h=1.4+rnd()*.5;k.bar(V(x*.5,0,z*.5),V(x,h,z),.006,'#7c7a45',PLANTA,{n:4});k.add(new T.CapsuleGeometry(.02,.13,3,8),'#4a2f1c',PLANTA,{at:[x,h+.02,z]})}return k.geometry()},
 hongos(){const k=new Kit();for(let i=0;i<6;i++){const a=i*2.4,r=.05+.09*rnd(),h=.06+rnd()*.07;k.add(cyl(.009,.013,h,8),'#d9cfb8',PINTURA,{at:[sin(a)*r,h/2,cos(a)*r]});k.add(new T.SphereGeometry(.035+.012*rnd(),12,7,0,2*PI,0,PI/2),'#8a3b22',PINTURA,{at:[sin(a)*r,h-.005,cos(a)*r],scale:[1,.7,1],rough:.35})}return k.geometry()},
 tronco(){const k=new Kit();k.add(sweep([V(-2.6,.24,0),V(-.8,.27,.07),V(1,.24,-.04),V(2.7,.2,.05)],t=>.31-.1*t,{n:26,m:18}),'#6a5440',TRONCO,{rough:.95});for(const [x,r] of [[-2.6,.31],[2.7,.21]])k.add(new T.CircleGeometry(r,18),'#b08d62',MADERA,{at:[x,x<0?.24:.2,x<0?0:.05],rot:[0,x<0?-PI/2:PI/2,0]});for(const [x,a] of [[-1,.5],[.6,-.7],[1.6,.2]])k.add(sweep([V(x,.3,0),V(x+.15,.65,a*.5),V(x+.35,.95,a)],t=>.065*(1-t*.75),{n:8,m:7}),'#6a5440',TRONCO);return k.geometry()},
 rodadora(){const k=new Kit();for(let i=0;i<46;i++){const n=V(rnd()-.5,rnd()-.5,rnd()-.5).normalize(),u=V(n.y,-n.x,.3).cross(n).normalize(),w=V().crossVectors(n,u),r=.26+.12*rnd(),a0=rnd()*6;k.add(sweep(Array.from({length:6},(_,j)=>V().addScaledVector(u,cos(a0+j*.45)*r*(.7+j*.06)).addScaledVector(w,sin(a0+j*.45)*r*(.7+j*.06)).addScaledVector(n,(rnd()-.5)*.1)),()=>.005,{n:7,m:3}),'#a58a58',MADERA)}return k.geometry()}
}

// Cartel del hoyo con plano dibujado desde los datos de la cancha.
function holeSign(h,i,course){
 const c=document.createElement('canvas');c.width=768;c.height=480;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,480);g.addColorStop(0,'#1b4632');g.addColorStop(1,'#123324');x.fillStyle=g;x.fillRect(0,0,768,480)
 x.strokeStyle='#e9dfc4';x.lineWidth=6;x.strokeRect(14,14,740,452);x.fillStyle='#e9dfc4';x.font='600 30px Georgia';x.fillText('Golf Serrano · '+course.name,44,66);x.font='700 170px Georgia';x.fillText(i+1,44,236);x.font='600 44px Georgia';x.fillText('Par '+h.par,44,318);x.fillText(Math.round(h.length)+' m',44,374)
 x.font='italic 34px Georgia';x.fillText(h.name.split(' · ').at(-1),44,430,310)
 // Encuadrar en el eje del golpe, incluyendo los codos de los pares cinco.
 const P=h.path,a=atan2(h.green.c[0]-h.tee.c[0],h.green.c[1]-h.tee.c[1])
 const path=[...P,...h.bunkers.map(b=>b.c)],xs=path.map(([u,v])=>-u*cos(a)+v*sin(a)),zs=path.map(([u,v])=>u*sin(a)+v*cos(a))
 const midX=(max(...xs)+min(...xs))/2,midZ=(max(...zs)+min(...zs))/2
 const cx=midZ*sin(a)-midX*cos(a),cz=midZ*cos(a)+midX*sin(a)
 const k=min(320/(max(...xs)-min(...xs)+36),362/(max(...zs)-min(...zs)+36),2.2)
 const M=(px,pz)=>{const u=px-cx,w=pz-cz,f=u*sin(a)+w*cos(a),r=-u*cos(a)+w*sin(a);return [560+r*k,240-f*k]}
 x.save();x.beginPath();x.rect(390,34,344,412);x.clip();x.fillStyle=course.id==='desierto'?'#a5673f':'#2d6a3c';x.fillRect(390,34,344,412)
 const inv=(X,Y)=>{const r=(X-560)/k,f=(240-Y)/k;return [cx+f*sin(a)-r*cos(a),cz+f*cos(a)+r*sin(a)]}
 x.fillStyle='#4a90a8';for(let X=390;X<734;X+=6)for(let Y=34;Y<446;Y+=6){const [u,w]=inv(X+3,Y+3);if(abs(u)<318&&abs(w)<318&&st.api.surface(u,w)==='water')x.fillRect(X,Y,6.5,6.5)}
 x.lineCap=x.lineJoin='round';x.strokeStyle='#7fb35a';x.lineWidth=h.fwW*2*k;x.beginPath();(h.fairway.length?h.fairway:P).forEach((p,j)=>x[j?'lineTo':'moveTo'](...M(...p)));x.stroke()
 // El contorno irregular reproduce la misma perturbación polar que el motor.
 for(const b of [h.green,...h.bunkers]){
  x.fillStyle=b===h.green?'#a9d67c':'#ead9ae';x.beginPath()
  for(let j=0;j<56;j++){
   const angle=j*PI/28,s=b.seed,f=1+.07*sin(3*angle+s)+.045*sin(5*angle+1.7*s)+.025*sin(8*angle+2.3*s)
   const u=cos(angle)*f*b.r[0],w=sin(angle)*f*b.r[1]
   x.lineTo(...M(b.c[0]+cos(b.rot)*u-sin(b.rot)*w,b.c[1]+sin(b.rot)*u+cos(b.rot)*w))
  }
  x.closePath();x.fill()
 }
 x.strokeStyle='#fff';x.lineWidth=3;x.setLineDash([10,9]);x.beginPath();P.forEach((p,j)=>x[j?'lineTo':'moveTo'](...M(...p)));x.stroke();x.setLineDash([]);const [fx,fy]=M(...h.pin);x.fillStyle='#e23b2e';x.fillRect(fx-1,fy-30,3,30);x.beginPath();x.moveTo(fx+2,fy-30);x.lineTo(fx+22,fy-22);x.lineTo(fx+2,fy-14);x.fill();x.fillStyle='#fff';x.fillRect(M(...h.tee.c)[0]-7,M(...h.tee.c)[1]-4,14,8);x.restore()
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t
}

export function buildProps({scene,world,Body}){
 const api=st.api,C=st.course,root=new T.Group(),mat=propMaterial({moss:{bosque:1,sierra:.55,costa:.25}[C.id]||0}),high=st.quality!=='low',density=high?1:.45
 root.name='utileria';scene.add(root);reseed({sierra:11,costa:23,bosque:37,desierto:59}[C.id])
 landscape(scene,api)
 const solid=(x,z,r,h,y=H(x,z))=>api.trees.colliders.push({x,z,trunkR:r,base:y-1,bottom:y+h-.5,top:y+h-.499,cr:1e-3})
 const put=(kit,{x=0,y=0,z=0,a=0,shadow=true,name=''}={})=>{const m=new T.Mesh(kit.isBufferGeometry?kit:kit.geometry(),mat);m.position.set(x,y,z);m.rotation.y=a;m.castShadow=shadow;m.receiveShadow=true;m.name=name;root.add(m);return m}
 const site=(x,z,r)=>{let lo=1e9,hi=-1e9;for(let i=0;i<24;i++){const a=i*.7854,q=r*(1+floor(i/8))/3,y=H(x+sin(a)*q,z+cos(a)*q);lo=min(lo,y);hi=max(hi,y)}return {lo,hi}}
 // Orilla de una laguna en una dirección, y rumbo hacia adentro.
 const shore=(p,a)=>{let r=0;while(r<120&&api.surface(p.c[0]+sin(a)*r,p.c[1]+cos(a)*r)==='water')r+=.4;return {x:p.c[0]+sin(a)*r,z:p.c[1]+cos(a)*r,a:a+PI}}
 // Apoya un objeto siguiendo la pendiente.
 const rest=(kit,x,z,a)=>{const m=put(kit,{x,y:H(x,z),z}),f=V(sin(a),0,cos(a)),s=V(f.z,0,-f.x),h=(d,q)=>H(x+d.x*q,z+d.z*q);f.y=(h(f,.9)-h(f,-.9))/1.8;s.y=(h(s,.5)-h(s,-.5));const u=V().crossVectors(f,s).normalize();f.normalize();s.crossVectors(u,f);m.position.y=(h(f,.9)+h(f,-.9))/2+.01;m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(s,u,f));return m}
 // Busca, cerca de un punto, el lugar más llano fuera del juego.
 const flat=(x,z,r,reach)=>{let best,b=1e9;for(let i=0;i<90;i++){const a=i*2.399,q=reach*sqrt(i/90),u=x+sin(a)*q,w=z+cos(a)*q;if(max(abs(u),abs(w))>300)continue;let ok=true;for(let j=0;j<12&&ok;j++)ok=free(u+sin(j*.5236)*r,w+cos(j*.5236)*r);if(!ok||!free(u,w))continue;const s=site(u,w,r),e=s.hi-s.lo+q*.012;if(e<b){b=e;best={x:u,z:w,...s}}}return best||{x,z,...site(x,z,r)}}
 const bodies=[],knock=(geo,half,mass,x,z,a,off)=>{
  const m=new T.Mesh(geo,mat);m.position.set(x,H(x,z),z);m.rotation.y=a;m.castShadow=m.receiveShadow=true;m.matrixAutoUpdate=false;m.updateMatrix();root.add(m)
  const b=world.add(new Body(m,half,mass,off));bodies.push({b,m,p:m.position.clone(),q:m.quaternion.clone()});return b
 }
 const lots=(geo,list,{shadow=true,tint=.16}={})=>{ // instancias agrupadas por zona para descartar lo que no se ve
  const cells=new Map();for(const p of list){const k=floor((p.x+400)/170)+','+floor((p.z+400)/170);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(p)}
  const q=new T.Quaternion(),e=new T.Euler(),m=new T.Matrix4(),c=new T.Color()
  for(const l of cells.values()){const I=new T.InstancedMesh(geo,mat,l.length);l.forEach((p,i)=>{m.compose(V(p.x,p.y??H(p.x,p.z)-(p.sink||0),p.z),q.setFromEuler(e.set(p.rx||0,p.a??rnd()*6.28,p.rz||0)),V(p.s,p.s*(p.sy||1),p.s));I.setMatrixAt(i,m);const t=1+(rnd()-.5)*2*tint;I.setColorAt(i,c.setRGB(t*(1+(rnd()-.5)*tint),t,t*(1-(rnd()-.5)*tint)))});I.castShadow=shadow;I.receiveShadow=true;I.computeBoundingSphere();root.add(I)}
 }
 const scatter=(n,test,make,reach=312)=>{const o=[];for(let i=0;i<n*40&&o.length<n*density;i++){const x=(rnd()*2-1)*reach,z=(rnd()*2-1)*reach,y=H(x,z);if(!free(x,z)||C.sea!==undefined&&y<C.sea+.6)continue;if(test&&!test(x,z,y))continue;o.push({x,z,...make(x,z,y)})}return o}
 const near=(x,z)=>{let d=1e9;for(const h of api.holes)for(let i=0;i<h.path.length-1;i++){const [a,b]=h.path[i],[c,e]=h.path[i+1],u=c-a,w=e-b,t=T.MathUtils.clamp(((x-a)*u+(z-b)*w)/(u*u+w*w),0,1);d=min(d,hypot(x-a-u*t,z-b-w*t))}return d}
 const steep=(x,z)=>hypot(H(x+1,z)-H(x-1,z),H(x,z+1)-H(x,z-1))/2

 // --- Lo que hay en cada hoyo ---
 // Una regleta por cartel al amanecer y al atardecer. Una sola fuente
 // local para el hoyo activo. El mapa modula la emisión de cada diodo.
 const lamps=[],twilight=C.sky.elev<15
 const light=twilight?new T.PointLight(0xffd49a,st.light.E*.13,2.4,2):null
 let diffuser
 if(light){
  light.name='Luz del cartel';root.add(light)
  const bytes=new Uint8Array(128*8*4)
  for(let y=0;y<8;y++)for(let x=0;x<128;x++){
   const t=.33+.67*Math.exp(-(((x%8)-3.5)**2+(y-3.5)**2)/8)
   bytes.set([255*t,243*t,225*t,255],(128*y+x)*4)
  }
  const tex=new T.DataTexture(bytes,128,8)
  tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true
  diffuser=new T.MeshStandardMaterial({emissive:0xffc682,emissiveIntensity:st.light.E*2.3,emissiveMap:tex,roughness:.38})
 }
 api.holes.forEach((h,i)=>{
  const t=V(sin(h.tee.ang),0,cos(h.tee.ang)),r=V(-t.z,0,t.x),c=V(h.tee.c[0],0,h.tee.c[1]),at=(R,F)=>{const p=c.clone().addScaledVector(r,R).addScaledVector(t,F);p.y=H(p.x,p.z);return p},back=h.tee.ang+PI,k=new Kit()
  let p=at(-h.tee.hw-1.7,8.6);const a=back+.5,d=V(cos(a),0,-sin(a))
  for(const s of [-1,1]){const q=p.clone().addScaledVector(d,s*.78),y=H(q.x,q.z);k.add(rbox(.1,2,.1,.015),'#5a4130',MADERA,{at:[q.x,y+.75,q.z],rot:[0,a,0]})}
  k.add(rbox(1.5,.95,.06,.02),'#5a4130',MADERA,{at:[p.x,p.y+1.15,p.z],rot:[0,a,0]});k.add(rbox(1.85,.07,.28,.02),'#46382c',TEJA,{at:[p.x,p.y+1.78,p.z],rot:[0,a,0]})
  const tx=holeSign(h,i,C),sm=new T.MeshStandardMaterial({map:tx,roughness:.55,emissive:0xffffff,emissiveMap:tx,emissiveIntensity:st.light.E*.022}),sign=new T.Mesh(new T.PlaneGeometry(1.4,.875),sm);sign.position.set(p.x+sin(a)*.034,p.y+1.15,p.z+cos(a)*.034);sign.rotation.y=a;sign.receiveShadow=true;root.add(sign);solid(p.x,p.z,.75,1.9)
  sign.name='Plano del hoyo '+(i+1)
  if(light){
   const lamp=new T.Mesh(new T.BoxGeometry(1.28,.031,.075),diffuser)
   lamp.position.set(0,.57,.071);lamp.name='Regleta';sign.add(lamp)
   lamps.push(V(0,.53,.35).applyQuaternion(sign.quaternion).add(sign.position))
  }
  p=at(h.tee.hw+2.8,4.2);bench(k,p.x,p.y,p.z,h.tee.ang-PI/2-.35);const g=at(h.tee.hw+2.5,2.5);bag(k,g.x,g.y,g.z,h.tee.ang+2.2,['#8f2f2c','#1f3350','#2f5a48'][i%3])
  const w=at(h.tee.hw+2.3,6);k.add(cyl(.045,.05,1,10),GREEN,PINTURA,{at:[w.x,w.y+.5,w.z]});k.add(rbox(.2,.34,.2,.05),'#b8322b',PINTURA,{at:[w.x,w.y+1.05,w.z],rot:[0,a,0],rough:.35});k.add(cyl(.012,.012,.3,6),'#c9cbc9',PINTURA,{at:[w.x,w.y+1.3,w.z],metal:1,rough:.3})
  const b=at(h.tee.hw+3.2,7.2);k.add(lathe([[0,0],[.2,0],[.24,.7],[.26,.72],[.22,.72],[.19,.1],[0,.08]],20),'#5d4630',MADERA,{at:b.toArray()})
  if(i!==1){const q=at(-h.tee.hw-4.4,-1.5),n=new Kit();cart(n,0,0,0,0,['#e9e6dc','','#2f5a48'][i]||'#e9e6dc');rest(n,q.x,q.z,h.tee.ang+.5);solid(q.x,q.z,.9,1.8)}
  for(const s of h.bunkers){for(let j=0;j<16;j++){const e=j*.3927+s.seed,R=max(...s.r)*1.18+1.2,x=s.c[0]+sin(e)*R,z=s.c[1]+cos(e)*R;if(free(x,z)){rake(k,x,z,e+1.4);break}}}
  put(k,{name:'hoyo'+(i+1)})
  // Conos, balde de práctica y estacas de distancia: se voltean con un pelotazo.
  const cone=new Kit();cone.add(rbox(.3,.03,.3,.01),'#1b1d1e',PINTURA,{at:[0,.015,0]});cone.add(lathe([[.115,.03],[.02,.46],[0,.465]],20),'#e0571c',PINTURA,{rough:.5});cone.add(lathe([[.084,.19],[.055,.31]],20),'#f2f0ea',PINTURA,{rough:.4,scale:[1.02,1,1.02]});const cg=cone.geometry()
  for(const [R,F] of [[-h.tee.hw-1.6,9],[-h.tee.hw-1.1,9.9],[h.tee.hw+1.6,9.6]]){const q=at(R,F);if(free(q.x,q.z))knock(cg,V(.14,.235,.14),1,q.x,q.z,rnd(),V(0,.235,0))}
  const bk=new Kit();bk.add(lathe([[0,0],[.12,0],[.155,.26],[.165,.265],[.15,.27],[.14,.2],[0,.2]],20),'#2d5f9a',PINTURA,{rough:.45});for(let j=0;j<16;j++)bk.add(new T.SphereGeometry(.0214,8,6),'#f2f1ec',PINTURA,{at:[sin(j*2.4)*.028*sqrt(j),.215+.01*(j%3),cos(j*2.4)*.028*sqrt(j)],rough:.3});{const q=at(h.tee.hw+1.5,3.4);knock(bk.geometry(),V(.14,.135,.14),1.4,q.x,q.z,0,V(0,.135,0))}
  for(const [m,col] of [[50,'#d6a728'],[100,'#c23a30'],[150,'#f2f1ec']]){let left=m,j=h.path.length-1;while(j>0){const s=hypot(h.path[j][0]-h.path[j-1][0],h.path[j][1]-h.path[j-1][1]);if(left<s)break;left-=s;j--}if(!j)continue
   const A=h.path[j],B=h.path[j-1],s=hypot(A[0]-B[0],A[1]-B[1]),dx=(B[0]-A[0])/s,dz=(B[1]-A[1])/s;for(let o=h.fwW+1;o<h.fwW+9;o++){const x=A[0]+dx*left-dz*o,z=A[1]+dz*left+dx*o;if(!free(x,z))continue;const s=new Kit();s.add(rbox(.09,1.25,.09,.015),col,PINTURA,{at:[0,.62,0],rough:.6});s.add(rbox(.094,.16,.094,.015),'#22272a',PINTURA,{at:[0,1.02,0]});knock(s.geometry(),V(.045,.625,.045),3,x,z,0,V(0,.625,0));break}}
 })

 // --- Rocas ---
 const rock=(n,test,size)=>{const G=[1.3,4.7,8.2].map(s=>{const k=new Kit();k.add(rockGeometry(s,high?4:3),'#'+new T.Color(...C.pal.rock).multiplyScalar(1.15).getHexString(),ROCA,{rough:.92});return k.geometry()}),l=scatter(n,(x,z,y)=>near(x,z)>17&&test(x,z,y),()=>({s:size(),sy:.75+rnd()*.5,rx:(rnd()-.5)*.5,rz:(rnd()-.5)*.5}));l.forEach(p=>{p.y=H(p.x,p.z)-p.s*.12;if(p.s>.7)solid(p.x,p.z,p.s*.85,p.s*.6)});G.forEach((g,i)=>lots(g,l.filter((_,j)=>j%3===i)))}
 const big=(a,b)=>()=>a+(b-a)*rnd()**3
 const tick=[]

 if(C.id==='sierra'){
  rock(150,()=>true,big(.25,2.2));lots(PLANTS.junco(),C.ponds.flatMap(p=>Array.from({length:70},(_,i)=>{const a=i*2.399,f=1.28+rnd()*.2;return {x:p.c[0]+cos(a+p.rot)*f*p.r[0],z:p.c[1]+sin(a+p.rot)*f*p.r[1],s:.7+rnd()*.5}})).filter(p=>free(p.x,p.z)&&rnd()<.6*density))
  lots(PLANTS.cortadera(),scatter(60,(x,z)=>near(x,z)>19,()=>({s:.6+rnd()*.5})))
  const f=flat(84,204,13,36),y=f.hi+.05,k=new Kit(),a=atan2(112-f.x,175-f.z);clubhouse(k,f.lo-y-1);k.box(17,f.hi-f.lo+.9,5.6,'#9a9283',PIEDRA,0,-.1-(f.hi-f.lo+.9)/2,10.6);put(k,{x:f.x,y,z:f.z,a,name:'casaClub'});for(let i=-2;i<=2;i++)solid(f.x+cos(a)*i*3.6,f.z-sin(a)*i*3.6,4.3,6,f.lo)
  const c=flat(f.x+sin(a)*13+cos(a)*13,f.z+cos(a)*13-sin(a)*13,3,9),e=new Kit(),e2=new Kit(),g=a+PI/2;cart(e,0,0,0,0,'#e9e6dc');cart(e2,0,0,0,0,'#b9c4b4');rest(e,c.x,c.z,g);rest(e2,c.x+cos(g)*2.1,c.z-sin(g)*2.1,g+.06);solid(c.x,c.z,1.6,1.8)
  const p=api.ponds[0],d=new Kit(),e0=shore(p,-.5),X=e0.x,Z=e0.z,A=e0.a;dock(d,X-sin(A)*2,Z-cos(A)*2,A,p.level,11);boat(d,X+sin(A)*6.5+cos(A)*1.95,p.level-.18,Z+cos(A)*6.5-sin(A)*1.95,[0,A+.12,.03],'#3f6f86');put(d,{name:'muelle'})
  const v=new Kit();fence(v,[[-178,235],[-178,170],[-172,110],[-166,70]]);put(v)
 }
 if(C.id==='costa'){
  let swell=0
  const fleet=[[355,133,-.57,'#37668a'],[409,208,.8,'#af4d2d'],[482,129,-.12,'#244967'],[395,-170,1.18,'#457468']]
   .map(([x,z,a,c],i)=>put(sailboat(c),{x,z,a,shadow:false,name:'Velero '+(i+1)}))
  tick.push(dt=>{
   swell+=dt
   fleet.forEach((m,i)=>{
    m.position.y=.07*sin(swell*1.55+2.39*i)
    m.rotation.z=.055+.036*sin(swell*.9+3.4*i)
    m.rotation.x=.024*sin(swell*1.38+i)
   })
  })
  rock(190,(x,z,y)=>y<3.2||steep(x,z)>.35||rnd()<.25,big(.3,2.6));lots(PLANTS.cortadera(),scatter(260,(x,z,y)=>near(x,z)>18&&y>4,()=>({s:.65+rnd()*.6})));lots(PLANTS.matorral(),scatter(220,(x,z,y)=>near(x,z)>16&&y>3,()=>({s:.8+rnd()*.7})))
  const q=V(262,H(262,-46),-46),k=new Kit();lighthouse(k);put(k,{x:q.x,y:q.y-.2,z:q.z,a:-1.9,name:'faro'});solid(q.x,q.z,2.5,18)
  const beam=new T.Mesh((()=>{const g=new T.CylinderGeometry(.5,9,90,28,1,true);g.translate(0,-45,0);g.rotateX(-PI/2+.015);const h=g.clone().rotateY(PI),n=new Kit();n.add(g,'#fff');n.add(h,'#fff');return n.geometry()})(),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{c:{value:V(1,.82,.55).multiplyScalar(st.light.E*.035)}},vertexShader:'varying vec3 p,n,v;void main(){p=position;n=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(position,1.);v=m.xyz;gl_Position=projectionMatrix*m;}',fragmentShader:'uniform vec3 c;varying vec3 p,n,v;void main(){float l=length(p)/90.,e=abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(c*pow(1.-min(l,1.),1.6)*smoothstep(0.,.9,e)*smoothstep(0.,.03,l),1.);}'}))
  beam.position.set(q.x,q.y+18.2,q.z);root.add(beam);tick.push(dt=>{beam.rotation.y+=dt*.55})
  // Bote abandonado en la caleta, redes y postes.
  let bx=140,bz=170,cost=9;for(let x=90;x<215;x+=2)for(let z=-150;z<235;z+=2){const y=H(x,z);if(y<.7||y>1.7||!free(x,z))continue;const q=steep(x,z),l=abs(H(x+4,z)+H(x-4,z)+H(x,z+4)+H(x,z-4)-4*y),c=q+l*.5+near(x,z)*.002;if(c<cost){cost=c;bx=x;bz=z}}
  const gx=H(bx+1.5,bz)-H(bx-1.5,bz),gz=H(bx,bz+1.5)-H(bx,bz-1.5),ya=atan2(-gx,-gz),b=new Kit();boat(b,bx,H(bx,bz)+.1,bz,[Math.atan(hypot(gx,gz)/3)*.8,ya+.25,.3],'#a8b4ad',true);{const c=bx+sin(ya+2.4)*7,d=bz+cos(ya+2.4)*7;boat(b,c,H(c,d)+.82,d,[-.05,ya+1.2,PI-.12],'#9a4a38')}for(let i=0;i<6;i++){const x=bx+sin(ya+PI)*7+cos(ya)*(i-2.5)*2.1,z=bz+cos(ya+PI)*7-sin(ya)*(i-2.5)*2.1;b.add(cyl(.08,.1,2,9),'#5f4c38',TRONCO,{at:[x,H(x,z)+.65,z],rot:[(rnd()-.5)*.2,0,(rnd()-.5)*.2]});if(i){const u=x-cos(ya)*2.1,w=z+sin(ya)*2.1;b.bar(V(u,H(u,w)+1.4,w),V(x,H(x,z)+1.4,z),.02,'#b7a47e',MADERA)}}put(b,{name:'bote'});st.boat=[bx,bz]
  const v=new Kit();fence(v,[[195,-215],[190,-160],[186,-110],[190,-60]],'#8d8069');put(v)
 }
 if(C.id==='bosque'){
  rock(240,()=>true,big(.25,2.4));lots(PLANTS.helecho(),scatter(1100,(x,z)=>near(x,z)>15.5&&near(x,z)<75,()=>({s:.8+rnd()*.9})),{shadow:false});lots(PLANTS.hongos(),scatter(160,(x,z)=>near(x,z)>14.5&&near(x,z)<40,()=>({s:.9+rnd()})),{shadow:false})
  const logs=scatter(46,(x,z)=>near(x,z)>19&&near(x,z)<80&&steep(x,z)<.22,()=>({s:.8+rnd()*.5,sink:.05}));lots(PLANTS.tronco(),logs);logs.forEach(p=>solid(p.x,p.z,.6,.5))
  const p=api.ponds[0];lots(PLANTS.junco(),Array.from({length:150},(_,i)=>{const a=i*2.399,f=1.27+rnd()*.2,c=cos(p.rot),s=sin(p.rot),u=cos(a)*f*p.r[0],w=sin(a)*f*p.r[1];return {x:p.c[0]+c*u-s*w,z:p.c[1]+s*u+c*w,s:.75+rnd()*.5}}).filter(q=>free(q.x,q.z)))
  const f=flat(p.c[0]-20,p.c[1]+56,7,26),y=f.hi+.02,a=atan2(p.c[0]-f.x,p.c[1]-f.z),k=new Kit();cabin(k,f.lo-y-.8);put(k,{x:f.x,y,z:f.z,a,name:'cabaña'});solid(f.x,f.z,3.6,5)
  const ch=V(3.95,5.4,-.6).applyEuler(new T.Euler(0,a,0)).add(V(f.x,y,f.z));let s=0;tick.push((dt,cam)=>{s-=dt;if(s<0&&cam.position.distanceTo(ch)<260){s=.22;st.fx?.add(ch.x,ch.y,ch.z,wind.uW.value.x*.35+(rnd()-.5)*.2,.75+rnd()*.3,wind.uW.value.y*.35+(rnd()-.5)*.2,.5+rnd()*.5,1,5.5,[.55,.55,.56],.2)}})
  const d=V(p.c[0]-f.x,0,p.c[1]-f.z).normalize();let q=V(f.x,0,f.z);for(let i=0;i<200&&api.surface(q.x,q.z)!=='water';i++)q.addScaledVector(d,.5);q.addScaledVector(d,-2.5);const m=new Kit();dock(m,q.x,q.z,a,p.level,9);const bo=q.clone().addScaledVector(d,6.5).add(V(d.z*1.9,0,-d.x*1.9));boat(m,bo.x,p.level-.18,bo.z,[0,a+.15,.02],'#5c6b3f');put(m,{name:'muelle'})
 }
 if(C.id==='desierto'){
  rock(300,()=>true,big(.22,2.8));const open=(x,z,y)=>near(x,z)>18&&y>8&&steep(x,z)<.3
  const S=scatter(95,open,()=>({s:.65+rnd()*.6}));lots(PLANTS.saguaro(),S,{tint:.08});S.forEach(p=>solid(p.x,p.z,.28*p.s,5*p.s));lots(PLANTS.barril(),scatter(120,open,()=>({s:.6+rnd()*.8})),{tint:.1});lots(PLANTS.agave(),scatter(170,open,()=>({s:.7+rnd()*.7})));lots(PLANTS.matorral(),scatter(620,(x,z,y)=>near(x,z)>15.5&&y>6,()=>({s:.8+rnd()*1.1})))
  const f=flat(-20,90,7,40),k=new Kit();mill(k);put(k,{x:f.x,y:f.lo+.1,z:f.z,a:.6,name:'molino'});solid(f.x,f.z,1.6,11);const r=new T.Mesh(rotor(),mat);r.position.set(f.x,f.lo+11.5,f.z);r.castShadow=true;r.rotation.order='YXZ';root.add(r)
  tick.push(dt=>{const w=wind.uW.value,s=w.length();r.rotation.y=atan2(w.x,w.y)+PI;r.rotation.z-=dt*(.4+s*.75)})
  const X=152;let z0=0,m=1e9;for(let z=-60;z<90;z++)if(H(X,z)<m){m=H(X,z);z0=z}let a=z0,b=z0;while(a>-120&&(steep(X,a)>.25||H(X,a)<12))a--;while(b<160&&(steep(X,b)>.25||H(X,b)<12))b++
  const g=new Kit();ropeBridge(g,V(X,H(X,a)+.25,a-.5),V(X,H(X,b)+.25,b+.5));put(g,{name:'puente'})
  const sk=new Kit();for(const [x,z] of [[-228,-74],[150,-58],[168,128]]){skull(sk,x,H(x,z),z,rnd()*6)}put(sk)
  const tw=PLANTS.rodadora(),T5=Array.from({length:5},(_,i)=>{const m=new T.Mesh(tw,mat);m.castShadow=true;m.position.set(api.holes[0].tee.c[0]+20+i*14,0,api.holes[0].tee.c[1]+(i-2)*9);root.add(m);return {m,v:0,y:0,s:1+rnd()*.7}})
  tick.push((dt,cam)=>{const w=wind.uW.value,s=w.length()+.01;for(const t of T5){const p=t.m.position,r=.34*t.s;t.m.scale.setScalar(t.s);p.x+=w.x*.5*dt;p.z+=w.y*.5*dt;t.v-=9.8*dt;t.y+=t.v*dt;if(t.y<0){t.y=0;t.v=t.v<-.4?-t.v*.35:rnd()<dt*2?.8+rnd()*s*.28:0}if(hypot(p.x-cam.position.x,p.z-cam.position.z)>85){const a=atan2(-w.x,-w.y)+(rnd()-.5)*1.4;p.x=cam.position.x+sin(a)*55;p.z=cam.position.z+cos(a)*55}
   p.y=H(p.x,p.z)+r*.85+t.y;t.m.rotateOnWorldAxis(V(w.y/s,0,-w.x/s),s*.5*dt/r)}})
 }

 // --- Aves en bandada: planean, aletean y giran sobre la cancha ---
 const B={gaviota:['#e9e9e6','#3b3f42',9,17,1],tero:['#8d8778','#2a2a28',7,13,.75],cuervo:['#15161a','#15161a',8,15,.95],jote:['#1c1815','#3a2c22',5,34,1.9]}[C.birds]
 const bg=new T.BufferGeometry(),bp=[],bc=[],bi=[],col=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t).toArray()
 const part=(nu,nv,f,c)=>{const b=bp.length/3;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const p=f(i/nu,j/nv);bp.push(...p);bc.push(...c(i/nu,j/nv));if(i<nu&&j<nv){const a=b+j*(nu+1)+i;bi.push(a,a+1,a+nu+1,a+1,a+nu+2,a+nu+1)}}}
 part(8,8,(u,v)=>{const a=u*2*PI,r=.055*sin(PI*(v*.86+.1))**.7*(v>.85?.55:1);return [sin(a)*r,cos(a)*r*.85,.3-v*.62]},(u,v)=>col(B[0],'#d8942a',v<.1?.8:0));part(2,2,(u,v)=>[(u-.5)*.16*v,0,-.28-v*.14],()=>col(B[0],B[1],.4))
 for(const s of [-1,1])part(8,3,(u,v)=>{const c=.15*(1-u**2.2)+.02;return [s*(.04+u*.56),.02*sin(u*PI),.1-v*c-.12*max(0,u-.45)]},(u,v)=>col(B[0],B[1],T.MathUtils.smoothstep(u,.6,.95)))
 bg.setAttribute('position',new T.Float32BufferAttribute(bp,3));bg.setAttribute('color',new T.Float32BufferAttribute(bc,3));bg.setIndex(bi);bg.computeVertexNormals()
 const bm=new T.MeshStandardMaterial({vertexColors:true,roughness:.8,side:T.DoubleSide}),flap=new T.InstancedBufferAttribute(new Float32Array(B[2]),1);flap.setUsage(T.DynamicDrawUsage);bg.setAttribute('flap',flap)
 bm.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float flap;').replace('#include <begin_vertex>','vec3 transformed=position;{float x=abs(position.x),a=flap*smoothstep(.03,.2,x),b=flap*.6*smoothstep(.25,.6,x);transformed.y+=sin(a)*min(x,.3)+sin(a+b)*max(0.,x-.3);transformed.x=sign(position.x)*(cos(a)*min(x,.3)+cos(a+b)*max(0.,x-.3));}')}
 const birds=new T.InstancedMesh(bg,bm,B[2]);birds.frustumCulled=false;birds.name='aves';root.add(birds)
 const fl=Array.from({length:B[2]},(_,i)=>({a:rnd()*6,r:18+rnd()*26,h:B[3]+rnd()*9,w:(.16+rnd()*.1)*(C.birds==='jote'?.6:1),f:rnd()*6,g:0,s:B[4]*(1.1+rnd()*.3),i})),O=V(),bq=new T.Quaternion(),be=new T.Euler(),bmx=new T.Matrix4()
 const flock=(dt,hole)=>{
  const P=hole.path,c=st.time*.012%1*2,t=c>1?2-c:c,j=min(P.length-2,floor(t*(P.length-1))),f=t*(P.length-1)-j;O.set(P[j][0]+(P[j+1][0]-P[j][0])*f,0,P[j][1]+(P[j+1][1]-P[j][1])*f);const y0=max(H(O.x,O.z),C.sea??-99)
  for(const b of fl){b.a+=b.w*dt;const x=O.x+sin(b.a)*b.r*1.4,z=O.z+cos(b.a*1.07+b.i*.5)*b.r,y=y0+b.h+2*sin(st.time*.4+b.i),vx=cos(b.a)*1.4,vz=-sin(b.a*1.07+b.i*.5)*1.07
   const beat=sin(st.time*.35+b.i*2.1)>(C.birds==='jote'?.85:.1)?1:0;b.g+=(beat-b.g)*min(1,dt*3);b.f+=dt*(C.birds==='jote'?6:12)*(.3+b.g);flap.setX(b.i,.12+.62*b.g*sin(b.f))
   bmx.compose(V(x,y,z),bq.setFromEuler(be.set(-.05,atan2(vx,vz),-.42,'YXZ')),V(b.s,b.s,b.s));birds.setMatrixAt(b.i,bmx)}
  birds.instanceMatrix.needsUpdate=true;flap.needsUpdate=true
 }
 return {
  hole(){for(const o of bodies){const {b}=o;o.m.position.copy(o.p);o.m.quaternion.copy(o.q);b.q.copy(o.q);b.p.copy(o.p).add(b.offset);b.v.set(0,0,0);b.w.set(0,0,0);b.sleep=true;b.still=0;o.m.updateMatrix()}},
  update(dt,cam){
   if(light)light.position.copy(lamps[api.A.hole||0])
   wind.uT.value=st.time;wind.uW.value.set(st.wind.x,st.wind.z);for(const f of tick)f(dt,cam);flock(dt,api.holes[api.A.hole||0])
  }
 }
}
