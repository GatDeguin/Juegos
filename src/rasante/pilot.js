import * as T from 'three'
import {support,membrane} from './stance.js'
import {launchPose} from './exit.mjs'
import {wake} from './wake.js'
import {armSweep,incidence} from './flight.mjs'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const {cos,sin,PI}=Math
export const V=(...v)=>new T.Vector3(...v)
function group(parent,x=0,y=0,z=0){
 const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g
}
function mesh(parent,geo,mat,x=0,y=0,z=0){
 const m=new T.Mesh(geo,mat)
 m.position.set(x,y,z);parent.add(m);return m
}
const paint=(color,roughness=.62,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness})
const gold=paint(0xffa700,.58),yellow=paint(0xffd22a),trim=paint(0x353741),boot=paint(0x141621),carbon=paint(0x0c1220,.3,.45),white=paint(0xbac1c7)
// Use the panel coordinates for seams so they flex with the wing and the tuck.
function ripstop(mat,cells){
 mat.defines={...mat.defines,USE_UV:'',CELLS:cells}
 mat.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 cloth=vUv;
   float along=cloth.x*float(CELLS);
   float seam=abs(fract(along+.5)-.5);
   float w=max(fwidth(along),.001);
   float thread=1.-smoothstep(.012,.022+w*.48,seam);
   float piping=sin(6.28318*along);
   float folds=sin(48.*cloth.y+sin(12.*along)+7.*cloth.x);
   float hem=1.-smoothstep(.006,.017+fwidth(cloth.y),min(cloth.y,1.-cloth.y));
   float shade=.86-.33*thread-.39*hem+.046*folds+.055*piping;
   float grain=sin(440.*cloth.x)*sin(385.*cloth.y);
   shade+=.052*grain*(1.-smoothstep(.003,.009,fwidth(cloth.y)));
   diffuseColor.rgb*=vec3(.995,1.045,.92)*shade;
  `)
 }
 mat.roughness=.47
 return mat
}
function box(g,m,x,y,z,a,b,c,r=.012){
 return mesh(g,new RoundedBoxGeometry(a,b,c,2,r),m,x,y,z)
}
function oval(g,m,x,y,z,w,h,l){
 const b=mesh(g,new T.SphereGeometry(1,24,16),m,x,y,z);b.scale.set(w,h,l);return b
}
// Merge the rigid parts on each joint by material.
function batch(root){
 const mats=new Map()
 for(const o of [...root.children])if(o.isMesh&&o.frustumCulled){
  o.updateMatrix()
  const a=mats.get(o.material)||[]
  a.push((o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrix))
  mats.set(o.material,a);root.remove(o)
 }
 for(const [mat,a] of mats)mesh(root,mergeGeometries(a),mat)
}
// Tailored fabric with oval sections, an inflated top and a flatter underside.
function panels(g,m,rows,alongX=false){
 const p=[],uv=[],idx=[],N=24
 rows.forEach(([z,x,y,a,b],i)=>{
  for(let j=0;j<=N;j++){
   const t=2*PI*j/N,r=1+.022*cos(t*10+i*.9),u=x+a*cos(t)*r
   p.push(alongX?z:u,y+b*sin(t)*r,alongX?u:z);uv.push(j/N,i/(rows.length-1))
   const k=i*(N+1)+j
   if(i&&j)idx.push(k-N-2,k-N-1,k,k-N-2,k,k-1)
  }
 })
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(idx);geo.computeVertexNormals()
 const mat=m.clone();mat.side=T.DoubleSide
 if(m===gold)ripstop(mat,4)
 return mesh(g,geo,mat)
}
function glove(root){
 const g=group(root)
 box(g,boot,.06,0,0,.16,.065,.124,.03)
 box(g,trim,.07,.028,0,.088,.024,.101,.01)
 for(let j=0;j<3;j++)box(g,carbon,.079,.041,-.031+j*.031,.061,.009,.019,.004).rotation.y=-.22
 box(g,yellow,.106,.039,.002,.009,.007,.084,.003)
 for(let i=0;i<4;i++){
  const l=[.09,.096,.085,.069][i],z=-.046+i*.03
  box(g,boot,.118+l/2,-.015,z,l+.026,.033,.029,.014).rotation.z=-.19
  box(g,carbon,.126,.015,z,.042,.023,.025,.01)
  box(g,trim,.12+l,-.03,z,.03,.022,.026,.01).rotation.z=-.39
 }
 box(g,boot,.075,-.018,-.066,.104,.035,.048,.017).rotation.y=.48
 box(g,trim,.008,0,0,.04,.081,.127)
 box(g,yellow,.01,.042,.002,.013,.002,.049,0)
 batch(g);return g
}
function arm(root,stripe){
 const g=group(root)
 panels(g,gold,[[.03,0,0,.09,.065],[.1,0,0,.143,.096],[.19,.012,0,.131,.098],[.27,.02,0,.122,.083],[.4,.027,0,.109,.077],[.49,.039,0,.096,.07],[.58,.044,0,.084,.066],[.696,.05,0,.058,.048]],true)
 for(const x of stripe?[.39,.515]:[]){
  const r=.168-x*.13
  panels(g,carbon,[[x,x*.075,0,r,r*.72],[x+.065,(x+.065)*.075,0,r-.009,r*.72-.006]],true)
 }
 glove(g).position.set(.677,0,.051)
 batch(g)
 return g
}
function wing(root,j){
 const material=ripstop(gold.clone(),8);material.side=T.DoubleSide;material.vertexColors=true
 const nx=50,ny=18,geo=new T.PlaneGeometry(1,1,nx,ny),pos=geo.attributes.position
 const cols=[]
 for(let r=0;r<=ny;r++)for(let c=0;c<=nx;c++){
  const u=c/nx,v=r/ny,k=u+v*.11
  const rib=u+.013*sin(u*14+v*3)*v
  const dim=.92-.33*Math.pow(Math.abs(cos(rib*PI*8)),11)-.34*(1-u)**6+.07*v
  const band=j<0&&((k>.548&&k<.644)||(k>.726&&k<.815))
  cols.push(...(band?[.006,.009,.03]:[dim,dim,dim]))
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(cols,3))
 const m=mesh(root,geo,material);m.frustumCulled=false
 return (tuck,time,deploy,load=0,sweep=0)=>{
  m.scale.x=1-.49*deploy
  for(let r=0,i=0;r<=ny;r++)for(let c=0;c<=nx;c++,i++){
   const u=c/nx,v=r/ny
   const lead=-.429+.208*u+.395*u*tuck,end=.77-.969*Math.sqrt(u)+.41*u*tuck
   const rib=u+.013*sin(u*14+v*3)*v
   const puff=(.05+.021*sin(rib*8*PI)**2)*Math.sqrt(Math.max(0,sin(v*PI)))
   const ripple=(.006*sin(time*19+u*32)+.0035*cos(time*27-u*48+v*7))*v**4*(1-.61*tuck)
   const normal=.143+.711*u-.373*tuck*u+v*.124*(1-u)-.09*v*sin(PI*u)
   const folded=.145+.70*u*cos(sweep)+.057*v*(1-u)
   const z=lead+(end-lead)*v
   const closed=-.441+.71*u*sin(sweep)+v*(.784-.758*u)
   pos.setXYZ(i,j*(normal+(folded-normal)*load),
    .006+puff*(1-.68*tuck)*(1-.92*load)+ripple+load*.019*sin(48*u+7*v+time*6)*v,z+(closed-z)*load)
  }
  pos.needsUpdate=true;geo.computeVertexNormals()
 }
}
export function makePilot(scene,cam,env){
 const root=group(scene),body=group(root),helmet=group(body,0,.169,-.736)
 panels(body,gold,[[-.66,0,0,.09,.08],[-.53,0,.014,.213,.129],[-.4,0,.014,.254,.151],[-.21,0,0,.22,.138],[0,0,0,.165,.126],[.14,0,0,.185,.139],[.23,0,0,.12,.081]])
 oval(body,carbon,0,.043,-.612,.13,.117,.129)
 box(body,boot,0,.148,-.19,.347,.167,.658,.081)
 box(body,trim,0,.229,-.214,.302,.046,.471,.019)
 box(body,boot,0,.244,-.175,.28,.026,.266,.01)
 box(body,carbon,0,.248,-.386,.283,.022,.076)
 // Reflective harness piping, stitched seams and side buckles.
 for(const side of [-1,1]){
  box(body,trim,.118*side,.246,-.185,.024,.021,.375,.005)
  box(body,carbon,.108*side,.22,.059,.033,.034,.216,.008).rotation.y=-.43*side
  box(body,yellow,.095*side,.245,.078,.01,.01,.073,.004).rotation.y=-.43*side
  for(let k=0;k<3;k++)box(body,carbon,.148*side,.189,-.32+.115*k,.038,.052,.022,.004)
  box(body,trim,.178*side,.071,-.23,.047,.171,.078,.012).rotation.z=.32*side
  box(body,yellow,.119*side,.259,-.185,.008,.004,.27,.002)
  box(body,carbon,.102*side,.252,-.02,.061,.019,.064,.005)
  box(body,trim,.102*side,.263,-.019,.035,.009,.031,.003)
  box(body,yellow,.03*side,.264,-.18,.014,.006,.104,.002).rotation.y=-side*.52
 }
 for(let i=0;i<4;i++)box(body,i===1?yellow:white,0,.261,-.39+i*.015,.086-i*.018,.004,.006,.002)
 oval(helmet,carbon,0,0,0,.159,.166,.179)
 for(const sign of [-1,1]){
  box(helmet,trim,.059*sign,.097,.12,.041,.021,.064,.009).rotation.x=-.66
  box(helmet,boot,.059*sign,.106,.121,.025,.015,.042,.004).rotation.x=-.66
  box(helmet,yellow,.094*sign,.013,.132,.045,.012,.021,.004).rotation.y=.7*sign
 }
 oval(helmet,boot,0,.008,-.09,.155,.125,.123)
 const visor=paint(0x9e521e,.19,.51)
 if(env){
  visor.onBeforeCompile=shader=>{
   shader.uniforms.summit={value:env}
   shader.fragmentShader='uniform sampler2D summit;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 eye=normalize(vViewPosition);
    vec3 reflected=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
    vec3 sky=texture2D(summit,vec2(.53-.39*reflected.x,.54+.44*reflected.y)).rgb;
    float edge=pow(1.-abs(dot(normal,eye)),2.);
    outgoingLight=vec3(.028,.012,.004)+sky*vec3(1.29,.81,.51)+.24*outgoingLight+edge*vec3(.48,.18,.023);
    #include <opaque_fragment>
   `)
  }
 }
 oval(helmet,visor,0,.012,-.106,.152,.115,.117)
 oval(helmet,yellow,0,.004,.001,.022,.166,.18)
 box(helmet,carbon,0,-.074,-.152,.212,.059,.076,.027)
 const stance=[],feet=[],wings=[],arms=[],pov=[],trails=[],hand=V()
 for(const j of [-1,1]){
  box(body,carbon,j*.136,.247,-.195,.017,.019,.479)
  box(body,boot,j*.166,.073,-.419,.067,.114,.172,.024)
  box(body,trim,j*.151,.212,-.065,.06,.035,.052)
  oval(helmet,trim,j*.154,-.01,-.022,.012,.036,.038)
  const leg=group(body)
  leg.scale.x=j
  panels(leg,gold,[[.035,.082,0,.09,.089],[.16,.106,0,.123,.124],[.33,.156,0,.125,.113],[.49,.211,0,.108,.102],[.55,.229,.004,.104,.101],[.64,.25,.01,.113,.105],[.87,.296,.01,.084,.08],[1,.323,.01,.061,.059]])
  panels(leg,carbon,[[.905,.307,.006,.084,.083],[.93,.311,.006,.079,.081],[.976,.319,.002,.073,.073]])
  const foot=group(leg,.319,0,.971)
  foot.rotation.y=.145
  box(foot,boot,0,-.047,.028,.142,.235,.162,.048)
  box(foot,trim,0,-.045,.105,.15,.257,.044,.021)
  for(let k=0;k<3;k++)box(foot,trim,0,.023-k*.037,-.054,.13,.017,.028,.006)
  for(const side of [-1,1])box(foot,yellow,.071*side,-.04,.07,.008,.165,.013,.004).rotation.x=.18
  for(let i=0;i<6;i++)for(const side of [-1,1])
   box(foot,boot,.033*side,.051-i*.039,.13,.055,.027,.014,.004).rotation.z=.26*side
  box(foot,yellow,0,-.043,.133,.012,.04,.007,.003)
  for(const x of [-.046,.046])box(foot,carbon,x,-.044,.14,.014,.182,.014,.004)
  batch(foot);batch(leg)
  feet.push(foot);stance.push(support(leg,foot,j))
  const side=group(body,j*.145,0,-.445);side.scale.x=j
  arms.push(arm(side,j<0));wings.push(wing(body,j))
  if(cam){
   trails.push(wake(body,j))
   const pivot=group(cam);pivot.scale.x=j
   pov.push(arm(pivot,j>0))
  }
 }
 const tail=new T.PlaneGeometry(1,1,42,20),p=tail.attributes.position
 for(let i=0;i<p.count;i++){
  const v=.5-p.getY(i),u=p.getX(i)
  p.setXYZ(i,u*(.22+.416*v),.031+.018*sin(u*7*PI)**2*(1-v*.89),.143+.884*v-.02*cos(PI*u)*v)
 }
 tail.computeVertexNormals();const fabric=ripstop(gold.clone(),7);fabric.side=T.DoubleSide;mesh(body,tail,fabric)
 const adjustTail=membrane(tail,feet)
 body.children.find(o=>o.geometry===tail).frustumCulled=false
 batch(body);batch(helmet)
 if(cam)root.traverse(part=>{if(part.isMesh&&!part.material.transparent){part.castShadow=true;part.receiveShadow=true}})
 return (f,mode,deploy=0)=>{
  const a=launchPose(f),fold=a?1-a.open:0
  root.visible=mode!=='pov'
  root.position.set(f.x,f.y,-f.s)
  root.rotation.set(a?.pitch??(f.pitch+incidence(f.tuck)),-f.yaw,-f.roll,'YXZ')
  helmet.position.y=.169-.224*fold
  helmet.rotation.set(.14-fold*(1.72-.47*(a?.crouch||0)),-f.roll*.24+.083*(a?.breath||0),f.roll*.41)
  body.position.y=(a?.breath||0)*.006
  for(let k=0;k<2;k++)stance[k](f,a)
  adjustTail(a)
  for(let k=0;k<2;k++){
   const j=k*2-1
   const spread=armSweep(f.tuck)*(1-deploy)-.86*deploy
   const sweep=spread+fold*(1.39-.31*(a?.push||0)+.045*j-spread)
   arms[k].rotation.y=-sweep
   wings[k](f.tuck,f.t,deploy,fold,sweep)
   if(!cam)continue
   if(root.visible&&deploy<.08){
    hand.set(.806,0,.096).applyQuaternion(arms[k].quaternion)
    hand.x=j*(.145+hand.x);hand.z-=.445
    trails[k](f,hand)
   }else if(deploy)trails[k]({...f,speed:0},hand)
   const armView=pov[k];armView.visible=mode==='pov'
   if(armView.visible){
    const a=armView
    const half=Math.tan(cam.fov*Math.PI/360)
    a.position.set(-half*cam.aspect*.49-.44,-.395+j*f.roll*.27-.245*fold,-.165)
    a.rotation.order='YXZ';a.rotation.y=1.24+f.tuck*.19-.43*fold
    a.rotation.z=.23+.1*j*f.roll
   }
  }
 }
}

