import * as T from 'three'

// Maqueta ortográfica de la dársena. Las medidas de taller son independientes
// de la resolución. El eje de profundidad se expresa en unidades de la escena.
const turbulence=`
 float hash(vec2 p){
   vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
   a+=dot(a,a.yzx+33.33);
   return fract((a.x+a.y)*a.z);
 }
 float noise2(vec2 p){
   vec2 i=floor(p),f=fract(p);
   f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
              mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
 }
 float bell(float q){return exp(-q*q);}
`
const parallax=`
 uniform vec2 cursor;
 uniform float seconds;
 vec4 projectDock(vec3 p){
   p.xy-=cursor*vec2(1.,.5)*(1.+5.6*(p.z+1.5));
   return projectionMatrix*modelViewMatrix*vec4(p,1.);
 }
`
const architecture=`
 varying vec3 site,paint;
 varying vec4 panel;
 uniform float seconds;
 ${turbulence}
 void main(){
   vec2 p=site.xy,uv=panel.xy;
   float kind=panel.z;
   float seed=panel.w;
   float grit=hash(floor(p*1.5))-.5;
   float wash=noise2(p*vec2(.41,.062));
   float mist=1.-smoothstep(-1.50,-1.22,site.z);
   vec3 c=paint*(.86+wash*.21+grit*.095);
   if(kind>.5 && kind<1.5){
     // Módulos de fachada. Ventanas en grupos, forjados, montantes y
     // pisos de servicio con distintas ocupaciones e iluminación.
     vec2 bay=uv/vec2(3.35+seed,4.5+seed*1.5);
     vec2 unit=floor(bay),f=fract(bay);
     float stripe=step(.83,f.x)+step(.83,f.y);
     float floorLight=hash(vec2(seed*13.,unit.y));
     float tenant=hash(unit+seed*87.);
     float strip=step(.82,floorLight);
     float openBay=smoothstep(.08,.27,f.x)*(1.-smoothstep(.65,.86,f.x))
           *smoothstep(.07,.25,f.y)*(1.-smoothstep(.46,.62,f.y));
     float light=step(.935-strip*.69,tenant)*(.34+.66*floorLight);
     c*=.96+.16*tenant-.11*stripe-.16*openBay;
     c+=mix(vec3(.21,.31,.44),vec3(.98,.70,.48),smoothstep(.13,.48,hash(unit.yx+14.)))
       *openBay*light*(.78-.31*mist);
     c+=vec3(.14,.15,.21)*bell((p.x-851.)/156.)*smoothstep(539.,773.,p.y);
   }else if(kind>1.5 && kind<2.5){
     // Acero corrugado mojado. Pintura levantada a lo largo de los pliegues.
     float rib=fract(uv.x/(3.+seed*1.55));
     float wet=hash(vec2(floor(uv.x/4.),seed));
     float edge=1.-smoothstep(.05,.27,abs(rib-.26));
     float scar=step(.77,wash+grit*.23);
     c*=.63+.32*step(.27,rib)+.29*wet+.39*edge;
     c+=vec3(.12,.16,.24)*edge*scar;
     if(uv.y<1.2)c+=vec3(.06,.08,.12);
     if(uv.y>5.&&uv.y<8.&&uv.x>3.&&uv.x<8.)c+=vec3(.15,.14,.14)*step(.2,grit+.5);
     float flood=bell((p.x-708.)/24.)*bell((p.y-794.)/31.)
        +bell((p.x-573.)/13.)*bell((p.y-801.)/20.);
     c+=vec3(.64,.038,.056)*flood*(.34+.74*edge+.34*wet);
   }else if(kind>2.5){
     float seam=.5+.5*cos(.35*uv.x);
     c*=.83+.15*seam+.18*wash;
     c+=vec3(.04,.08,.13)*step(.81,wash+grit*.18);
   }
   // Contraluz lunar, faros de maniobra y suspensión de salitre.
   float high=smoothstep(345.,870.,p.x);
   float low=smoothstep(620.,804.,p.y);
   vec3 air=vec3(.115,.217,.38)*(.06+high*.64)+vec3(.075,.104,.175)*low;
   c+=air*mist*(.53+low*.37);
   c+=vec3(.038,.047,.084)*low*(1.-smoothstep(-1.28,-1.03,site.z));
   c+=vec3(.27,.047,.031)*bell((p.y-780.)/19.)*bell((p.x-446.)/58.)*mist;
   float flare=bell((p.x-801.)/42.)*bell((p.y-654.)/37.)
      +bell((p.x-896.)/96.)*bell((p.y-707.)/40.);
   c+=mix(vec3(.51,.14,.19),vec3(.76,.04,.10),step(-1.26,site.z))*flare*(.34+wash*.43);
   float near=smoothstep(-1.24,-.96,site.z);
   float haze=1.-smoothstep(80.,636.,p.x);
   c=mix(c,vec3(.052,.113,.192),.07+haze*(.32+.21*low));
   c+=vec3(.04,.052,.087)*(1.-near)*low;
   c*=.82+.18*high;
   // La cortina de lluvia por delante del barrio deja destellos cortos
   // en la chapa sin repetir el aguacero de primer plano de la cámara.
   vec2 wind=vec2(p.x+p.y*.194,p.y);
   float lane=floor(wind.x/3.7);
   float drift=hash(vec2(lane,2.));
   float drop=fract(wind.y/111.-seconds*(2.6+drift*.75)+drift*12.);
   float wet=bell((fract(wind.x/3.7)-.5)*8.)*bell((drop-.42)*6.5);
   c+=vec3(.22,.32,.49)*wet*drift*drift*(.42+.23*high);
   gl_FragColor=vec4(c,1.);
 }
`
const sea=`
 uniform float seconds;
 uniform vec3 sources[7];
 varying vec3 site;
 ${turbulence}
 void main(){
   vec2 p=site.xy;
   float f=clamp((p.y-814.)/86.,0.,1.);
   float t=seconds;
   vec2 q=vec2(p.x,.9*(p.y-814.)/(.65+.35*f));
   float swell=noise2(q*vec2(.014,.21)+vec2(-.24*t,.45*t));
   q.y+=swell*3.+.8*sin(q.x*.029+t*1.24);
   float chop=noise2(q*vec2(.032,.93)+vec2(.27*t,-.76*t));
   float grain=noise2(q*vec2(.18,1.45)+vec2(-.79*t,.72*t));
   float fine=hash(floor(p))-.5;
   float slope=.48*swell+.9*chop+.29*grain-.835;
   float wave=noise2(vec2(.05*q.x,q.y*.22)-vec2(.32*t,.45*t));
   float glint=smoothstep(.15,.46,slope);
   float broken=smoothstep(.14,.36,abs(slope));
   vec3 c=mix(vec3(.075,.125,.174),vec3(.038,.067,.108),f);
   c+=vec3(.052,.112,.142)*(glint+.21*broken)*(.48+.73*grain);
   c+=vec3(.21,.32,.49)*bell((p.x-653.+slope*145.)/74.)*glint;
   c+=vec3(.018,.029,.061)*(swell-.58)+.019*fine;
   for(int i=0;i<7;i++){
     // El reflejo se abre al acercarse y se interrumpe en las crestas.
     vec3 lamp=sources[i];
     float dx=p.x-lamp.x;
     float w=lamp.y*(.61+1.48*f);
     float x=dx+w*(slope*1.68+fine*.062)+f*(chop-.5)*21.;
     float gap=smoothstep(.08,.58,chop+.14*grain-.21*f);
     float run=bell(x/(w*.39))*gap
              +bell(x/(w*1.54))*(.09+glint*.76+broken*.17);
     float power=lamp.z*(.95+.05*sin(t*2.+float(i)))*run*(.71+wave*.62);
     power*=1.-f*.34;
     c+=vec3(.94,.092,.104)*power;
     c+=vec3(.19,.35,.21)*max(0.,power-.69);
   }
   float seam=bell((p.y-817.+swell*1.7)/.8);
   c+=vec3(.36,.21,.17)*(seam*.32+smoothstep(.41,.64,slope)*.68)*(.3+.85*grain);
   c+=vec3(.44,.07,.038)*bell((p.x-578.)/209.)*seam*grain;
   c*=.66+.37*smoothstep(90.,660.,p.x);
   gl_FragColor=vec4(c,1.);
 }
`

