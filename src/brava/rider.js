import * as T from 'three'
import {floor,contact,clamp,wallAt,shape} from './surf.mjs'
const V=(...v)=>new T.Vector3(...v)
const tau=Math.PI*2
const down=V(0,1,0)
const mix=(a,b,k)=>a.clone().lerp(b,k)
function mat(color,shine=35){
 const material=new T.MeshPhongMaterial({color,specular:0x46535b,shininess:shine})
 material.onBeforeCompile=program=>{
   program.vertexShader='varying vec3 localSurface;\n'+program.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalSurface=position;')
   program.fragmentShader='varying vec3 localSurface;\n'+program.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 n=normalize(normal);
     float rim=pow(1.-max(0.,dot(n,normalize(vViewPosition))),3.);
     float sun=smoothstep(-.4,.65,dot(n,normalize(vec3(-.7,.3,-.25))));
     outgoingLight+=rim*mix(vec3(.022,.126,.135),vec3(1.,.43,.16),sun)*.78;
     vec3 grain=fract(localSurface*vec3(189.27,134.21,231.13));
     float dew=fract(dot(grain,grain.yzx)*36.5);
     outgoingLight*=.93+.11*dew;
     outgoingLight+=smoothstep(.979,1.,dew)*(.01+.25*rim);
     #include <opaque_fragment>`)
 }
 return material
}
const skin=mat(0xb56843,36),rubber=mat(0x091d27,46),carbon=mat(0x07141a,58)
const hot=mat(0xf63816,38),hair=mat(0x1b1210,18),wax=mat(0xffebc9),boardMat=mat(0xe52a0a,78)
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
 for(const x of [-1,0,1])ball(obj,wax,.116*x,-.059,.85-.2*Math.abs(x),.008,.111,.085).rotation.x=-.36
 return obj
}
function hand(parent,sign){
 const group=new T.Group();parent.add(group)
 ball(group,skin,0,0,0,.053,.024,.075)
 for(let f=0;f<4;f++){
   const len=[.083,.094,.089,.072][f]
   const finger=ball(group,skin,(f-1.48)*.025*sign,-.009,-.045-len*.5,.012,.012,len*.62)
   finger.rotation.y=(1.5-f)*.174*sign;finger.rotation.x=-.16
 }
 const thumb=ball(group,skin,-.051*sign,-.012,-.015,.017,.016,.053);thumb.rotation.y=.59*sign
 return group
}
export function rider(scene){
 const body=new T.Group();scene.add(body)
 const board=deck(scene)
 const pelvis=ball(body,carbon,0,0,0,.199,.156,.155)
 const trunk=bone(body,rubber,[[-.07,.105],[.02,.183],[.24,.155],[.52,.181],[.79,.215],[.92,.204],[1.04,.142],[1.071,.01]],.725)
 const neck=bone(body,skin,[[0,.076],[1,.07]])
 const head=new T.Group();body.add(head)
 ball(head,skin,0,0,0,.115,.142,.12)
 ball(head,skin,0,-.038,-.116,.023,.035,.03)
 for(const e of [-1,1])ball(head,skin,.107*e,-.023,0,.019,.041,.024)
 ball(head,hair,0,.058,.024,.128,.131,.128)
 for(let j=0;j<62;j++){
   const a=j*2.399,b=.5+(j%15)*.078
   const r=.032+.014*Math.cos(7*j)**2
   const lock=ball(head,hair,.103*Math.sin(a)*Math.sin(b),.04+.113*Math.cos(b)-.053*Math.max(0,Math.cos(a)),.026+.108*Math.cos(a)*Math.sin(b),r,.03,r*1.34)
   lock.rotation.z=a;lock.rotation.x=.7*j
 }
 const arms=[],legs=[]
 const stripe=bone(body,hot,[[0,.176],[1,.18]],.731)
 const lineGeo=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(31*3),3))
 const leash=new T.Line(lineGeo,new T.LineBasicMaterial({color:0x121717}));leash.frustumCulled=false;body.add(leash)
 for(const sign of [-1,1]){
   const arm=new T.Group();scene.add(arm)
   arms.push({group:arm,hand:hand(arm,sign),
    shoulder:ball(arm,hot,0,0,0,.09,.09,.09),
    upper:bone(arm,hot,[[0,.086],[.29,.082],[.66,.068],[1,.053]]),
    sleeve:bone(arm,carbon,[[0,.042],[.88,.036],[1,.034],[1.06,.026],[1.085,.003]]),
    trim:bone(arm,wax,[[0,.0425],[1,.041]]),
    elbow:ball(arm,hot,0,0,0,.054,.054,.054),
    lower:bone(arm,hot,[[0,.052],[.26,.064],[.75,.043],[.99,.033],[1.05,.031]])})
   const foot=new T.Group();board.add(foot)
   foot.position.set(0,sign>0?.083:.068,sign*.393+.04)
   foot.rotation.y=sign>0?-1.36:-.95
   ball(foot,skin,0,.018,-.018,.058,.042,.135)
   ball(foot,skin,0,.039,.043,.043,.065,.067)
   for(let i=0;i<5;i++)ball(foot,skin,(i-2)*.02,.008,-.142+.009*Math.abs(i-1),.012,.014,.03)
   legs.push({foot,
    thigh:bone(body,carbon,[[-.13,.04],[0,.11],[.3,.115],[.68,.094],[1,.076]]),
    knee:ball(body,carbon,0,0,0,.076,.077,.077),
    calf:bone(body,rubber,[[0,.074],[.34,.079],[.72,.05],[1,.039]]),
    band:bone(body,sign>0?carbon:rubber,[[0,.047],[1,.048]])})
 }
 return (s,pov,portrait)=>{
   const base=floor(s.x)+s.air+.071,x=s.x,turn=s.turn
   const low=Math.max(s.low,clamp(s.air*1.56)),reach=s.reach
   board.position.set(x,base,0);board.rotation.order='YXZ'
   board.rotation.set(.045+.018*Math.sin(s.d*1.9)+s.up*.071-.07*s.dx,-.19*s.dx+.18*low,s.bank*.93)
   board.updateMatrixWorld()
   const load=Math.sin(s.d*1.43)*.012*(1-low)
   const hip=V(x+.12*turn+.04-.06*reach,base+.86-.35*low+load-.064*s.splash,.126+.08*low)
   const top=hip.clone().add(V(.18*turn-.14*low+.119*reach,.49-.19*low,-.165-.22*low-.06*reach))
   const face=top.clone().add(V(0,.17-.042*low,-.083-.031*low))
   trunk(hip,top);pelvis.position.copy(hip)
   stripe(mix(hip,top,.42),mix(hip,top,.49))
   head.position.copy(face);head.rotation.y=.38-.43*turn-.52*reach;head.rotation.x=-.11+.07*low
   neck(top,face)
   body.visible=!pov
   for(let i=0;i<2;i++){
     const sign=i*2-1,leg=legs[i],arm=arms[i]
     leg.foot.visible=!pov
     const ankle=leg.foot.localToWorld(V(0,.071,.036))
     const socket=hip.clone().add(V(.057*sign,-.01,.144*sign))
     const len=socket.distanceTo(ankle)
     const bend=V(i?-.94:-.85,.01,i?-.45:-.55),axis=socket.clone().sub(ankle).normalize()
     bend.addScaledVector(axis,-bend.dot(axis)).normalize()
     const knee=mix(socket,ankle,.5).addScaledVector(bend,Math.sqrt(Math.max(.004,.466**2-len*len*.25)))
     leg.thigh(socket,knee);leg.knee.position.copy(knee);leg.calf(knee,ankle)
     leg.band(mix(ankle,knee,.04),mix(ankle,knee,.15))
     if(i){
       const end=board.localToWorld(V(.07,.07,.94))
       for(let j=0;j<=30;j++){
         const a=j/30,k=Math.sin(a*Math.PI)
         lineGeo.attributes.position.setXYZ(j,ankle.x+(end.x-ankle.x)*a+.24*k,ankle.y+(end.y-ankle.y)*a+.12*k,ankle.z+(end.z-ankle.z)*a+.46*k)
       }
       lineGeo.attributes.position.needsUpdate=true
     }
     const shoulder=top.clone().add(V(.18*sign,-.048-.13*turn*sign,(.073-.155*reach)*sign))
     const hit=contact(s)
     const w=shape(s.t,hit.z)
     const slope=clamp((wallAt(w,hit.y+.02)-wallAt(w,hit.y-.02))/.04,-.8,.8)
     // The index and middle fingertips meet the wave. Roll the palm onto its tangent.
     const aim=V(.20+.21*(1-reach),-.51+.18*s.handY,-1).normalize()
     const across=V(slope,1,0)
     across.addScaledVector(aim,-aim.dot(across)).normalize()
     const back=aim.clone().negate(),normal=back.clone().cross(across)
     const palm=i?V(hit.x-.017,hit.y,hit.z).addScaledVector(back,.149):
       top.clone().add(V(-.62-.07*reach,-.24-.18*low+.23*turn+.18*reach,-.38+.22*reach))
     const wrist=palm.clone().add(i?back.clone().multiplyScalar(.058):V(.043,-.013,.061))
     const elbow=pov&&i?V(x+.63,base+.22,.08+.34*portrait):
       mix(shoulder,wrist,.52).add(V(.036*sign,-.092+.064*reach,.17-.122*reach))
     arm.group.visible=!pov||!!i&&reach>.12
     arm.shoulder.position.copy(shoulder);arm.elbow.position.copy(elbow)
     arm.upper(shoulder,elbow).visible=arm.elbow.visible=arm.shoulder.visible=!pov;arm.lower(elbow,wrist)
     arm.sleeve(mix(elbow,wrist,.78),mix(elbow,wrist,1.055))
     arm.trim(mix(elbow,wrist,.80),mix(elbow,wrist,.84))
     arm.hand.position.copy(palm)
     if(i)arm.hand.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(across,normal,back))
     else arm.hand.rotation.set(-.14,.65,.26)
   }
   return face
 }
}
