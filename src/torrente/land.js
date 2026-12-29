import * as T from 'three'
import {atmosphere} from './air.js'
import {glacier} from './ice.js'
import {pines} from './pines.js'
import {vegetation,sway,bounce} from './lighting.js'
import {centre,width,cave,river,lake,smooth,mix,rng,rocks,chambers,falls} from './course.mjs'
const {sin,cos,abs}=Math
export function grid(nx,ny,fn){
 const geo=new T.PlaneGeometry(1,1,nx,ny),pos=geo.attributes.position
 const extra=[]
 for(let i=0;i<pos.count;i++){
  const tuple=fn((i%(nx+1))/nx,Math.floor(i/(nx+1))/ny,i)
  pos.setXYZ(i,tuple[0],tuple[1],tuple[2])
  for(let k=3;k<tuple.length;k++)extra.push(tuple[k])
 }
 if(extra.length)geo.setAttribute('info',new T.Float32BufferAttribute(extra,extra.length/pos.count))
 geo.computeVertexNormals()
 return geo
}
export function object(parent,geo,material){
 const m=new T.Mesh(geo,material)
 parent.add(m)
 return m
}
export function landscape(U){
 const rockMaterial=new T.ShaderMaterial({
  uniforms:U,side:T.DoubleSide,
  vertexShader:bounce+`
  attribute vec3 info;
  varying vec3 vN,P,f,bounced;
  void main(){
   vN=normal;P=position;f=info;
   bounced=indirectLight(P,normal);
   gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`,
  fragmentShader:atmosphere+`
  varying vec3 vN,P,f,bounced;
  uniform sampler2D rock,grain;
  void main(){
   vec3 n=normalize(vN),V=normalize(cameraPosition-P);
   if(dot(n,V)<0.)n=-n;
   vec3 weights=pow(abs(n),vec3(5.));
   weights/=dot(weights,vec3(1.));
   vec3 p=P*.093;
   p.y+=.075*sin(P.z*.42+P.x*.23)+.042*sin(P.y*.91-P.x*.37);
   p.xz+=.054*sin(P.zx*.71+P.y*.53);
   vec3 tex=texture2D(rock,p.zy).rgb*weights.x+texture2D(rock,p.xz).rgb*weights.y+texture2D(rock,p.xy).rgb*weights.z;
   vec4 detail=texture2D(grain,P.zy*.12)*weights.x+texture2D(grain,P.xz*.12)*weights.y+texture2D(grain,P.xy*.12)*weights.z;
   mat2 turn=mat2(.848,.53,-.53,.848);
   vec3 grit=texture2D(rock,turn*P.yz*.372).rgb*weights.x+texture2D(rock,turn*P.zx*.372).rgb*weights.y+texture2D(rock,turn*P.yx*.372).rgb*weights.z;
   vec3 stone=pow(tex,vec3(1.22))*(.64+1.25*grit);
   float layer=P.y*.92+.16*P.z-.19*P.x+.22*detail.r+.31*sin(.27*P.x+.4*P.z);
   float joint=1.-smoothstep(.012,.057,abs(fract(layer)-.5));
   stone*=mix(vec3(.91,.93,1.),vec3(1.14,1.03,.94),smoothstep(.29,.67,detail.r+.18*sin(layer)));
   stone*=1.-joint*.24*smoothstep(.15,.73,grit.r)*(1.-abs(n.y));
   float foliage=smoothstep(.64,1.1,n.y*.5+detail.r*.69+grit.g*.56)*smoothstep(.23,1.55,f.x)*(1.-f.y);
   // Break up the moss at fingertip scale on nearby boulders. The
   // long fissures continue across the top, where the rain pools.
   vec2 cutUV=vec2(.93*P.x+.36*P.z+.23*P.y,P.y-.52*P.z+.18*P.x);
   vec4 speck=texture2D(grain,cutUV*1.37+.036*detail.bg);
   float localRock=1.-smoothstep(4.,17.,length(cameraPosition-P));
   float strata=cutUV.y*2.6-.36*cutUV.x+.53*detail.r+.11*speck.r;
   float fracture=abs(fract(strata)-.5);
   float footprint=clamp(fwidth(strata),.001,.25);
   float fault=(1.-smoothstep(.009,.035+footprint,fracture))*localRock*(1.-smoothstep(.045,.19,footprint));
   fault*=smoothstep(.28,.68,grit.r+detail.b*.36);
   vec3 moss=mix(vec3(.031,.084,.028),vec3(.287,.349,.084),smoothstep(.14,.64,detail.b*grit.g*2.));
   foliage*=mix(1.,smoothstep(.28,.73,.65*speck.r+.37*detail.g+.24*grit.b),localRock);
   moss*=1.+localRock*(speck.b+speck.g-1.)*.53;
   stone=mix(stone,moss,foliage*.92);
   stone*=1.-.57*fault+.37*localRock*(speck.r-.5);
   // Reorient the triplanar derivative maps to the three cliff faces.
   vec2 gx=texture2D(grain,P.zy*.43).gb-.5;
   vec2 gy=texture2D(grain,P.xz*.43).gb-.5;
   vec2 gz=texture2D(grain,P.xy*.43).gb-.5;
   vec3 slope=weights.x*vec3(0.,gx.y,gx.x)+weights.y*vec3(gy.x,0.,gy.y)+weights.z*vec3(gz,0.);
   vec3 micro=normalize(n+slope*.79+(detail.yzw-.5)*.36+localRock*.29*(speck.gbr-.5));
   vec3 sun=sunlight;
   float sunlit=sunAt(P,n);
   float k=max(0.,dot(sun,micro));
   float pools=.72+.28*smoothstep(.24,.78,texture2D(grain,(P.xz-P.y*sun.xz/sun.y)*.038).r);
   float wet=1.-smoothstep(.09,.78,f.x+.43*(detail.g-.5));
   vec3 indirect=mix(vec3(.26,.41,.36),vec3(.57,.656,.74),.5+.5*n.y);
   indirect+=vec3(.02,.14,.17)*exp(-abs(f.x)*.55)*(1.-max(n.y,0.));
   float ao=clamp(.72+detail.r*.43+.15*grit.g,.63,1.);
   vec3 col=stone*((indirect+bounced)*ao+k*vec3(1.05,.93,.76)*pools*sunlit)*f.z;
   // Light returned by the river along the wet mineral shelf. Leave
   // the cave on the helmet light and preserve the dark lower seam.
   float shore=(1.-f.y)*exp(-abs(f.x-.34)*1.35);
   float slick=wet*shore*(.7+.3*grit.g);
   float edgeWet=pow(1.-clamp(dot(V,micro),0.,1.),3.);
   vec3 reflected=reflect(-V,micro);
   col*=1.-wet*.31;
   col+=shore*(.39+.6*detail.r)*(.12+.63*max(0.,1.-n.y))*vec3(.083,.168,.174)*ao;
   col+=slick*(.08+.7*edgeWet)*mix(vec3(.042,.18,.2),vec3(.44,.63,.81),smoothstep(-.02,.7,reflected.y));
   float mineralBand=layer*.6+grit.r*.64;
   float vein=1.-smoothstep(.006,.051+fwidth(mineralBand)*.3,abs(sin(mineralBand)));
   col+=vec3(.16,.142,.112)*shore*vein*(.28+.72*grit.r);
   float spec=pow(max(0.,dot(micro,normalize(sun+V))),20.+64.*wet*localRock*speck.r);
   float beads=localRock*wet*smoothstep(.46,.81,speck.b+.16*grit.g)*(1.-foliage);
   col+=beads*(.04+.31*edgeWet+.65*sunlit*spec)*vec3(.37,.54,.64);
   col+=wet*(.114*max(micro.y,0.)+spec*.69*sunlit)*vec3(.92,.97,1.);
   col+=vec3(.02,.32,.44)*f.y*exp(-abs(f.x)*.62)*(.7+detail.g);
   col*=1.-.23*f.y;
   float bounce=exp(-.24*abs(f.x))*(.42+detail.r+.28*grit.b);
   col+=f.y*vec3(.065,.17,.19)*(.23+bounce);
   vec3 beam=normalize(frente-P);
   float power=frontal(P);
   float ledge=max(0.,dot(micro,beam));
   vec3 quartz=vec3(1.,.907,.729)*stone*(1.32+.65*grit.g);
   vec3 lift=power*quartz*(.38+3.17*ledge)*ao;
   float film=.19+.76*wet+.31*smoothstep(.34,.68,grit.r);
   float specLamp=pow(max(0.,dot(micro,normalize(beam+V))),13.+25.*detail.r);
   lift+=power*(.074+.71*film*specLamp)*vec3(1.12,1.07,.91);
   vec3 waterline=vec3(.036,.129,.124)*exp(-abs(f.x-.32)*1.57)*(.81+.84*detail.r);
   gl_FragColor=vec4(radiance(mist(col,P,f.y)+f.y*(lift+waterline)),1.);
  }`
 })
 const leaves=new T.ShaderMaterial({
  uniforms:U,side:T.DoubleSide,
  vertexShader:sway+`
   varying vec2 st;varying vec3 P,F;
   void main(){
    F=instanceColor;st=uv;
    P=wind((instanceMatrix*vec4(position,1.)).xyz,st.y,F.x);
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
   }`,
  fragmentShader:atmosphere+vegetation+`
   varying vec2 st;varying vec3 P,F;
   void main(){
    vec4 tex=F.x>3.5?vec4(mix(vec3(.07,.14,.034),vec3(.54,.647,.215),st.y),1.):foliage(st,F.x);
    if(tex.a<.38)discard;
    vec3 tint=mix(vec3(.49,.67,.74),vec3(1.14,1.05,.75),F.y);
    vec3 V=normalize(cameraPosition-P);
    float lit=sunAt(P,vec3(0.,1.,0.));
    float thin=pow(max(dot(-V,sunlight),0.),3.)*(.34+.66*st.y);
    vec3 col=tex.rgb*tint*(.47+.69*st.y)*F.z;
    col*=mix(vec3(.58,.73,.8),vec3(1.03),lit);
    if(F.x>3.5)col*=.68+.38*st.y+.18*(1.-abs(st.x*2.-1.));
    col+=lit*thin*tex.g*vec3(.46,.64,.14);
    gl_FragColor=vec4(radiance(mist(col,P,0.)),1.);
   }`
 })
 const quad=new T.PlaneGeometry(2,1).translate(0,.5,0)
 const meadow=new T.BufferGeometry(),blades=[],uv=[],seed=rng(835)
 // Bent ribbons share their root and wind with the shadow pass.
 for(let j=0;j<8;j++){
  const a=2.4*j+seed()*.71,x=(seed()-.5)*.47,z=(seed()-.5)*.55
  const h=.42+.52*seed(),w=.013+.02*seed(),lean=.12+.35*seed()
  function tip(t,side){
   const radius=lean*t*t,edge=side*w*(1-t*t)
   blades.push(x+radius*cos(a)-edge*sin(a),h*(t-.37*lean*t*t*t),z+radius*sin(a)+edge*cos(a))
   uv.push(.5+.5*side,t)
  }
  tip(0,-1);tip(0,1);tip(.6,-1)
  tip(.6,-1);tip(0,1);tip(.6,1)
  tip(.6,-1);tip(.6,1);tip(1,0)
 }
 meadow.setAttribute('position',new T.Float32BufferAttribute(blades,3))
 meadow.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 const forest=pines(U)
 function populate(group,geo,list,material=leaves){
  if(!list.length)return
  const mesh=new T.InstancedMesh(geo,material,list.length)
  const pose=new T.Object3D(),data=new T.Color()
  list.forEach(([x,y,z,w,h,angle,k,tint,shade],i)=>{
   pose.position.set(x,y,z);pose.scale.set(w,h,Math.abs(w))
   pose.rotation.y=-angle;pose.updateMatrix()
   mesh.setMatrixAt(i,pose.matrix)
   mesh.setColorAt(i,data.setRGB(k,tint,shade))
  })
  group.add(mesh)
 }
 const ice=glacier(U)
 // Weld once per detail level. Displacement still varies per rock.
 function rockTopology(level){
  const src=new T.IcosahedronGeometry(1,level).attributes.position
  const points=[],faces=[],ids=new Map()
  for(let i=0;i<src.count;i++){
   const x=src.getX(i),y=src.getY(i),z=src.getZ(i)
   const key=Math.round(x*100)*65536+Math.round(y*100)*256+Math.round(z*100)
   if(!ids.has(key)){ids.set(key,ids.size);points.push(x,y,z)}
   faces.push(ids.get(key))
  }
  return {points,faces}
 }
 const baseRock=rockTopology(3),smallRock=rockTopology(1),riverRock=rockTopology(9)
 return function* terrain(group,from,to){
  const random=rng(from+183)
  const pos=[],traits=[],indices=[],plants=[],grass=[],scatter=rng(from+23427)
  const grove=forest.shapes.map(()=>[])
  function plant(x,y,z,h,k){
   const w=h*(k>2?.52:.228)*(.75+random()*.58),tint=random(),shade=.8+random()*.34
   const flip=random()<.5
   const angles=[random()*.9-.45,1.32+random()*.54]
   if(k<3){
    const variant=k*2+Number(flip)+(Math.sin(x*2.24+z*.56)>.27?6:0)
    const crown=w*(.82+.28*(angles[0]+.45))*(variant>=6?.78:1)
    grove[variant].push([x,y,z,crown,h,(angles[0]+angles[1])*6,5,tint,shade])
    return
   }
   for(const angle of angles){
    plants.push([x,y,z,flip?-w:w,h,angle,k,tint,shade])
   }
  }
  function boulder(s,u,r,h,base,rz,detail=true){
   const x0=centre(s)+u,phase=random()*8,shade=.67+random()*.55,depth=cave(s)
   const offset=pos.length/3
   const {points,faces}=detail==='channel'?riverRock:detail?baseRock:smallRock,alt=river(s)+base
   for(let i=0;i<points.length;i+=3){
    const x=points[i],y=points[i+1],z=points[i+2]
    const a=1+.095*sin(x*5+phase)*cos(y*4.7)+.058*sin(z*8+x*7+phase)+.032*cos(y*11-z*14)
    // Keep the collision envelope. Weather only the exposed upper face.
    const beds=detail==='channel'?smooth(.04,.55,y)*(.025*sin(z*19+x*23+phase)
       -.035*Math.abs(cos(y*17+z*9+phase))+.014*cos(x*26-z*19)):0
    const ty=(y*a+.12*x+.076*z+beds)*h
    pos.push(x0+(x*a+.16*z)*r,alt+ty,-s+z*rz*a)
    traits.push(base+ty,depth,shade)
   }
   for(let i=0;i<faces.length;i++)indices.push(offset+faces[i])
  }
  for(const [d,sign,h,span] of falls)if(d>=from&&d<to){
   for(let i=-3;i<=3;i++){
    const s=d+i*span*.2
    boulder(s,sign*(width(s)+7),4.58,h*.72,h*.37,span*.34)
   }
  }
  for(const r of rocks)if(r.s>=from&&r.s<to)boulder(r.s,r.u,r.r,r.h,-.035,r.r,'channel')
  for(const side of [-1,1]){
   const bank=(s,v)=>{
    const a=s*side
    const shore=width(s)+.36*sin(1.6*s)+.12*cos(4*s)
    const cliff=smooth(-.42,.88,sin(a*.034+.85)+.43*cos(a*.083))*(1-lake(s)*.84)
    const tall=cliff*23+2+3*sin(a*.094)
    const cut=sin(a*.64+v*.18)*.72+cos(a*.37-v*.32)*.67+sin(a*2.2+v)*.21
    const skirt=smooth(0,6,v)
    const dist=shore-1.3+v*(1-.82*cliff*(1-smooth(9,18,v)))+cut*skirt
    const y=-2+smooth(0,2,v)*2.38+v*(.31+.22*cos(s*.08))+skirt*(tall+cut*1.38)+.36*sin(a*1.52+v*2)+.18*sin(v*3.7-a*3.55)
    return [centre(s)+side*dist,river(s)+y,-s,y,cave(s),.72+.22*skirt]
   }
   object(group,grid(25,128,(u,t)=>bank(from+(to-from)*t,u*u*34)),rockMaterial)
   yield
   for(let i=0;i<630;i++){
    const s=from+scatter()*(to-from),v=2+scatter()**1.75*5
    if(cave(s)>.05)continue
    const [x,y,z,alt]=bank(s,v)
    if(alt<.24||alt>7.7||sin(s*1.6+v*1.3)+.51*cos(s*.49)<-.28)continue
    grass.push([x,y-.16,z,.53+scatter()*.69,.44+scatter()*.69,scatter()*6.28,4,scatter(),.68+scatter()*.41])
   }
   for(let i=0;i<65;i++){
    const d=from+random()*(to-from)
    const h=.27+random()**2*2.6
    const shelf=.5+.5*sin(d*.46+side*5)
    const washed=.42+.58*sin(d*.217+side*19)**2
    boulder(d,side*(width(d)+h*.5-.41-.76*shelf),h*(.81+.52*shelf),h*(.49+.69*shelf)*washed,-.19,h*(.71+.89*random()),i<8)
   }
   for(let i=0;i<142;i++){
    const s=from+random()*(to-from)
    if(cave(s)>.12||falls.some(([d,sign,,span])=>side===sign&&Math.abs(s-d)<span*.77))continue
    const v=2.4+random()**1.6*26
    const [x,y,z]=bank(s,v)
    const low=i<54
    plant(x,y-(low?1.3:2.55),z,low?2.6+random()*4.2:6+random()*15,low?3:Math.floor(random()*3))
   }
   yield
  }
  for(const [a,b] of chambers){
   if(to<a||from>b)continue
   const left=Math.max(from,a),right=Math.min(to,b)
   object(group,grid(48,128,(u,t)=>{
    const s=mix(left,right,t),theta=(u-.5)*3.52
    const n=sin(s*.47+theta*6)+.6*sin(s*1.73+theta*13)+.4*cos(s*2.56-theta*21)
    const factor=1+.07*n
    const edge=Math.min(s-a,b-s)
    const vault=8.8+2.2*sin(.14*s)+.8*cos(.32*s)+1.05*n+7*(1-smooth(0,7,edge))
    const y=-1+cos(theta)*vault
    return [centre(s)+sin(theta)*(width(s)+.73)*factor,river(s)+y,-s,y,.48+.52*cave(s),.87]
   }),rockMaterial)
   for(let s=left;s<right;s+=1+random()*2){
    for(const sign of [-1,1]){
     const r=2+2*random()
     boulder(s,sign*(width(s)+r-.49),r,5+random()*5,3,3)
    }
   }
   for(const mouth of [a,b])if(from<=mouth&&mouth<to){
    for(let j=-6;j<=6;j++){
     const u=j*2
     boulder(mouth+random()*2,u,3.2+random()*2,5+random()*2,13-.046*u*u,3.45)
    }
   }
  }
  function combine(vertices,data,idx,mat){
   if(!idx.length)return
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
   geo.setAttribute('info',new T.Float32BufferAttribute(data,3))
   geo.setIndex(idx)
   geo.computeVertexNormals()
   object(group,geo,mat)
  }
  combine(pos,traits,indices,rockMaterial)
  yield
  ice(group,from,to)
  populate(group,quad,plants)
  grove.forEach((list,i)=>populate(group,forest.shapes[i],list,forest.material))
  populate(group,meadow,grass)
  group.traverse(node=>node.layers.enable(2))
 }
}