export function coverPort(scene,camera){
 camera.updateMatrixWorld(true)
 const scale=(camera.top-camera.bottom)/(camera.zoom*900)
 const origin=new T.Vector3(-1,1,0).unproject(camera)
 const axis=camera.getWorldDirection(new T.Vector3())
 origin.addScaledVector(axis,-origin.z/axis.z)
 const dock=new T.Group()
 dock.name='Puerto · dársena'
 dock.position.copy(origin)
 dock.quaternion.copy(camera.quaternion)
 dock.scale.set(scale,-scale,1)
 scene.add(dock)
 let seed=9623
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const uniforms={cursor:{value:new T.Vector2()},seconds:{value:0},sources:{value:[]}}
 const lights=[]
 function glow(x,y,z,r,gain=1,flash=0){
   lights.push({x,y,z,r,gain,flash})
 }
 let verts=[],colors=[],params=[],indices=[]
 let suspended=0
 function finish(name){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
   geo.setAttribute('base',new T.Float32BufferAttribute(colors,3))
   geo.setAttribute('detail',new T.Float32BufferAttribute(params,4))
   geo.setIndex(indices)
   const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,toneMapped:false,
     vertexShader:`
       attribute vec3 base;
       attribute vec4 detail;
       varying vec3 site,paint;
       varying vec4 panel;
       ${parallax}
       void main(){
         site=position;
         if(detail.z<0.){
           float swing=sin(seconds*1.23+position.z*34.);
           site.x+=max(0.,site.y+detail.z)*.022*swing;
           site.y+=max(0.,site.y+detail.z)*.035*sin(.84*seconds+position.z*51.);
         }
         paint=base;
         panel=detail;
         gl_Position=projectDock(site);
       }
     `,fragmentShader:architecture})
   const obj=new T.Mesh(geo,mat)
   obj.name=name
   dock.add(obj)
   verts=[];colors=[];params=[];indices=[]
 }
 // Seis caras independientes, con coordenadas métricas para la chapa
 // y el vidrio. Separar las aristas permite iluminar los cantos a ras.
 function prism(a,b,c,d,z,dx,dy,dz,color,kind){
   const pts=[a,b,c,d]
   const f=rand()
   const red=(color>>16)/255,green=((color>>8)&255)/255,blue=(color&255)/255
   function quad(i,j,k,l,lit,material){
     const start=verts.length/3
     const w=i%4===j%4?Math.hypot(dx,dy,dz/scale):Math.hypot(pts[j%4][0]-pts[i%4][0],pts[j%4][1]-pts[i%4][1])
     const h=i%4===l%4?Math.hypot(dx,dy,dz/scale):Math.hypot(pts[l%4][0]-pts[i%4][0],pts[l%4][1]-pts[i%4][1])
     for(const n of [i,j,k,l]){
       const [x,y]=pts[n%4],back=n>=4
       verts.push(x+(back?dx:0),y+(back?dy:0),z-(back?dz:0))
       colors.push(red*lit,green*lit,blue*lit)
       params.push(n===j||n===k?w:0,n===k||n===l?h:0,suspended||material,f)
     }
     indices.push(start,start+1,start+2,start,start+2,start+3)
   }
   quad(0,1,2,3,1,kind)
   quad(4,5,6,7,.55,0)
   quad(0,1,5,4,1.72,0)
   quad(1,5,6,2,1.32,kind===1?1:0)
   quad(3,2,6,7,.51,0)
   quad(0,4,7,3,.73,kind===1?1:0)
 }
 function box(x,y,w,h,z,color,dx=1,dy=-.6,dz=.003,kind=0,skew=0){
   prism([x,y],[x+w,y+skew],[x+w,y+h+skew],[x,y+h],z,dx,dy,dz,color,kind)
 }
 function beam(x,y,u,v,w,z,color,depth=.7){
   const k=w/(2*Math.hypot(u-x,v-y)),a=(v-y)*k,b=(x-u)*k
   prism([x+a,y+b],[u+a,v+b],[u-a,v-b],[x-a,y-b],z,depth,-depth*.37,depth*.002,color,3)
 }
 function beacon(x,y,z,r=1,pulse=0){
   box(x-r*.68,y-r*.77,1.36*r,1.54*r,z,0xff6543,.25,-.2,.0003)
   glow(x,y,z+.002,r*6,pulse?.47:.34+.54*T.MathUtils.smoothstep(x,204,744),pulse)
 }
 // Torres escalonadas con cuerpos alojados a distintas profundidades,
 // coronaciones, antenas de radio y dos filas de edificios intermedios.
 for(let row=0;row<2;row++){
   let x=180+row*37
   for(let k=0;x<1640;k++){
     const w=16+rand()*38
     const y=764-Math.min(1,Math.max(0,(x-330)/632))*148-rand()*35+row*39
     const z=-1.51+row*.094+rand()*.015
     box(x,y,w,814-y,z,0x11243b,4,-2,.014,1)
     if(rand()<.6)box(x+w*.23,y-6,w*.43,7,z-.001,0x132638)
     if(rand()<.44)beacon(x+w*.22,y-6,z,.86,rand()*6)
     x+=w-1
   }
 }
 for(const [x,y,w] of [[501,718,12],[511,701,42],[551,702,33],[584,654,20],[599,647,23],[622,636,14],[636,664,19],
   [653,663,42],[693,600,12],[706,578,16],[722,514,10],[732,503,13],[746,564,18],[764,579,45],
   [810,636,47],[856,645,28],[888,604,39],[913,574,38],[949,556,27],[977,550,32],[1008,563,33]]){
   const z=-1.377+rand()*.022
   box(x,y,w,810-y,z,rand()>.45?0x0b182c:0x162640,Math.min(w*.39,9),2,.012,1)
   for(let i=0;i<Math.ceil(w/12);i++){
     const sx=x+w*rand()
     box(sx,y-3-rand()*5,1+rand()*4,9,z-.002,0x112038)
     if(i===0)beacon(sx,y-5,z+.001,.94,rand()*4)
   }
   for(let u=x;u<x+w-2;u+=10+rand()*6)box(u,y,.91,784-y,z+.001,0x1c3552)
 }
 for(const [x,y,w] of [[557,668,1],[602,635,1],[627,613,3],[642,571,5],[653,589,3],[668,631,1],[724,511,2],[735,472,1],[746,503,1],[760,559,1],[800,571,1],[980,543,1]]){
   const z=-1.34
   beam(x,y,x-1,y+74,w,z,0x0a1829,.35)
   for(let i=1;i<4;i++)box(x-w*.61,y+i*17,w*1.44,2,z+.001,0x102138)
   beacon(x,y,z+.003,.91,rand()*6)
 }
 beam(805,607,919,579,11,-1.342,0x16243a,4)
 for(let i=0;i<5;i++)beam(824+17*i,602-i*4,821+i*17,681,3,-1.348,0x102033,2)
 for(let i=0;i<32;i++){
   const x=807+3.45*i,y=606-i*.84
   box(x,y,1.9,2.5,-1.339,rand()>.18?0xffc091:0x32689a,.13,-.16)
   if(i%7===0)beacon(x,y-9,-1.336,1.05)
 }
 finish('Puerto · faros, torres y viaducto')

 function crane(x,y,z,base,lx,ly,rx,ry,s){
   const steel=0x0b1a2b,dark=0x07131f,trim=0x112239
   const deck=u=>ly+(ry-ly)*(u-lx)/(rx-lx)
   const a=deck(x)-4*s,foot=x-102*s,right=x-3*s
   const strut=(u,v,p,q,w,offset=0,c=steel)=>beam(u,v,p,q,w*s,z+offset,c,Math.min(2,w*.19)*s)
   for(const k of [-1,1]){
     const top=x+k*7*s,knee=k<0?foot:right
     strut(top,y+7,knee,deck(knee),9,-.025)
     strut(knee,deck(knee),knee-11*s,base,14,0,dark)
     strut(knee+14*s,deck(knee),knee+2*s,base,7,-.023)
     strut(top,y+10,lx,ly-12*s,1.6,-.015)
     strut(top,y+9,lx+81*s,deck(lx+81*s)-17*s,1.7,-.015)
     strut(top,y+11,x+62*s,deck(x+62*s)-7*s,1.75,-.015)
     strut(top,y+16,x+32*s,deck(x+32*s)-9*s,1.34,-.016)
     box(knee-28*s,base-11*s,42*s,14*s,z+.002,steel,5*s,-4*s)
     box(knee-23*s,base-2*s,28*s,814-base+2*s,z-.001,dark,4*s,-3*s)
   }
   // Celosía de la torre, travesaños y escalera hasta la garita.
   strut(x-12*s,y+9,x-53*s,a,7,-.014)
   strut(x+8*s,y+10,x-5*s,a,8,-.012)
   for(let i=0;i<4;i++){
     const t=i*.22,u=t+.21
     strut(x-(11+46*t)*s,y+18*s+t*(a-y),x+(5-u*11)*s,y+18*s+u*(a-y),5,-.011)
   }
   for(let i=0;i<24;i++){
     const v=i/24
     const u=x-(25+40*v)*s,h=y+16*s+v*(a-y-16*s)
     strut(u,h,u+10*s,h+2*s,1.07,-.005,trim)
   }
   strut(x-25*s,y+16*s,x-65*s,a,1.8,-.006)
   strut(x-14*s,y+16*s,x-54*s,a,1.8,-.006)
   strut(foot-6*s,base-74*s,right,a+13*s,10,-.01)
   strut(foot+8*s,a+90*s,right,a+9*s,6,-.023)
   strut(foot-8*s,base-65*s,right-7*s,base-62*s,17)
   strut(lx,ly,rx,ry,19,.003,dark)
   for(const off of [-19,-15,-9,8])strut(lx,ly+off*s,rx,ry+off*s,off===-9?3:1,.004,steel)
   for(let u=lx;u<rx;u+=14*s){
     strut(u,deck(u)-19*s,u,deck(u)-8*s,1,.004,steel)
     strut(u,deck(u)+6*s,u+5*s,deck(u)-7*s,1.5,.005,steel)
   }
   strut(x,y+4,x-117*s,a-34*s,12,-.02,dark)
   box(x-24*s,y+5*s,45*s,16*s,z+.004,dark,2*s,1*s)
   box(x-118*s,a-50*s,55*s,34*s,z+.009,steel,6*s,2*s)
   box(x-141*s,a-54*s,72*s,13*s,z+.010,dark,5*s,-3*s)
   box(x-57*s,a-42*s,60*s,36*s,z+.009,steel,4*s,1*s)
   for(let i=0;i<6;i++)box(x-(115-i*18)*s,a-33*s,9*s,6*s,z+.011,i===1?0x213958:dark,1*s,-1*s)
   const carriage=x+47*s,pos=deck(carriage)
   box(carriage-12*s,pos+7*s,23*s,10*s,z+.012,dark,4*s,2*s)
   suspended=-pos
   for(const k of [-8,-3,7])strut(carriage+k*s,pos+9*s,carriage+(k-3)*s,pos+81*s,1.12,-.001)
   box(carriage-17*s,pos+79*s,33*s,16*s,z+.012,dark,3*s,2*s)
   box(carriage-10*s,pos+76*s,16*s,4*s,z+.009,trim,1*s,-1*s)
   suspended=0
   box(rx-6*s,ry-11*s,9*s,14*s,z+.012,steel)
   for(const [u,v] of [[x,y],[x+14*s,y+2*s],[rx,ry-9*s],[lx,ly-8*s]])beacon(u,v,z+.015,1.48*Math.sqrt(s),rand()*5)
 }
 crane(270,686,-1.272,800,181,723,330,724,.32)
 crane(441,589,-1.21,794,283,657,518,669,.56)
 crane(138,409,-1.149,774,-83,551,310,590,1)
 box(-40,779,510,36,-1.217,0x0a1829,12,-4,.026)
 for(const [x,y,w] of [[-19,711,32],[7,741,41],[53,716,67],[96,750,34],[116,758,45],[359,736,57],[397,717,31]]){
   box(x,y,w,814-y,-1.245,0x0b192b,9,2,.022)
   for(let i=0;i<Math.floor(w/4);i++)box(x+w*rand(),y+(814-y)*rand(),2,2,-1.24,rand()>.5?0x233556:0x3a2432)
 }
 finish('Puerto · grúas de carga y aparejos')

 // Pórticos, raíles, cabina de mando y luminarias a ras del embarcadero.
 for(const x of [795,808,880,925,976]){
   box(x,644,7,120,-1.202,0x0b1524,5,-2)
   box(x+5,659,3,82,-1.20,0x9e2330)
 }
 for(const [x,y,u,v,w] of [[793,651,893,633,13],[890,634,989,643,12],[807,674,985,662,8]]){
   beam(x,y,u,v,w,-1.186,0x0c1520,5)
   beam(x,y-w,u,v-w,1,-1.183,0x19263d)
   beam(x,y+3,u,v+3,2,-1.18,0x781c2d)
   for(let a=0;a<1;a+=.105){
     const b=x+(u-x)*a,c=y+(v-y)*a
     beam(b,c-w,b,c+w*.48,1.8,-1.18,0x0e1425)
   }
 }
 for(const x of [810,881,926]){
   beam(x,698,x+20,671,5,-1.193,0x0b1524)
   beam(x+3,675,x+22,646,3,-1.193,0x0e1829)
 }
 box(883,622,41,15,-1.172,0x0c1628,6,-2,.01)
 for(let i=0;i<3;i++)box(908+5*i,626,3.5,5,-1.17,0xff8a58)
 for(const [x,y] of [[151,780],[217,771],[277,781],[304,771],[331,763],[452,758],[559,744],[617,718],[651,751],[793,649]]){
   beam(x,y,x-1,811,1.42,-1.117,0x202843)
   box(x-6,y-2,12,4,-1.113,0x43304a)
   const r=.84+.0029*x
   for(const d of [-1,1])beacon(x+d*4,y-1,-1.11,r)
   glow(x,y,-1.10,14+.047*x,.16+.27*T.MathUtils.smoothstep(x,231,764))
   glow(x,y+14,-1.10,24+.061*x,-.53)
 }
 finish('Puerto · pórticos y luminarias')

 const paints=[0x1d2439,0x16243a,0x2a1e2e,0x142134,0x291b30,0x2a2b41]
 function cargo(x,y,w,h,z,lit=false){
   const side=w*.38,skew=-.095*w
   const paint=paints[Math.floor(rand()*paints.length)]
   const door=lit?0x9e1930:rand()>.62?0x541c2e:0x1b2131
   box(x,y,w,h,z,paint,side,1,.019,2,skew)
   box(x+w,y+skew,side,h,z+.0005,door,1,-.72,.002,2,1)
   for(const u of [0,w*.33,w*.66,w]){
     box(x+u,y+skew*u/w,.91,h,z+.0009,0x0d1423,.15,.02,.0002)
   }
   for(let j=0;j<4;j++){
     const u=x+w+side*(j+.26)/4
     box(u,y+skew+1,1.15,h-2,z+.001,lit?0xf84d52:0x381a2e,.19,.12,.0003)
     box(u-.6,y+skew+h*.6,2.2,.94,z+.0014,lit?0xff9a95:0x4e3441,.3,-.2,.0002)
   }
   beam(x,y+h,x+w,y+h+skew,1.41,z+.002,0x0a101e,.2)
 }
 for(let row=0;row<2;row++){
   let x=93+row*56
   for(let k=0;x<1630;k++){
     const w=11+.053*x,h=w*.56,z=-1.086+row*.031+k*.00025
     const count=1+Math.floor(rand()*(x<665?1.85:2.87))
     for(let j=0;j<count;j++)cargo(x,806-(j+1)*h,w,h,z+j*.00013)
     x+=w*1.37+.7
   }
 }
 for(const [x,w,h,n] of [[248,31,20,1],[296,28,18,2],[399,33,22,2],[448,31,20,1],[491,36,22,2],
   [542,38,28,2],[598,44,23,2],[661,56,30,2],[743,70,33,2],[842,81,33,3],[956,91,39,3]]){
   for(let j=0;j<n;j++)cargo(x,810-(j+1)*h,w,h,-1.003+.0003*j,j===1&&x===542)
 }
 cargo(674,721,74,34,-.987,true)
 // Mástiles de obra y topes de maniobra delante de la primera hilera.
 for(const [x,y] of [[217,771],[304,771],[331,763],[452,758],[559,744],[617,718],[651,751]]){
   beam(x,y+2,x,809,1.02,-.968,0x493342,.3)
   beam(x,y+2,x-10,y+21,.56,-.969,0x663040,.21)
   glow(x,y+16,-.967,41,.17)
 }
 box(-27,808,1700,9,-.96,0x0b1422,0,-2,.01)
 for(let i=0;i<42;i++){
   const x=128+rand()*626
   box(x,806-rand()*6,1+rand()*2,1.35,-.956,rand()>.25?0x9a3630:0x326583,.11,-.2,.0005)
 }
 for(let x=0;x<1160;x+=8+rand()*18){
   box(x,808,4+rand()*11,1.22,-.959,rand()>.71?0x863335:0x17263a,.5,-.3,.0004)
   if(rand()<.26)box(x,798,4,12,-.958,0x0e1422)
 }
 for(const [x,y,w,k] of [[150,807,5,.21],[218,805,6,.22],[327,801,9,.74],[451,803,9,.88],[568,800,9,.95],[676,802,5,.71],[711,797,14,1.08]]){
   const r=.8+x*.0018
   box(x-5,y+1,10,812-y,-.952,0x261a28)
   beacon(x,y,-.95,r)
   glow(x,y,-.949,18+16*k,.43)
   uniforms.sources.value.push(new T.Vector3(x,w,k))
 }
 finish('Puerto · pilas de contenedores y defensas')

 // Espejo de agua. Las columnas de reflejos usan el emplazamiento de
 // cada lámpara de la escollera y se fragmentan al variar el oleaje.
 const water=new T.PlaneGeometry(1680,100,140,36)
 const pos=water.attributes.position
 for(let i=0;i<pos.count;i++){
   const f=(pos.getY(i)+50)/100
   pos.setXYZ(i,pos.getX(i)+800,815+100*f,-.957+.37*f)
 }
 const waterMat=new T.ShaderMaterial({uniforms,toneMapped:false,side:T.DoubleSide,
   vertexShader:`
     varying vec3 site;
     ${parallax}
     void main(){
       site=position;
       float h=sin(.046*site.x+.29*site.y-2.15*seconds)
             +.34*sin(.16*site.x-.52*site.y+2.53*seconds);
       site.y+=h*smoothstep(815.,898.,site.y)*.76;
       gl_Position=projectDock(site);
     }
   `,fragmentShader:sea})
 const surface=new T.Mesh(water,waterMat)
 surface.name='Puerto · oleaje y reflejos'
 dock.add(surface)
 // Volúmenes de neblina en los huecos entre pilas. La profundidad del
 // casco de cada volumen permite que el propio muelle tape el resplandor.
 for(let i=0;i<28;i++)glow(17+36*i,800-rand()*47,-1.124,41+rand()*48,-.31-rand()*.26)
 for(let i=0;i<17;i++)glow(555+i*27,701+rand()*55,-1.288,59+rand()*32,-.42-rand()*.32)
 const shell=new T.SphereGeometry(1,14,9)
 const volume=new T.InstancedBufferGeometry()
 volume.setAttribute('position',shell.attributes.position)
 volume.setIndex(shell.index)
 volume.setAttribute('lamp',new T.InstancedBufferAttribute(new Float32Array(lights.flatMap(l=>[l.x,l.y,l.z,l.r])),4))
 volume.setAttribute('energy',new T.InstancedBufferAttribute(new Float32Array(lights.flatMap(l=>[l.gain,l.flash])),2))
 volume.instanceCount=lights.length
 const airMat=new T.ShaderMaterial({uniforms,toneMapped:false,depthWrite:false,
   transparent:true,blending:T.AdditiveBlending,
   vertexShader:`
     attribute vec4 lamp;
     attribute vec2 energy;
     varying vec2 coord,place;
     varying float gain;
     ${parallax}
     void main(){
       vec3 p=lamp.xyz;
       coord=position.xy;
       vec2 span=vec2(1.,energy.x<0.?.58:1.);
       p.xy+=coord*lamp.w*span;
       p.z+=position.z*lamp.w*.00012;
       gain=energy.x;
       if(energy.y>0.)gain*=.72+.44*pow(max(0.,cos(2.92*seconds+energy.y)),5.);
       place=p.xy;
       gl_Position=projectDock(p);
     }`,
   fragmentShader:`
     varying vec2 coord,place;
     varying float gain;
     uniform float seconds;
     ${turbulence}
     void main(){
       float r=dot(coord,coord);
       vec3 c;
       if(gain<0.){
         vec2 fog=place*vec2(.052,.066)+vec2(seconds*.27,0.);
         float a=noise2(fog)+.46*noise2(fog*2.55)+.26*noise2(fog*6.8);
         c=vec3(.084,.091,.126)*a*gain*(-1.)*bell(2.21*r);
       }else{
         c=vec3(1.,.046,.022)*gain*(.52*exp(-5.7*r)+.67*exp(-35.*r));
         c+=vec3(.52,.37,.29)*gain*exp(-49.*r);
       }
       gl_FragColor=vec4(c,1.);
     }
   `})
 const air=new T.Mesh(volume,airMat)
 air.frustumCulled=false
 air.name='Puerto · niebla y balizas'
 dock.add(air)
 return {
   update(t,x=0,y=0){
     uniforms.seconds.value=t
     uniforms.cursor.value.set(x,y)
   },
   dispose(){
     dock.removeFromParent()
     for(const obj of dock.children){obj.geometry.dispose();obj.material.dispose()}
     dock.clear()
   }
 }
}
