import * as T from 'three'

// Mar de fondo, ola de la lancha y rizo corto. El mismo tren de olas
// mueve los puntos de amarre en CPU y deforma la superficie en GPU.
// Vector horizontal k, amplitud en metros y pendiente máxima (suma < 1).
const train=[[1.53,-.71,.075,.32],[-1.24,3.9,.041,.26],[5.91,1.54,.026,.21]]
const level=-.39
export function mooring(o,x,z,t,damping=1){
 let y=level,dx=0,dz=0,sx=0,sz=0
 for(const [a,b,h,q] of train){
   const k=Math.hypot(a,b),f=a*x+b*z-t*Math.sqrt(9.81*k),c=Math.cos(f)*damping
   y+=h*Math.sin(f)*damping
   dx+=q*a*c/(k*k);dz+=q*b*c/(k*k)
   sx+=h*a*c;sz+=h*b*c
 }
 o.position.set(x+dx,y,z+dz)
 o.rotation.set(sz,0,-sx,'YXZ')
}

function tide(root,ground,clock,quality,detail){
 const wide=quality>0,mirror=ground.material.userData.mirror
 const geo=new T.PlaneGeometry(29,53,wide?108:52,wide?180:90)
 geo.rotateX(-Math.PI/2);geo.translate(19.34,level,-17.5)
 const material=new T.ShaderMaterial({
   uniforms:{clock,sea:{value:detail},swell:{value:train.map(v=>new T.Vector4(...v))},
     ...(mirror?{pool:mirror.tDiffuse,projected:mirror.textureMatrix}:{})},
   defines:mirror?{QUAY_REFLECTION:1}:{},
   vertexShader:`uniform vec4 swell[3];uniform float clock;
     varying vec3 site,n;varying float jac;
     void main(){
       site=position;
       vec3 dx=vec3(1.,0.,0.),dz=vec3(0.,0.,1.);
       for(int j=0;j<3;j++){
         vec4 w=swell[j];float k=length(w.xy);
         float f=dot(w.xy,position.xz)-clock*sqrt(9.81*k);
         vec2 dir=w.xy/k;
         vec2 h=dir*w.w*(sin(f)/k);
         site.xz+=dir*w.w*cos(f)/k;
         site.y+=w.z*sin(f);
         vec3 slope=vec3(-h.x,w.z*cos(f),-h.y);
         dx+=slope*w.x;dz+=slope*w.y;
       }
       jac=dx.x*dz.z-dx.z*dz.x;
       n=normalize(cross(dz,dx));
       gl_Position=projectionMatrix*viewMatrix*vec4(site,1.);
     }`,
   fragmentShader:`varying vec3 site,n;varying float jac;
     uniform float clock;uniform sampler2D sea;
     #ifdef QUAY_REFLECTION
       uniform sampler2D pool;uniform mat4 projected;
     #endif
     void main(){
       vec2 p=site.xz;vec3 v=normalize(cameraPosition-site);
       vec4 a=texture2D(sea,.353*p+clock*vec2(.034,-.011));
       vec4 b=texture2D(sea,.154*p.yx-clock*vec2(.019,.023));
       vec3 N=normalize(n+vec3(a.r+b.g-1.,0.,a.g+b.r-1.)*.27);
       float edge=max(0.,p.x-5.15);
       float depth=min(4.,.38+edge*.52)/max(.21,dot(v,N));
       vec3 under=vec3(.034,.32,.33)*exp(-depth*vec3(1.63,.47,.39));
       vec2 floorUV=p+depth*refract(-v,N,.751).xz;
       float caustic=1.-smoothstep(.0,.07,abs(texture2D(sea,.28*floorUV+.018*clock).a-b.a));
       vec3 water=vec3(.006,.038,.063)+under*(.63+2.*caustic);
       vec3 r=reflect(-v,N);
       vec3 sky=vec3(.071,.147,.26)+vec3(.1,.37,.46)*exp(-6.*abs(r.y));
       #ifdef QUAY_REFLECTION
         // El espejo de la losa se calcula en sus coordenadas locales.
         vec4 q=projected*vec4(p.x,-15.-p.y,site.y,1.);
         vec2 uv=q.xy/max(q.w,.001)+N.xz*vec2(.016,.12);
         vec2 border=smoothstep(vec2(0.),vec2(.065),min(uv,1.-uv));
         vec3 light=texture2D(pool,clamp(uv,.001,.999)).rgb;
         sky=mix(sky,min(light,vec3(4.)),.83*border.x*border.y);
       #endif
       float crest=1.-smoothstep(.413,.622,jac);
       float foam=smoothstep(.69,1.02,a.a*b.a*1.07+crest*.55+.42*exp(-edge*2.7));
       float glint=pow(max(0.,dot(r,normalize(vec3(.55,.15,-.82)))),86.);
       vec3 col=mix(water,sky,.135+.855*pow(1.-clamp(dot(v,N),0.,1.),4.));
       col+=vec3(.74,1.21,1.46)*glint+vec3(.18,.32,.36)*foam;
       gl_FragColor=vec4(mix(col,vec3(.053,.081,.14),smoothstep(12.,41.,length(cameraPosition-site))),1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
 })
 const bay=new T.Mesh(geo,material)
 bay.name='Dársena · marea';bay.renderOrder=1
 ground.userData.bay=bay
 root.add(bay)
}

export function wharf({root,k,sector,quality,emit},ground,clock,detail,bake){
 const {box,lamp,pipe,motion,loop}=k
 const steel=0x697a80,coal=0x142632,ochre=0xf48b2c,foam=0xd3d8d0
 if(!bake)tide(root,ground,clock,quality,detail)
 // La losa remata sobre defensas de caucho, no cruza el canal.
 box(4.98,-.39,-12,.35,.77,43,steel)
 box(4.61,.009,-12,.124,.015,39,ochre)
 for(let j=0;j<9;j++){
    const z=1-j*3.27
    pipe([4.94,-.71,z],[4.94,.33,z],.111,coal)
    pipe([4.94,.25,z],[4.94,.31,z],.165,ochre)
    if(j<8){
      box(4.96,.066,z-1.635,.116,.136,2.89,coal)
      lamp(4.89,.101,z-1.635,.042,.048,.71,0x82fff8,3)
    }
    if(j%2===1){
      pipe([5.22,-1.1,z],[5.22,.14,z],.17,coal)
      pipe([5.22,-.11,z],[5.22,.02,z],.177,ochre)
    }
 }
 // Boyas de canal y faro de posición. Luces y crucetas heredan el cabeceo.
 for(let j=0;j<5;j++){
   const x=6.2+j%2*1.43,z=-5.15-j*4.17
   motion(x,level,z,(o,t)=>mooring(o,x,z,t),()=>{
     pipe([x,level-.21,z],[x,level+.28,z],.255,ochre)
     pipe([x,level+.13,z],[x,level+.19,z],.261,foam)
     pipe([x,level+.27,z],[x,level+.81,z],.054,coal)
     pipe([x,level+.68,z],[x,level+.83,z],.085,j%2?0xff4714:0x32ffd0,5.5)
     for(const s of [-1,1])pipe([x+s*.182,level+.27,z],[x,level+.6,z],.023,steel)
   })
 }
 // Lancha de apoyo, proa en cuña, defensas, cristales y pasamanos.
 const x=10.64,z=[-17.9,-13.9,-18.9][sector],y=level
 motion(x,y,z,(o,t)=>mooring(o,x,z,t,.24),()=>{
   box(x,y+.23,z,2.79,1.21,6.74,coal)
   box(x,y+.47,z,2.817,.107,6.77,ochre)
   box(x,y+.84,z,2.85,.13,6.83,steel)
   for(const a of [-1,1]){
     for(let j=0;j<11;j++){
       const w=2.8-2.42*j/10
       if(a<0)box(x,y+.33+j*.012,z+3.44+.18*j,w,1.15,.192,coal)
       pipe([x+a*w*.5,y+.94+j*.012,z+3.44+.18*j],[x+a*(w-.242)*.5,y+.95+j*.012,z+3.62+.18*j],.064,steel)
     }
     for(let j=0;j<5;j++){
       const Z=z-2.67+j*1.32
       loop(x+1.441*a,y+.446,Z,.316,coal,0,[0,1.571,0])
       pipe([x+1.358*a,y+.862,Z],[x+1.358*a,y+1.407,Z],.025,foam)
       box(x+a*1.026,y+2.087,z-1.6+j*.776,.071,.642,.692,0x193743)
     }
     pipe([x+a*1.358,y+1.407,z-2.67],[x+a*1.358,y+1.407,z+2.61],.031,foam)
     lamp(x+a*.99,y+2.623,z+1.66,.174,.105,.15,a<0?0xef2d13:0x52ffc6,4)
     lamp(x+a*.572,y+2.121,z+1.711,.832,.483,.054,0xffad55,.65)
     pipe([x+a*.91,y+2.51,z],[x+a*.31,y+3.41,z],.037,steel)
   }
   box(x,y+1.675,z,2.046,1.622,3.377,foam)
   box(x,y+2.48,z,2.331,.146,3.69,coal)
   box(x,y+3.44,z,1.164,.14,.267,foam)
   pipe([x,y+2.48,z],[x,y+4.47,z],.045,steel)
   lamp(x,y+4.49,z,.11,.141,.11,0xccfaff,4)
 })
 for(const a of [-1,1]){
   // Farolas de descarga a distinta temperatura de las de estación.
   const X=a*4.78
   for(let j=0;j<3;j++){
     const Z=-5.61-j*6.58
     pipe([X,-.24,Z],[X,5.19,Z],.072,steel)
     pipe([X,5.16,Z],[X-a*1.08,5.33,Z],.048,steel)
     box(X-a*1.04,5.26,Z,.773,.143,.35,coal)
     const c=a===1?0x67dfff:0xff9935
     lamp(X-a*1.04,5.187,Z,.676,.051,.29,c,4)
     emit(X-a*1.04,5.16,Z,.52,5.1,c,.27)
   }
 }
 // Pórtico del cabrestante y del indicador, aun cuando no hay cubierta.
 for(let a of [-1,1]){
   box(4.64*a,3,-15.66,.25,6.1,.32,ochre)
   pipe([4.64*a,4.21,-15.66],[3.02*a,5.86,-15.66],.128,ochre,0,true)
 }
 box(0,5.88,-15.66,9.64,.43,.55,ochre)
 box(0,5.457,-15.66,1.76,.45,.599,coal)
 for(const X of [-3.71,-1.17])pipe([X,5.87,-15.66],[X,5.87,-12.57],.067,steel)
 box(8.5,-.031,-26,12,.43,4.13,coal)
}
