import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {clamp,mix,smooth,slideAmount,grabAmount} from './mountain.js'
const V=(...a)=>new T.Vector3(...a), pi=Math.PI, up=V(0,1,0)
const standard=(color,roughness=.76,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness})
const group=p=>{const g=new T.Group();p.add(g);return g}
const mesh=(p,geo,mat,x=0,y=0,z=0)=>{
 const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;p.add(m);return m
}
const ball=(p,m,x,y,z,w,h,d)=>{const b=mesh(p,new T.SphereGeometry(1,18,12),m,x,y,z);b.scale.set(w,h,d);return b}
const box=(p,m,x,y,z,w,h,d,r=.01)=>mesh(p,new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z)
const cord=(p,m,points,r)=>mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>V(...a))),15,r,6),m)
// Swept garment panels with local folds and continuous normals around the hem.
function sew(p,mat,profile,fold=.08,n=32){
 const pos=[],uv=[],idx=[]
 for(let i=0;i<profile.length;i++){
  const [y,a,b=a,x=0,z=0]=profile[i]
  for(let j=0;j<=n;j++){
   const t=j*2*pi/n
   const f=1+fold*(.55*Math.sin(6*t+10*y)+.22*Math.sin(11*t-5*y)+.24*Math.cos(4*t+32*y))
   pos.push(x+a*Math.sin(t)*f,y+fold*.1*Math.sin(3*t+16*y),z+b*Math.cos(t)*f)
   uv.push(j/n,i/(profile.length-1))
   if(i&&j){let k=i*(n+1)+j;idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1)}
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(idx);g.computeVertexNormals()
 return mesh(p,g,mat)
}
function batch(g){
 const map=new Map()
 for(const b of [...g.children])if(b.isMesh){
  if(!map.has(b.material))map.set(b.material,[])
  b.updateMatrix()
  const geom=b.geometry.index?b.geometry.toNonIndexed():b.geometry.clone()
  geom.applyMatrix4(b.matrix)
  for(const k of Object.keys(geom.attributes))if(k!=='position'&&k!=='normal'&&k!=='uv')geom.deleteAttribute(k)
  map.get(b.material).push(geom)
  g.remove(b);b.geometry.dispose()
 }
 for(const [mat,gs] of map){mesh(g,mergeGeometries(gs),mat);for(const geo of gs)geo.dispose()}
}
function legJoint(a,b,bend,len){
 const dir=b.clone().sub(a),height=Math.sqrt(Math.max(.003,len**2-dir.lengthSq()*.25))
 dir.normalize()
 return a.clone().lerp(b,.5).addScaledVector(bend.addScaledVector(dir,-bend.dot(dir)).normalize(),height)
}
function orient(obj,a,b){
 const axis=b.clone().sub(a)
 obj.position.copy(a);obj.scale.y=axis.length()
 obj.quaternion.setFromUnitVectors(up,axis.normalize())
}
// Match a turned deck to the slope under its actual edges. The fall line
// alone gives the wrong pitch when the player brakes across a bank.
const support=new T.Matrix4(),sample=V()
export function place(a,c,s,side){
 const {d,x}=s,z=-d,px=c.center(d)+x
 const yaw=-Math.atan(c.tangent(d))-s.ang+s.spin+(s.align||0)
 const air=Math.max(0,s.air),free=smooth(air/.47)
 let pitch=clamp(-s.rise*.071,-.65,.39),roll=-s.lean*.22
 if(free<1){
  const along=(c.y(d-.4,px-c.center(d-.4))-c.y(d+.4,px-c.center(d+.4)))/.8
  const across=(c.y(d,x+.4)-c.y(d,x-.4))/.8
  const C=Math.cos(yaw),S=Math.sin(yaw)
  const ground=Math.atan(-S*across-C*along)
  pitch=mix(ground,pitch,free)
  roll=mix(Math.atan((C*across-S*along)*Math.cos(ground)),roll,free)
 }
 const y=c.y(d,x)
 a.root.position.set(px,y+air,z)
 a.root.rotation.set(pitch,yaw,roll,'YXZ')
 a.pose({...s,grip:grabAmount(s),slide:slideAmount(c,s),finish:c.length-2},side)
 if(free<1){
  const edge=a.deck.children[0].geometry.attributes.position
  a.root.updateMatrix()
  support.multiplyMatrices(a.root.matrix,a.deck.parent.matrix)
  let gap=Infinity
  for(let i=8;i<=72;i+=4)for(let k=0;k<2;k++){
   sample.fromBufferAttribute(edge,2*i+k).applyMatrix4(support)
   gap=Math.min(gap,sample.y-c.y(-sample.z,sample.x-c.center(-sample.z)))
  }
  const cut=s.rail?0:.002+.003*s.edge
  a.root.position.y-=clamp(gap+cut-air,-.11,.11)*(1-free)
 }
}

export function rider(scene,env,fabric,folds=fabric){
 const root=group(scene),base=group(root),deck=group(base),body=group(root),head=group(body)
 const jacket=standard(0xc5200a,.64),pants=standard(0x283045),dark=standard(0x242932,.6),rubber=standard(0x090c12),cream=standard(0xfff1d9),steel=standard(0x899498,.32,.7),shell=standard(0x212733,.32,.26)
 const visor=standard(0x247ab9,.118,.55)
 visor.onBeforeCompile=program=>{
  program.uniforms.ridge={value:env}
  program.fragmentShader='uniform sampler2D ridge;\n'+program.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 eye=normalize(vViewPosition);
   vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
   vec3 peaks=texture2D(ridge,vec2(.51+.41*ray.x,.52+.41*ray.y)).rgb;
   float f=pow(clamp(1.-abs(dot(eye,normal)),0.,1.),3.);
   vec3 reflection=mix(vec3(.63,.74,.88),peaks,smoothstep(-.48,.02,ray.y));
   outgoingLight=outgoingLight*.53+mix(vec3(.035,.28,.55),vec3(.54,.77,.95),f)*reflection;
   #include <opaque_fragment>`)
 }
 visor.envMap=env;visor.envMapIntensity=1.95
 // A woven cuff, a matte rubber sole and a moulded shell catch light differently.
 dark.map=dark.bumpMap=fabric;dark.bumpScale=.011
 rubber.bumpMap=fabric;rubber.bumpScale=.004;rubber.roughness=.91
 shell.bumpMap=fabric;shell.bumpScale=.0016;shell.roughness=.39
 const tension={value:new T.Vector4()}
 for(const cloth of [jacket,pants]){
  cloth.map=fabric;cloth.roughness=cloth===jacket?.7:.86
  cloth.bumpMap=folds;cloth.bumpScale=cloth===jacket?.014:.009
  cloth.customProgramCacheKey=()=>cloth===jacket?'shell':'bibs'
  cloth.onBeforeCompile=p=>{
   p.uniforms.drape=tension;p.uniforms.crinkle={value:folds}
   p.vertexShader='uniform vec4 drape;\n'+p.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float depth=sin(uv.y*3.14159);
    float flutter=sin(uv.y*22.+uv.x*12.56637-drape.w)*drape.z*(1.+.6*cos(uv.x*6.283+drape.y));
    float pleat=sin(uv.y*36.+sin(uv.x*18.84956+drape.y)*2.+drape.x*3.);
    transformed+=normal*depth*smoothstep(0.,.11,min(uv.x,1.-uv.x))*((.0018+.0028*drape.x)*pleat+.0026*flutter);`)
   p.fragmentShader='uniform sampler2D crinkle;\n'+p.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float crease=texture2D(crinkle,vMapUv).r;
    diffuseColor.rgb*=mix(.26,1.76,smoothstep(.06,.91,crease))*${cloth===jacket?'1.97':'1.48'};
    diffuseColor.rgb+=vec3(.023,.026,.03)*smoothstep(.68,.93,crease);`)
  }
 }
 const boardMat=standard(0xfbf0d9,.36),stripe=standard(0xe93113,.42)
 const snow={value:0}
 boardMat.onBeforeCompile=p=>{
  p.uniforms.dust={value:folds};p.uniforms.packSnow=snow
  p.vertexShader='varying vec2 boardUV;\n'+p.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n boardUV=uv;')
  p.fragmentShader='uniform sampler2D dust;uniform float packSnow;varying vec2 boardUV;\n'+p.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   float edge=abs(2.*boardUV.x-1.);
   float boot=abs(abs(2.*boardUV.y-1.)-.345);
   float flake=texture2D(dust,vec2(boardUV.x,fract(boardUV.y*3.))).r;
   float snowMask=packSnow*smoothstep(.42,.76,flake)*max(smoothstep(.52,.92,edge),1.-smoothstep(.08,.215,boot));
   vec2 tip=vec2(boardUV.x-.5,(abs(boardUV.y-.5)-.402)*5.45);
   float aa=clamp(fwidth(tip.x)+fwidth(tip.y),.003,.085);
   float border=smoothstep(.965-aa,.965+aa,edge);
   float radius=length(tip);
   float ring=1.-smoothstep(.004,.004+aa,abs(radius-.137));
   float crest=1.-smoothstep(.007,.007+aa,abs(tip.y+.051-.106*clamp(1.-abs(tip.x)*11.,0.,1.)));
   float ink=max(.83*border,max(ring,crest*(1.-smoothstep(.116,.12,radius))));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.025,.043,.062),ink*.86);
   float track=texture2D(dust,vec2(fract(boardUV.x*3.),boardUV.y)).r;
   diffuseColor.rgb*=.93+.069*flake+.082*(track-.52);
   diffuseColor.rgb*=1.-.31*(1.-smoothstep(.085,.17,boot));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.71,.8,.91),snowMask);
   roughnessFactor=mix(.36+.151*track+.16*edge,.9,snowMask);`)
 }
 let previousFlex,previousTip
 const boards=[]
 // One continuous flexing sidecut with ABS sidewall, raised tips and steel edges.
 function layer(mat,width,height){
  const pos=[],idx=[],uv=[]
  for(let i=0;i<=80;i++){
   const t=i/40-1,z=t*.823,a=Math.abs(t),u=clamp((a-.74)/.26)
   const w=(.127+.028*a*a)*Math.sqrt(1-.998*clamp((a-.84)/.16)**2)*width
   for(const k of [-1,1]){
    pos.push(w*k,.009+height+.102*u*u,z);uv.push((1+k)/2,(t+1)/2)
   }
   const j=i*2
   if(j)idx.push(j-2,j,j+1,j-2,j+1,j-1)
  }
  const g=new T.BufferGeometry();g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals()
  mat.side=T.DoubleSide;mesh(deck,g,mat)
  boards.push([g,pos])
 }
 layer(boardMat,.972,-.0014);layer(steel,1.016,0);layer(dark,1.009,.006);layer(boardMat,1,.014)
 const mounts=group(deck);mounts.visible=false
 for(let sign of [-1,1]){
  const b=group(mounts)
  b.position.set(0,.03,sign*.284);b.rotation.y=1.55-sign*.26
  box(b,dark,0,.012,0,.163,.03,.25)
  box(b,shell,0,.125,-.115,.152,.235,.03,.012).rotation.x=-.15
  box(b,rubber,0,.131,-.089,.091,.117,.043)
  for(const j of [-1,1]){
   box(b,steel,j*.078,.044,0,.014,.061,.182)
   cord(b,dark,[[-.085,.04,.052*j],[-.057,.119,.069*j],[.052,.12,.069*j],[.084,.047,.05*j]],.019)
   box(b,steel,.077,.075,.064*j,.025,.038,.044)
  }
  batch(b)
  for(const y of [.026,.005]){
   const m=box(deck,stripe,0,y,sign*.536,.276,.003,.068,.001);m.rotation.y=-.32
  }
 }
 // Turn the hem inwards all the way to the bib. A tucked rider exposes the
 // underside, so an open cylinder (even with piping) shows snow through it.
 const hem=sew(body,jacket,[[-.069,.107,.082],[-.101,.184,.14],[-.109,.207,.169],
   [-.101,.226,.178],[-.091,.237,.184],[-.081,.235,.182],[-.06,.25,.196],
   [-.044,.252,.193],[.01,.247,.182],[.056,.236,.172],[.079,.219,.146],[.16,.226,.16],
   [.19,.211,.156],[.25,.228,.16],[.32,.242,.181],[.41,.249,.17],[.49,.23,.142],[.55,.125,.12],[.56,.04]],.085,40)
 // Cut the tail lower at the back, bunch the front over the thighs. Stitch
 // on the actual folded edge, otherwise the trim floats outside the cloth.
 const lining=standard(0x191f2d,.98)
 const hemPos=hem.geometry.attributes.position,stitches=[]
 for(let i=0;i<9*41;i++){
  const tail=hemPos.getZ(i),u=i%41
  hemPos.setY(i,hemPos.getY(i)-tail*.182*(1-smooth(Math.floor(i/41)/9)))
  if(i>=4*41&&i<5*41&&u<40)stitches.push(V().fromBufferAttribute(hemPos,i))
 }
 hem.geometry.computeVertexNormals()
 mesh(body,new T.TubeGeometry(new T.CatmullRomCurve3(stitches,true),64,.0027,5,true),lining)
 ball(body,pants,0,-.025,.014,.19,.145,.146)
 // Ivory chevrons follow the rounded back and front panels.
 for(const sign of [-1,1])for(let j=0;j<2;j++){
  const pts=[],tri=[],uv=[]
  for(let i=0;i<18;i++){
   const h=i/17,x=(h-.5)*.424
   for(let k=0;k<2;k++){
    const y=.146+h*.18+j*.066+k*(.012+.032*Math.sin(h*pi))
    pts.push(x,y,sign*(.182-.010*Math.cos(y*10))*Math.sqrt(1-(x/.26)**2));uv.push(h,k)
   }
   const a=i*2;if(i)tri.push(a-2,a-1,a,a,a-1,a+1)
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(tri);g.computeVertexNormals()
  cream.side=T.DoubleSide;mesh(body,g,cream)
 }
 ball(body,jacket,0,.472,.146,.20,.104,.102)
 cord(body,jacket,[[-.16,.51,.11],[0,.388,.206],[.16,.51,.11]],.026)
 cord(body,dark,[[0,-.105,-.196],[0,.05,-.184],[0,.17,-.17],[0,.37,-.188],[0,.51,-.169]],.007)
 for(const a of [-1,1])cord(body,dark,[[.132*a,.04,-.135],[.15*a,.154,-.126],[.18*a,.193,-.112]],.004)
 sew(body,jacket,[[.442,.169,.154],[.5,.171,.161],[.529,.156,.15],[.536,.13,.132]],.042)
 // Sealed neck and two layers of shell over the face shield.
 head.position.set(0,.688,-.043)
 sew(body,rubber,[[.475,.118],[.583,.109],[.66,.089]],.04)
 ball(head,rubber,0,-.041,-.029,.109,.14,.123)
 sew(head,shell,[[-.055,.113,.126],[.009,.143,.155],[.077,.14,.148],[.12,.107,.117],[.153,.055,.067],[.162,.003]],.002)
 sew(head,dark,[[-.024,.145,.159],[.021,.147,.165]],0)
 const trim=standard(0x3c454e,.48,.35)
 const red=standard(0xeb3e19,.5)
 for(const k of [-1,1]){
  ball(head,lining,k*.109,-.067,-.001,.037,.061,.06)
  box(head,trim,k*.144,-.005,.003,.017,.042,.063,.006)
  box(head,rubber,k*.152,-.005,.003,.008,.029,.051,.003)
  for(let i=0;i<3;i++){
   ball(head,rubber,k*(.041+i*.024),.15-i*.014,.018,.007,.005,.04).rotation.z=-.54*k
   box(head,cream,k*.148,0,-.048+i*.011,.004,.013,.005,.002).rotation.x=.4
  }
  cord(head,dark,[[k*.062,.15,-.02],[k*.115,.106,-.047],[k*.138,.046,-.017],[k*.138,.03,.043]],.002)
  cord(head,trim,[[k*.081,-.077,-.086],[k*.085,-.089,-.094],[k*.063,-.112,-.114],[k*.003,-.124,-.134]],.004)
  for(let i=0;i<4;i++)ball(head,shell,k*(.019+i*.012),-.109+i*.003,-.132+i*.003,.003,.006,.004)
 }
 // The wraparound frame, gasket and lens follow the same bridge and cheek line.
 function shield(material,w,h,d){
  const positions=[],uv=[],indices=[]
  for(let j=0;j<=10;j++)for(let i=0;i<=40;i++){
   const x=i/20-1,y=j/5-1,round=Math.sqrt(1-.88*Math.pow(Math.abs(x),6))
   const nose=.028*Math.exp(-28*x*x)*(1-y)*.5
   positions.push(x*w,-.041+h*y*round+nose+.012*x*x,-d+.089*x*x+.008*y*y)
   uv.push(i/40,j/10)
   const a=j*41+i
   if(i&&j)indices.push(a-42,a-1,a,a-42,a,a-41)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices);g.computeVertexNormals();mesh(head,g,material)
 }
 shield(lining,.152,.074,.173)
 shield(trim,.144,.068,.184)
 shield(visor,.139,.063,.193)
 cord(head,shell,[[-.136,.022,-.084],[-.094,.032,-.154],[0,.04,-.18],[.094,.032,-.154],[.136,.022,-.084]],.009)
 box(head,rubber,0,.001,.16,.068,.053,.014,.006)
 box(head,trim,0,.002,.17,.037,.049,.009,.003)
 box(head,red,0,.003,.175,.021,.009,.003,.001)
 for(const k of [-1,1])for(let i=0;i<3;i++)box(head,rubber,k*(.049+i*.016),.05,.139-i*.008,.008,.022,.012,.003).rotation.z=-k*.36
 // Shell construction, storm flap, hem piping and pocket pulls.
 for(const k of [-1,1]){
  cord(body,lining,[[k*.016,-.099,-.201],[k*.016,.041,-.179],[k*.016,.154,-.169],[k*.016,.33,-.188],[k*.016,.502,-.166]],.00165)
  box(body,steel,k*.18,.176,-.126,.012,.022,.012,.003)
  cord(body,rubber,[[k*.18,.17,-.126],[k*.178,.151,-.131],[k*.175,.133,-.143]],.0035)
  cord(body,lining,[[k*.135,.514,.095],[k*.147,.468,.206],[k*.045,.387,.214],[0,.382,.215]],.004)
  ball(body,steel,k*.081,.499,-.147,.009,.009,.006)
  cord(body,lining,[[k*.081,.502,-.148],[k*.08,.449,-.166],[k*.092,.405,-.191]],.0035)
  box(body,rubber,k*.092,.41,-.19,.01,.023,.013,.003)
 }
 box(body,steel,0,.489,-.171,.013,.026,.012,.004)
 box(body,rubber,.004,.461,-.183,.014,.038,.015,.003).rotation.z=.15
 for(let i=0;i<3;i++)box(body,cream,-.149+i*.016,.366,-.155,.008,.023,.005,.001).rotation.z=.26
 batch(head);batch(body)
 const arms=[],legs=[]
 for(const k of [-1,1]){
   const boot=group(base),upper=group(root),lower=group(root),arm=group(root),fore=group(root),hand=group(root)
   box(boot,rubber,0,.053,.026,.143,.055,.324,.025)
   sew(boot,pants,[[.112,.098,.106],[.148,.104,.121],[.206,.091,.092],[.252,.078,.084]],.084,20)
   box(boot,dark,0,.11,.042,.14,.121,.285,.045)
   box(boot,dark,0,.162,-.039,.132,.213,.153,.037)
   box(boot,shell,0,.166,-.116,.163,.235,.028,.015).rotation.x=-.1
   for(const i of [0,1]){
    box(boot,rubber,0,.164-i*.026,.024+i*.1,.16,.041,.059).rotation.x=.32
    box(boot,steel,k*.076,.138-i*.022,.03+i*.1,.017,.036,.037)
   }
   function limb(g,mat,w,r){
    const dims=[.45,.91,1,.92,.98,.93,.87,.94,.8,.89,.81,.9,.56]
    sew(g,mat,dims.map((v,i)=>[(i-1)*.1,v*w,v*w*r]),.107,21)
   }
   limb(upper,pants,.119,.95);limb(lower,pants,.109,1)
   limb(arm,jacket,.096,.98);limb(fore,jacket,.084,1)
   cord(arm,lining,[[k*.082,.03,-.028],[k*.094,.31,-.008],[k*.08,.7,.025],[k*.077,.96,.022]],.0029)
   cord(lower,dark,[[k*.098,.06,.018],[k*.103,.36,.005],[k*.094,.7,-.011],[k*.09,.89,-.023]],.0035)
   sew(lower,rubber,[[.834,.093],[.862,.096],[.904,.093]],.05,20)
   cord(upper,dark,[[k*.107,.16,0],[k*.11,.47,.004],[k*.097,.82,.006]],.004)
   box(upper,dark,k*.101,.413,.012,.019,.343,.132,.008)
   box(upper,pants,k*.11,.31,.012,.018,.132,.139,.007)
   box(upper,steel,k*.12,.341,.035,.005,.02,.012,.002)
   for(let i=0;i<5;i++){
    box(boot,trim,0,.121+i*.015,.121-i*.012,.101,.009,.014,.003)
    box(boot,dark,0,.036,.149-i*.056,.146,.027,.022,.006)
   }
   cord(fore,lining,[[k*.084,.18,0],[k*.077,.45,.011],[k*.069,.76,0]],.0032)
   box(fore,rubber,k*.084,.894,.01,.018,.09,.065,.008)
   box(fore,trim,k*.094,.894,.01,.007,.055,.034,.003)
   for(const t of [.36,.55])sew(arm,cream,[[t,.099],[t+.083,.099]],.017,26)
   sew(fore,dark,[[.8,.084],[.87,.093],[1.03,.08],[1.08,.055]],.02)
   ball(hand,dark,0,.043,0,.061,.111,.048)
   for(let j=0;j<4;j++){
    const x=(j-1.5)*.027
    ball(hand,rubber,x,.13,.008,.016,.052-.006*Math.abs(j-1),.023).rotation.x=-.24
    ball(hand,dark,x,.159-.006*Math.abs(j-1),-.012,.015,.028,.021).rotation.x=-.76
   }
   // Fleje acolchado sobre metacarpianos, con costura en cada nudillo.
   for(let j=0;j<4;j++){
    const x=(j-1.5)*.026
    cord(hand,lining,[[x,.068,-.041],[x,.103,-.034],[x,.122,-.019],[x,.145,-.016]],.0021)
    ball(hand,trim,x,.116,-.014,.008,.005,.0031)
   }
   ball(hand,rubber,-k*.049,.055,.029,.021,.05,.023)
   box(hand,shell,0,.059,-.041,.087,.051,.013,.004)
   for(let i=0;i<3;i++)box(hand,i===2?red:trim,k*(i-.5)*.014,.058,-.049,.005,.022,.003,.001).rotation.z=-.32
   cord(fore,dark,[[k*.054,.15,.061],[k*.069,.54,.047],[k*.052,.781,.052]],.0029)
   for(let i=0;i<3;i++)box(fore,lining,k*(i-.94)*.01,.927,.101,.005,.019,.002,.001)
   for(let i=0;i<2;i++)cord(boot,lining,[[-.069,.123-i*.024,.021+i*.096],[0,.18-i*.023,.02+i*.096],[.071,.13-i*.023,.019+i*.096]],.005)
   box(boot,trim,0,.174,.03,.048,.009,.025,.003)
   box(boot,red,k*.064,.147,.104,.018,.021,.04,.005)
   sew(fore,rubber,[[.91,.096],[.948,.096]],.012,24)
   box(fore,steel,0,.929,.096,.047,.039,.009,.003)
   ball(upper,pants,0,.981,0,.113,.196,.115);ball(arm,jacket,0,.98,0,.084,.208,.084)
   ball(arm,jacket,0,.03,0,.095,.232,.09)
   for(const g of [boot,arm,fore,hand,upper,lower])batch(g)
   arms.push({k,arm,fore,hand});legs.push({k,boot,upper,lower})
 }
 function pose(s,side,shop=false,angle=0){
  // Recover every pose from the recorded sample, even when the replay seeks backwards.
  const slide=s.slide||0,settle=shop?Math.sin(s.t*.93):0,lean=s.lean
  const flight=s.airTime||0,speed=clamp((s.v||0)/23),load=flight||s.rail?0:clamp(s.edge||0)
  const transfer=flight||s.rail?0:clamp(lean-(s.vx||0)/Math.max(1,Math.min(10,s.v*.72||0)),-1,1)
  const prepare=flight?smooth((.85-s.air)/.8)*smooth(-s.rise/3)*smooth(flight/.24):0
  const launch=flight?Math.sin(pi*clamp(flight/.28)):0
  const twist=flight?.27*Math.tanh(s.spin||0)*(1-prepare)*(1-s.grip):0
  // land decays at 7/s. Knees compress after contact and the tips settle sooner.
  const hit=s.land,absorb=4*hit*(1-hit)
  const ring=hit>0?hit*hit*Math.sin(-Math.log(hit)*8):0
  const q=clamp(.32+.32*slide+s.tuck*.51+s.grip*.47+Math.abs(lean)*.31+.08*load+.115*s.brake+
    .094*(prepare+hit)+.27*absorb-.095*launch)
  tension.value.set(clamp(.34*s.tuck+.69*s.grip+.63*absorb+.46*Math.abs(lean)),lean*2+transfer,speed,s.t*12)
  snow.value=shop?0:smooth((s.d||0)/15)*clamp(.46+.32*load+.2*s.brake+.29*hit)
  const swing=Math.sin(s.t*4.35)*.011+Math.sin(s.t*2.15)*.014
  const bend=shop?0:q
  mounts.visible=shop
  base.rotation.set(.25*s.grip,side*mix(s.brake*.99,-1.43,slide),-lean*.33+.28*s.grip*side)
  base.position.y=Math.abs(lean)*.037+.014
  base.updateMatrix()
  const flex=.007-.0045*load-.009*absorb+.0025*ring
  const tip=.009*ring
  // A tenth of a millimetre is well below the camera's pixel footprint.
  if(previousFlex===undefined||Math.abs(flex-previousFlex)>.0001||Math.abs(tip-previousTip)>.0001){
   for(const [g,pos] of boards){
    const a=g.attributes.position
    for(let i=0;i<a.count;i++){
     const z=Math.abs(pos[i*3+2])
     a.setY(i,pos[i*3+1]+flex*(1-smooth(z/.284))+tip*smooth((z-.35)/.473))
    }
    a.needsUpdate=true;g.computeVertexNormals()
   }
   previousFlex=flex;previousTip=tip
  }
  body.position.set(shop?.041+.014*settle:lean*.295-side*bend*.127+.044*transfer,
   1.004-.447*bend+Math.sin(s.t*2.3)*.006,shop?-.018:.075*bend-.042*Math.abs(transfer)+.067*s.brake-.031*absorb)
  body.rotation.order='YXZ'
  body.rotation.set(-.046-.82*bend-.24*s.grip-.066*absorb,shop?Math.PI+angle+.13+settle*.042:-side*(.63+s.brake*.35+.61*slide)+s.ang*.75+swing-.13*transfer+twist,shop?.086+settle*.019:-lean*.61-.28*side*s.grip-.08*transfer)
  head.rotation.set(.58*bend+.032*Math.sin(s.t*1.83),shop?-.24+Math.sin(s.t*.71)*.14:-body.rotation.y*.86-lean*.27-.12*transfer+twist,.11*lean)
  const edgePoint=V(side*.13,.036,0).applyMatrix4(base.matrix)
  if(s.grip>0){
   // Fold at the hips so the rear shoulder stays one relaxed arm's reach from the edge.
   const shoulder=V(side*.208,.438,0).applyQuaternion(body.quaternion).add(body.position)
   const reach=edgePoint.clone().sub(shoulder)
   body.position.addScaledVector(reach,clamp(1-.776/reach.length())*s.grip)
  }
  body.updateMatrix()
  for(const {k,boot,upper,lower} of legs){
   boot.position.set(shop?k*.176:0,0,shop?k*.082:k*side*.284);boot.rotation.y=shop?k*.16:side*1.55-k*.26
   boot.visible=true
   const hip=V(k*(shop?-.111:.111),-.008,0).applyMatrix4(body.matrix)
   const ankle=V().copy(boot.position).add(V(0,.137,0)).applyMatrix4(base.matrix)
   const pressure=k*side*(.23*transfer+.12*lean)+.15*absorb
   const knee=legJoint(hip,ankle,shop?V(.2*k,0,1):V(side,.05+pressure*.3,k*side*(.52+pressure)).applyQuaternion(base.quaternion),.438)
   orient(upper,hip,knee);orient(lower,knee,ankle)
  }
  for(const {k,arm,fore,hand} of arms){
   const shoulder=V(k*(shop?-.208:.208),.438,0).applyMatrix4(body.matrix)
   const target=V(k*(shop?.319:.724)+.068*s.ang,shop?.85+.027*k*settle:1.035-q*.63-k*lean*.74+swing+slide*(.138+k*.072)+.23*s.land,k*side*(shop?0:.31)-(shop?-.081-.029*k:.14)+k*swing)
   if(!shop){
    const balance=transfer*.21+.08*Math.sin(s.t*3.2+k)*load
    target.x-=balance*.56+k*.16*Math.abs(twist)
    target.y+=k*balance+.13*launch+.08*prepare-.055*absorb
    target.z-=k*(twist*.69+balance)+.116*s.brake
   }
   if(shop){
    // The display board and the rider turn about the same axis.
    if(k<0)target.set(-.586,1.706,.114)
    else target.set(.313,.982+.008*settle,.106)
   }
   const grabbing=k*side>0&&s.grip>.01
   if(grabbing)target.lerp(edgePoint.clone().addScaledVector(shoulder.clone().sub(edgePoint).normalize(),.145),s.grip)
   else if(s.grip>0)target.y+=.31*s.grip
   if(s.finish&&s.d>s.finish-6)target.lerp(V(k*.6,2,.1),clamp((s.d-s.finish+6)/6))
   const end=target.sub(shoulder).clampLength(.17,.652).add(shoulder)
   const elbow=legJoint(shoulder,end,V(k*.19,-.76,.54),.325)
   orient(arm,shoulder,elbow);orient(fore,elbow,end)
   hand.position.copy(end);hand.quaternion.copy(fore.quaternion);hand.rotateX(.22)
   if(shop&&k<0)hand.rotation.set(1.86,0,-.06)
   if(grabbing)hand.quaternion.slerp(new T.Quaternion().setFromUnitVectors(up,edgePoint.clone().sub(end).normalize()),s.grip)
  }
 }
 function dress(o){
  jacket.color.set(o.coat);boardMat.color.set(o.board);stripe.color.set(o.board==='#df371b'?0xfcf7dc:0xce230f)
 }
 return {root,body,head,deck,dress,pose,arms,legs}
}
