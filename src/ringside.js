import * as T from 'three'
import {ringArt} from './ring-art.js'
import {house,Shutters,rowOfPress} from './vision/platea.mjs'
import {lamps,ringAir,spillBanks,seatExposure} from './puerto/luz-grada.js'

// One articulated seated figure, shared by the whole section. Metres, +Z
// toward the ring. Separate profiles meet at the shoulder, elbow and wrist.
function spectator(far){
  const position=[],part=[],index=[]
  function loft(id,rows,sides,side=0,shape=null){
    const start=position.length/3
    for(let j=0;j<rows.length;j++){
      const [y,w,d,z=0,x=0]=rows[j]
      for(let i=0;i<sides;i++){
        const a=2*Math.PI*i/sides,c=Math.cos(a),s=Math.sin(a)
        const p=[x+w*s,y,z+d*c]
        shape?.(p,c,s,j)
        position.push(...p)
        part.push(id,side)
        if(j>0){
          const a=start+j*sides+i,b=start+j*sides+(i+1)%sides
          index.push(a-sides,b-sides,b,a-sides,b,a)
        }
      }
    }
  }
  loft(0,[
    [-.24,.146,.11,-.046],[-.043,.18,.126,-.021],[.04,.19,.124],
    [.19,.158,.123],[.32,.185,.126,.017],[.411,.208,.108],
    [.461,.182,.083],[.49,.087,.067],[.496,.043,.036]
  ],far?6:10,0,(p,c,s,j)=>{p[2]+=.008*Math.sin(3*s+j*2.7)*Math.abs(c)})
  loft(1,[[.449,.084,.068],[.504,.061,.064,.009],[.585,.054,.054,.031]],far?5:8)
  // The head is in its own frame so that the gaze can follow the fight.
  const profile=[
    [-.11,.019,.028,.054],[-.095,.048,.057,.034],[-.066,.064,.078,.016],
    [-.027,.076,.09,.006],[-.009,.078,.094,.001],[.014,.079,.093,0],
    [.036,.081,.103,-.004],[.079,.073,.09,-.009],[.108,.046,.058,-.012],[.119,.003,.003,-.012]
  ]
  loft(2,far?profile.filter((_,i)=>[0,2,4,6,8,9].includes(i)):profile,far?7:12,0,(p,c,s,j)=>{
    if(c<.25)return
    const x=Math.abs(p[0]),y=p[1]
    const nose=Math.exp(-((x/.014)**2)-(((y+.014)/.031)**2))
    p[2]+=.023*nose+.01*Math.abs(s)*c
    if(j===5&&!far)p[2]-=.009*c
  })
  loft(3,[
    [-.041,.078,.077,-.023],[.012,.085,.099,-.009],[.075,.082,.102,-.008],
    [.112,.058,.071,-.012],[.128,.008,.009,-.009]
  ],far?7:12,0,(p,c,s,j)=>{
    p[1]+=Math.max(0,c)*[.1,.068,.015,0,0][j]+.005*Math.sin(s*8+c*6+j)
    p[2]+=.006*Math.sin(4*s+.4)*c
  })
  if(!far){
    loft(4,[[.04,.064,.058,.092],[.049,.066,.059,.093]],10)
    // The seat back stays put when the spectator leans, as do both feet.
    loft(12,[[-.46,.25,.21,.025],[-.09,.261,.223,.025],[-.065,.21,.189,.025]],6)
    loft(12,[[-.11,.228,.055,-.154],[.212,.241,.05,-.157],[.302,.191,.032,-.17]],7)
    for(const k of [-1,1]){
      loft(5,[[-.045,.006,.009,.002,k*.076],[-.019,.015,.016,0,k*.078],[.017,.009,.014,-.003,k*.078]],5)
      loft(6,[[.283,.037,.034,0],[.333,.079,.074,0],[.418,.078,.085,0],[.452,.024,.041,0]],6,k)
      // Trouser legs recede under the next row of seats.
      loft(7,[[-.439,.059,.062,.341,k*.144],[-.064,.087,.112,.309,k*.128],
        [-.008,.096,.247,.173,k*.112],[.062,.086,.194,.179,k*.116],[.085,.049,.071,.243,k*.128]],7)
      loft(12,[[-.488,.069,.134,.399,k*.144],[-.441,.071,.137,.399,k*.144],[-.397,.057,.067,.348,k*.144]],6)
    }
  }
  // Arm coordinates run along the segment from 0 to 1, including the
  // overlap of the cuff and the base of the palm.
  for(const k of [-1,1]){
    loft(8,[[-.18,.024,.04],[.025,.072,.081],[.33,.069,.074],[.62,.061,.065],[1.09,.044,.05]],far?5:7,k)
    loft(9,[[-.11,.042,.046],[.22,.053,.056],[.72,.039,.044],[1.02,.029,.034]],far?5:7,k)
    loft(10,[[-.16,.026,.027],[.32,.04,.026],[.66,.037,.027],[1,.026,.02],[1.12,.006,.006]],far?4:6,k)
    if(!far)loft(11,[[.14,.012,.012,0,.019],[.37,.016,.017,0,.039],[.66,.009,.013,0,.044]],5,k)
  }
  const geometry=new T.InstancedBufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(position,3))
  geometry.setAttribute('part',new T.Float32BufferAttribute(part,2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

// Rest poses include folded hands, one hand on a knee and a hand to the
// chin. Solve the elbow from the wrist target rather than stretching limbs.
// Approximation to the venue's exp² haze, evaluated per vertex at the
// view-space depth already available after projection.
export const mistCurve=[.51546,.00121]
const vertex=`
attribute vec2 part;
attribute float portrait;
attribute vec4 seat,traits,shirt,skin,exposure;
uniform float clock,reaction,energy;
uniform float focusX,paired,lenses;
uniform vec4 strobe;
uniform vec4 mist;
varying vec3 eye;
varying vec3 vTint,vNormal,vLocal;
varying vec2 vPortrait;
varying vec4 vStyle;
varying vec4 vLight;
varying vec3 source;
#ifndef GALLERY
uniform vec2 apron;
varying float spill;
#endif
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}

void main(){
  vec4 bounds=projectionMatrix*modelViewMatrix*vec4(seat.xyz+vec3(0.,.45,0.),1.);
  if(any(greaterThan(abs(bounds.xy),vec2(bounds.w)+1.28*vec2(projectionMatrix[0][0],projectionMatrix[1][1])))){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  float id=part.x,k=part.y,phase=traits.x,build=traits.y;
  float t=clock*(.82+.34*traits.z)+phase;
  float age=max(0.,reaction-.097-.29*fract(.91*phase)-.052*seat.y);
  float wave=energy*(1.-exp(-12.*age))*exp(-1.62*age);
  float response=clamp(wave*(.47+1.28*traits.z),0.,1.);
  float watch=sin(t*.63);
  float width=.75+.41*build;
  vPortrait=vec2(mod(portrait,4.),floor(portrait/4.));
  float lean=.096*watch+.196*fract(phase*7.)+.115*response;
  float rise=(.006*sin(t*2.62)+.021*cos(.91*t)+.098*response);
  float hair=skin.w,style=shirt.w;
  float habit=traits.w;
  bool press=habit>1.&&habit<1.+lenses;
  if(habit>1.)habit=.48;
  if(press){lean=.064;rise=0.;}
  vec3 p=position,n=normal;
  vec3 c=shirt.rgb;
  vec3 lock=mix(vec3(.022,.012,.012),vec3(.42,.32,.2),pow(fract(phase*.727),3.));
  if(fract(phase*.879)>.86)lock=vec3(.44,.387,.341);
  if(id==0.){
    p.x*=width;
    p.z*=.86+.27*build;
  }else if(id==1.){
    c=skin.rgb*.48;
  }else if(id<=5.){
    c=skin.rgb;
    if(id==3.){
      c=lock;
      if(hair<.1){p*=.43;p.y-=.042;}
      else if(hair>.96){p*=.93;p.y+=.014;}
      else if(hair<.33){
        c=mix(shirt.rgb,vec3(.07,.048,.038),.36);
        p.xz*=1.085;
        p.y=min(.13,p.y+.006);
      }else if(hair>.71){
        float tail=1.-smoothstep(.005,.093,p.y);
        p.y-=tail*(.123+.16*fract(phase*.1));
        p.x*=1.13+.37*tail;
        p.z-=.034*tail;
      }else{
        p.y+=.028*fract(phase*5.6)*smoothstep(.037,.105,p.y);
        p.xz*=1.+.06*traits.z;
      }
    }else if(id==4.){
      if(hair<.1||hair>=.33)p*=.01;
      c=shirt.rgb*.36;
    }
    p.x*=.93+.14*build;
    p.y*=.96+.08*fract(phase*3.4);
    mat2 nod=turn(.098+.053*sin(2.4*t)+response*.28-lean);
    mat2 glance=turn(press?0.:.11*watch+.36*(fract(phase*1.13)-.5)+.12*focusX);
    p.yz=nod*p.yz;n.yz=nod*n.yz;
    p.xz=glance*p.xz;n.xz=glance*n.xz;
    p+=vec3(0.,.616,.045);
  }else if(id==6.){
    p.x+=k*.178*width;
  }else if(id==7.){
    c*=.23;
  }else if(id==12.){
    c=vec3(.012,.016,.033);
  }else{
    vec3 shoulder=vec3(k*.189*width,.397,.002);
    vec3 hand=vec3(k*(.046+.038*traits.z),.139+.029*watch,.317);
    if(habit<.3)hand=vec3(k*.128,.125+.018*watch,.33);
    if(habit>.44&&habit<.6&&k<0.)hand=vec3(-.081,.428+.048*watch,.246);
    if(habit>.77)hand=vec3(k*.048,.30+.023*sin(t),.316);
    float clap=.5+.5*cos(t*13.+phase);
    float applause=max(response,smoothstep(.875,.995,sin(.74*t))*step(.54,habit)*.58);
    if(paired*energy>.36&&habit>.64&&reaction<.7){
      float beat=clamp(reaction-.021*traits.z,.13,.63);
      clap=.5-.5*cos((beat-.248)*26.08);
      applause=max(applause,.75*smoothstep(.1,.21,beat)*(1.-smoothstep(.52,.67,beat)));
    }
    // Close palms, not wrist centres. Rotate both forearms into the
    // clap, with the fingers pointing up and the thumbs towards the face.
    float size=.88+.22*build;
    float turnPalm=!press&&habit>=.36?smoothstep(.015,.55,applause):0.;
    float nearX=mix(.022,.0329*size,turnPalm);
    vec3 target=vec3(k*(nearX+.137*clap),.412+.077*traits.z,.39);
    if((habit<.36&&k<0.)||habit<.145)target=vec3(k*.285,.892,.179);
    hand=mix(hand,target,min(1.,applause*1.57));
    if(press)hand=vec3(k*.071,k<0.?.512:.487,k<0.?.15:.23);
    vec3 reach=hand-shoulder;
    float d=clamp(length(reach),.12,.552);
    vec3 aim=normalize(reach);
    hand=shoulder+d*aim;
    vec3 pole=vec3(k*(.26+.26*build),-.78,-.31);
    vec3 axis=normalize(pole-dot(pole,aim)*aim);
    float a=(.298*.298-.262*.262+d*d)/(2.*d);
    vec3 elbow=shoulder+a*aim+axis*sqrt(max(0.,.298*.298-a*a));
    vec3 from=id==8.?shoulder:elbow,to=id==8.?elbow:hand;
    if(id>9.){
      from=hand;
      vec3 rest=normalize(.72*aim+vec3(-k*.23,.52+.28*applause,.14));
      if(!press){
        // At rest, keep the two folded hands on their respective sides
        // by turning the wrist. The palm itself retains its length.
        float room=clamp((k*hand.x-.034*size)/.152,0.,1.);
        if(k*rest.x < -room)rest=vec3(-k*room,normalize(rest.yz)*sqrt(1.-room*room));
      }
      vec3 fingers=vec3(-k*size*(.0663+.136*clap),.848,.53);
      to=hand+.135*normalize(mix(rest,fingers,turnPalm));
    }
    vec3 along=normalize(to-from),across=normalize(cross(along,vec3(.02,.03,1.)));
    if(id>9.&&!press){
      float rollPalm=max(turnPalm,1.-smoothstep(.035,.13,k*hand.x));
      across=normalize(mix(across,cross(along,vec3(1.,0.,0.)),rollPalm));
    }
    vec3 forward=cross(across,along);
    p=mix(from,to,position.y)+size*(across*position.x+forward*position.z);
    n=normalize(across*normal.x+along*normal.y+forward*normal.z);
    if(id>9.||(style<.45&&(id==9.||position.y>.55)))c=skin.rgb;
    if(id==9.&&style>.7&&position.y>.91)c=vec3(.66,.65,.59);
  }
  if(id!=7.&&id!=12.){
    mat2 bend=turn(lean),roll=turn(press?0.:.066*cos(.85*t)+.106*(traits.z-.5));
    p.yz=bend*p.yz;n.yz=bend*n.yz;
    p.xy=roll*p.xy;n.xy=roll*n.xy;
    p.y+=rise;
  }
  mat2 gaze=turn(seat.w+(press?0.:.25*(fract(phase*4.2)-.5)));
  p.xz=gaze*p.xz;n.xz=gaze*n.xz;
  vec3 world=seat.xyz+p*(press?1.:mix(.88,1.08,fract(phase*3.)));
  vNormal=n;
  #ifndef GALLERY
    // The pale canvas is a broad diffuse source below the front rows.
    // Use seated chest height and the articulated surface normal. Each
    // successive riser hides part of the canvas behind the row below.
    vec3 matRay=vec3(-seat.x,-seat.y-.51,.44-seat.z);
    float matRange=dot(matRay,matRay);
    float litSide=.28+.72*max(0.,dot(n,matRay)*inversesqrt(matRange));
    spill=apron.x*litSide*(36./(20.+matRange))*exp2(-apron.y*max(0.,seat.y-.29));
  #endif
  eye=cameraPosition-(modelMatrix*vec4(world,1.)).xyz;
  vLocal=position;
  vTint=c;
  vStyle=vec4(id,style,hair,fract(phase*2.73));
  source=exposure.xyz;
  float pool=exposure.w*(1.11+.54*fract(phase*.94));
  vec3 delta=seat.xyz-strobe.xyz;
  pool+=strobe.w*max(0.,1.-.51*dot(delta,delta));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(world,1.);
  float f=mist.w*gl_Position.w*gl_Position.w;
  float veil=clamp(f/(1.+f*(${mistCurve[0]}+f*${mistCurve[1]})),0.,1.);
  vLight=vec4(pool,response,smoothstep(-.13,.58,p.y),veil);
}`

const fragment=`
uniform vec3 mood,front,edgeLight;
uniform vec4 mist;
varying vec3 source;
varying vec3 eye;
uniform sampler2D portraits;
varying vec2 vPortrait;
varying vec3 vTint,vNormal,vLocal;
varying vec4 vStyle;
varying vec4 vLight;
// One GGX lobe for the near rows. The upper gallery is too far away
// to resolve the difference between a cheek and a textile.
#ifndef GALLERY
varying float spill;
float highlight(vec3 n,vec3 v,vec3 l,float nl,float rough){
  vec3 h=normalize(v+l);
  float nv=max(.025,dot(n,v)),nh=max(0.,dot(n,h));
  float a=rough*rough,a2=a*a;
  float m=nh*nh*(a2-1.)+1.;
  float d=a2/(3.14159*m*m);
  float k=(rough+1.)*(rough+1.)*.125;
  float g=.25*nl/(mix(nv,1.,k)*mix(nl,1.,k));
  float f=.028+.972*pow(1.-clamp(dot(v,h),0.,1.),5.);
  return min(.2,d*g*f);
}
#endif
void main(){
  vec3 n=normalize(vNormal),albedo=vTint;
  float id=floor(vStyle.x+.5),style=vStyle.y,hair=vStyle.z,rnd=vStyle.w;
  float x=abs(vLocal.x),y=vLocal.y;
  if(id==2.){
    // Frontal UV projection on the curved face only. Insets protect the
    // neighbouring portraits when a lower mip is used in the gallery.
    vec2 q=clamp(vec2(.5+4.63*vLocal.x,.407-5.17*y),.07,.93);
    vec2 uv=(vPortrait+q)*.25;
    vec3 face=texture2D( portraits,vec2(uv.x,1.-uv.y) ).rgb;
    float mask=smoothstep(.011,.06,vLocal.z)*(1.-smoothstep(.059,.088,y));
    albedo=mix(albedo,face*vec3(1.16,1.1,1.05),mask);
    albedo*=1.-.68*step(.1,hair)*step(hair,.33)*smoothstep(.012,.055,y);
  }
  if(id==0.&&vLocal.z>0.){
    float w=x+(.009+.019*rnd)*sin(y*14.+rnd*4.);
    if(style>.71){
      // Shirt, narrow tie and turned lapel.
      float opening=.024+(y-.245)*.29;
      if(w<opening)albedo=vec3(.82,.81,.76);
      if(w<.014&&y>.285)albedo=mix(vTint,vec3(.29,.022,.021),rnd);
      if(w>opening&&w<opening+.028)albedo*=1.57;
    }else if(style>.48){
      if(w<.006||abs(w-.071)<.005&&y>.28)albedo+=vec3(.16);
    }else{
      float neck=length(vec2(x,y-.511));
      if(neck<.086)albedo*=.21;
      if(rnd>.58&&abs(y-.337)<.017&&x<.126)albedo+=vec3(.37,.32,.29);
    }
    albedo*=.89+.087*cos(63.*y+21.*x)+.079*sin(88.*x-32.*y);
  }
  float key=max(0.,dot(n,source));
  float edge=pow(max(0.,dot(n,normalize(vec3(.71,.48,-.31)))),3.);
  float warmth=.34+.66*vLight.z;
  float power=vLight.x*warmth*(1.+.28*vLight.y);
  vec3 ambient=vec3(.005,.007,.017)+mood*.025;
  vec3 color=albedo*(ambient+.22*power*key*front);
  #ifndef GALLERY
    color+=albedo*spill*warmth*mix(front,vec3(.84,.92,1.),.54);
    float rough=id==2.?.48:id==3.?.55:.78;
    color+=.53*front*power*highlight(n,normalize(eye),source,key,rough);
  #endif
  color+=power*(.055+.35*albedo)*edge*(mood+edgeLight*.24);
  color+=mood*(.005+.014*max(n.y,0.))*(.43+.57*warmth);

  if(id==7.||id==12.)color*=.15+.85*smoothstep(-.47,.02,y);
  #ifdef GALLERY
    color=color*.37+mood*.005;
  #endif
  gl_FragColor=vec4(mix(max(vec3(0.),color),mist.rgb,vLight.w),1.);
  #include <colorspace_fragment>
}`

function section(far,uniforms){
  const g=spectator(far)
  let seed=far?214:92
  const random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const choose=a=>a[Math.floor(random()*a.length)]
  const tones=[0xb97858,0xd79b82,0xb97f64,0xe0ab92,0xdd9c80,0xa47052,0xc28c74,0x714636,
    0xc79376,0xb6795a,0xd39f82,0x99684e,0xb5876f,0xc18b72,0xbc7f67,0xae7254]
  const cloth=[0x182338,0x52484a,0x303f61,0x212225,0x376587,0xbcb6a3,0x572f28,
    0x8a1c24,0xa49a86,0x0b353c,0xb6642b,0x272529,0x3f252a,0x233348,0x375673,0x626875]
  const seat=[],traits=[],shirt=[],skin=[],portrait=[],arrival=[]
  const bookings=new Uint8Array(16)
  // A rising, staggered row puts diagonal neighbours side by side on
  // screen. Reserve a two-metre radius before reusing the same portrait.
  // Only resolve conflicts, once, without drawing any extra random values.
  function cast(id,x,y,z){
    let taken=0
    for(let j=0;j<portrait.length;j++){
      const k=4*j
      if((x-seat[k])**2+(y-seat[k+1])**2+(z-seat[k+2])**2<4)taken|=1<<portrait[j]
    }
    let selected=id
    if(taken&(1<<id)){
      let fewest=Infinity
      for(let j=1;j<16;j++){
        const alt=(id+9*j)%16
        if(!(taken&(1<<alt))&&bookings[alt]<fewest){selected=alt;fewest=bookings[alt]}
      }
    }
    bookings[selected]++
    return selected
  }
  // Friends arrive together. Keep the same faces in the same places and
  // fill the front rows first. Aisles stay clear even at the final.
  const group=(row,j)=>{
    let n=(Math.floor((j+.5*row)/3)+37)*8191+row*1237
    n=Math.imul(n^(n>>>11),0x9e3779b1)
    n=Math.imul(n^(n>>>16),0x85ebca6b)
    return ((n^(n>>>15))>>>0)/4294967296
  }
  const rows=far?5:4
  for(let row=0;row<rows;row++){
    const radius=far?11.12+.37*row:8.82+.49*row
    const span=Math.floor(radius*(far?1.36:1.49)/.582)
    for(let j=-span;j<=span;j++){
      const lens=far?-1:rowOfPress.findIndex(([r,s])=>r===row&&s===j)
      if((Math.abs(j)===Math.round(span*.55)||random()<.055)&&lens<0)continue
      const angle=(j+.46*(row%2)+random()*(far?.23:.06))*.58/radius
      const x=radius*Math.sin(angle),z=3.7-radius*Math.cos(angle)
      const y=(far?2.86+row*.483:.293+row*.37)+random()*(far?.137:.011)
      seat.push(x,y,z,Math.atan2(x,.44-z))
      const phase=random()*71
      traits.push(phase,random(),random(),lens>=0?1.5+lens:random())
      const outfit=lens>=0?.39:random()*.888
      const top=new T.Color(lens>=0?0x242932:outfit>.71?choose(cloth.slice(0,4)):choose(cloth))
      arrival.push({index:arrival.length,at:lens>=0?-10+lens:
        .58*group(row,j)+.22*(phase/71)+.16*row/rows+.04*Math.abs(j/span)})
      shirt.push(top.r,top.g,top.b,outfit)
      const candidate=(j*7+row*5+span*16+Math.floor(random()*3))%16
      const index=far?candidate:cast(candidate,x,y,z)
      portrait.push(index)
      const face=new T.Color(tones[index])
      const long=[1,3,6,8,11,13].includes(index)
      const cut=long ? .72+.23*random() : .71*random()
      skin.push(face.r,face.g,face.b,cut)
    }
  }
  arrival.sort((a,b)=>a.at-b.at)
  for(const [name,buffer] of Object.entries({seat,traits,shirt,skin,portrait})){
    const stride=name==='portrait'?1:4
    const sorted=new Float32Array(buffer.length)
    arrival.forEach(({index},i)=>{
      for(let k=0;k<stride;k++)sorted[i*stride+k]=buffer[stride*index+k]
    })
    g.setAttribute(name,new T.InstancedBufferAttribute(sorted,stride))
  }
  g.instanceCount=seat.length/4
  g.setAttribute('exposure',new T.InstancedBufferAttribute(new Float32Array(seat.length),4))
  const m=new T.ShaderMaterial({uniforms,defines:far?{GALLERY:1}:{},vertexShader:vertex,fragmentShader:fragment})
  const crowd=new T.Mesh(g,m)
  crowd.frustumCulled=false
  crowd.name=far?'Galería de Pulso':'Platea de Pulso'
  return crowd
}

// Dark folded seats make a sparse first night legible even below the
// lower ropes. One batch for all empty seats, one for all camera bodies.
// Both have baked local shading so they need no extra lights or passes.
function fixture(seats,camera){
  const position=[],colors=[]
  const color=new T.Color()
  function part(g,tint){
    const p=g.attributes.position,n=g.attributes.normal
    for(let i=0;i<g.index.count;i++){
      const j=g.index.getX(i)
      position.push(p.getX(j),p.getY(j),p.getZ(j))
      color.setHex(tint).multiplyScalar(.58+.33*n.getY(j)+.12*n.getZ(j)-.085*n.getX(j))
      colors.push(color.r,color.g,color.b)
    }
    g.dispose()
  }
  const box=(x,y,z,w,h,d,tint,angle=0)=>part(new T.BoxGeometry(w,h,d).rotateX(angle).translate(x,y,z),tint)
  if(camera){
    box(0,.615,.216,.169,.112,.091,0x232737)
    box(-.067,.592,.231,.045,.124,.081,0x10141f)
    box(0,.689,.208,.024,.069,.023,0x353943)
    box(0,.741,.211,.086,.057,.056,0x252735)
    box(0,.745,.241,.074,.038,.009,0x727d91)
    for(const [r,z,depth,c] of [[.047,.32,.145,0x14171e],[.05,.284,.017,0x52596b],
      [.054,.384,.042,0x252833],[.051,.406,.004,0x101625],[.035,.409,.002,0x314061]]){
      part(new T.CylinderGeometry(r,r,depth,12).rotateX(Math.PI*.5).translate(0,.619,z),c)
    }
  }else{
    // Riser and galvanized lip continue beneath the neighbouring seats.
    box(0,-.695,0,.644,.49,.55,0x121722)
    box(0,-.45,.246,.637,.018,.064,0x273143)
    box(0,-.271,0,.054,.364,.061,0x252b34)
    box(0,-.081,0,.452,.033,.063,0x1b2130)
    box(0,.081,-.144,.438,.334,.059,0x1e273c,-.14)
    box(0,.232,-.163,.399,.044,.052,0x384461,-.14)
    box(0,.037,.008,.401,.256,.055,0x171e31,-.45)
    box(0,.155,-.045,.388,.032,.052,0x292f43,-.45)
    for(const k of [-1,1]){
      box(.217*k,-.054,0,.022,.327,.033,0x313a4c)
      box(.217*k,.104,.042,.049,.025,.306,0x32394c)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const n=camera?rowOfPress.length:seats.count
  const obj=new T.InstancedMesh(g,new T.MeshBasicMaterial({vertexColors:true}),n)
  obj.name=camera?'Prensa de Pulso':'Butacas de Pulso'
  const m=new T.Matrix4()
  for(let i=0;i<n;i++){
    const j=camera?i:n-1-i
    m.makeRotationY(-seats.getW(j)).setPosition(seats.getX(j),seats.getY(j),seats.getZ(j))
    obj.setMatrixAt(i,m)
    if(!camera)obj.setColorAt(i,color.setScalar(.67+.27*Math.sin(seats.getX(j)*2.3+.86*seats.getY(j))+.12*Math.cos(j*19)))
  }
  obj.frustumCulled=false
  return obj
}

// Reject whole seats against the final view matrix before submitting an
// instanced draw. Keep the immutable ticket order separate so changing
// camera or quality never moves a face to a different seat. No per-frame
// allocations. Upload the small active subset only when the mask changes.
function clipSection(g){
  const a=g.attributes.seat
  const active=new Uint16Array(a.count),ids=new Uint16Array(a.count)
  const sets=['seat','traits','shirt','skin','portrait','exposure'].map(key=>{
    const attr=g.attributes[key]
    attr.setUsage(T.DynamicDrawUsage)
    return {attr,source:attr.array.slice()}
  })
  const positions=sets[0].source,mat=new T.Matrix4()
  let count=-1
  const project=(camera,origin,tickets)=>{
    const m=mat.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements
    const xPad=1.30*camera.projectionMatrix.elements[0]
    const yPad=1.30*camera.projectionMatrix.elements[5]
    let visible=0,same=true
    for(let i=0;i<tickets;i++){
      const j=i*4,x=positions[j]+origin.x,y=positions[j+1]+origin.y+.45,z=positions[j+2]+origin.z
      const w=m[3]*x+m[7]*y+m[11]*z+m[15]
      if(Math.abs(m[0]*x+m[4]*y+m[8]*z+m[12])>w+xPad||
         Math.abs(m[1]*x+m[5]*y+m[9]*z+m[13])>w+yPad)continue
      if(active[visible]!==i)same=false
      ids[visible++]=i
    }
    if(same&&visible===count)return
    count=g.instanceCount=visible
    active.set(ids)
    for(let j=0;j<sets.length;j++){
      const {attr,source}=sets[j]
      const n=attr.itemSize,out=attr.array
      for(let i=0;i<visible;i++){
        const src=ids[i]*n
        for(let k=0;k<n;k++)out[i*n+k]=source[src+k]
      }
      attr.needsUpdate=true
    }
  }
  project.illuminate=lights=>{
    const exposure=sets[5].source
    for(let i=0;i<positions.length;i+=4)seatExposure(exposure,i,positions,lights)
    count=-1
  }
  return project
}

// The fixed banks point across one another. Shape the direct light on
// the weave before Three mixes in indirect light and the existing glossy
// ray return. No overlay, extra shadow map, extra light or moving cone.
function banks(arena,room){
  const mat=arena.canvasMat
  if(!mat.userData.crossLight){
    const crossLight=mat.userData.crossLight={value:0}
    const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey()
    mat.customProgramCacheKey=()=>key+'|pu-banks'
    mat.onBeforeCompile=function(shader,r){
      compile.call(this,shader,r)
      shader.uniforms.crossLight=crossLight
      shader.fragmentShader='uniform float crossLight;\n'+shader.fragmentShader.replace(
        '#include <lights_fragment_end>',`#include <lights_fragment_end>
        vec2 cloth=(vMapUv-.5)*7.5;
        vec2 a=vec2(.84*cloth.x+.54*cloth.y+.41,(-.54*cloth.x+.84*cloth.y)*.69);
        vec2 b=vec2(.84*cloth.x-.54*cloth.y-.54,(.54*cloth.x+.84*cloth.y)*.69);
        float warm=1.-smoothstep(.37,8.9,dot(a,a));
        float cool=1.-smoothstep(.42,10.1,dot(b,b));
        vec3 beam=vec3(.56)+warm*vec3(.39,.339,.28)+cool*vec3(.244,.29,.357);
        beam=mix(vec3(1.),beam,crossLight);
        reflectedLight.directDiffuse*=beam;
        reflectedLight.directSpecular*=beam;`)
    }
    mat.needsUpdate=true
  }
  mat.userData.crossLight.value=room ? .69+.27*room.fill : 0
}

// The first bout adds the rival's skin and the cross-lit canvas. Link
// these in the existing context during idle time on the hero portrait.
// The live canvas keeps its menu material, lighting and texture bindings.
export function prepareBout(w,rival,rays){
  const r=w.renderer
  if(!r.compileAsync||!r.extensions?.has?.('KHR_parallel_shader_compile'))return null
  let cancelled=false,mat,ready
  function start(){
    if(cancelled||w.inGym||!w.previewHero||r.getContext().isContextLost())return
    try{
      const deck=w.arena.root.children.find(o=>o.material===w.arena.canvasMat)
      const batch=new T.Group()
      let floor
      if(deck&&!deck.material.userData.crossLight){
        mat=deck.material.clone()
        floor=new T.Mesh(deck.geometry,mat)
        floor.receiveShadow=deck.receiveShadow
        if(w.rayMode!==0&&(w.quality>0||w.rayMode===2))rays.receive(mat,false,true)
        banks({canvasMat:mat},{fill:1})
      }
      batch.traverse=visit=>{rival.traverse(visit);if(floor)visit(floor)}
      ready=r.compileAsync(batch,w.camera,w.scene).catch(e=>console.error(e))
    }catch(e){console.error(e)}
  }
  if(globalThis.requestIdleCallback)requestIdleCallback(start,{timeout:650})
  else setTimeout(start,70)
  // Wait for the real draw to own the cached program, and for Three to
  // stop polling the temporary material. Only the material is disposable.
  return ()=>{
    cancelled=true
    if(mat)Promise.resolve(ready).then(()=>mat.dispose())
  }
}

export function ringside(scene){
  const uniforms={portraits:{value:ringArt().crowd},clock:{value:0},reaction:{value:0},energy:{value:0},
    apron:{value:new T.Vector2(.337,2.389)},
    front:{value:new T.Color()},edgeLight:{value:new T.Color()},mist:{value:new T.Vector4(0,0,0,0)},
    mood:{value:new T.Color()},focusX:{value:0},paired:{value:0},lenses:{value:0},strobe:{value:new T.Vector4()}}
  const lower=section(false,uniforms),upper=section(true,uniforms)
  const seats=lower.geometry.attributes.seat
  const empty=fixture(seats,false),cameras=fixture(seats,true),press=new Shutters()
  const flashes=rowOfPress.map((_,i)=>{
    const m=new T.Matrix4()
    cameras.getMatrixAt(i,m)
    return new T.Vector3(0,.745,.263).applyMatrix4(m)
  })
  scene.add(lower,upper,empty,cameras)
  const projected=new T.Vector3(),air=ringAir(scene)
  const floorView=clipSection(lower.geometry),balconyView=clipSection(upper.geometry)
  let booking,venue,fx,lit,exposed,chosen,pulse,floorTickets,gallery
  const update=(w,f,reduced,sprites,lights,cinematic)=>{
    const arena=w.arena,live=!!f&&!w.inGym&&arena.root.visible
    const room=live?house(f.opts):null
    const lighting=f?.replayShot?null:room
    if(lit!==lighting||venue!==arena){
      // Match the venue's original light during inserts and on the menu.
      if(lighting||lit&&venue===arena)banks(arena,lighting)
      lamps(w,lighting,lights,uniforms)
      if(room){
        const banks=spillBanks(arena),veil=uniforms.mist.value
        if(lighting&&scene.fog?.isFogExp2){
          const {r,g,b}=scene.fog.color
          veil.set(r,g,b,scene.fog.density**2)
        }else veil.w=0
        floorView.illuminate(banks)
        if(w.arenaId===0)balconyView.illuminate(banks)
      }
      lit=lighting
    }
    air(w,cinematic?lighting:null,f?.frame,reduced)
    if(booking!==room||venue!==arena){
      booking=room;venue=arena;exposed=null
      const luminosity=room?.fill??1
      for(const back of arena.standBacks)back.color.setHex(0x7a869a).multiplyScalar(.18+.82*luminosity)
      if(room){
        const tickets=Math.round(seats.count*room.fill)
        gallery=w.arenaId===0?Math.round(tickets*.098):0
        floorTickets=tickets-gallery
        empty.count=seats.count-floorTickets
        cameras.count=room.press
        uniforms.lenses.value=room.press
        uniforms.paired.value=+room.pairs
        uniforms.mood.value.set([0x4967a3,0x984997,0xad5934][w.arenaId]||0x4967a3)
      }
    }
    pulse=0
    if(fx)fx.visible=false
    if(fx!==sprites?.[0]){
      fx=sprites?.[0]
      if(fx)fx.visible=false
    }
    uniforms.strobe.value.w=0
    lower.visible=live&&w.quality!==0
    upper.visible=lower.visible&&gallery>0
    empty.visible=lower.visible&&empty.count>0
    cameras.visible=lower.visible&&cameras.count>0
    if(!lower.visible)return
    const origin=arena.root.position
    lower.position.copy(origin)
    upper.position.copy(origin)
    empty.position.copy(origin)
    cameras.position.copy(origin)
    const a=f.duel.last,b=f.duel.homeHit
    const hit=!a||b?.frame>a.frame?b:a
    uniforms.clock.value=reduced?0:f.frame/60
    uniforms.reaction.value=hit?(f.frame-hit.frame)/60:10
    uniforms.energy.value=!hit||reduced?0:Math.min(1.12,hit.force*(hit.blocked?.23:hit.contact==='glance'?.12:1)*(.62+.5*room.fill))
    uniforms.focusX.value=reduced?0:f.duel.pose?.head?.[0]||0
    pulse=fx&&!reduced?press.tick(f,room):0
  }
  // The POV or corner view is still settling when the rig is prepared.
  // Resolve the chosen camera against the final lens, once per exposure.
  update.project=camera=>{
    if(!lower.visible)return
    camera.updateMatrixWorld()
    floorView(camera,lower.position,floorTickets)
    if(upper.visible)balconyView(camera,upper.position,gallery)
    if(!pulse||!fx)return
    if(exposed!==press.frame){
      // In the corner view the right-hand stands fill the frame, while
      // from Vega's eyes the centre bank is in front. Pick a real lens
      // on the requested *screen* side, without moving it past a rope.
      exposed=press.frame;chosen=-1
      let best=Infinity
      const target=press.side*(.41+.044*press.index)
      for(let i=0;i<cameras.count;i++){
        projected.copy(flashes[i]).add(lower.position).project(camera)
        const score=Math.abs(target-projected.x)+.67*Math.abs(.28-projected.y)
        if(projected.z<1&&score<best){best=score;chosen=i}
      }
    }
    const q=flashes[chosen]
    if(!q)return
    fx.visible=true
    fx.position.copy(q).add(lower.position)
    fx.material.opacity=.91*pulse
    uniforms.strobe.value.set(q.x,q.y-.29,q.z,1.58*pulse)
  }
  return update
}
