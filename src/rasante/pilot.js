import * as T from 'three'
import {wake} from './wake.js'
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
  const dim=.90-.48*Math.pow(Math.abs(cos(u*PI*8)),9)-.34*(1-u)**6+.09*v
  const band=j<0&&((k>.548&&k<.644)||(k>.726&&k<.815))
  cols.push(...(band?[.006,.009,.03]:[dim,dim,dim]))
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(cols,3))
 const m=mesh(root,geo,material);m.frustumCulled=false
 return (tuck,time)=>{
  for(let r=0,i=0;r<=ny;r++)for(let c=0;c<=nx;c++,i++){
   const u=c/nx,v=r/ny
   const lead=-.429+.208*u+.395*u*tuck,end=.77-.969*Math.sqrt(u)+.41*u*tuck
   const puff=(.046+.032*sin(u*8*PI)**2)*sin(v*PI)**.5
   const ripple=.008*sin(time*20+u*32)*v**5
   pos.setXYZ(i,j*(.143+.711*u-.373*tuck*u+v*.124*(1-u)-.09*v*sin(PI*u)),
    .006+puff*(1-.68*tuck)+ripple,lead+(end-lead)*v)
  }
  pos.needsUpdate=true;geo.computeVertexNormals()
 }
}
export function makePilot(scene,cam,env){
 const root=group(scene),body=group(root),helmet=group(body,0,.169,-.736)
 panels(body,gold,[[-.66,0,0,.09,.08],[-.53,0,.014,.213,.129],[-.4,0,.014,.254,.151],[-.21,0,0,.22,.138],[0,0,0,.165,.126],[.14,0,0,.185,.139],[.23,0,0,.12,.081]])
 box(body,boot,0,.148,-.19,.347,.167,.658,.081)
 box(body,trim,0,.229,-.214,.302,.046,.471,.019)
 box(body,boot,0,.244,-.175,.28,.026,.266,.01)
 box(body,carbon,0,.248,-.386,.283,.022,.076)
 // Reflective harness piping, stitched seams and side buckles.
 for(const side of [-1,1]){
  box(body,trim,.118*side,.246,-.185,.024,.021,.375,.005)
  box(body,yellow,.119*side,.259,-.185,.008,.004,.27,.002)
  box(body,carbon,.102*side,.252,-.02,.061,.019,.064,.005)
  box(body,trim,.102*side,.263,-.019,.035,.009,.031,.003)
  box(body,yellow,.03*side,.264,-.18,.014,.006,.104,.002).rotation.y=-side*.52
 }
 for(let i=0;i<4;i++)box(body,i===1?yellow:white,0,.261,-.39+i*.015,.086-i*.018,.004,.006,.002)
 oval(helmet,carbon,0,0,0,.159,.166,.179)
 const visor=paint(0xffa03a,.128,.42)
 visor.envMap=env;visor.envMapIntensity=1.5
 oval(helmet,visor,0,.012,-.096,.15,.119,.115)
 oval(helmet,yellow,0,.004,.001,.022,.166,.18)
 box(helmet,carbon,0,-.074,-.152,.212,.059,.076,.027)
 const wings=[],arms=[],pov=[],trails=[],hand=V()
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
  for(let i=0;i<6;i++)for(const side of [-1,1])
   box(foot,boot,.033*side,.051-i*.039,.13,.055,.027,.014,.004).rotation.z=.26*side
  box(foot,yellow,0,-.043,.133,.012,.04,.007,.003)
  for(const x of [-.046,.046])box(foot,carbon,x,-.044,.14,.014,.182,.014,.004)
  batch(foot);batch(leg)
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
 batch(body);batch(helmet)
 return (f,mode)=>{
  root.visible=mode!=='pov'&&mode!=='boots'
  root.position.set(f.x,f.y,-f.s)
  root.rotation.set(f.pitch+.036,-f.yaw,-f.roll,'YXZ')
  helmet.rotation.set(.14,-f.roll*.24,f.roll*.41)
  for(let k=0;k<2;k++){
   const j=k*2-1
   arms[k].rotation.y=-.248-.78*f.tuck
   wings[k](f.tuck,f.t)
   if(!cam)continue
   if(root.visible){
    hand.set(.806,0,.096).applyQuaternion(arms[k].quaternion)
    hand.x=j*(.145+hand.x);hand.z-=.445
    trails[k](f,hand)
   }
   const a=pov[k];a.visible=mode==='pov'
   if(a.visible){
    const half=Math.tan(cam.fov*Math.PI/360)
    a.position.set(-half*cam.aspect*.49-.44,-.395+j*f.roll*.27,-.165)
    a.rotation.order='YXZ';a.rotation.y=1.24+f.tuck*.19
    a.rotation.z=.23+.1*j*f.roll
   }
  }
 }
}

