import * as T from 'three'
import {lightField} from './sunlight.js'
import {attach,stitches} from './gear.js'
import {moonlight} from './luna.js'
import {fitPOV} from './pov.js'
import {support,membrane} from './stance.js'
import {launchPose} from './exit.mjs'
import {wake} from './wake.js'
import {armSweep,incidence} from './flight.mjs'
import {brakeArm,canopyFabric} from './harness.js'
import {membraneGrid} from './fabric.mjs'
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
const garment={value:new T.Vector4()}
// Use the panel coordinates for seams so they flex with the wing and the tuck.
function ripstop(mat,cells,style=0){
 mat.defines={...mat.defines,USE_UV:'',CELLS:cells,CUT:style}
 mat.onBeforeCompile=shader=>{
  shader.uniforms.garment=garment
  shader.uniforms.ribbons=stitches
  shader.fragmentShader='uniform vec4 garment; uniform vec3 ribbons;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 cloth=vUv;
   float along=cloth.x*float(CELLS);
   float seam=abs(fract(along+.5)-.5);
   float w=max(fwidth(along),.001);
   float thread=1.-smoothstep(.012,.022+w*.48,seam);
   float piping=sin(6.28318*along);
   float load=clamp(garment.y*(1.-.67*garment.z),.0,1.);
   float envelope=sin(3.14159*clamp(cloth.y,0.,1.));
   float flutter=sin(36.*garment.x+7.*cloth.y+15.*cloth.x)*envelope;
   float folds=sin(48.*cloth.y+sin(12.*along)+7.*cloth.x+(.16+.51*garment.z)*flutter);
   folds*=1.17-.73*load;
   float hem=1.-smoothstep(.006,.017+fwidth(cloth.y),min(cloth.y,1.-cloth.y));
   float field=cloth.y*12.+cloth.x*2.;
   float pinch=sin(7.*field+1.7*sin(19.*cloth.x+cloth.y));
   float panel=pow(max(0.,1.-2.*seam),4.);
   float crease=(1.11-.63*load)*pow(max(0.,pinch),6.)*(1.-smoothstep(.03,.1,fwidth(field)));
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
   #if CUT == 2 || CUT == 3
    float hemLine=abs(cloth.y-.932-.031*cos(cloth.x*6.28318));
    float tape=(1.-smoothstep(.018,.026+fwidth(hemLine),hemLine))*ribbons.z;
    float wear=clamp(.47+.33*grain+.25*folds,0.,1.);
    vec3 copper=mix(vec3(.31,.019,.007),vec3(.92,.133,.015),wear);
    diffuseColor.rgb=mix(diffuseColor.rgb,copper,tape);
   #endif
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
function batch(root,keepIndex=false){
 const mats=new Map()
 for(const o of [...root.children])if(o.isMesh&&o.frustumCulled){
  o.updateMatrix()
  const a=mats.get(o.material)||[]
  a.push((!keepIndex&&o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrix))
  mats.set(o.material,a);root.remove(o)
 }
 for(const [mat,a] of mats)mesh(root,mergeGeometries(a),mat)
}
// Tailored fabric with oval sections, an inflated top and a flatter underside.
function panels(g,m,rows,alongX=false,reinforced=false){
 const p=[],uv=[],idx=[],N=24
 rows.forEach(([z,x,y,a,b],i)=>{
  for(let j=0;j<=N;j++){
   const t=2*PI*j/N,coat=alongX&&m===gold
   const bias=coat?z*19:i*.9
   const r=1+(coat?.012:.022)*cos(t*10+bias)+(m===gold?(coat?.019:.036)*sin(7*t-bias*.82):0),u=x+a*cos(t)*r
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
// Identical grip control in both cameras, with a higher-detail POV assembly.
function glove(root,sunField){
 const g=group(root,.677,0,.051)
 if(sunField)g.scale.z=-1
 const {morphTargetInfluences:bend}=sunField?fitPOV(root,g,sunField):attach(g,'30_glove')
 g.grip=(t,load,roll,j)=>{
  const inside=Math.max(0,j*roll),reach=Math.max(0,-j*roll)
  const relax=(1-load)*(.19*j*cos(1.19*t+.37)+.071*sin(2.62*t-j))
  bend[0]=T.MathUtils.clamp(.32+.56*load+relax+.38*inside-.24*reach,.035,.96)
  bend[1]=T.MathUtils.clamp(.41+.34*load+.19*cos(1.73*t-j)+.57*relax+.33*inside-.23*reach,0,.95)
 }
 return g
}
function arm(root,stripe,sunField=null){
 const g=group(root)
 if(sunField)return {joint:g,hand:glove(g,sunField)}
 const rows=[[-.025,0,0,.055,.044],[.03,0,0,.09,.065],[.1,0,0,.143,.096],[.19,.012,0,.131,.098],[.27,.02,0,.122,.083],
  [.365,.025,0,.119,.081],[.389,.026,.002,.111,.077],[.42,.028,0,.114,.078],[.49,.039,0,.098,.071],
  [.55,.043,0,.084,.067],[.57,.045,0,.088,.066],[.59,.047,0,.078,.056],[.61,.05,0,.068,.054],
  [.625,.05,0,.063,.051],[.632,.05,.001,.059,.048],[.653,.05,0,.058,.046]]
 // El fuelle en el codo recoge las arrugas bajo el ala y descarga
 // sobre la muñeca. Las mismas secciones se deforman al tirar del freno.
 const gathered=[]
 for(let i=1;i<rows.length;i++){
  const start=rows[i-1],end=rows[i],n=Math.ceil((end[0]-start[0])/.014)
  for(let j=0;j<n;j++){
   const q=start.map((x,a)=>x+(end[a]-x)*j/n)
   const s=q[0],elbow=Math.exp(-(((s-.37)/.066)**2))
   const fold=Math.sin(149*s+.81*Math.cos(25*s))*(.001+.0029*elbow)
   q[2]+=.023*Math.sin(Math.PI*(s-.03)/.623)**2
   q[3]+=fold-.011*elbow
   q[4]+=fold-.008*elbow
   gathered.push(q)
  }
 }
 gathered.push(rows.at(-1))
 panels(g,gold,gathered,true)
 for(const x of stripe?[.391,.505]:[]){
  const r=.165-x*.125
  panels(g,carbon,[[x,x*.075,.02,r,r*.735],[x+.042,x*.075+.004,.013,r-.004,r*.715],[x+.061,x*.075+.006,.008,r-.007,r*.69]],true)
 }
 const hand=glove(g,false)
 // Rigid pieces on the wrist stay grouped while the wrist rotates.
 batch(g)
 return {joint:g,hand,solve:brakeArm(g,hand)}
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
 const cloth=membraneGrid(10,5,false)
 return (tuck,time,deploy,load=0,sweep=0,pressure=0,shoulder)=>{
  cloth.solve(time+j*.059,pressure*(1-.67*tuck),0,0)
  m.scale.x=1-.49*deploy
  for(let r=0,i=0;r<=ny;r++)for(let c=0;c<=nx;c++,i++){
   const u=c/nx,v=r/ny
   const lead=-.429+.208*u+.395*u*tuck,end=.77-.969*Math.sqrt(u)+.41*u*tuck
   const rib=u+.013*sin(u*14+v*3)*v
   const puff=(.052+.028*sin(rib*8*PI)**2)*Math.sqrt(Math.max(0,sin(v*PI)))
   const ripple=cloth.sample(u,v)*v*(1-u**4)
   const normal=.143+.711*u-.373*tuck*u+v*.124*(1-u)-.09*v*sin(PI*u)
   const folded=.145+.70*u*cos(sweep)+.057*v*(1-u)
   const z=lead+(end-lead)*v
   const closed=-.441+.71*u*sin(sweep)+v*(.784-.758*u)
   const seam=u*(1-v*(1-u))
   pos.setXYZ(i,j*(normal+(folded-normal)*load+seam*shoulder.x),
    .006+puff*(1-.68*tuck)*(1-.92*load)+ripple+load*.019*sin(48*u+7*v+time*6)*v+seam*shoulder.y,
    z+(closed-z)*load+seam*shoulder.z)
  }
  pos.needsUpdate=true;geo.computeVertexNormals()
 }
}
// Light the rig in world space. Keep the direct sun on the side facing the
// light and a cooler grazing reflection where the walls screen the sun.
function lightSuit(root,sunField){
 const materials=new Set()
 root.traverse(o=>{
  if(!o.isMesh||o.material.transparent)return
  o.castShadow=o.receiveShadow=true
  if(o.material.isMeshStandardMaterial)materials.add(o.material)
 })
 if(!sunField)return
 for(const m of materials){
  const previous=m.onBeforeCompile,program=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>program+'-gorge'
  m.onBeforeCompile=function(shader,renderer){
   previous.call(this,shader,renderer)
   shader.uniforms.sunField=sunField;shader.uniforms.suitNight=moonlight
   shader.fragmentShader='uniform bool suitNight;\n'+lightField+shader.fragmentShader.replace('#include <opaque_fragment>',`
    {
    vec3 rayToEye=normalize(vViewPosition);
    vec3 point=cameraPosition-vViewPosition*mat3(viewMatrix);
    vec3 lightDir=normalize(mat3(viewMatrix)*vec3(-66.,65.,-36.));
    float direct=insolation(point);
    float key=max(0.,dot(normal,lightDir));
    float suitRim=pow(1.-clamp(dot(normal,rayToEye),.0,1.),3.);
    vec3 wrap=mix(vec3(.62,.72,.89),vec3(.96,.91,.845),direct);
    outgoingLight*=wrap;
    outgoingLight+=suitRim*(vec3(.055,.105,.17)*(1.-key)+vec3(.54,.272,.117)*direct*key);
    float glacier=smoothstep(850.,1150.,-point.z)*(1.-smoothstep(2000.,2120.,-point.z));
    float bounce=1.-smoothstep(-.86,.44,(normal*mat3(viewMatrix)).y);
    outgoingLight+=diffuseColor.rgb*vec3(.043,.172,.33)*bounce*glacier;
    if(suitNight){
     outgoingLight+=vec3(.086,.125,.198)*(.26+.74*direct)*diffuseColor.rgb;
     outgoingLight+=vec3(.061,.103,.173)*suitRim;
    }
    }
    #include <opaque_fragment>
   `)
  }
 }
}
export function makePilot(scene,cam,env,sunField){
 const root=group(scene),body=group(root),helmet=group(body,0,.129,-.724)
 root.name=cam?'RS-Piloto':'RS-Rival';helmet.name='RS-Casco'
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
   shader.uniforms.summit={value:env};shader.uniforms.visorMoon=moonlight
   shader.fragmentShader='uniform sampler2D summit; uniform bool visorMoon;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 eye=normalize(vViewPosition);
    vec3 reflected=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
    vec3 sky=texture2D(summit,vec2(.53-.39*reflected.x,.54+.44*reflected.y)).rgb;
    float edge=pow(1.-abs(dot(normal,eye)),2.);
    vec3 reflectedAir=sky*vec3(1.29,.81,.51);
    vec3 pointVisor=cameraPosition-vViewPosition*mat3(viewMatrix);
    float blue=smoothstep(930.,1320.,-pointVisor.z)*(1.-smoothstep(2020.,2150.,-pointVisor.z));
    float aperture=smoothstep(.05,.63,abs(reflected.x));
    vec3 iceBlue=mix(vec3(.013,.104,.165),vec3(.49,.81,.95),sky.g);
    reflectedAir=mix(reflectedAir,iceBlue,blue*aperture*.72);
    outgoingLight=vec3(.028,.012,.004)+reflectedAir+.24*outgoingLight+edge*vec3(.48,.18,.023);
    if(visorMoon){
     vec3 moonglow=vec3(.36,.65,1.)*pow(max(0.,dot(reflected,normalize(vec3(-.51,.42,-.58)))),188.);
     outgoingLight=vec3(.011,.026,.045)+vec3(.38,.62,1.)*(.48*sky.g+.095*edge)+.11*outgoingLight+moonglow;
    }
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
  foot.scale.set(.99,.915,.965)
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
   pov.push(arm(pivot,j>0,sunField))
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
 if(cam)lightSuit(root,sunField)
 const grips=[V(),V()]
 return (f,mode,deploy=0,gaze=null,brake=0)=>{
  const a=launchPose(f),fold=a?1-a.open:0
  root.visible=mode!=='pov';helmet.visible=mode!=='eyes'
  root.position.set(f.x,f.y,-f.s)
  root.rotation.set(a?.pitch??(f.pitch+incidence(f.tuck)),-f.yaw,-f.roll,'YXZ')
  const turnLoad=(1-fold)*(1-deploy),loadBias=turnLoad*Math.abs(f.roll)
  if(cam)garment.value.set(f.t,T.MathUtils.smoothstep(f.speed,29,67)*turnLoad,f.tuck,f.roll)
  helmet.position.y=.129-.184*fold-.022*turnLoad*f.tuck+.008*loadBias
  helmet.rotation.set(.14-.046*f.tuck-fold*(1.72-.47*(a?.crouch||0)),-f.roll*.39-.27*f.yaw+.083*(a?.breath||0),f.roll*.41)
  body.position.y=(a?.breath||0)*.006-.007*deploy
  pack.position.y=-.014-.008*loadBias+.013*deploy
  pack.rotation.z=-.029*f.roll*turnLoad
  pack.rotation.x=.052-.034*f.tuck*turnLoad+.018*deploy
  for(let k=0;k<2;k++)stance[k](f,a,deploy,brake)
  adjustTail(a,f,deploy)
  for(let k=0;k<2;k++){
   const j=k*2-1
   const spread=armSweep(f.tuck)*(1-deploy)-.86*deploy
   const sweep=spread+fold*(1.39-.31*(a?.push||0)+.045*j-spread)
   const load=(1-fold)*(1-deploy)
   const pressure=load*T.MathUtils.smoothstep(f.reset&&f.hit?f.hit.speed:f.speed,33,67)
   const trim=pressure*(j*.135*f.roll+.028*sin(4*f.t+1.4*j)+.017*sin(11*f.t-.7*j))
   const flex=load*(.019*sin(f.t*9+j*.4)+.032*sin(f.t*3.9+j)+j*.088*f.roll)
   // The high shoulder reaches out and rolls forward as the suit fills.
   // Blend it out on tuck and before the risers take the load. These
   // offsets depend only on pose, including when scrubbing a replay.
   const shoulder=arms[k].joint.position
   const high=T.MathUtils.smoothstep(-j*f.roll,.05,.85)
   const low=T.MathUtils.smoothstep(j*f.roll,0,.61)
   const spreadLoad=(1-fold)*(1-f.tuck)*(1-low)*(1-T.MathUtils.smoothstep(deploy,0,.25))
   shoulder.set(.054-.009*high,.011-.064*high,-.012+.046*high).multiplyScalar(spreadLoad)
   arms[k].joint.rotation.y=-sweep
   const pull=T.MathUtils.clamp(brake+j*f.roll*1.42,0,1)
   arms[k].solve(deploy,pull,grips[k])
   if(deploy<=.25){
    const open=load*(1-f.tuck)*(.55+.45*pressure)*T.MathUtils.smoothstep(.25-deploy,0,.18)
    const bank=T.MathUtils.clamp(j*f.roll,-1,1)
    arms[k].hand.rotation.set(flex+trim+.13*bank*open,-.1*open*bank,
      open*(.235-.29*bank+.042*sin(3.36*f.t+j)))
   }
   else{
    // Torso compression also translates the wrists inside the harness.
    grips[k].x=j*(.145+grips[k].x)
    grips[k].y+=body.position.y
    grips[k].z-=.445
    grips[k].applyQuaternion(root.quaternion)
   }
   const tension=Math.max(fold,f.tuck,deploy,.18*pressure+.25*loadBias)
   arms[k].hand.grip(f.t,tension,f.roll,j)
   wings[k](f.tuck,f.t,deploy,fold,sweep,pressure,shoulder)
   if(!cam)continue
   if(root.visible&&deploy<.08&&mode!=='display'){
    hand.set(.806,0,.096).applyQuaternion(arms[k].joint.quaternion).add(shoulder)
    hand.x=j*(.145+hand.x);hand.z-=.445
    trails[k](f,hand)
   }else trails[k]({...f,speed:0},hand)
   const armView=pov[k].joint;armView.visible=mode==='pov'
   if(armView.visible){
    pov[k].hand.grip(f.t,tension,f.roll,j)
    const a=armView
    const half=Math.tan(cam.fov*Math.PI/360)
    const bend=flex+.017*cos(f.t*6.3+j*1.1)
    const side=j*f.roll,wide=T.MathUtils.smoothstep(cam.aspect,.72,1.65)
    const turn=T.MathUtils.clamp(side,-.85,.85)
    // Keep the pilot's shoulders independent of the head. Limit the
    // apparent displacement on narrow screens to keep the route readable.
    const anchor=a.parent
    const room=.54+.46*wide
    anchor.position.set(-.069*room*(gaze?.x||0),-.052*(gaze?.y||0),.029*(gaze?.depth||0))
    anchor.rotation.set(-.105*(gaze?.pitch||0),.133*room*(gaze?.yaw||0),0,'YXZ')
    const flow=load*(.051*sin(f.t*1.53+.7*j)+.064*cos(f.t*.85-j))
    const feather=(1-Math.abs(turn))*load*j*cos(1.19*f.t+.37)
    const twist=.505+.046*j+.115*turn+.93*flow+.125*feather+.12*f.tuck
    a.position.set(-half*cam.aspect*.435-.371+.014*wide-.029*turn+.023*feather,
     -.406+j*.012+side*.072-.245*fold+.16*bend-.19*(1-wide)+.21*flow-.037*feather,-.109+.016*feather)
    pov[k].hand.rotation.set(T.MathUtils.clamp(.328+.73*flex+.56*trim+.38*flow,-.45,.45),
     T.MathUtils.clamp(-.103+.038*turn+.19*trim+.22*flow,-.18,.18),
     T.MathUtils.clamp(-.061+.52*bend+.23*trim-.77*flow-.039*j,-.18,.16))
    const brace=f.reset?T.MathUtils.smoothstep(f.t-f.hit.t,0,.18):0
    a.position.y+=.16*trim+.17*brace
    a.position.x+=.18*brace
    a.position.z-=.09*brace
    a.position.z-=.09*trim
    a.rotation.order='YXZ';a.rotation.y=1.229+f.tuck*.23-.43*fold
    a.rotation.x=-.045+bend*.18+.54*brace
    a.rotation.z=.23+.066*j*f.roll
    a.rotateX(twist)
    pov[k].hand.tension(f.t,pressure,side,j)
   }
  }
  return deploy>.25?grips:null
 }
}

// Both skins meet at v=1. The UVs wrap from the nose to the trailing edge
// and back underneath. Vertical ribs occupy a separate strip from 3 to 4.
function sailcloth(){
 const silk=gold.clone()
 silk.side=T.DoubleSide
 silk.defines={USE_UV:''}
 silk.roughness=.87
 silk.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`
   #include <common>
   float threadHash(vec2 p){
    vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
   }
   float fibre(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(threadHash(i),threadHash(i+vec2(1,0)),f.x),
               mix(threadHash(i+vec2(0,1)),threadHash(i+1.),f.x),f.y)-.5;
   }
   float tapeEdge(float d){
    float w=max(.0001,.58*fwidth(d));
    return 1.-smoothstep(-w,w,d);
   }
  `).replace('#include <color_fragment>',`
   #include <color_fragment>
   float panel=vUv.x,wing=(panel-8.)*.125;
   float wall=step(2.5,vUv.y);
   float chord=1.-abs(vUv.y-3.*wall-1.);
   float top=1.-step(1.,vUv.y);
   float dist=abs(fract(panel+.5)-.5);
   float loaded=.5-.5*cos(3.14159*panel);
   float edge=1.-chord;
   float tip=wing*wing;
   // Dyed bands, a bias-cut trailing reinforcement and its narrow binding.
   float stripe=tapeEdge(abs(panel-2.5)-1.5)*(1.-tapeEdge(abs(panel-2.5)-.5));
   float cut=edge-.023-.31*tip*tip;
   float binding=tapeEdge(cut);
   float accent=tapeEdge(abs(cut-.033)-(.006+.035*tip))*smoothstep(.045,.59,tip);
   float dark=max(max(stripe,binding),wall);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.019,.033,.061),dark);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.88,.71),accent);
  `).replace('#include <opaque_fragment>',`
   // Wrinkles converge on the load tapes. Keep their scale in fabric
   // coordinates, and retire the finest creases as they become subpixel.
   vec2 p=vec2(panel,chord*4.6);
   float irregular=fibre(p*vec2(2.4,1.8));
   float tuck=1.-smoothstep(.0,.35,dist);
   float bias=panel+.026*irregular+.22*edge*sin(3.14159*panel)+.023*sin(p.y*6.+panel*11.);
   float fold=sin(bias*36.+1.6*sin(16.*panel+p.y));
   float crinkle=fibre(vec2(31.*bias,p.y*4.));
   float crease=fold*(1.-smoothstep(.055,.14,fwidth(bias)));
   float grain=crinkle*(1.-smoothstep(.025,.079,fwidth(bias)));
   float wrinkle=(.105*crease+.46*grain)*(.15+tuck+.73*chord*chord)+.11*irregular;
   float rib=tapeEdge(dist-.012-.009*loaded);
   float joint=tapeEdge(abs(chord-.795)-.004);
   float hem=tapeEdge(edge-.009);
   float thread=tapeEdge(abs(dist-.039)-.005)*(1.-smoothstep(.017,.05,fwidth(panel)));
   float bindingThread=tapeEdge(abs(cut+.011)-.0025)*(1.-smoothstep(.01,.035,fwidth(cut)));
   float seam=(1.-.55*rib)*(1.-.22*joint)*(1.-.56*hem)*(1.+.42*thread);
   float tension=1.-tuck*(.15+.13*loaded)-.11*smoothstep(.84,1.,chord);
   // A single layer transmits the warm sky. The doubled seams and
   // graphite reinforcements block most of the transmitted light.
   float through=top*(1.-.92*dark)*(1.-.8*accent)*(1.-.82*tuck);
   float backlight=(1.-.49*wing)*(.26+1.1*(1.-smoothstep(.27,.89,chord)));
   vec3 lit=outgoingLight*mix(vec3(.69,.50,.46),vec3(.92,.91,.97),dark);
   lit+=diffuseColor.rgb*vec3(1.,1.15,.62)*through*backlight;
   lit+=vec3(.19,.13,.08)*bindingThread;
   outgoingLight=lit*max(.23,1.+wrinkle)*tension*seam*(1.-.36*wall);
   #include <opaque_fragment>
  `)
 }
 return silk
}

// Bridle lines share the canopy's inflation transform and follow the harness.
export function equipment(scene){
 const canopy=group(scene),silk=sailcloth(),span=8.5
 // Alternating load-bearing ribs and floating ribs give the pressurised
 // wing its scalloped edge. The two skins meet at the same trailing hem.
 function profile(panel,v,layer){
  const w=panel/8-1,x=w*span*.5,tip=w**4
  const chord=2.57-.035*x*x,z=(v-.5)*chord
  const loaded=.5-.5*cos(PI*panel),puff=Math.abs(sin(PI*panel))
  const height=2*Math.sqrt(v*(1-v))*(1.45-1.02*v)*(1-.18*tip)
  const arch=5.67-.84*w*w-.74*tip
  const camber=.215*sin(PI*v)-.20*v-.06*tip*v
  const scallop=.036*puff-.054*loaded
  const tuck=.014*puff*sin(5*panel+v*22)*v*v
  const y=arch+camber+scallop*(.34+.66*v*v)+tuck
  return V(x,y+layer*height*(.203+.077*puff),z)
 }
 // The outboard line pulls on a stabiliser below each tip. Its upper
 // edge uses exactly the same samples as the bottom skin.
 function stabiliser(panel,v,depth){
  const point=profile(panel,v,-1)
  const flap=depth*(1-Math.abs(2*v-1))**.72
  point.x-=(panel/8-1)*.24*flap
  point.y-=.39*flap
  return point
 }
 const station=row=>.5-.5*cos(PI*row/16)
 for(let i=0;i<16;i++){
  const geo=new T.PlaneGeometry(1,1,8,32),p=geo.attributes.position
  for(let k=0;k<p.count;k++){
   const u=p.getX(k)+.5,a=(.5-p.getY(k))*2*PI
   const v=.5-.5*cos(a),layer=a<=PI?1:-1
   const point=profile(i+u,v,layer)
   geo.attributes.uv.setXY(k,i+u,layer>0?v:2-v)
   p.setXYZ(k,point.x,point.y,point.z)
  }
  geo.computeVertexNormals()
  mesh(canopy,geo,silk)
  for(const u of i===15?[0,1]:[0]){
   const rib=new T.PlaneGeometry(1,1,16,1),pos=rib.attributes.position
   for(let k=0;k<pos.count;k++){
    const v=.5-.5*cos(PI*(pos.getX(k)+.5))
    const point=profile(i+u,v,2*pos.getY(k))
    rib.attributes.uv.setXY(k,i+u,3+v)
    pos.setXYZ(k,point.x,point.y,point.z)
   }
   rib.computeVertexNormals();mesh(canopy,rib,silk)
  }
 }
 for(const panel of [0,16]){
  const fin=new T.PlaneGeometry(1,1,16,2),p=fin.attributes.position
  for(let k=0;k<p.count;k++){
   const v=station(k%17),point=stabiliser(panel,v,.5-p.getY(k))
   p.setXYZ(k,point.x,point.y,point.z)
   fin.attributes.uv.setXY(k,panel,3+v)
  }
  fin.computeVertexNormals();mesh(canopy,fin,silk)
 }
 // All skins and ribs are indexed planes. Keep shared vertices so the
 // cloth solver updates each point once instead of once per triangle.
 batch(canopy,true)
 canopy.name='RS-Vela'
 const cloth=canopyFabric(canopy,span)
 // Build the line tree once. Each junction is shared by the parent and
 // its branches so the cascade stays connected as the wing flexes.
 const lines=[],pins=[],junctions=[],harness=new T.Euler()
 function pin(rest){
  const point=V()
  pins.push({point,rest})
  return point
 }
 function cascade(from,ends,fraction){
  const point=V()
  junctions.push({from,ends,fraction,point})
  return point
 }
 function line(a,b,kind){lines.push({a,b,kind})}
 const sides=[-1,1].map(side=>{
  const shoulder=V(),hand=V()
  for(const row of [5,10]){
   const ends=[1,3,5,7].map(n=>pin(profile(8+side*n,station(row),-1)))
   if(row===10)ends.push(pin(stabiliser(8+side*8,.5,1)))
   const riser=cascade(shoulder,ends,.125)
   line(shoulder,riser,0)
   for(const branch of [ends.slice(0,2),ends.slice(2)]){
    const split=cascade(riser,branch,.48)
    line(riser,split,1)
    for(const tab of branch)line(split,tab,2)
   }
  }
  const brakes=[3,5,7].map(n=>pin(profile(8+side*n,1,-1)))
  const guide=cascade(hand,brakes,.56)
  return {side,shoulder,hand,guide,brakes}
 })
 const mainCount=lines.length
 // Hide both parts of the brake cascade until the pilot grips the toggles.
 for(const {guide,brakes} of sides)for(const tab of brakes)line(guide,tab,3)
 for(const {hand,guide} of sides)line(hand,guide,3)
 // Screen coverage of a narrow cord, with a smooth edge even below one pixel.
 const webbing=new T.InstancedBufferGeometry()
 const data=new T.InstancedInterleavedBuffer(new Float32Array(lines.length*6),6)
 webbing.setAttribute('position',new T.Float32BufferAttribute([0,-1,0,0,1,0,1,-1,0,1,1,0],3))
 webbing.setIndex([0,1,2,2,1,3])
 webbing.setAttribute('kind',new T.InstancedBufferAttribute(Float32Array.from(lines,l=>l.kind),1))
 webbing.setAttribute('fromPoint',new T.InterleavedBufferAttribute(data,3,0))
 webbing.setAttribute('toPoint',new T.InterleavedBufferAttribute(data,3,3))
 webbing.instanceCount=lines.length
 const viewport=new T.Vector4()
 const cords=new T.Mesh(webbing,new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,uniforms:{viewport:{value:viewport}},
  vertexShader:`
   attribute vec3 fromPoint,toPoint;
   attribute float kind;
   uniform vec4 viewport;
   varying float axis,shade,strap;
   varying vec3 dye;
   void main(){
    vec4 a=projectionMatrix*modelViewMatrix*vec4(fromPoint,1.);
    vec4 b=projectionMatrix*modelViewMatrix*vec4(toPoint,1.);
    vec2 d=(a.xy/max(a.w,.001)-b.xy/max(b.w,.001))*viewport.zw;
    vec2 across=vec2(-d.y,d.x)/max(.001,length(d));
    vec4 p=mix(a,b,position.x);
    float scale=clamp(viewport.w*projectionMatrix[1][1]/(100.*max(.1,p.w)),.4,1.65);
    strap=1.-step(.5,kind);
    float radius=mix(1.1+.19*scale,.8+.93*scale,strap);
    p.xy+=across*(2.*radius*position.y*p.w)/viewport.zw;
    axis=position.y;
    float glint=clamp(.72+.29*across.y+.12*position.x,.2,1.);
    dye=mix(vec3(.24,.183,.13),vec3(.96,.82,.62),glint);
    if(kind>2.5)dye=vec3(.95,.57,.18);
    if(kind<.5)dye=vec3(.019,.022,.033);
    shade=strap>.5?.98:clamp((kind<1.5?.55:.42)*scale,.23,.66);
    gl_Position=p;
   }`,
  fragmentShader:`varying float axis,shade,strap;
   varying vec3 dye;
   void main(){
    float alpha=mix(exp(-4.6*axis*axis),1.-smoothstep(.45,1.,abs(axis)),strap);
    vec3 colour=dye+strap*smoothstep(.25,.73,axis)*vec3(.33,.21,.083);
    gl_FragColor=vec4(colour,shade*alpha);
    #include <colorspace_fragment>
   }`
 }))
 cords.onBeforeRender=renderer=>renderer.getCurrentViewport(viewport)
 const points=new T.BufferAttribute(data.array,3)
 cords.frustumCulled=false
 cords.name='RS-Suspentes'
 scene.add(cords)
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
 return (f,a,pov,q,brake=0,grips=null)=>{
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
   cloth.update(f.t,q,brake,f.roll*1.42)
   // The bag lifts out of the pack before the span opens. Anchor both
   // risers to the shoulders, independently of the inflating cell geometry.
   const lift=.066+.934*Math.pow(q,.63)
   const spread=q*(.55+.45*T.MathUtils.smoothstep(q,.12,.74))
   const trail=.59*sin(PI*q)-.12*(1-q)
   canopy.position.set(f.x,f.y,-f.s+trail)
   canopy.scale.set(.02+.98*spread,lift,.044+.956*q)
   canopy.rotation.set(.15*(1-q)+.157*brake,-f.yaw*q,-f.roll*.8,'YXZ')
   cords.position.set(f.x,f.y,-f.s)
   harness.set(f.pitch+incidence(f.tuck),-f.yaw,-f.roll,'YXZ')
   for(const {point,rest} of pins){
    cloth.pin(point.copy(rest)).multiply(canopy.scale).applyQuaternion(canopy.quaternion)
    point.z+=trail
   }
   for(let i=0;i<sides.length;i++){
    const {side,shoulder,hand}=sides[i]
    shoulder.set(.18*side,.141-.007*q,-.41).applyEuler(harness)
    hand.copy(grips?.[i]||shoulder)
   }
   for(const {from,ends,fraction,point} of junctions){
    point.set(0,0,0)
    for(const end of ends)point.add(end)
    point.multiplyScalar(1/ends.length).lerp(from,1-fraction)
   }
   webbing.instanceCount=grips?lines.length:mainCount
   for(let i=0;i<webbing.instanceCount;i++){
    const {a,b}=lines[i]
    points.setXYZ(2*i,a.x,a.y,a.z)
    points.setXYZ(2*i+1,b.x,b.y,b.z)
   }
   data.needsUpdate=true
  }
 }
}