// Bridle lines share the canopy's inflation transform and follow the harness.
export function equipment(scene){
 const canopy=group(scene),silk=gold.clone()
 silk.side=T.DoubleSide
 const span=8.5,lines=[],tape=carbon.clone()
 tape.side=T.DoubleSide
 // Ram-air cells share the arched span. A rounded leading edge joins the
 // upper and lower skins and both surfaces taper to the trailing seam.
 const profile=(u,v,layer,i)=>{
  const x=((i+u)/16-.5)*span
  const chord=2.57-.035*x*x,z=(v-.5)*chord
  const height=Math.sqrt(Math.max(0,1-(v*2-1)**2))*(1.34-.83*v)
  const y=5.63-.075*x*x+.20*Math.sin(PI*v)-.16*v
  return V(x,y+layer*height*(.178+.114*sin(PI*u)),z)
 }
 for(let i=0;i<16;i++){
  const cloth=i===1||i===3?tape:silk
  const geo=new T.PlaneGeometry(1,1,8,32),p=geo.attributes.position
  for(let k=0;k<p.count;k++){
   const u=p.getX(k)+.5,a=(.5-p.getY(k))*2*PI
   const point=profile(u,.5-.5*cos(a),a<PI?1:-1,i)
   p.setXYZ(k,point.x,point.y,point.z)
  }
  geo.computeVertexNormals()
  mesh(canopy,geo,cloth)
  for(const u of i===15?[0,1]:[0]){
   const rib=new T.PlaneGeometry(1,1,16,1),pos=rib.attributes.position
   for(let k=0;k<pos.count;k++){
    const point=profile(u,.5-.5*cos(PI*(pos.getX(k)+.5)),2*pos.getY(k),i)
    pos.setXYZ(k,point.x,point.y,point.z)
   }
   rib.computeVertexNormals();mesh(canopy,rib,cloth)
  }
  if(i%2===0||i===15){
   const j=i<8?-1:1
   for(const v of [.24,.76]){
    const end=profile(.5,v,-1,i),join=V(.26*j+end.x*.1,1.48,(v-.5)*.91)
    lines.push(V(.18*j,.39,.04),join,join,end)
   }
  }
 }
 batch(canopy)
 const webbing=new T.BufferGeometry().setFromPoints(lines)
 const cords=new T.LineSegments(webbing,new T.LineBasicMaterial({color:0xffead4,transparent:true,opacity:.68}))
 cords.frustumCulled=false
 scene.add(cords)
 const harness=new T.Euler(),anchor=V(),end=V(),joint=V()
  const boots=group(scene)
 for(const j of [-1,1]){
  const limb=group(boots,.207*j,0,.008)
  limb.rotation.y=-j*.14
  box(limb,boot,0,.044,0,.153,.142,.333,.045)
  box(limb,trim,0,-.008,0,.166,.053,.349,.016)
  box(limb,carbon,0,.055,-.11,.149,.092,.127,.034)
  for(let k=0;k<4;k++)box(limb,k===2?yellow:trim,0,.113,-.108+.028*k,.114,.012,.014,.004)
  const shin=group(limb,0,0,.07)
  shin.rotation.x=-PI/2
  panels(shin,boot,[[.05,0,0,.071,.073],[.14,0,0,.074,.076],[.22,0,.01,.077,.071]])
  panels(shin,gold,[[.19,0,.01,.083,.089],[.36,0,-.012,.09,.097],[.55,0,-.032,.104,.108],[.62,0,-.043,.105,.105],[.76,0,-.14,.113,.126],[1.1,0,-.45,.13,.133]])
  for(const z of [.29,.37])panels(shin,carbon,[[z,0,-.01,.099,.108],[z+.035,0,-.012,.101,.11]])
  box(limb,carbon,0,.585,.035,.175,.188,.117,.041).rotation.x=.19
  box(limb,trim,0,.59,-.012,.123,.139,.063,.027)
  batch(limb)
 }
 return (f,a,pov,q)=>{
  boots.visible=!!a&&pov&&a.t<-.18
  if(boots.visible){
   boots.position.set(0,-.217,1.96+Math.max(0,a.t+.55)**2*3)
   boots.children[0].position.z=-.121
   boots.children[1].position.z=.163
   for(const [i,limb] of boots.children.entries()){
    const lift=Math.max(0,Math.min(1,(a.t+.76)/.21))*i
    limb.position.y=.11*lift
    limb.rotation.x=-.34*lift
   }
  }
  cords.visible=canopy.visible=q>0
  if(q>0){
   // The bag lifts out of the pack before the span opens. Anchor both
   // risers to the shoulders, independently of the inflating cell geometry.
   const lift=.066+.934*Math.pow(q,.77)
   const trail=.59*sin(PI*q)-.12*(1-q)
   canopy.position.set(f.x,f.y,-f.s+trail)
   canopy.scale.set(.02+.98*q,lift,.044+.956*q)
   canopy.rotation.x=.15*(1-q);canopy.rotation.z=-f.roll*.8
   cords.position.set(f.x,f.y,-f.s)
   harness.set(f.pitch+incidence(f.tuck),-f.yaw,-f.roll,'YXZ')
   const points=webbing.attributes.position
   for(let i=0;i<lines.length;i+=4){
    anchor.set(lines[i].x,.141,-.41).applyEuler(harness)
    end.copy(lines[i+3]).multiply(canopy.scale).applyQuaternion(canopy.quaternion)
    end.z+=trail
    joint.copy(anchor).lerp(end,.23)
    joint.x+=q*(lines[i+1].x-.23*end.x-.77*anchor.x)
    points.setXYZ(i,anchor.x,anchor.y,anchor.z)
    for(let k=1;k<=2;k++)points.setXYZ(i+k,joint.x,joint.y,joint.z)
    points.setXYZ(i+3,end.x,end.y,end.z)
   }
   points.needsUpdate=true
  }
 }
}