// Bridle lines share the canopy's inflation transform and follow the harness.
export function equipment(scene,rock){
 const canopy=group(scene),silk=gold.clone()
 silk.side=T.DoubleSide
 const span=8.5
 function cell(index){
  const g=new T.PlaneGeometry(1,1,12,14),p=g.attributes.position
  for(let i=0;i<p.count;i++){
   const u=p.getX(i)+.5,v=p.getY(i)+.5
   const x=((index+u)/16-.5)*span,z=(v-.5)*2.7
   p.setXYZ(i,x,5.62-.068*x*x-.235*z*z+.115*sin(u*PI),z)
  }
  g.computeVertexNormals()
  const m=index===1||index===3?carbon.clone():silk
  m.side=T.DoubleSide
  mesh(canopy,g,m)
  const lip=new T.Mesh(new T.BoxGeometry(.525,.18,.29),m)
  const x=((index+.5)/16-.5)*span
  lip.position.set(x,5.11-.068*x*x,1.27);lip.rotation.z=-.136*x
  canopy.add(lip)
  for(const z of [-1.14,1.12]){
   const start=V(Math.sign(x)*.19,.31,0),end=V(x,5.31-.068*x*x,z)
   const line=new T.Line(new T.BufferGeometry().setFromPoints([start,end]),new T.LineBasicMaterial({color:0xece1d1,transparent:true,opacity:.7}))
   canopy.add(line)
  }
 }
 for(let i=0;i<16;i++)cell(i)
 const ledge=group(scene)
 const stone=new T.MeshStandardMaterial({map:rock})
 const block=box(ledge,stone,0,-1.45,2.45,10,2.74,5.2,.2)
 block.rotation.y=.07
 const boots=group(scene)
 for(const j of [-1,1]){
  const limb=group(boots,.235*j,0,.11)
  limb.rotation.y=-j*.17
  box(limb,boot,0,.04,0,.171,.16,.35,.045)
  box(limb,trim,0,.007,0,.185,.068,.364)
  for(let k=0;k<4;k++)box(limb,carbon,0,.123,-.125+.025*k,.133,.01,.012)
  panels(limb,boot,[[.014,0,.143,.075,.085],[.075,0,.269,.101,.076],[.119,0,.31,.108,.079]])
  panels(limb,gold,[[.092,0,.29,.104,.094],[.174,0,.46,.12,.11],[.245,0,.79,.135,.15],[.33,0,1.06,.142,.163]])
  panels(limb,carbon,[[.177,0,.45,.128,.12],[.202,0,.54,.135,.135]])
  panels(limb,carbon,[[.196,0,.569,.138,.126],[.216,0,.615,.136,.133]])
  box(limb,trim,0,.664,.175,.171,.255,.084,.038).rotation.x=.23
  box(limb,yellow,0,.135,-.069,.053,.009,.015,0)
 }
 return (f,launch,pov,q)=>{
  ledge.visible=launch&&pov;boots.visible=launch&&pov
  canopy.visible=q>0
  if(q>0){
   canopy.position.set(f.x,f.y,-f.s)
   canopy.scale.set(.11+.89*q,.15+.85*q,.36+.64*q)
   canopy.rotation.x=.35*(1-q);canopy.rotation.z=.06*sin(f.t*2)
  }
 }
}
