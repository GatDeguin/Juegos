import * as T from 'three'
import {attach} from './gear.js'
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
const gold=paint(0xf59b08,.64),yellow=paint(0xffd22a),trim=paint(0x353741),boot=paint(0x141621),carbon=paint(0x0c1220,.3,.45)
// Use the panel coordinates for seams so they flex with the wing and the tuck.
function ripstop(mat,cells,style=0){
 mat.defines={...mat.defines,USE_UV:'',CELLS:cells,CUT:style}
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
   float field=cloth.y*12.+cloth.x*2.;
   float pinch=sin(7.*field+1.7*sin(19.*cloth.x+cloth.y));
   float panel=pow(max(0.,1.-2.*seam),4.);
   float crease=pow(max(0.,pinch),6.)*(1.-smoothstep(.03,.1,fwidth(field)));
   float shade=.82-.34*thread-.46*hem+.064*folds+.068*piping-.19*panel-.16*crease;
   shade+=.08*sin(2.*field+along*.73);
   float grain=sin(440.*cloth.x)*sin(385.*cloth.y);
   shade+=.052*grain*(1.-smoothstep(.003,.009,fwidth(cloth.y)));
   diffuseColor.rgb*=vec3(1.,1.07,.92)*max(.08,shade);
   float pipingLight=smoothstep(.25,.92,seam*2.);
   diffuseColor.rgb+=diffuseColor.rgb*.21*pipingLight;
   // Bias-cut reinforcement follows the stitched panel UVs through the
   // launch pose and the loaded wing. Resolve the piping at subpixel widths.
   float line=1.;
   float shadow=1.;
   #if CUT == 1
    line=cloth.x-(.149+.095*cloth.y-.051*sin(4.2*cloth.y));
    shadow=.57+.43*smoothstep(.03,.49,cloth.y);
   #elif CUT == 2
    line=.041+cloth.x-.113*cloth.y;
    shadow=.62+.38*smoothstep(.0,.31,cloth.x);
   #elif CUT == 3
    line=.17-.24*abs(cloth.x-.5)-cloth.y;
    shadow=.48+.52*smoothstep(.0,.18,min(cloth.x,1.-cloth.x))*(1.-smoothstep(.64,1.,cloth.y));
   #endif
   float delta=max(.003,fwidth(line)*.63);
   float border=abs(line)-.057;
   float black=1.-smoothstep(-delta,delta,border);
   float silver=1.-smoothstep(.003,.006+delta,abs(border-.014));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.010,.015,.022)*shade,black);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.81,.76,.59)*shade,silver*min(1.,.007/delta));
   diffuseColor.rgb*=shadow;
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   // Gradient of the fabric height in the current tangent plane.
   vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
   vec3 a=cross(dy,normal),b=cross(normal,dx);
   float det=dot(dx,a);
   float h=.0017*(folds-crease)+.0021*(shade-thread);
   vec3 slope=sign(det)*(dFdx(h)*a+dFdy(h)*b);
   normal=normalize(normal-slope/max(abs(det),.000002));
  `)
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   float sheen=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
   outgoingLight+=vec3(.096,.109,.13)*sheen*(.64+shade);
   #include <opaque_fragment>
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
function panels(g,m,rows,alongX=false,reinforced=false){
 const p=[],uv=[],idx=[],N=24
 rows.forEach(([z,x,y,a,b],i)=>{
  for(let j=0;j<=N;j++){
   const t=2*PI*j/N,r=1+.022*cos(t*10+i*.9)+(m===gold?.036*sin(7*t-i*.74):0),u=x+a*cos(t)*r
   p.push(alongX?z:u,y+b*sin(t)*r,alongX?u:z);uv.push(j/N,i/(rows.length-1))
   const k=i*(N+1)+j
   if(i&&j)idx.push(k-N-2,k-N-1,k,k-N-2,k,k-1)
  }
 })
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(idx);geo.computeVertexNormals()
 const mat=m.clone();mat.side=T.DoubleSide
 if(m===gold)ripstop(mat,4,reinforced?1:0)
 return mesh(g,geo,mat)
}
// Mirror the same shaped glove at the wrist in both views.
function glove(root,pov){
 const g=group(root)
 if(pov)g.scale.z=-1
 const {morphTargetInfluences:bend}=attach(g,'30_glove')
 g.grip=(t,load,roll,j)=>{
  bend[0]=.17+.41*load+.12*sin(4.7*t+j)+.092*j*roll
  bend[1]=.37+.32*load+.16*cos(3.4*t-j)-.08*j*roll
 }
 return g
}
function arm(root,stripe,pov=false){
 const g=group(root)
 const rows=[[.03,0,0,.09,.065],[.1,0,0,.143,.096],[.19,.012,0,.131,.098],[.27,.02,0,.122,.083],
  [.365,.025,0,.119,.081],[.389,.026,.002,.111,.077],[.42,.028,0,.114,.078],[.49,.039,0,.098,.071],
  [.55,.043,0,.084,.067],[.57,.045,0,.088,.066],[.59,.047,0,.078,.056],[.61,.05,0,.068,.054],
  [.625,.05,0,.063,.051],[.632,.05,.001,.059,.048],[.653,.05,0,.058,.046]]
 panels(g,gold,rows,true)
 for(const x of stripe?[.391,.505]:[]){
  const r=.165-x*.125
  panels(g,carbon,[[x,x*.075,0,r,r*.735],[x+.042,x*.075+.004,0,r-.004,r*.715],[x+.061,x*.075+.006,0,r-.007,r*.69]],true)
 }
 if(pov)panels(g,boot,[[.571,.045,0,.093,.072],[.582,.046,0,.091,.07],[.604,.049,0,.079,.065],[.628,.05,0,.077,.059]],true)
 const hand=glove(g,pov)
 hand.position.set(.677,0,.051)
 // Rigid pieces on the wrist stay grouped while the wrist rotates.
 batch(g)
 return {joint:g,hand}
}
function wing(root,j){
 const material=ripstop(gold.clone(),8,2);material.side=T.DoubleSide;material.vertexColors=true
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
   const puff=(.052+.028*sin(rib*8*PI)**2)*Math.sqrt(Math.max(0,sin(v*PI)))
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
 // The collar sits between the shell and the shoulders. Run the load
 // straps from shoulder to hip so the container follows the torso.
 panels(body,boot,[[-.715,0,.092,.074,.068],[-.671,0,.077,.095,.074],
  [-.632,0,.048,.114,.079],[-.61,0,.041,.123,.093],[-.566,0,.021,.153,.1],[-.51,0,.013,.18,.107]])
 panels(body,trim,[[-.637,0,.05,.116,.083],[-.629,0,.05,.124,.086],[-.62,0,.046,.124,.09]])
 for(const j of [-1,1]){
  box(body,boot,j*.174,.108,-.405,.061,.075,.235,.026).rotation.y=-j*.25
  box(body,carbon,j*.148,.144,-.466,.049,.043,.157,.017).rotation.x=.38
  box(body,yellow,j*.148,.166,-.456,.013,.006,.109,.002).rotation.x=.38
  box(body,boot,j*.151,.13,.129,.049,.04,.196,.012).rotation.y=j*.31
  box(body,trim,j*.15,.152,.113,.055,.018,.036,.004).rotation.y=j*.31
 }
 // The rig and helmet attach after batching, preserving their indexed meshes.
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
 const stance=[],feet=[],wings=[],arms=[],pov=[],trails=[],hand=V()
 for(const j of [-1,1]){
  const leg=group(body)
  leg.scale.x=j
  panels(leg,gold,[[.035,.082,0,.09,.089],[.16,.106,0,.123,.124],[.33,.156,0,.125,.113],[.49,.211,0,.108,.102],[.55,.229,.004,.104,.101],[.64,.25,.01,.113,.105],[.87,.296,.01,.084,.08],[1,.323,.01,.061,.059]],false,true)
  panels(leg,boot,[[.196,.116,.002,.132,.13],[.231,.128,.002,.133,.128],[.245,.131,.002,.132,.127]])
  box(leg,trim,.172,.122,.218,.042,.013,.051,.005).rotation.z=-.37
  box(leg,carbon,.173,.129,.218,.023,.005,.032,.002).rotation.z=-.37
  panels(leg,carbon,[[.905,.307,.006,.084,.083],[.93,.311,.006,.079,.081],[.976,.319,.002,.073,.073]])
  const foot=group(leg,.319,0,.971)
  foot.rotation.y=.145
  oval(foot,boot,0,-.047,.028,.073,.137,.094)
  oval(foot,trim,0,-.066,.097,.072,.127,.039)
  oval(foot,boot,0,-.122,.1,.075,.073,.037)
  oval(foot,boot,0,.024,.099,.064,.076,.038)
  for(let k=0;k<3;k++)box(foot,trim,0,.023-k*.037,-.054,.13,.017,.028,.006)
  for(const side of [-1,1])box(foot,yellow,.071*side,-.04,.07,.008,.165,.013,.004).rotation.x=.18
  for(let i=0;i<6;i++)for(const side of [-1,1])
   box(foot,boot,(i===0||i===5?.022:.031)*side,.057-i*.042,.132,i===0||i===5?.04:.054,.029,.018,.005).rotation.z=(i<2?-.33:.43)*side
  box(foot,yellow,0,-.043,.133,.012,.04,.007,.003)
  for(const x of [-.037,.037])box(foot,carbon,x,-.044,.127,.014,.152,.014,.004)
  batch(foot);batch(leg)
  feet.push(foot);stance.push(support(leg,foot,j))
  const side=group(body,j*.145,0,-.445);side.scale.x=j
  arms.push(arm(side,j<0));wings.push(wing(body,j))
  if(cam){
   trails.push(wake(body,j))
   const pivot=group(cam);pivot.scale.x=j
   pov.push(arm(pivot,j>0,true))
  }
 }
 const tail=new T.PlaneGeometry(1,1,42,20),p=tail.attributes.position
 for(let i=0;i<p.count;i++){
  const v=.5-p.getY(i),u=p.getX(i)
  p.setXYZ(i,u*(.22+.416*v),.022+(.037*sin(u*7*PI+.31*v)**2+.026*cos(PI*u))*(1-v*.64)+.004*cos(33*v+18*u),.143+.884*v-.02*cos(PI*u)*v)
 }
 tail.computeVertexNormals();const fabric=ripstop(gold.clone(),7,3);fabric.side=T.DoubleSide;mesh(body,tail,fabric)
 const adjustTail=membrane(tail,feet)
 body.children.find(o=>o.geometry===tail).frustumCulled=false
 batch(body)
 const pack=attach(body,'20_container')
 pack.position.set(0,-.014,.031)
 pack.rotation.x=.052
 attach(helmet,'10_shell')
 attach(helmet,'10_shell',visor)
 if(cam)root.traverse(part=>{if(part.isMesh&&!part.material.transparent){part.castShadow=true;part.receiveShadow=true}})
 return (f,mode,deploy=0)=>{
  const a=launchPose(f),fold=a?1-a.open:0
  root.visible=mode!=='pov'
  root.position.set(f.x,f.y,-f.s)
  root.rotation.set(a?.pitch??(f.pitch+incidence(f.tuck)),-f.yaw,-f.roll,'YXZ')
  helmet.position.y=.169-.224*fold
  helmet.rotation.set(.14-fold*(1.72-.47*(a?.crouch||0)),-f.roll*.24-.22*f.yaw+.083*(a?.breath||0),f.roll*.41)
  body.position.y=(a?.breath||0)*.006
  for(let k=0;k<2;k++)stance[k](f,a)
  adjustTail(a)
  for(let k=0;k<2;k++){
   const j=k*2-1
   const spread=armSweep(f.tuck)*(1-deploy)-.86*deploy
   const sweep=spread+fold*(1.39-.31*(a?.push||0)+.045*j-spread)
   const load=(1-fold)*(1-deploy)
   const flex=load*(.019*sin(f.t*9+j*.4)+.032*sin(f.t*3.9+j)+j*.088*f.roll)
   arms[k].joint.rotation.y=-sweep
   arms[k].hand.rotation.x=flex
   const tension=Math.max(fold,f.tuck,deploy)
   arms[k].hand.grip(f.t,tension,f.roll,j)
   wings[k](f.tuck,f.t,deploy,fold,sweep)
   if(!cam)continue
   if(root.visible&&deploy<.08){
    hand.set(.806,0,.096).applyQuaternion(arms[k].joint.quaternion)
    hand.x=j*(.145+hand.x);hand.z-=.445
    trails[k](f,hand)
   }else if(deploy)trails[k]({...f,speed:0},hand)
   const armView=pov[k].joint;armView.visible=mode==='pov'
   if(armView.visible){
    pov[k].hand.grip(f.t,tension,f.roll,j)
    const a=armView
    const half=Math.tan(cam.fov*Math.PI/360)
    const bend=flex+.017*cos(f.t*6.3+j*1.1)
    a.position.set(-half*cam.aspect*.468-.39,-.41+j*f.roll*.245-.245*fold+.16*bend,-.109)
    pov[k].hand.rotation.set(.26+flex,-.085+j*.07*f.roll,-.068+1.12*bend)
    a.rotation.order='YXZ';a.rotation.y=1.229+f.tuck*.23-.43*fold
    a.rotation.x=-.045+bend*.18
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
