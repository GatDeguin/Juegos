import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {clamp,mix} from './mountain.js'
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
export function rider(scene,env,fabric){
 const root=group(scene),base=group(root),deck=group(base),body=group(root),head=group(body)
 const jacket=standard(0xc5200a,.64),pants=standard(0x283045),dark=standard(0x242932,.6),rubber=standard(0x090c12),cream=standard(0xfff1d9),steel=standard(0x899498,.32,.7),shell=standard(0x212733,.32,.26)
 const visor=standard(0x2587a6,.12,.48)
 visor.envMap=env;visor.envMapIntensity=1.95
 for(const mat of [jacket,pants,dark,rubber]){
  mat.map=fabric;mat.bumpMap=fabric;mat.bumpScale=.021
 }
 jacket.onBeforeCompile=p=>{
  p.fragmentShader=p.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 st=gl_FragCoord.xy;
   float grain=fract(52.982*fract(dot(st,vec2(.06711,.00583))));
   diffuseColor.rgb*=1.86+grain*.27;`)
 }
 const boardMat=standard(0xfbf0d9,.36),stripe=standard(0xe93113,.42)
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
 layer(steel,1.016,0);layer(dark,1.009,.006);layer(boardMat,1,.014)
 const mounts=group(deck);mounts.visible=false
 for(let sign of [-1,1]){
  const b=group(mounts)
  b.position.set(0,.03,sign*.284);b.rotation.y=1.55+sign*.26
  box(b,dark,0,.012,0,.163,.03,.25)
  box(b,shell,0,.125,-.115,.152,.235,.03,.012).rotation.x=-.15
  box(b,rubber,0,.131,-.089,.091,.117,.043)
  for(const j of [-1,1]){
   box(b,steel,j*.078,.044,0,.014,.061,.182)
   cord(b,dark,[[-.085,.04,.052*j],[-.057,.119,.069*j],[.052,.12,.069*j],[.084,.047,.05*j]],.019)
   box(b,steel,.077,.075,.064*j,.025,.038,.044)
  }
  batch(b)
  const m=box(deck,stripe,0,.026,sign*.536,.277,.004,.064,.001);m.rotation.y=-.23
 }
 sew(body,jacket,[[-.128,.135,.16],[-.105,.269,.194],[-.044,.268,.19],[.01,.247,.182],[.056,.236,.172],[.079,.219,.146],[.16,.226,.16],[.19,.211,.156],[.25,.228,.16],[.32,.242,.181],[.41,.249,.17],[.49,.23,.142],[.55,.125,.12],[.56,.04]],.098)
 ball(body,pants,0,-.017,0,.183,.142,.131)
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
 cord(body,dark,[[0,-.04,-.181],[0,.17,-.169],[0,.37,-.192],[0,.56,-.134]],.006)
 for(const a of [-1,1])cord(body,dark,[[.132*a,.04,-.135],[.15*a,.154,-.126],[.18*a,.193,-.112]],.004)
 sew(body,jacket,[[.45,.169,.16],[.5,.174,.167],[.582,.161,.151],[.59,.13,.126]],.04)
 head.position.set(0,.664,-.026)
 ball(head,rubber,0,-.015,-.023,.119,.145,.132)
 sew(head,shell,[[-.043,.136,.161],[.002,.152,.169],[.068,.145,.158],[.124,.113,.13],[.158,.063,.074],[.168,.002]],.003)
 sew(head,dark,[[-.015,.153,.17],[.03,.154,.174]],0)
 for(const k of [-1,1]){
  ball(head,dark,k*.118,-.046,0,.033,.077,.068)
  for(let i=0;i<3;i++)ball(head,rubber,k*(.044+i*.019),.145-i*.012,.022,.006,.006,.051)
 }
 box(head,rubber,0,-.014,-.146,.269,.135,.109,.047)
 ball(head,visor,0,-.01,-.128,.13,.065,.101)
 box(head,steel,0,.001,.171,.067,.017,.005)
 batch(head);batch(body)
 const arms=[],legs=[]
 for(const k of [-1,1]){
   const boot=group(base),upper=group(root),lower=group(root),arm=group(root),fore=group(root),hand=group(root)
   box(boot,rubber,0,.053,.026,.143,.055,.324,.025)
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
   limb(arm,jacket,.099,.98);limb(fore,jacket,.087,1)
   for(const t of [.36,.55])sew(arm,cream,[[t,.098],[t+.083,.098]],.023,22)
   sew(fore,dark,[[.8,.084],[.87,.093],[1.03,.08],[1.08,.055]],.02)
   ball(hand,dark,0,.043,0,.061,.111,.048)
   for(let j=0;j<4;j++)ball(hand,rubber,(j-1.5)*.027,.136,.009,.016,.058-.006*Math.abs(j-1),.022)
   ball(hand,rubber,-k*.049,.055,.029,.021,.05,.023)
   box(hand,shell,0,.059,-.032,.087,.051,.013,.004)
   ball(upper,pants,0,.981,0,.113,.196,.115);ball(arm,jacket,0,.98,0,.084,.208,.084)
   ball(arm,jacket,0,.03,0,.095,.232,.09)
   for(const g of [boot,arm,fore,hand,upper,lower])batch(g)
   arms.push({k,arm,fore,hand});legs.push({k,boot,upper,lower})
 }
 function pose(s,side,shop=false,angle=0){
  const q=clamp(.32+s.tuck*.51+s.land*.33+s.grip*.47+Math.abs(s.lean)*.27),lean=s.lean
  const swing=Math.sin(s.t*6)*.017
  const bend=shop?0:q
  mounts.visible=shop
  base.rotation.set(.25*s.grip,s.rail?-1.43*side:s.brake*.99*side,-lean*.33+.28*s.grip*side)
  base.position.y=Math.abs(lean)*.037+.014
  base.updateMatrix()
  for(const [g,pos] of boards){
   const a=g.attributes.position
   for(let i=0;i<a.count;i++){
    const z=pos[i*3+2];a.setY(i,pos[i*3+1]+(.007-.015*s.land+.007*lean)*(1-Math.min(1,z*z*9)))
   }
   a.needsUpdate=true
  }
  body.position.set(shop?0:lean*.212-side*bend*.144,1.01-.447*bend+Math.sin(s.t*3)*.008,shop?0:.075*bend)
  body.rotation.order='YXZ'
  body.rotation.set(-.046-.82*bend,shop?Math.PI+angle:-side*(.63+s.brake*.35+(s.rail?.61:0))+s.ang*.75+swing,-lean*.43)
  head.rotation.set(.53*bend,-body.rotation.y*(shop?.035:.79),lean*.1)
  body.updateMatrix()
  for(const {k,boot,upper,lower} of legs){
   boot.position.set(shop?k*.125:0,0,shop?0:k*side*.284);boot.rotation.y=shop?k*.16:side*1.55+k*side*.26
   boot.visible=true
   const hip=V(k*(shop?-.111:.111),-.008,0).applyMatrix4(body.matrix)
   const ankle=V().copy(boot.position).add(V(0,.153,0)).applyMatrix4(base.matrix)
   const knee=legJoint(hip,ankle,shop?V(.2*k,0,1):V(side,.05,k*side*.52).applyQuaternion(base.quaternion),.438)
   orient(upper,hip,knee);orient(lower,knee,ankle)
  }
  for(const {k,arm,fore,hand} of arms){
   const shoulder=V(k*(shop?-.208:.208),.438,0).applyMatrix4(body.matrix)
   const target=V(k*(shop?.307:.74),shop?.88:1.035-q*.63-k*lean*.61+swing,k*side*(shop?0:.31)-(shop?-.12:.14))
   if(k*side>0&&s.grip>.01)target.lerp(V(side*.13,.036,0).applyMatrix4(base.matrix),s.grip)
   if(s.d>=s.finish)target.set(k*.6,2,.1)
   const end=target.sub(shoulder).clampLength(.17,.652).add(shoulder)
   const elbow=legJoint(shoulder,end,V(k*.19,-.76,.54),.325)
   orient(arm,shoulder,elbow);orient(fore,elbow,end)
   hand.position.copy(end);hand.quaternion.copy(fore.quaternion);hand.rotateX(.22)
  }
 }
 function dress(o){
  jacket.color.set(o.coat);boardMat.color.set(o.board);stripe.color.set(o.board==='#df371b'?0xfcf7dc:0xce230f)
 }
 return {root,body,deck,dress,pose,arms}
}
