import {boardMotion} from './break.mjs'
import {suit} from './suit.js'
import * as T from 'three'
import {floor,contact,clamp,wallAt,shape} from './surf.mjs'
const V=(...v)=>new T.Vector3(...v)
const tau=Math.PI*2
const down=V(0,1,0)
const mix=(a,b,k)=>a.clone().lerp(b,k)
function mat(color,shine=35){
 const material=new T.MeshPhongMaterial({color,specular:0x252f32,shininess:shine})
 material.onBeforeCompile=program=>{
   program.vertexShader='varying vec3 localSurface;\n'+program.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalSurface=position;')
   program.fragmentShader='varying vec3 localSurface;\n'+program.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 n=normalize(normal);
     float rim=pow(1.-max(0.,dot(n,normalize(vViewPosition))),3.);
     float sun=smoothstep(-.4,.65,dot(n,normalize(vec3(-.7,.3,-.25))));
     outgoingLight+=rim*mix(vec3(.022,.126,.135),vec3(1.,.43,.16),sun)*.55;
     vec3 grain=fract(localSurface*vec3(189.27,134.21,231.13));
     float dew=fract(dot(grain,grain.yzx)*36.5);
     outgoingLight*=.93+.11*dew;
     outgoingLight+=smoothstep(.979,1.,dew)*(.01+.25*rim);
     #include <opaque_fragment>`)
 }
 return material
}
const skin=mat(0xa35b36,28),rubber=mat(0x0d2430,27),carbon=mat(0x091b24,29)
const hot=mat(0xf94316,27),hair=mat(0x1b1210,18),wax=mat(0xffebc9),boardMat=mat(0xe52a0a,78)
// Clear wet resin with salt spray concentrated towards the rails.
for(const finish of [boardMat,wax]){
 const shade=finish.onBeforeCompile
 finish.customProgramCacheKey=()=>finish===boardMat?'brava-deck':'brava-resin'
 finish.onBeforeCompile=shader=>{
   shade(shader)
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec2 deck=localSurface.xz*vec2(146.,121.);
     vec2 cell=floor(deck);
     vec2 seed=fract(vec2(43.43,51.22)*fract(dot(cell,vec2(.1425,.7193))));
     float radius=length(fract(deck)-.19-.62*seed);
     float bead=1.-smoothstep(.075,.20,radius);
     outgoingLight*=1.-.24*bead;
     ${finish===boardMat?`
     // Soft occlusion under both planted feet, in deck space.
     vec2 front=localSurface.xz-vec2(.003,-.326);
     vec2 rear=localSurface.xz-vec2(.038,.424);
     front=mat2(.718,.696,-.696,.718)*front;
     rear=mat2(.199,.980,-.980,.199)*rear;
     float support=min(length(front/vec2(.091,.191)),length(rear/vec2(.09,.18)));
     outgoingLight*=1.-.66*smoothstep(.0,.039,localSurface.y)*(1.-smoothstep(.4,1.45,support));`:''}

     outgoingLight+=vec3(.59,.76,.81)*bead*smoothstep(.51,.92,seed.x);
     outgoingLight+=vec3(.31,.19,.14)*smoothstep(.55,1.,rim);
     #include <opaque_fragment>
   `)
 }
}
const orb=new T.SphereGeometry(1,18,12)
function add(parent,geo,m){
 const mesh=new T.Mesh(geo,m);parent.add(mesh);return mesh
}
function ball(parent,m,x,y,z,rx,ry,rz){
 const obj=add(parent,orb,m);obj.position.set(x,y,z);obj.scale.set(rx,ry,rz);return obj
}
// A loft through elliptical sections. Local +Y follows the bone.
function bone(parent,m,profile,depth=1){
 const seg=18,geo=new T.BufferGeometry(),a=[],idx=[]
 profile.forEach(([y,r],k)=>{
   for(let i=0;i<seg;i++){
     a.push(Math.cos(i*tau/seg)*r,y,Math.sin(i*tau/seg)*r*depth)
     if(k>0){
       const p=(k-1)*seg+i,q=(k-1)*seg+(i+1)%seg
       idx.push(p,p+seg,q,q,p+seg,q+seg)
     }
   }
 })
 geo.setAttribute('position',new T.Float32BufferAttribute(a,3));geo.setIndex(idx);geo.computeVertexNormals()
 const obj=add(parent,geo,m)
 return (start,end)=>{
   obj.position.copy(start);const d=end.clone().sub(start)
   obj.scale.y=d.length();obj.quaternion.setFromUnitVectors(down,d.normalize())
   return obj
 }
}
function deck(parent){
 const obj=new T.Group();parent.add(obj)
 const seg=32,geo=new T.BufferGeometry(),a=[],idx=[]
 for(let j=0;j<=100;j++){
   const u=j*.01,z=1-2.18*u,r=.292*Math.sin((.13+.87*u)*Math.PI)**.64
   for(let i=0;i<seg;i++){
     const h=Math.sin(i*tau/seg)*.043
     a.push(r*Math.cos(i*tau/seg),h+.148*u**6+.044*(1-u)**4,z)
     if(j){
       const p=(j-1)*seg+i,q=(j-1)*seg+(i+1)%seg
       idx.push(p,p+seg,q,q,p+seg,q+seg)
     }
   }
   // Batch contiguous bands of paint, rather than dispatching a draw per ring.
   if([76,80,83,87,100].includes(j)){
     const prev=[0,76,80,83,87][geo.groups.length]
     geo.addGroup(prev*seg*6,(j-prev)*seg*6,geo.groups.length%2)
   }
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(a,3));geo.setIndex(idx);geo.computeVertexNormals()
 add(obj,geo,[boardMat,wax])
 ball(obj,boardMat,0,.045,1,.145,.039,.013)
 ball(obj,carbon,0,.058,.61,.174,.016,.325)
 for(let i=0;i<11;i++)ball(obj,rubber,0,.073,.4+.044*i,.128,.004,.009)
 const stringer=[]
 for(let i=0;i<=40;i++){
   const u=.47+i*.013
   stringer.push(V(0,.044+.148*u**6,1-2.18*u))
 }
 obj.add(new T.Line(new T.BufferGeometry().setFromPoints(stringer),new T.LineBasicMaterial({color:0x9c311c})))
 for(const sign of [-1,1]){
   const slash=ball(obj,wax,sign*.023,.052,-.389,.008,.003,.058)
   slash.rotation.x=.047;slash.rotation.y=sign*.43
 }
 const fin=new T.Shape()
 fin.moveTo(-.086,0);fin.quadraticCurveTo(-.057,-.113,.098,-.138)
 fin.bezierCurveTo(.046,-.078,.031,-.016,.077,0);fin.lineTo(-.086,0)
 const foil=new T.ExtrudeGeometry(fin,{depth:.006,bevelEnabled:true,bevelThickness:.002,bevelSize:.002,bevelSegments:2})
 for(const x of [-1,0,1]){
   const skeg=add(obj,foil,wax)
   skeg.position.set(.13*x,-.012,.846-.251*Math.abs(x))
   skeg.rotation.set(0,-Math.PI*.5,.14*x)
 }
 return obj
}
function hand(parent,sign){
 const group=new T.Group();parent.add(group)
 ball(group,skin,0,.001,.012,.046,.022,.066)
 ball(group,skin,-.019*sign,-.009,.012,.025,.016,.048)
 const thumb=ball(group,skin,-.046*sign,-.015,-.016,.014,.013,.049)
 thumb.rotation.y=.61*sign;thumb.rotation.x=-.24
 const fingers=[]
 for(let i=0;i<4;i++){
   const knuckle=new T.Group();group.add(knuckle)
   knuckle.position.set((i-1.5)*.021*sign,0,-.033+.006*Math.abs(1-i))
   const l=[.092,.101,.093,.078][i]
   ball(knuckle,skin,0,0,-.022,.011,.011,.034)
   const distal=ball(knuckle,skin,0,-.006,-.042-(l-.042)*.5,.009,.009,(l-.036)*.55)
   distal.rotation.x=-.21
   fingers.push(knuckle)
 }
 return {group,flex(curl,fan){
   for(let i=0;i<4;i++){
     fingers[i].rotation.x=-.055-curl*(.23+.07*i)
     fingers[i].rotation.y=(1.5-i)*(.102+.106*fan)*sign
   }
 }}
}
// Solve a two-segment chain in the plane defined by the pole vector.
function hinge(start,end,pole,a,b){
 const axis=end.clone().sub(start),len=Math.max(.001,axis.length())
 axis.multiplyScalar(1/len)
 const along=clamp((a*a-b*b+len*len)/(2*len),.02,Math.max(.02,len-.02))
 pole.addScaledVector(axis,-pole.dot(axis)).normalize()
 return start.clone().addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(.0007,a*a-along*along)))
}
export function rider(scene){
 const body=new T.Group();scene.add(body)
 const board=deck(scene);board.name='deck'
 const trunk=suit(body,mat)
 const pelvis=ball(body,rubber,0,0,0,.164,.135,.18)
 const neck=bone(body,skin,[[0,.076],[1,.07]])
 const head=new T.Group();body.add(head);head.name='head'
 ball(head,skin,0,0,0,.115,.142,.12)
 ball(head,skin,0,-.038,-.116,.023,.035,.03)
 for(const e of [-1,1])ball(head,skin,.107*e,-.023,0,.019,.041,.024)
 ball(head,hair,0,.058,.024,.128,.131,.128)
 for(let j=0;j<62;j++){
   const a=j*2.399,b=.5+(j%15)*.078
   const r=.029+.013*Math.cos(7*j)**2
   const lock=ball(head,hair,.103*Math.sin(a)*Math.sin(b),.04+.113*Math.cos(b)-.053*Math.max(0,Math.cos(a)),.026+.108*Math.cos(a)*Math.sin(b),r,.043,r*1.33)
   lock.rotation.z=.51*Math.sin(a);lock.rotation.x=.48+.29*Math.cos(j)
 }
 const arms=[],legs=[]
 const lineGeo=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(31*3),3))
 const leash=new T.Line(lineGeo,new T.LineBasicMaterial({color:0x121717}));leash.frustumCulled=false;body.add(leash)
 for(const sign of [-1,1]){
   const arm=new T.Group();scene.add(arm);arm.name=sign>0?'right':'left'
   const fingers=hand(arm,sign);fingers.group.name=sign>0?'touch':'lead'
   arms.push({group:arm,hand:fingers,
    shoulder:ball(arm,hot,0,0,0,.101,.10,.096),
    upper:bone(arm,hot,[[-.05,.088],[.17,.091],[.31,.084],[.55,.073],[.68,.071],[.86,.058],[1,.054]]),
    sleeve:bone(arm,carbon,[[0,.044],[.64,.039],[1,.034],[1.03,.032]]),
    trim:bone(arm,wax,[[0,.045],[1,.044]]),
    elbow:ball(arm,hot,0,0,0,.054,.054,.054),
    lower:bone(arm,hot,[[0,.055],[.11,.06],[.26,.062],[.48,.054],[.75,.041],[.99,.033],[1.014,.029]])})
   const foot=new T.Group();board.add(foot)
   foot.position.set(.013*sign,sign>0?.064:.058,sign*.37+.057)
   foot.rotation.y=sign>0?-1.37:-.77
   ball(foot,skin,0,.018,-.018,.058,.042,.135)
   ball(foot,carbon,0,-.003,-.027,.059,.008,.141)
   ball(foot,skin,0,.039,.043,.043,.065,.067)
   for(let i=0;i<5;i++)ball(foot,skin,(i-2)*.02,.008,-.142+.009*Math.abs(i-1),.012,.014,.03)
   legs.push({foot,
    thigh:bone(body,carbon,[[-.17,.04],[-.08,.11],[.075,.122],[.29,.112],[.47,.106],[.68,.094],[.81,.078],[1,.074]]),
    knee:ball(body,carbon,0,0,0,.076,.077,.077),
    calf:bone(body,rubber,[[0,.074],[.16,.065],[.34,.074],[.56,.066],[.77,.045],[1,.041]]),
    band:bone(body,sign>0?carbon:rubber,[[0,.05],[1,.051]])})
 }
 return (s,pov,portrait)=>{
   const {deck:base,bank,pitch,yaw,spin,flying}=boardMotion(s)
   const {x,reach,lean,shift,compress:low,load,swing,grip}=s
   board.position.set(x,base,0);board.rotation.set(pitch,yaw,bank,'YXZ')
   board.updateMatrixWorld()
   const drive=lean-shift,rhythm=Math.sin(s.d*.63+s.t*1.7)
   const hip=board.localToWorld(V(-.026,.0,.033+.055*low-.086*spin))
   hip.x+=.125*shift-.051*low-.084*swing
   hip.y+=.805-.276*low-.108*load-.096*spin-.071*Math.abs(lean)+rhythm*.015
   hip.x+=.071*grip;hip.y-=.048*grip
   const heading=.48+.55*grip+.29*shift-.55*swing-.70*spin+.095*rhythm
   const tilt=-.57*grip-.40*lean-.18*swing+.15*spin
   const top=hip.clone().add(V(.102+.12*lean+.11*drive-.032*swing,.518-.19*low-.095*spin,-.136-.236*low+.02*swing+.03*drive))
   top.y-=.121*grip;top.z+=.111*grip
   const face=top.clone().add(V(-.022+.041*lean,.166-.044*low,-.094-.067*low))
   trunk(hip,top,1.03-yaw*.86,heading,tilt,low)
   pelvis.position.copy(hip);pelvis.position.y-=.018;pelvis.rotation.y=yaw
   head.position.copy(face);head.rotation.set(-.083-.14*low-.10*load,-.25-.46*s.turn-.29*swing-.08*rhythm,-.15*lean)
   neck(top,face)
   body.visible=!pov
   const hit=contact(s)
   for(let i=0;i<2;i++){
     const sign=i*2-1,leg=legs[i],arm=arms[i]
     leg.foot.visible=!pov
     const ankle=leg.foot.localToWorld(V(0,.064,.035))
     const socket=hip.clone().add(V(.088*Math.cos(1.03-yaw*.86)*sign,-.017,.114*Math.sin(1.03-yaw*.86)*sign))
     const pole=V(i?.88:1,.04,i?-.41-.57*low:-.83)
     const knee=hinge(socket,ankle,pole,.433,.43)
     leg.thigh(socket,knee);leg.knee.position.copy(knee);leg.calf(knee,ankle)
     leg.band(mix(ankle,knee,.04),mix(ankle,knee,.15))
     if(i){
       const end=board.localToWorld(V(.07,.07,.94))
       for(let j=0;j<=30;j++){
         const a=j/30,k=Math.sin(a*Math.PI)
         const drag=Math.sin(a*3.3+s.d*.81)*.039+Math.sin(a*10.5-s.t*6.7)*.036
         const wave=drag*(1-.73*flying)+s.lean*.034
         lineGeo.attributes.position.setXYZ(j,ankle.x+(end.x-ankle.x)*a+(.162+.061*Math.sin(a*6.5)+wave)*k,ankle.y+(end.y-ankle.y)*a+k*(.027-.205*flying+wave-.065*Math.sin(a*5.7)),ankle.z+(end.z-ankle.z)*a+(.31+.095*Math.cos(a*4.6)+wave)*k)
       }
       lineGeo.attributes.position.needsUpdate=true
     }
     const shoulder=top.clone().add(V(.174*Math.cos(heading)*sign,-.06+.156*tilt*sign,.174*Math.sin(heading)*sign))
     // The leading arm counterbalances the rails. The trailing arm sweeps forward to touch water.
     const sweep=Math.sin(.74*s.d+.8)*.028
     const rest=shoulder.clone().add(i?
       V(.35+.07*lean,-.30-.09*lean+.074*rhythm+.38*spin,.30-.22*low+.10*shift):
       V(-.41+.09*lean-.10*swing,-.23-.14*low+.11*lean-.17*spin+sweep,-.401-.069*shift+.124*swing))
     const w=shape(s.t,hit.z)
     const slope=clamp((wallAt(w,hit.y+.02)-wallAt(w,hit.y-.02))/.04,-.8,.8)
     const aim=V(.13+.19*(1-reach),-.65+.14*s.handY,-1).normalize()
     const across=V(slope,1,0)
     across.addScaledVector(aim,-aim.dot(across)).normalize()
     const back=aim.clone().negate(),normal=back.clone().cross(across)
     const extend=clamp(reach/.48)
     const stretch=extend*(.55+.45*extend*(3-2*extend))
     const guide=V(hit.x-.012,hit.y,hit.z).addScaledVector(back,.145)
     let palm=i?mix(rest,guide,stretch):rest
     const hand=arm.hand.group
     const rot=new T.Quaternion().setFromEuler(new T.Euler(-.33+.14*lean,i?-1.83+low*.71:.64-.35*lean,i?-.36:.32))
     if(i)rot.slerp(new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(across,normal,back)),stretch)
     hand.quaternion.copy(rot)
     arm.hand.flex(.61-.58*stretch+.12*rhythm,stretch+.26*spin)
     if(pov){
       // The head camera is set back to show the nose. Keep both forearms below the sight line.
       const loose=V(x+.43+.09*portrait,base+.14+.031*lean,.15)
       if(i)palm=mix(loose,guide,stretch)
       else {
         palm.set(x-.869+.14*lean-.084*low,face.y-.539+.103*lean+.036*rhythm-.171*spin,-.43+.079*shift)
         hand.rotation.set(-.17+.069*rhythm+.15*lean,-.263-.16*lean,-.42+.15*lean)
       }
     }
     if(grip>0){
       if(i){
         // The palm locks to the rail in board space, including pitch, roll and yaw.
         palm.lerp(board.localToWorld(V(.242,.058,-.084)),grip)
         const pinch=board.quaternion.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(-.43,-1.08,-.13,'ZYX')))
         hand.quaternion.slerp(pinch,grip)
         arm.hand.flex(.25+grip,.15)
       }else if(!pov){
         palm.y+=.42*grip;palm.x-=.06*grip
       }
     }
     const wrist=palm.clone().add(V(0,0,.051).applyQuaternion(hand.quaternion))
     const elbow=pov?(i?V(x+.506-.144*portrait,base+.523,.161+.25*portrait):V(x-1.19,face.y-.89,-.061)):
       hinge(shoulder,wrist,V(.09*sign,-.44,.99+.44*swing),.315,.29)
     if(pov&&i&&grip>0)elbow.lerp(V(x+.53,base+.32,-.047+.10*portrait),grip)
     if(!pov&&i){
       // When water pressure pulls on the hand, lift the elbow away from the rail.
       elbow.lerp(mix(shoulder,wrist,.54).add(V(.035,-.068,.064)),stretch*.84)
     }
     arm.group.visible=!pov||!i||reach>.022||grip>0
     arm.shoulder.position.copy(shoulder);arm.elbow.position.copy(elbow)
     const showElbow=pov&&i===1&&grip>0
     const socketView=showElbow?V(x+.56,base+.51,.42+.24*portrait):shoulder
     arm.shoulder.visible=!pov
     arm.upper(socketView,elbow).visible=arm.elbow.visible=!pov||showElbow
     arm.lower(elbow,wrist)
     arm.sleeve(mix(elbow,wrist,.791),mix(elbow,wrist,1.016))
     arm.trim(mix(elbow,wrist,.815),mix(elbow,wrist,.849))
     hand.position.copy(palm)
   }
   return face
 }
}
