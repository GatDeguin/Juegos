// Malla de competición. En la vista general calculamos la cobertura del hilo
// a partir de la huella de cada pixel en la red deformada. De cerca el juego
// sustituye el paño por el tejido de sección circular.
export function tejido(m){
 const base=m.onBeforeCompile
 m.customProgramCacheKey=()=> 'red-competicion-1'
 m.onBeforeCompile=(s,r)=>{
  base.call(m,s,r)
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
   vec2 texel=max(vec2(.0001),fwidth(vMapUv));
   vec2 d=abs(fract(vMapUv+.5)-.5);
   // Las seis primeras filas tienen doble hilado. El ribete inferior y
   // los ojales laterales rematan el paño contra los postes.
   float reinforce=smoothstep(14.85,15.12,vMapUv.y);
   vec2 thick=mix(vec2(.116,.121),vec2(.169,.186),reinforce);
   float seam=min(vMapUv.x,284.-vMapUv.x);
   float outside=1.-smoothstep(.01,.42,seam);
   float lower=1.-smoothstep(.22,.68,vMapUv.y);
   vec2 halfWidth=thick*.5;
   vec2 right=min(d+.5*texel,halfWidth);
   vec2 left=max(d-.5*texel,-halfWidth);
   vec2 cords=mix(clamp((right-left)/texel,0.,1.),thick,smoothstep(vec2(.50),vec2(1.02),texel));
   float coverage=1.-(1.-cords.x)*(1.-cords.y);
   float filament=cos((vMapUv.x+vMapUv.y)*33.)*(1.-smoothstep(.04,.20,max(texel.x,texel.y)));
   diffuseColor.rgb*=.78+.14*filament+.22*cords.x;
   diffuseColor.a*=max(coverage,max(outside,lower));
  `)
 }
}

// Las dos sombrillas de los jugadores son de lona tensada. La curvatura baja
// entre costillas y la cenefa está cortada en arcos. Todo se agrupa con las
// piezas estáticas de la tribuna al construir el estadio.
export function armarBancos({T,scene,x,mat,rod,vec,mesh,canopy,metal}){
 const r=1.14,n=8,y=2.59,S=Math.sin,C=Math.cos,step=2*Math.PI/n
 const point=(sector,u,t,skirt=0)=>{
  const a=(sector-.5)*step,w=t*r
  const A=w*C(a),B=w*S(a),D=w*C(a+step),E=w*S(a+step)
  const wave=S(Math.PI*u)
  return vec(A+(D-A)*u,y-.235*t-.126*t*t-.048*t*wave-skirt*(.081+.036*wave),B+(E-B)*u)
 }
 const sheet=(sector,b0,b1,skirt=false)=>{
  const P=[],U=[],I=[],rows=skirt?2:6,nx=10
  for(let j=0;j<=rows;j++)for(let a=0;a<=nx;a++){
   const u=a/nx,t=b0+(b1-b0)*j/rows
   const pos=point(sector,u,skirt?1:t,skirt?t:0)
   P.push(...pos.toArray());U.push(u*(skirt?1.4:t),t)
   if(j&&a){
    const v=j*(nx+1)+a
    I.push(v-nx-2,v-nx-1,v,v,v-1,v-nx-2)
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(P,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(U,2))
  g.setIndex(I);g.computeVertexNormals()
  return g
 }
 for(const side of [-1,1]){
  const g=new T.Group()
  g.position.set(x-.39,0,2.02*side)
  scene.add(g)
  const add=(geo,material)=>g.add(mesh(geo,material))
  const axis=(a,b,r,mat)=>add(rod(vec(0,a,0),vec(0,b,0),r,r,16),mat)
  axis(.005,.108,.196,mat.chair);axis(.091,y+.067,.023,metal)
  axis(1.79,1.94,.044,mat.chair);axis(y-.044,y+.031,.069,canopy)
  for(let j=0;j<n;j++){
   const bay=(j+side+1)%4===0
   const cloth=bay?mat.white:canopy
   add(sheet(j,.026,.908),cloth)
   add(sheet(j,.908,.95),bay?canopy:mat.white)
   add(sheet(j,.95,1),cloth)
   add(sheet(j,0,1,true),cloth)
   const v=point(j,0,1)
   const b=point(j,0,.542);b.y-=.017
   add(rod(vec(0,1.846,0),b,.01),metal)
   add(rod(vec(0,y-.019,0),b,.009),metal)
   add(rod(b,v,.009),metal)
   add(rod(point(j,0,.10),point(j,0,.91),.0046),mat.lens)
   add(new T.SphereGeometry(.015,8,6).translate(...v.toArray()),mat.white)
  }
  // El canasto con tubos de pelotas descansa en el extremo de cada banco.
  const basket=new T.Group()
  basket.position.set(x+.058,0,side*3.31);basket.rotation.y=.16*side
  scene.add(basket)
  function part(geo,m){basket.add(mesh(geo,m))}
  const bar=(a,b,w,m=metal)=>part(rod(vec(...a),vec(...b),w,w,8),m)
  const box=(w,h,d,x,y,z,m)=>part(new T.BoxGeometry(w,h,d).translate(x,y,z),m)
  for(const s of [-1,1]){
   const z=.181*s
   bar([-.18,.025,z],[.18,.666,z],.013)
   bar([ .18,.025,z],[-.18,.666,z],.013)
   for(const d of [-.18,.18]){
    part(new T.CylinderGeometry(.041,.041,.025,12).rotateX(1.571).translate(d,.041,z),mat.black)
    bar([d,.56,z],[d,.845,z],.01)
   }
   for(const h of [.615,.737,.845]){
    bar([-.18,h,z],[.18,h,z],.008)
    bar([z,h,-.18],[z,h,.18],.008)
   }
  }
  box(.374,.031,.392,0,.594,0,mat.black)
  box(.377,.181,.385,0,.7,0,canopy)
  for(let j=0;j<6;j++){
   const bx=j%3*.111-.11,bz=(j<3?1:-1)*.071,dy=.136+.012*(j%3)
   part(new T.CylinderGeometry(.042,.042,.25,16).translate(bx,.62+dy,bz),j%2?mat.chair:mat.white)
   part(new T.CylinderGeometry(.043,.043,.018,16).translate(bx,.748+dy,bz),mat.cap)
  }
 }
}

// Imagen del panel físico de la sede. Tintas claras y zonas de alto contraste
// para que las cifras sigan separadas al reducir el panel a pocos píxeles.
export function marcador(x,{top,surface,practice,score,points,server}){
 const rect=(color,a,b,w,h)=>{x.fillStyle=color;x.fillRect(a,b,w,h)}
 const chars=(t,a,b,size,color,max,align='left')=>{
  x.font='800 '+size+'px "Barlow Condensed",sans-serif'
  x.fillStyle=color;x.textAlign=align;x.fillText(t,a,b,max)
 }
 x.textBaseline='middle'
 rect('#08162e',0,0,1024,512);rect('#18395c',0,0,1024,106)
 rect('#52ceee',0,100,1024,6)
 chars(top,34,47,72,'#f4ff46',595)
 chars(surface,987,49,56,'#c3f6ff',319,'right')
 if(practice){
  chars(practice.score,35,251,211,'#fff',933)
  chars('COMBO '+practice.combo+'   ·   BOLA '+Math.min(practice.n+1,practice.tot)+'/'+practice.tot,41,425,84,'#53d8ff',950)
 }else for(const i of [0,1]){
  const y=215+184*i
  rect('#11284a',21,y-86,985,175)
  rect(score.cols[i],21,y-86,22,175)
  rect('#1a3963',632,y-86,143,175)
  rect('#e6fa4d',784,y-86,222,175)
  if(server===i){
   x.fillStyle='#e7fc32';x.beginPath();x.arc(82,y,17,0,2*Math.PI);x.fill()
  }
  chars(score.names[i].toUpperCase(),118,y-4,127,'#fff',483)
  chars(score.g[i],704,y-4,137,'#fff',125,'center')
  chars(points(score.p[i],score.p[1-i]),895,y-4,137,'#102040',195,'center')
 }
 for(let i=1;i<512;i+=5)rect('rgba(0,0,0,.17)',0,i,1024,1)
}

// Las seis mallas comparten el esquema de pesos. Girar cabeza y normales en
// los ejes de cada espectador evita cambiar el sombreado al rotar la grada.
export function animarPublico(sh,seat){
 sh.vertexShader=sh.vertexShader
  .replace('#include <common>',`
   #include <common>
   attribute float aPid,aArm,aPhase,aAng,aAct;
   attribute vec3 aSkin,aShirt,aPants,aHair;
   uniform float uTime,uCheer,uWave,uTrack,uApplause;
   uniform vec3 uShL,uShR;
   varying vec3 vCrowd,vFace;`)
  .replace('#include <beginnormal_vertex>',`
   #include <beginnormal_vertex>
   float wv=uWave*smoothstep(.55,1.,cos(aAng-uTime*1.7));
   float group=fract(aPhase*1.79+.61*aAct);
   float onset=smoothstep(.0,.24,uApplause-.42*group);
   float react=uCheer*onset;
   float activeFan=react*smoothstep(.44,.62,aAct);
   float sd=sign(aArm),wa=abs(aArm);
   float asym=1.-.59*step(.67,group)*step(.0,sd);
   float upA=max(wv,activeFan*asym*(.69+.31*sin(uTime*(3.3+group)+aPhase*5.)));
   float clap=react*(1.-step(.51,aAct))*sin(uTime*(12.+3.*aAct)+aPhase*7.);
   float an=sd*(upA*${seat?'2.48':'2.25'}+clap*.23)*smoothstep(.05,.6,wa);
   float ca=cos(an),sa=sin(an);
   mat3 RZ=mat3(ca,sa,0.,-sa,ca,0.,0.,0.,1.);
   float neck=uShL.y+.041;
   float head=smoothstep(neck-.036,neck+.094,position.y)*(1.-smoothstep(.04,.2,wa));
   float watch=clamp(uTrack*cos(aAng),-.56,.56);
   float yaw=head*(watch*(.4+.6*group)+.22*sin(aPhase*9.)+.074*sin(aPhase+uTime*.82)+.28*react*sin(aPhase*14.));
   float cy=cos(yaw),sy=sin(yaw);
   mat3 RY=mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy);
   objectNormal=RY*RZ*objectNormal;`)
  .replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vec3 pv=sd>0.?uShL:uShR;
   if(wa>.05)transformed=pv+RZ*(transformed-pv);
   vec3 pivot=vec3(0.,neck,uShL.z+.026);
   transformed=pivot+RY*(transformed-pivot);
   float torso=smoothstep(uShL.y-.57,uShL.y,position.y);
   float lean=.086*sin(aPhase*9.)+.042*sin(aPhase+uTime*.82);
   float spring=max(0.,sin(uTime*(7.+group)+aPhase*3.));
   transformed.x+=torso*lean+sin(aPhase*16.)*.025;
   transformed.z+=torso*(.014+.068*cos(aPhase*5.)-.096*react);
   transformed.y+=torso*(.042*sin(aPhase*31.)+activeFan*spring*${seat?'.068':'.12'}+wv*${seat?'.085':'.041'});
   if(wa>.05){transformed.z+=wa*.079*sin(aPhase*8.);transformed.y+=wa*.114*cos(aPhase*6.);}
   // Coordenadas de la cara de las seis poses antes de girar el cuello.
   vec3 nose=uShL.x<.19?vec3(-.004,1.504,.218):${seat?'vec3(0.,1.636,.237)':'vec3(0.,1.67,.178)'};
   vFace=position-nose;
   vCrowd=aPid<.5?aSkin:aPid<1.5?aShirt:aPid<2.5?aPants:aPid<3.5?aHair:vec3(mix(.04,.7,step(.55,fract(aPhase*2.7))));
   if(aPid>.5&&aPid<1.5){
    float panel=step(.74,aAct)*step(.61,fract(position.y*8.+aPhase));
    panel+=step(aAct,.23)*smoothstep(.136,.20,abs(position.x));
    vCrowd=mix(vCrowd,vec3(.76,.73,.66),.38*panel);
    vCrowd*=.79+.21*smoothstep(.05,.16,abs(position.x)+abs(position.y-neck));
   }
   // Al fondo del voladizo se ve menos cielo. Los espectadores de un
   // mismo sector comparten la luz, pero reaccionan en instantes distintos.
   vec3 seat=instanceMatrix[3].xyz;
   float depth=smoothstep(11.,20.,abs(seat.x));
   float sector=.5+.5*cos(1.06*seat.z+seat.y*.4);
   float occlusion=.32+.68*smoothstep(uShL.y-.84,uShL.y+.1,position.y);
   vCrowd*=occlusion*(.83+.17*sin(aPhase*3.))*(1.-depth*(.56-.14*sector));
   vCrowd*=mix(vec3(1.),vec3(.79,.88,1.04),depth);
   float coat=step(.5,aPid)*step(aPid,1.5);
   float trim=1.-smoothstep(.009,.023,abs(position.y-neck+.08));
   vCrowd*=1.-coat*trim*.35;
   // Filete de luz de pasillo sobre el costado de la ropa.
   float rail=pow(max(0.,cos(seat.z*.873+3.14)),14.);
   vCrowd+=vec3(.064,.036,.013)*rail*coat*max(0.,objectNormal.x);
   float chin=(1.-smoothstep(.055,.16,length(vFace.xz)))*(1.-smoothstep(.027,.126,abs(vFace.y+.14)));
   vCrowd*=1.-.38*chin;`)
 sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vCrowd,vFace;')
  .replace('#include <color_fragment>',`#include <color_fragment>
    diffuseColor.rgb*=vCrowd;
    float px=max(fwidth(vFace.x),fwidth(vFace.y));
    if(px<.053&&abs(vFace.z+.023)<.046&&abs(vFace.y)<.103&&abs(vFace.x)<.096){
     float x=abs(vFace.x);
     vec2 p=(vec2(x,vFace.y)-vec2(.031,.032))/vec2(.025,.016);
     float socket=exp(-dot(p,p));
     float brow=(1.-smoothstep(.012,.026,abs(x-.034)))*exp(-abs(vFace.y-.046)/(.005+.22*px));
     float mouth=(1.-smoothstep(.013,.03,x))*exp(-abs(vFace.y+.032-.15*x)/(.005+.2*px));
     diffuseColor.rgb*=1.-(1.-smoothstep(.019,.053,px))*(.48*socket+.42*brow+vec3(.24,.46,.39)*mouth);
    }`)
}
