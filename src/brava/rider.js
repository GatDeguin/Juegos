import {boardMotion,swell} from './break.mjs'
import {hair as wetHair} from './hair.js'
import {hand} from './hands.js'
import {rocker,radius} from './planing.mjs'
import {plant,deckTop} from './stance.js'
import {suit,sleeve} from './suit.js'
import * as T from 'three'
import {floor,contact,clamp,wallAt,shape} from './surf.mjs'
const V=(...v)=>new T.Vector3(...v)
const tau=Math.PI*2
const down=V(0,1,0)
const mix=(a,b,k)=>a.clone().lerp(b,k)
function mat(color,shine=35){
 const material=new T.MeshPhongMaterial({color,specular:0x494a49,shininess:shine*1.7})
 material.onBeforeCompile=program=>{
   program.vertexShader='varying vec3 localSurface;\n'+program.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalSurface=position;')
   program.fragmentShader='varying vec3 localSurface;\n'+program.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 n=normalize(normal);
     float rim=pow(1.-max(0.,dot(n,normalize(vViewPosition))),3.);
     float sun=smoothstep(-.4,.65,dot(n,normalize(vec3(-.7,.3,-.25))));
     vec3 look=normalize(vViewPosition);
     vec3 refl=reflect(-look,n);
     vec3 keyDir=mat3(viewMatrix)*normalize(vec3(-.39,.19,-1.));
     float stripe=pow(max(0.,dot(refl,keyDir)),24.);
     float sky=pow(max(0.,dot(refl,mat3(viewMatrix)*vec3(0.,1.,0.))),5.);
     outgoingLight+=rim*mix(vec3(.025,.096,.122),vec3(.92,.417,.163),sun)*.37;
     outgoingLight+=vec3(1.,.46,.21)*stripe*(.21+rim*.84);
     outgoingLight+=vec3(.19,.31,.36)*sky*(.19+.51*rim);
     vec3 grain=fract(localSurface*vec3(189.27,134.21,231.13));
     float dew=fract(dot(grain,grain.yzx)*36.5);
     outgoingLight*=.945+.073*dew;
     outgoingLight+=smoothstep(.974,1.,dew)*(.0015+.034*rim);
     #include <opaque_fragment>`)
 }
 return material
}
const skin=mat(0xb36b48,24),rubber=mat(0x0d2430,27),carbon=mat(0x091b24,29)
const hot=mat(0xc22c19,38),hair=mat(0x1b1210,18),wax=mat(0xffebc9),boardMat=mat(0xd32b0d,78)
// Narrow folds and beads propagate down the sleeves in the local bone frame.
const coat=hot.onBeforeCompile
hot.customProgramCacheKey=()=>'brava-neoprene'
hot.onBeforeCompile=program=>{
 coat(program)
 program.vertexShader='varying vec3 sleeveUV;\n'+program.vertexShader.replace('localSurface=position;',`
   float around=6.2831853*uv.y;
   sleeveUV=vec3(cos(around),uv.x,sin(around));
   localSurface=sleeveUV;
 `)
 program.fragmentShader='varying vec3 sleeveUV;\n'+program.fragmentShader.replace('#include <normal_fragment_maps>', `
   float line=sleeveUV.y;
   float around=atan(sleeveUV.z,sleeveUV.x);
   float band=smoothstep(1.838,1.852,line);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.003,.011,.016),band);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.79,.661,.47),smoothstep(1.852,1.858,line)*(1.-smoothstep(1.881,1.887,line)));
   float seam=1.-smoothstep(.005,.04,abs(around+.49+.09*cos(line*5.)));
   float flex=exp(-39.*(line-1.)*(line-1.));
   vec2 weave=vec2(around*12.,line*82.);
   vec2 seed=floor(weave);
   float salt=fract(dot(fract(seed*.107),fract(seed.yx*.067))*39.3);
   vec2 drop=fract(weave)-.28-.44*vec2(salt,fract(salt*8.2));
   float bead=(1.-smoothstep(.067,.275,length(drop)))*smoothstep(.57,.92,salt);
   float pleat=sin(63.*line+sin(around*4.)*1.04)*sin(line*37.-2.*around);
   diffuseColor.rgb*=.91+.083*cos(around*2.)-.59*seam-.19*bead+.046*pleat;
   float wrinkle=sin(around*11.+line*7.+1.3*pleat)*cos(around*3.-line*16.);
   normal=normalize(normal+vec3(.6,1.,.32)*(.056*pleat*(.3+2.*flex)+.04*seam+.026*wrinkle)+bead*vec3(drop*2.3,.08));
   #include <normal_fragment_maps>
 `).replace('#include <opaque_fragment>', `
   outgoingLight+=vec3(.71,.91,1.)*bead*(.03+.27*smoothstep(.032,.13,drop.y));
   outgoingLight*=.88+.079*wrinkle;
   outgoingLight+=vec3(.44,.67,.74)*pow(max(0.,dot(refl,mat3(viewMatrix)*normalize(vec3(.49,.76,-.48)))),22.)*(.061+.35*rim);
   #include <opaque_fragment>
 `)
}
const deckContact={value:new T.Vector2(0,1)}
// Clear wet resin with salt spray concentrated towards the rails.
for(const finish of [boardMat,wax]){
 const shade=finish.onBeforeCompile
 finish.customProgramCacheKey=()=>finish===boardMat?'brava-deck':'brava-resin'
 finish.onBeforeCompile=shader=>{
   shade(shader)
   shader.uniforms.deckContact=deckContact
   shader.fragmentShader='uniform vec2 deckContact;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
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
     float footShade=.66*deckContact.y*(1.-smoothstep(.4,1.45,support));
     vec2 palm=localSurface.xz-vec2(.25,-.084);
     float grasp=.69*(1.-smoothstep(.2,1.15,length(palm/vec2(.093,.067))));
     for(int digit=0;digit<4;digit++){
       float n=float(digit);
       vec2 fingertip=localSurface.xz-vec2(.165+.012*(n-1.)*(n-1.),-.049-.03*n);
       grasp=max(grasp,.83*(1.-smoothstep(.27,1.14,length(fingertip/vec2(.043,.014)))));
     }
     outgoingLight*=1.-max(footShade,grasp*deckContact.x)*smoothstep(.0,.029,localSurface.y);`:''}

     float dropLight=smoothstep(.56,.95,seed.x)*smoothstep(.52,.97,seed.y);
     outgoingLight+=vec3(.27,.32,.34)*bead*dropLight;
     float gleam=dot(reflect(-normalize(vViewPosition),n),normalize(vec3(-.34,.14,-1.)));
     outgoingLight+=vec3(1.,.54,.26)*pow(max(0.,gleam),48.)*(.48+.25*dew);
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
   const u=j*.01,z=1-2.18*u,r=radius(u)
   for(let i=0;i<seg;i++){
     const h=Math.sin(i*tau/seg)*.043
     a.push(r*Math.cos(i*tau/seg),h+rocker(u),z)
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
 ball(obj,carbon,.07,.078,.94,.024,.009,.026)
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
// Solve a two-segment chain in the plane defined by the pole vector.
function hinge(start,end,pole,a,b){
 const axis=end.clone().sub(start),len=Math.max(.001,axis.length())
 axis.multiplyScalar(1/len)
 const along=clamp((a*a-b*b+len*len)/(2*len),.02,Math.max(.02,len-.02))
 pole.addScaledVector(axis,-pole.dot(axis)).normalize()
 // A small, compliant bend through full extension avoids a locked elbow.
 const square=a*a-along*along
 const bend=Math.sqrt(.00064+.5*(square+Math.hypot(square,.004)))
 return start.clone().addScaledVector(axis,along).addScaledVector(pole,bend)
}
export function rider(scene){
 const body=new T.Group();scene.add(body)
 const board=deck(scene);board.name='deck'
 const trunk=suit(body,mat)
 const neck=bone(body,skin,[[0,.076],[1,.07]])
 const head=new T.Group();body.add(head);head.name='head'
 ball(head,skin,0,0,0,.115,.142,.12)
 ball(head,skin,0,-.038,-.116,.023,.035,.03)
 for(const e of [-1,1])ball(head,skin,.107*e,-.023,0,.019,.041,.024)
 ball(head,hair,0,.046,.013,.119,.131,.127)
 const locks=wetHair(head)
 const arms=[],legs=[]
 const lineGeo=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(31*3),3))
 const leash=new T.Line(lineGeo,new T.LineBasicMaterial({color:0x121717}));leash.name='leash';leash.frustumCulled=false;body.add(leash)
 for(const sign of [-1,1]){
   const arm=new T.Group();scene.add(arm);arm.name=sign>0?'right':'left'
   const fingers=hand(arm,sign,mat);fingers.group.name=sign>0?'touch':'lead'
   arms.push({group:arm,hand:fingers,pose:sleeve(arm,hot)})
   const foot=plant(board,sign,mat)
   legs.push({foot,
    socket:V(),knee:V(),ankle:V(),
    band:bone(body,sign>0?carbon:rubber,[[0,.043],[.12,.046],[.91,.047],[1,.044]])})
 }
 return (s,pov,portrait,trace)=>{
   const {deck:base,bank,pitch,yaw,spin,flying,water}=boardMotion(s)
   const {x,reach,lean,shift,compress:low,load,swing,grip}=s
   deckContact.value.set(grip*grip,pov?0:1)
   board.position.set(x,base,0);board.rotation.set(pitch,yaw,bank,'YXZ')
   board.updateMatrixWorld()
   const drive=lean-shift,rhythm=Math.sin(s.d*.63+s.t*1.7)
   const catchUp=lean-s.rollLag,pump=s.pressure
   const hip=board.localToWorld(V(-.026,.0,.033+.055*low-.086*spin))
   // Load the rear leg on the way into the turn, then let the pelvis
   // follow the rail while the shoulders are already aiming at the exit.
   const transfer=shift-s.rollLag,rotate=.21*transfer-.14*low+.1*grip
   const pelvis=1.03-yaw*.86+rotate
   hip.x+=.191*shift-.075*low-.079*swing-.068*drive
   hip.y+=.746-.256*low-.098*load-.058*spin-.149*Math.abs(lean)+rhythm*.008+s.heave+.52*(floor(x)-water)+.012*Math.sin(3.87*s.t)
   hip.x+=.071*grip-.032*catchUp;hip.y-=.048*grip+.028*pump
   hip.y-=.045*(1-low)+.037*transfer*transfer
   hip.z+=.042*pump+.028*load+.09*drive-.068*transfer-.049*lean*lean
   const heading=.73+.34*grip+.39*shift-.69*swing-.63*spin+.066*rhythm+.30*catchUp+.058*pump-.14*low
   const tilt=-.46*grip-.54*lean-.30*swing+.16*spin-.123*catchUp
   const top=hip.clone().add(V(.082+.216*lean+.124*drive-.074*swing,.501-.169*low-.085*spin-.094*Math.abs(shift),-.18-.211*low+.018*swing+.053*drive))
   top.y-=.121*grip-.014*pump;top.z+=.111*grip-.037*s.trim
   top.x+=.078*catchUp-.024*s.trim
   top.z-=.036*(1-low)+.047*drive
   const face=top.clone().add(V(-.022+.041*lean,.166-.044*low,-.094-.067*low))
   head.position.copy(face);head.rotation.set(-.069-.112*low-.21*load-.36*spin+.071*pump,-.22-.48*s.turn-.21*swing-.08*rhythm-.28*catchUp,-.15*lean-.084*catchUp)
   locks.morphTargetInfluences[0]=.27+.16*Math.sin(s.t*6.2)+.37*spin-.96*s.heave+.31*load
   locks.morphTargetInfluences[1]=.71*catchUp-.56*lean+.13*rhythm
   locks.rotation.set(.06*s.heave+.032*spin+.026*load,.027*drive,.031*lean)
   neck(top,face)
   body.visible=!pov
   const hit=contact(s)
   for(let i=0;i<2;i++){
     const sign=i*2-1,leg=legs[i],arm=arms[i]
     leg.foot.visible=!pov
     const ankle=leg.foot.localToWorld(V(0,.067,.049))
     const socket=hip.clone().add(V(.088*Math.cos(pelvis)*sign,-.017,.114*Math.sin(pelvis)*sign))
     const pole=V(i?.79+.23*shift-.17*low:1,.095,i?-.67-.78*low-.38*transfer:-.68-.26*lean-.19*transfer)
     const knee=hinge(socket,ankle,pole,.433,.43)
     leg.socket.copy(socket);leg.knee.copy(knee);leg.ankle.copy(ankle)
     leg.band(mix(ankle,knee,-.019),mix(ankle,knee,.109))
     if(i){
       const end=board.localToWorld(V(.07,.086,.94))
       // La holgura depende de los anclajes. El cabo flota en la estela
       // y recupera la caída al perder el contacto con el agua.
       const local=V(),inverse=board.matrixWorld.clone().invert()
       const slack=Math.sqrt(Math.max(0,1.71**2-ankle.distanceToSquared(end)))*.42
       const pull=clamp(s.speed/11)*(1-.8*flying)
       for(let j=0;j<=30;j++){
         const a=j/30,k=Math.sin(a*Math.PI)*slack
         const drift=.16*Math.sin(s.d*.5-7*a)+.092*Math.cos(12*a-s.t*3.2)
         const X=ankle.x+(end.x-ankle.x)*a+k*(.35+.34*s.lean+.38*Math.cos(5*a)+pull*drift)
         const Z=ankle.z+(end.z-ankle.z)*a+k*(.21+pull*(.77-.39*Math.cos(a*5.8)+drift))
         const Y=ankle.y+(end.y-ankle.y)*a-k*(.62+.3*flying+.21*Math.sin(6*a))
         const surface=floor(X)+swell(X,s.d-Z,s.t)+.018
         const buoyant=clamp(Math.min(a,1-a)*10)*(1-flying)
         local.set(X,Y+buoyant*Math.max(0,surface-Y),Z).applyMatrix4(inverse)
         // Raise the cord to the deck wherever it crosses the tail pad.
         local.x+=k*(.24+.46*flying+.16*Math.sin(3.8*a+s.t*2.7))
         local.z+=k*(.18+.22*flying)
         const station=clamp((1-local.z)/2.18)
         const edge=Math.max(Math.abs(local.x)-radius(station),local.z-1,-1.18-local.z)
         const lift=deckTop(local.x,clamp(local.z,-1.16,1))+.009-local.y
         local.y+=Math.max(0,lift)*clamp(1-edge/.20)
         local.applyMatrix4(board.matrixWorld)
         lineGeo.attributes.position.setXYZ(j,local.x,local.y,local.z)
       }
       lineGeo.attributes.position.needsUpdate=true
     }
     const shoulder=top.clone().add(V(.174*Math.cos(heading)*sign,-.06+.156*tilt*sign,.174*Math.sin(heading)*sign))
     // The leading arm counterbalances the rails. The trailing arm sweeps forward to touch water.
     const sweep=Math.sin(.74*s.d+.8)*.028
     const rest=shoulder.clone().add(i?
       V(.316+.079*lean+.064*drive,-.35-.097*lean+.041*rhythm+.216*spin+.173*catchUp-.046*pump,.24-.12*low+.16*shift+.079*transfer):
       V(-.381+.043*lean-.028*swing,-.221-.123*low+.402*shift-.089*spin+sweep-.145*catchUp+.074*pump,-.293-.079*shift+.088*swing-.078*drive))
     const w=shape(s.t,hit.z)
     const slope=clamp((wallAt(w,hit.y+.02)-wallAt(w,hit.y-.02))/.04,-.8,.8)
     // Tip stays at contact. Aim into the local normal so the palm and cuff
     // stay clear of the concave part of the barrel even near the apex.
     const aim=V(.38+.075*(1-reach)+.19*slope,.543+.12*s.handY+.096*rhythm,-1).normalize()
     const across=V(slope+.45,1,-.065+.048*rhythm)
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
     arm.hand.flex((i?.523:.695)-.36*stretch+.081*rhythm,stretch+.26*spin,0,s.t*4.8+sign)
     if(pov){
       // The head camera is set back to show the nose. Keep both forearms below the sight line.
       const loose=V(x+.43+.09*portrait,base+.14+.031*lean,.15)
       if(i)palm=mix(loose,guide,stretch)
       else {
         palm.set(x-.775+.09*lean-.089*low,face.y-.484+.093*lean+.035*rhythm-.15*spin+.051*pump-.072*catchUp,-.363+.079*shift+.026*s.trim)
         hand.rotation.set(-.006+.091*rhythm+.142*lean,-.514-.126*lean,-.755+.14*lean-.133*pump)
       }
     }
     if(grip>0){
       if(i){
         // The palm locks to the rail in board space, including pitch, roll and yaw.
         palm.lerp(board.localToWorld(V(.286,.043,-.084)),grip)
         const pinch=board.quaternion.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(.008,1.472,-.163,'ZYX')))
         hand.quaternion.slerp(pinch,grip)
         arm.hand.flex(.25-.15*grip,.15*(1-grip),grip)
       }else if(!pov){
         palm.y+=.47*grip;palm.x-=.037*grip
       }
     }
     const wrist=palm.clone().add(V(0,0,.048).applyQuaternion(hand.quaternion))
     const elbow=pov?(i?V(x+.506-.144*portrait,base+.523,.161+.25*portrait):V(x-1.19,face.y-.89,-.061)):
       hinge(shoulder,wrist,V((.09+.47*grip)*sign,-.44+.24*grip,.99+.44*swing),.315,.29)
     if(pov&&i&&stretch>0)elbow.lerp(V(Math.min(1.447,x+.66-.09*portrait),base+.529,.244+.22*portrait),stretch)
     if(pov&&i&&grip>0)elbow.lerp(V(x+.547,base+.364,-.049+.10*portrait),grip)
     if(!pov&&i){
       // When water pressure pulls on the hand, lift the elbow away from the rail.
       elbow.lerp(mix(shoulder,wrist,.54).add(V(-.053,-.058,.064)),stretch*.84)
     }
     arm.group.visible=!pov||!i||reach>.022||grip>0
     // In the head camera both upper arms leave the field of view.
     const socketView=pov?(i?
       mix(V(x+.234,base+.42,.594+.24*portrait),V(x+.59,base+.565,.395+.24*portrait),grip):
       mix(wrist,elbow,1.57)):shoulder
     arm.pose(socketView,elbow,wrist)
     hand.position.copy(palm)
     if(i&&s.touch)arm.hand.graze(s,trace)
   }
   if(!pov)trunk(hip,top,pelvis,heading,tilt,low,legs)
   return face
 }
}
