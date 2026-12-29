import {tumble,kick,brace} from './tumble.js'
import {leash} from './leash.js'
import {boardMotion} from './break.mjs'
import {makeHead} from './head.js'
import {hand} from './hands.js'
import {rocker,radius,poseMatrix} from './planing.mjs'
import {traction} from './traction.js'
import {plant} from './stance.js'
import {wetWeave} from './neoprene.js'
import {suit,sleeve} from './suit.js'
import {boards} from './session.mjs'
import * as T from 'three'
import {floor,contact,clamp,wallAt,shape,smooth} from './surf.mjs'
const V=(...v)=>new T.Vector3(...v)
const tau=Math.PI*2
const down=V(0,1,0)
const mix=(a,b,k)=>a.clone().lerp(b,k)
function mat(color,shine=35){
 const roughness=clamp(.57-.0047*shine,.203,.53)
 const material=new T.MeshStandardMaterial({color,roughness,metalness:0})
 material.onBeforeCompile=program=>{
   program.vertexShader='varying vec3 localSurface;\n'+program.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalSurface=position;')
   Object.assign(program.uniforms,material.userData.coast)
   program.uniforms.tissue={value:material.userData.tissue??0}
   program.fragmentShader=`varying vec3 localSurface;
     uniform float tissue;
     uniform sampler2D horizonMap;
     uniform sampler2D caustics;
     uniform float storm;
     uniform float enclosure;
     uniform vec2 driftUV;
   `+program.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 n=normalize(normal);
     float rim=pow(1.-max(0.,dot(n,normalize(vViewPosition))),3.);
     vec3 look=normalize(vViewPosition);
     vec3 refl=reflect(-look,n);
     vec3 R=refl*mat3(viewMatrix);
     vec3 worldN=n*mat3(viewMatrix);
     vec3 world=cameraPosition-vViewPosition*mat3(viewMatrix);
     vec3 L=normalize(vec3(-.278,.058,-1.));
     float opening=smoothstep(.28,.92,dot(R,L));
     float grazing=pow(1.-max(0.,dot(n,look)),5.);
     float seal=enclosure*(1.-opening);
     // Filter the actual panorama at the scale of the wet specular lobe.
     vec2 coord=vec2(.538+.61*atan(R.x,-R.z),.121+1.525*asin(clamp(R.y,-.99,.99)));
     vec3 sky=textureLod(horizonMap,clamp(coord,.01,.99),3.+7.8*roughnessFactor).rgb;
     sky*=sky;
     sky=mix(sky,vec3(.13,.24,.34),.67*storm);
     vec2 ground=world.xz+driftUV;
     vec2 ripple=texture2D(caustics,ground*.22+.059*world.y).rg-.5;
     float pool=clamp(.54+.89*ripple.x+.37*ripple.y,.0,1.);
     vec3 jade=mix(vec3(.011,.055,.071),vec3(.055,.48,.46),pool);
     vec3 surroundings=mix(jade*.59,sky,smoothstep(-.135,.19,R.y));
     float wall=smoothstep(.16,.86,R.x+.38*R.y);
     surroundings=mix(surroundings,jade,.73*wall+.25*seal);
     // Low sun caught by the film of water. Under the roof, the stronger
     // specular response belongs to the exit and a soft strip of blue sky.
     vec3 hotLight=mix(vec3(1.,.47,.194),vec3(.23,.38,.55),storm);
     float sunArc=pow(max(0.,dot(R,L)),mix(88.,28.,roughnessFactor));
     float edge=pow(max(0.,dot(worldN,normalize(vec3(-.85,.3,-.47)))),2.);
     outgoingLight*=mix(1.,.77,seal);
     outgoingLight+=surroundings*(.075+.57*grazing)*(1.19-.42*roughnessFactor);
     outgoingLight+=hotLight*(sunArc*(.24+1.25*rim)+.21*edge*rim)*(1.-.62*seal);
     float bounce=smoothstep(-.17,.85,worldN.x-.56*worldN.y);
     float net=1.-smoothstep(.014,.083,abs(ripple.x+.61*ripple.y));
     float crossNet=1.-smoothstep(.014,.094,abs(ripple.y-.37*ripple.x));
     outgoingLight+=jade*bounce*(.008+.11*(net+.51*crossNet)*enclosure);
     // A thin-skin approximation. Wrap the terminator and let red light
     // travel farther at grazing angles, especially through the fingers.
     if(tissue>0.){
       float facing=dot(worldN,L);
       float wrapped=max(0.,(facing+.42)/1.42)-max(0.,facing);
       float thickness=(1.35-.91*rim)/tissue;
       vec3 transmittance=exp(-vec3(.92,2.52,4.81)*thickness);
       vec3 through=transmittance*pow(max(0.,-facing),1.75)*(.19+.23*rim);
       outgoingLight+=(wrapped*diffuseColor.rgb*.38+through)*hotLight*(1.-.73*seal);
     }
     vec3 grain=fract(localSurface*vec3(189.27,134.21,231.13));
     float dew=fract(dot(grain,grain.yzx)*36.5);
     outgoingLight*=.945+.073*dew;
     outgoingLight+=smoothstep(.974,1.,dew)*(.0015+.034*rim);
     #include <opaque_fragment>`)
 }
 return material
}
const skin=mat(0xb36b48,24),rubber=mat(0x0d2430,27),carbon=mat(0x091b24,29)
const hot=mat(0xc22c19,38),wax=mat(0xffebc9),boardMat=mat(0xd32b0d,78)
// Narrow folds and beads propagate down the sleeves in the local bone frame.
skin.userData.tissue=.51
wetWeave(hot)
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
   float piping=line+.094*cos(around-.5);
   float fade=max(.006,fwidth(piping)*.58);
   vec3 shoulderBlue=vec3(.006,.024,.033);
   vec3 sand=vec3(.87,.686,.425);
   diffuseColor.rgb=mix(diffuseColor.rgb,shoulderBlue,smoothstep(-fade,fade,piping-.423));
   float bands=min(abs(piping-.404),abs(piping-.49)+.014);
   diffuseColor.rgb=mix(diffuseColor.rgb,sand,1.-smoothstep(.024-fade,.024+fade,bands));
   float forearm=line-.074*cos(around-.86);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.48,.026,.009),smoothstep(1.26,1.28,forearm));
   float band=smoothstep(1.838,1.852,line);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.003,.011,.016),band);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.79,.661,.47),smoothstep(1.852,1.858,line)*(1.-smoothstep(1.881,1.887,line)));
   float seam=1.-smoothstep(.005,.04,abs(around+.49+.09*cos(line*5.)));
   float flex=exp(-39.*(line-1.)*(line-1.));
   float gathered=exp(-116.*(line-1.76)*(line-1.76));
   vec2 weave=vec2(around*12.,line*82.);
   vec2 seed=floor(weave);
   float salt=fract(dot(fract(seed*.107),fract(seed.yx*.067))*39.3);
   vec2 drop=fract(weave)-.28-.44*vec2(salt,fract(salt*8.2));
   float pixel=max(fwidth(weave.x),fwidth(weave.y));
   float bead=(1.-smoothstep(.067,.275,length(drop)))*smoothstep(.57,.92,salt)*(1.-smoothstep(.49,1.25,pixel));
   float pleat=sin(63.*line+sin(around*4.)*1.04)*sin(line*37.-2.*around);
   float ridges=sin(72.*line+2.7*cos(around)+sin(around*3.+line*5.));
   float pleatDepth=pleat*(.28+1.38*flex)+.92*gathered*ridges;
   float contact=1.-smoothstep(.0,.036,abs(line-1.849));
   roughnessFactor=clamp(roughnessFactor+.07*flex+.071*pleatDepth-.24*bead+.11*contact,.14,.61);
   diffuseColor.rgb*=.91+.083*cos(around*2.)-.48*seam-.19*bead+.134*pleatDepth-.33*contact;
   float wrinkle=sin(around*11.+line*7.+1.3*pleat)*cos(around*3.-line*16.);
   #include <normal_fragment_maps>
   // Apply tailoring after the wet weave, in its tangent frame. Offsets
   // in view space would rotate as the free camera circles the surfer.
   vec2 shape=vec2(.122*pleatDepth-.035*contact,.047*seam+.032*wrinkle)+bead*drop*1.75;
   normal=normalize(normal+tbn*vec3(shape,0.));
 `).replace('#include <opaque_fragment>', `
   outgoingLight+=vec3(.71,.91,1.)*bead*(.03+.27*smoothstep(.032,.13,drop.y));
   outgoingLight*=.8+.093*wrinkle;
   outgoingLight*=1.-.18*exp(-10.*line*line);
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
   shader.fragmentShader='uniform vec2 deckContact;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     // Fine abrasion follows the resin in board space. Repeated foot
     // contact dulls the wax, while the thin film survives on the rails.
     vec2 grainUV=localSurface.xz*vec2(1.72,.69);
     vec2 resin=texture2D(caustics,grainUV).rg;
     float pad=smoothstep(.021,.042,localSurface.y)*(1.-smoothstep(.17,.23,abs(localSurface.x)));
     float waxPatch=pad*(1.-smoothstep(.38,.72,-localSurface.z))*smoothstep(.26,.67,resin.y);
     float scuff=smoothstep(.66,.93,texture2D(caustics,grainUV*vec2(3.85,1.24)+.07*resin).b);
     roughnessFactor=clamp(roughnessFactor+.16*waxPatch+.12*scuff-.059*resin.x,.14,.58);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.81,.69,.51),.084*waxPatch+.086*scuff);
   `).replace('#include <opaque_fragment>',`
     vec2 deck=localSurface.xz*vec2(146.,121.);
     vec2 cell=floor(deck);
     vec2 seed=fract(vec2(43.43,51.22)*fract(dot(cell,vec2(.1425,.7193))));
     float radius=length(fract(deck)-.19-.62*seed);
     float bead=1.-smoothstep(.075,.20,radius);
     outgoingLight*=1.-.24*bead;
     ${finish===boardMat?`
     // Soft occlusion under both planted feet, in deck space.
     vec2 front=localSurface.xz-vec2(.003,-.326);
     vec2 rear=localSurface.xz-vec2(.003,.515);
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
     outgoingLight+=hotLight*pow(max(0.,gleam),48.)*(.44+.22*dew)*(1.-.52*waxPatch-.36*scuff);
     outgoingLight+=mix(vec3(.23,.14,.106),vec3(.085,.146,.16),storm)*smoothstep(.55,1.,rim);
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
 const seg=64,geo=new T.BufferGeometry(),a=[],idx=[]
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
 traction(obj,mat,deckContact)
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
 // Pigmented glass fins, darker at the base with a thin translucent tip.
 const resin=mat(0x7c9c98,71)
 const shade=resin.onBeforeCompile
 resin.customProgramCacheKey=()=>'glass-fin'
 resin.onBeforeCompile=shader=>{
   shade(shader)
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     float taper=smoothstep(.01,.124,-localSurface.y);
     float fibres=sin(localSurface.x*495.+localSurface.y*385.);
     outgoingLight*=.27+.64*taper+.055*fibres;
     outgoingLight+=vec3(.33,.218,.13)*taper*taper;
     #include <opaque_fragment>
   `)
 }
 for(const x of [-1,0,1]){
   const skeg=add(obj,foil,resin)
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
 const swimmer=new T.Group();scene.add(swimmer)
 const body=new T.Group();swimmer.add(body)
 const board=deck(scene);board.name='deck'
 const trunk=suit(body,mat)
 const neck=bone(body,skin,[[-.08,.073],[.16,.069],[.38,.059],[.59,.055],[.87,.056],[1,.054],[1.04,.033]],1.08)
 const head=new T.Group();body.add(head);head.name='head'
 const {locks,face:portraitMesh}=makeHead(head,mat)
 const arms=[],legs=[],shoulders=[V(),V()]
 body.userData.shoulders=shoulders
 const tether=new T.Group();scene.add(tether)
 const cord=leash(tether,board)
 body.name='athlete'
 body.userData.stance=legs
 for(const sign of [-1,1]){
   const arm=new T.Group();swimmer.add(arm);arm.name=sign>0?'right':'left'
   const fingers=hand(arm,sign,mat);fingers.group.name=sign>0?'touch':'lead'
   arms.push({group:arm,hand:fingers,pose:sleeve(arm,hot)})
   const foot=plant(board,sign,mat)
   legs.push({foot,plant:foot.quaternion.clone(),anchor:foot.position.clone(),
    socket:V(),knee:V(),ankle:V(),
    band:bone(body,sign>0?carbon:rubber,[[0,.033],[.08,.04],[.18,.047],[.28,.048],[.37,.046],[.86,.048],[.94,.05],[1,.04]])})
 }
 return (state,pov,portrait,trace,pose)=>{
   const s=state.origin||state
   swimmer.position.set(0,0,0);swimmer.quaternion.identity()
   swimmer.updateMatrixWorld(true)
   const {deck:base,bank,pitch,yaw,spin,flying,water}=boardMotion(s)
   const {x,reach,lean,shift,compress:low,load,swing,grip}=s
   boardMat.color.setHex(boards[s.board]??boards[0])
   deckContact.value.set(grip*grip,pov?0:1)
   board.position.set(x,base,0);board.rotation.set(pitch,yaw,bank,'YXZ')
   board.updateMatrixWorld()
   const drive=lean-shift,rhythm=Math.sin(s.d*.63+s.t*1.7)
   const catchUp=lean-s.rollLag,pump=s.pressure
   // Absorb the pitch of the rail in the legs before the upper body
   // follows. The forefoot and rear foot remain fixed in deck space.
   const bracePitch=clamp(4.5*(pitch-.057)+.38*(s.trim-pump),-1,1)*(1-smooth(.02,.21,s.air))
   const hip=board.localToWorld(V(-.026,.0,.033+.055*low-.086*spin))
   // Load the rear leg on the way into the turn, then let the pelvis
   // follow the rail while the shoulders are already aiming at the exit.
   const transfer=shift-s.rollLag,rotate=.21*transfer-.14*low+.1*grip
   const pelvis=.94-yaw*.86+rotate-.165*low
   hip.x+=.191*shift-.075*low-.079*swing-.068*drive
   hip.y+=.746-.256*low-.098*load-.058*spin-.149*Math.abs(lean)+rhythm*.008+s.heave+.52*(floor(x)-water)+.012*Math.sin(3.87*s.t)
   hip.x+=.071*grip-.032*catchUp;hip.y-=.048*grip+.028*pump
   hip.y-=.045*(1-low)+.037*transfer*transfer
   hip.z+=.042*pump+.028*load+.09*drive-.068*transfer-.049*lean*lean
   // Weight stays heel-side while the shoulders reach across the wave.
   // Work in the board frame even when airborne. Otherwise the rear knee
   // can pitch through the deck when the board rolls beneath the rider.
   const centre=board.worldToLocal(hip.clone())
   const heelSide=-.132-.038*low-.017*load-.031*spin
   const settled=V(
     heelSide+.105*Math.tanh((centre.x+.073)*2.12)+.029*drive,
     .747+.211*Math.tanh((centre.y-.682)*3.38)-.035*low-.018*load-.019*Math.abs(bracePitch),
     .074+.058*Math.tanh((centre.z-.072)*3.55)+.01*low+.034*transfer+.024*bracePitch
   )
   const balance=board.localToWorld(settled).sub(hip)
   const heading=.73+.34*grip+.39*shift-.69*swing-.63*spin+.066*rhythm+.30*catchUp+.058*pump-.14*low
   const tilt=-.46*grip-.54*lean-.30*swing+.16*spin-.123*catchUp
   const top=hip.clone().add(V(.082+.216*lean+.124*drive-.074*swing,.501-.169*low-.085*spin-.094*Math.abs(shift),-.18-.211*low+.018*swing+.053*drive))
   top.y-=.121*grip-.014*pump;top.z+=.111*grip-.037*s.trim
   top.x+=.078*catchUp-.024*s.trim
   top.z-=.036*(1-low)+.047*drive
   hip.add(balance)
   // Isolate the head from the much quicker board-space corrections.
   // The trailing shoulder opens before a high turn. Keep the free arm
   // tangent to the face until the player actually requests a hand drag.
   const guard=smooth(.22,.99,x+.18*lean)*(1-smooth(.0,.84,s.air))*(1-.82*swing)
   top.x-=.147*guard*(.86+.31*lean)
   top.x-=.039-.089*low
   top.z+=.026*low+.023*spin
   top.y+=.074*low+.066*spin+.067*grip
   top.z-=.041*grip
   // Align the clavicles with the tilted chest. The shoulder blades travel
   // over the rib cage as the trailing hand reaches down for the rail.
   const spine=top.clone().sub(hip)
   spine.z-=Math.PI*(.028+.023*low)
   spine.normalize()
   const lateral=V(Math.cos(heading),tilt,Math.sin(heading))
   lateral.addScaledVector(spine,-.77*lateral.dot(spine)).normalize()
   for(let i=0;i<2;i++){
     shoulders[i].copy(top).addScaledVector(spine,-.048).addScaledVector(lateral,i?.188:-.188)
   }
   const hit=contact(s)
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
   const rail=board.localToWorld(V(.286,.043,-.084))
   const pinch=board.quaternion.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(.008,1.472,-.163,'ZYX')))
   const settle=V()
   if(grip>0){
     // Lower the chest before the fingers close. Keep the palm in deck
     // space and take up the reach with the trunk, not a telescoping arm.
     const draw=V(0,0,.048).applyQuaternion(pinch).add(rail).sub(shoulders[1])
     const deficit=Math.max(0,draw.length()-.531)
     draw.setLength(deficit*smooth(.04,.98,grip))
     top.addScaledVector(draw,.515)
     settle.copy(draw).multiplyScalar(-.162)
     shoulders[0].addScaledVector(draw,.30)
     shoulders[1].add(draw)
   }else if(stretch>0){
     // When the wall recedes, reach with the scapula, then transfer the
     // chest. Anticipate contact while the hand is still opening.
     const draw=guide.clone().addScaledVector(back,.048).sub(shoulders[1])
     const delta=draw.length()-.574
     draw.setLength(.5*(delta+Math.hypot(delta,.035))*smooth(.01,.58,reach))
     top.addScaledVector(draw,.69)
     settle.copy(draw).multiplyScalar(-.21)
     shoulders[0].addScaledVector(draw,.48)
     shoulders[1].add(draw)
   }
   const face=top.clone().add(settle).add(V(-.022+.041*lean,.166-.044*low,-.094-.067*low))
   // Eyes lead the board on turn entry and pick up the landing before
   // the shoulders unwind. Keep the horizon steadier than the rail.
   const spot=spin*smooth(.6,-1.6,s.up)
   const gaze=-.11-.093*Math.sin(s.t*2.45+s.swing)-.61*s.turn-.17*swing-.052*rhythm-.28*catchUp+.47*spot+.07*drive
   head.position.copy(face)
   head.rotation.set(-.058+.052*Math.sin(3.72*s.t)-.089*low-.19*load-.31*spin-.18*grip+.066*pump,
     gaze,-.16*lean-.084*catchUp-.05*transfer,'YXZ')
   // Close the lids against the spray. A short blink has a quicker
   // closing than opening phase, independent of the rendering frame rate.
   const blink=(s.t+.81+.19*Math.sin(1.8*s.t))%4.37
   const close=smooth(0,.052,blink)*(1-smooth(.073,.19,blink))
   portraitMesh.morphTargetInfluences[0]=Math.max(close,.16*load)
   locks.morphTargetInfluences[0]=.23+.22*Math.sin(s.t*6.2)+.14*Math.sin(s.d*1.54)+.37*spin-.96*s.heave+.31*load
   locks.morphTargetInfluences[1]=.71*catchUp-.56*lean+.25*rhythm
   locks.rotation.set(.06*s.heave+.032*spin+.026*load,.027*drive,.031*lean)
   body.visible=tether.visible=!pov
   const fall=state.origin?tumble(state,swimmer,hip,face):null
   if(fall){
     fall.toDeck=poseMatrix(state).invert().multiply(swimmer.matrixWorld)
     deckContact.value.y*=1-fall.release
     head.rotation.x-=.32*fall.brace-.55*fall.drag
     portraitMesh.morphTargetInfluences[0]=Math.max(close,fall.brace*(1-fall.rise))
   }
   const nape=face.clone().add(V(0,-.032,.014).applyQuaternion(head.quaternion))
   neck(top,nape)
   for(let i=0;i<2;i++){
     const sign=i*2-1,leg=legs[i],arm=arms[i]
     leg.foot.visible=!pov
     leg.foot.position.copy(leg.anchor);leg.foot.quaternion.copy(leg.plant)
     const socket=hip.clone().add(V(.107*Math.cos(pelvis)*sign,-.017,.126*Math.sin(pelvis)*sign))
     const ankle=fall?kick(fall,leg,i,socket,board):leg.foot.localToWorld(V(0,.067,.049))
     // The leading knee tracks the toes. The trailing knee drops inwards
     // to load the back rail. Both directions follow the board's yaw.
     const pole=V(i?1:.92+.13*shift,i?.229+.08*pump:.119,
       i?-.106-.219*low-.08*transfer-.092*bracePitch:-.66-.14*shift-.13*drive+.06*bracePitch).applyQuaternion(board.quaternion)
     const knee=hinge(socket,ankle,pole,.433,.43)
     leg.socket.copy(socket);leg.knee.copy(knee);leg.ankle.copy(ankle)
     leg.band(mix(ankle,knee,-.044),mix(ankle,knee,.14))
     const shoulder=shoulders[i]
     // The leading arm counterbalances the rails. The trailing arm sweeps forward to touch water.
     const sweep=Math.sin(.74*s.d+.8)*.018+.057*bracePitch
     const recover=Math.sin(s.d*.38+.41)*.079*(1-low)*(1-grip)
     const rest=shoulder.clone().add(i?
       V(.316+.079*lean+.064*drive,-.35-.097*lean+.041*rhythm+.216*spin+.173*catchUp-.046*pump,.24-.12*low+.16*shift+.079*transfer):
       V(-.381+.043*lean-.028*swing,-.198-.123*low+.402*shift-.089*spin+sweep+recover-.145*catchUp+.074*pump,-.293-.079*shift+.088*swing-.078*drive-.64*recover))
     if(i&&guard>0){
       const tuck=shoulder.clone().add(V(.014,-.24+.045*low,.508-.091*low))
       rest.lerp(tuck,guard)
     }
     let palm=i?mix(rest,guide,stretch):rest
     const hand=arm.hand.group
     const rot=new T.Quaternion().setFromEuler(new T.Euler(-.33+.14*lean,i?-1.83+low*.71:.64-.35*lean,i?-.36:.41+.16*rhythm-.28*grip))
     if(i&&guard>0)rot.slerp(new T.Quaternion().setFromEuler(new T.Euler(.16,-3.055,-.41)),guard)
     if(i)rot.slerp(new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(across,normal,back)),stretch)
     hand.quaternion.copy(rot)
     arm.hand.flex((i?.523:.642)-.36*stretch+.081*rhythm+(i?0:.14*shift-.13*pump+1.05*recover),stretch+.26*spin,0,s.t*4.8+sign)
     if(pov){
       // The head camera is set back to show the nose. Keep both forearms below the sight line.
       const loose=V(x+.43+.09*portrait,base+.14+.031*lean,.15)
       if(i)palm=mix(loose,guide,stretch)
       else {
         palm.set(x-.775+.09*lean-.089*low,face.y-.484+.093*lean+.035*rhythm-.15*spin+.051*pump-.072*catchUp,-.363+.079*shift+.026*s.trim)
         hand.rotation.set(-.006+.091*rhythm+.142*lean-.73*recover,-.514-.126*lean-.064*rhythm,-.755+.14*lean-.133*pump+1.33*recover)
       }
     }
     if(grip>0){
       if(i){
         // The palm locks to the rail in board space, including pitch, roll and yaw.
         palm.lerp(rail,grip)
         hand.quaternion.slerp(pinch,grip)
         arm.hand.flex(.25-.15*grip,.15*(1-grip),grip)
       }else if(!pov){
         palm.y+=.47*grip;palm.x-=.037*grip
       }
     }
     if(fall)brace(fall,pov,i,portrait,shoulder,palm,arm.hand)
     const wrist=palm.clone().add(V(0,0,.048).applyQuaternion(hand.quaternion))
     // The right elbow moves out over the rail to keep the wrist from
     // folding back on itself. The free arm stays slightly bent.
     const poleArm=i?V(-.19*guard,-.64+.3*guard,1+.42*swing):V(-.31,-.56,.93)
     if(i&&grip>0)poleArm.lerp(V(1,.06,.25).applyQuaternion(board.quaternion),smooth(0,.86,grip))
     const elbow=pov?(i?V(x+.506-.144*portrait,base+.523,.161+.25*portrait):V(x-1.19,face.y-.89,-.061)):
       hinge(shoulder,wrist,poleArm,.315,.29)
     if(pov&&i&&stretch>0)elbow.lerp(V(Math.min(1.447,x+.66-.09*portrait),base+.529,.244+.22*portrait),stretch)
     if(pov&&i&&grip>0)elbow.lerp(V(x+.601-.064*portrait,base+.236+.024*spin,.099+.18*portrait),grip)
     // Keep the relaxed wrist in the forearm line. Blend out before
     // solving either fingertip contact or a grab on the rail.
     const free=pov?0:(1-grip)*(i?1-stretch:1)
     if(free>.001){
       const direction=V(0,0,-1).applyQuaternion(hand.quaternion)
       const follow=palm.clone().sub(elbow).normalize()
       follow.y-=.047+.097*low+.063*rhythm-.08*grip
       const target=direction.clone().lerp(follow.normalize(),.77*free).normalize()
       hand.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(direction,target))
       wrist.set(0,0,.048).applyQuaternion(hand.quaternion).add(palm)
     }
     arm.group.visible=!pov||!i||reach>.022||grip>0||fall?.brace>.05
     // In the head camera both upper arms leave the field of view.
     const socketView=pov?(i?
       mix(V(x+.234,base+.42,.594+.24*portrait),V(x+.662,base+.504,.416+.24*portrait),grip):
       mix(wrist,elbow,1.57)):shoulder
     if(fall&&pov){
       const sign=i?1:-1
       const target=fall.head.clone().add(V(.59*sign,-.51,.22))
       socketView.lerp(swimmer.worldToLocal(target),fall.brace)
       elbow.lerp(mix(socketView,wrist,.58).add(V(.064*sign,-.073,0)),fall.brace)
     }
     // Resolve the small change in wrist location after relaxing the hand.
     if(!pov){
       if(!grip&&!s.touch){
         const delta=wrist.clone().sub(shoulder)
         const over=delta.length()-.591
         if(over>0){
           delta.setLength(over)
           wrist.sub(delta);palm.sub(delta)
         }
       }
       poleArm.copy(elbow).sub(shoulder)
       elbow.copy(hinge(shoulder,wrist,poleArm,.315,.29))
     }
     arm.shoulder=shoulder;arm.elbow=elbow;arm.wrist=wrist
     arm.pose(socketView,elbow,wrist,hand.quaternion)
     hand.position.copy(palm)
     if(i&&s.touch)arm.hand.graze(s,trace)
   }
   if(!pov)trunk(hip,top,pelvis,heading,tilt,low,legs,shoulders,nape)
   if(fall){
     // Keep the soles with the ankles as the unweighted board springs free.
     const world=swimmer.matrixWorld.clone().multiply(board.matrixWorld)
     const next=boardMotion(state)
     board.position.set(state.x,next.deck,0)
     board.rotation.set(next.pitch,next.yaw,next.bank,'YXZ')
     board.updateMatrixWorld()
     // The leash catches at full extension. Pull the swimmer toward the
     // plug before solving the loose cord, allowing space for the swivel.
     const ankle=swimmer.localToWorld(legs[1].ankle.clone())
     const tension=board.localToWorld(V(.07,.087,.94)).sub(ankle)
     const pull=tension.length()-1.62
     if(pull>0){
       tension.setLength(pull)
       swimmer.position.add(tension);fall.head.add(tension);fall.centre.add(tension)
       swimmer.updateMatrixWorld(true)
       world.premultiply(new T.Matrix4().makeTranslation(tension))
     }
     const correction=board.matrixWorld.clone().invert().multiply(world)
     for(const {foot} of legs)foot.applyMatrix4(correction)
   }
   if(!pov){
     const {ankle,knee}=legs[1]
     cord(state,swimmer.localToWorld(ankle.clone()),swimmer.localToWorld(knee.clone()),fall?fall.release:flying)
   }
   if(pose)Object.assign(pose,{fall,deck:board.matrixWorld,joints:arms,feet:legs,hip,top,head:face,world:swimmer.matrixWorld})
   return face
 }
}
