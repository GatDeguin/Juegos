import * as T from 'three'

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
const vertex=`
attribute vec2 part;
attribute float portrait;
attribute vec4 seat,traits,shirt,skin;
uniform float clock,reaction,energy;
uniform float focusX;
varying vec3 vTint,vNormal,vLocal;
varying vec2 vPortrait;
varying vec4 vStyle;
varying vec3 vLight;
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
    mat2 glance=turn(.11*watch+.36*(fract(phase*1.13)-.5)+.12*focusX);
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
    vec3 target=vec3(k*(.022+.137*clap),.412+.077*traits.z,.39);
    if((habit<.36&&k<0.)||habit<.145)target=vec3(k*.285,.892,.179);
    hand=mix(hand,target,min(1.,applause*1.57));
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
      to=hand+.135*normalize(.72*aim+vec3(-k*.23,.52+.28*applause,.14));
    }
    vec3 along=normalize(to-from),across=normalize(cross(along,vec3(.02,.03,1.)));
    vec3 forward=cross(across,along);
    float size=.88+.22*build;
    p=mix(from,to,position.y)+size*(across*position.x+forward*position.z);
    n=normalize(across*normal.x+along*normal.y+forward*normal.z);
    if(id>9.||(style<.45&&(id==9.||position.y>.55)))c=skin.rgb;
    if(id==9.&&style>.7&&position.y>.91)c=vec3(.66,.65,.59);
  }
  if(id!=7.&&id!=12.){
    mat2 bend=turn(lean),roll=turn(.066*cos(.85*t)+.106*(traits.z-.5));
    p.yz=bend*p.yz;n.yz=bend*n.yz;
    p.xy=roll*p.xy;n.xy=roll*n.xy;
    p.y+=rise;
  }
  mat2 gaze=turn(seat.w+.25*(fract(phase*4.2)-.5));
  p.xz=gaze*p.xz;n.xz=gaze*n.xz;
  vec3 world=seat.xyz+p*mix(.88,1.08,fract(phase*3.));
  vNormal=n;
  vLocal=position;
  vTint=c;
  vStyle=vec4(id,style,hair,fract(phase*2.73));
  float section=.51+.34*cos(2.3*seat.x+.86*seat.y)+.145*sin(5.4*seat.x-seat.y);
  float pool=(.435+section)*(.59+.67*fract(phase*.94));
  vLight=vec3(pool,response,smoothstep(-.13,.58,p.y));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(world,1.);
}`

const fragment=`
uniform vec3 mood;
uniform sampler2D portraits;
varying vec2 vPortrait;
varying vec3 vTint,vNormal,vLocal;
varying vec4 vStyle;
varying vec3 vLight;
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
  float key=max(0.,dot(n,normalize(vec3(-.42,.72,.62))));
  float edge=pow(max(0.,dot(n,normalize(vec3(.71,.48,-.31)))),3.);
  float warmth=.34+.66*vLight.z;
  float power=vLight.x*warmth*(1.+.28*vLight.y);
  vec3 ambient=vec3(.005,.007,.017)+mood*.025;
  vec3 color=albedo*(ambient+.22*power*key*vec3(1.,.873,.82));
  color+=power*(.055+.35*albedo)*edge*(mood+vec3(.17,.21,.26));
  color+=mood*(.005+.014*max(n.y,0.))*(.43+.57*warmth);

  if(id==7.||id==12.)color*=.15+.85*smoothstep(-.47,.02,y);
  #ifdef GALLERY
    color=color*.37+mood*.005;
  #endif
  gl_FragColor=vec4(max(vec3(0.),color),1.);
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
  const seat=[],traits=[],shirt=[],skin=[],portrait=[]
  const rows=far?5:4
  for(let row=0;row<rows;row++){
    const radius=far?11.12+.37*row:8.82+.49*row
    const span=Math.floor(radius*(far?1.36:1.49)/.582)
    for(let j=-span;j<=span;j++){
      if(Math.abs(j)===Math.round(span*.55)||random()<.055)continue
      const angle=(j+.46*(row%2)+random()*.23)*.58/radius
      const x=radius*Math.sin(angle),z=3.7-radius*Math.cos(angle)
      const y=(far?2.86+row*.483:.24+row*.37)+random()*.137
      seat.push(x,y,z,Math.atan2(x,.44-z))
      traits.push(random()*71,random(),random(),random())
      const outfit=random()*.888
      const top=new T.Color(outfit>.71?choose(cloth.slice(0,4)):choose(cloth))
      shirt.push(top.r,top.g,top.b,outfit)
      const index=(j*7+row*5+span*16+Math.floor(random()*3))%16
      portrait.push(index)
      const face=new T.Color(tones[index])
      const long=[1,3,6,8,11,13].includes(index)
      const cut=long ? .72+.23*random() : .71*random()
      skin.push(face.r,face.g,face.b,cut)
    }
  }
  for(const [name,buffer] of Object.entries({seat,traits,shirt,skin}))
    g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(buffer),4))
  g.setAttribute('portrait',new T.InstancedBufferAttribute(new Float32Array(portrait),1))
  g.instanceCount=seat.length/4
  const m=new T.ShaderMaterial({uniforms,defines:far?{GALLERY:1}:{},vertexShader:vertex,fragmentShader:fragment})
  const crowd=new T.Mesh(g,m)
  crowd.frustumCulled=false
  crowd.name=far?'Galería de Pulso':'Platea de Pulso'
  return crowd
}

export function ringside(scene){
  const portraits=new T.TextureLoader().load(PLATEA_MAP)
  portraits.colorSpace=T.SRGBColorSpace
  const uniforms={portraits:{value:portraits},clock:{value:0},reaction:{value:0},energy:{value:0},mood:{value:new T.Color()},focusX:{value:0}}
  const lower=section(false,uniforms),upper=section(true,uniforms)
  scene.add(lower,upper)
  return (w,f,reduced)=>{
    lower.visible=!!f&&!w.inGym&&w.arena.root.visible&&w.quality!==0
    upper.visible=lower.visible&&w.arenaId===0
    if(!lower.visible)return
    lower.position.copy(w.arena.root.position)
    upper.position.copy(w.arena.root.position)
    const a=f.duel.last,b=f.duel.homeHit
    const hit=!a||b?.frame>a.frame?b:a
    uniforms.clock.value=reduced?0:f.frame/60
    uniforms.mood.value.set([0x4967a3,0x984997,0xad5934][w.arenaId]||0x4967a3)
    uniforms.reaction.value=hit?(f.frame-hit.frame)/60:10
    uniforms.energy.value=!hit||reduced?0:Math.min(1.12,hit.force*(hit.blocked ? .23 : 1))
    uniforms.focusX.value=reduced?0:f.duel.pose?.head?.[0]||0
  }
}
