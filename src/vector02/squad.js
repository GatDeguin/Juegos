import * as T from 'three'
import {clearPulse} from './patrol.js'

// Patrulla del distrito 04. Un solo lote por tipo de pieza para los cuatro
// esqueletos. Los huesos se resuelven en metros en el espacio de la escena.
const V=(...v)=>new T.Vector3(...v),yAxis=V(0,1,0),pi=Math.PI
const sat=v=>Math.min(1,Math.max(0,v)),ease=v=>sat(v)**2*(3-2*sat(v))
const navy=0x16345b,cloth=0x273c50,web=0x13202b,rubber=0x0c1218
const plate=0x2b475e,trim=0x6b828b,tape=0x69ddff,ivory=0xe2efe9,gold=0xfaac36
function bone(parent,x=0,y=0,z=0){
 const b=new T.Object3D()
 b.position.set(x,y,z);parent.add(b)
 return b
}
// Portaplacas con un talle más estrecho bajo las sisas, hombro recortado y
// cantos acolchados. Una misma sección sirve para fundas y bolsas textiles.
function carrier(){
 const cuts=[[0,-.5],[.39,-.5],[.473,-.46],[.479,-.38],[.46,-.12],[.5,.21],
   [.5,.28],[.462,.35],[.402,.46],[.36,.5],[0,.5]]
 const g=new T.LatheGeometry(cuts.map(([x,y])=>new T.Vector2(x,y)),16)
 const v=g.attributes.position
 const arc=x=>Math.sign(x)*Math.sqrt(Math.abs(x))
 for(let i=0;i<v.count;i++){
   const r=cuts[i%cuts.length][0]
   if(r)v.setXYZ(i,arc(v.getX(i)/r)*r,v.getY(i),arc(v.getZ(i)/r)*r)
 }
 g.computeVertexNormals()
 const n=g.attributes.normal,vec=V(),sum=V()
 for(let i=0;i<cuts.length;i++){
   const j=v.count-cuts.length+i
   sum.fromBufferAttribute(n,i).add(vec.fromBufferAttribute(n,j)).normalize()
   n.setXYZ(i,sum.x,sum.y,sum.z);n.setXYZ(j,sum.x,sum.y,sum.z)
 }
 return g
}
function atelier(root,sector){
 const edgeColor=new T.Color().setRGB(.106,.192,.241)
 if(sector===29)edgeColor.setRGB(.46,.093,.043)
 else if(sector===27||sector===28)edgeColor.setRGB(.235,.116,.384)
 else if(sector>=21&&sector<=23)edgeColor.setRGB(.057,.293,.232)
 const outline=shader=>{
   shader.uniforms.rimColor={value:edgeColor}
   shader.fragmentShader='uniform vec3 rimColor;\n'+shader.fragmentShader
 }
 const tag=document.createElement('canvas')
 // Un atlas para todos los dorsales. Cambiar una plaza durante un relevo
 // actualiza un atributo, sin rehacer textura, material ni programación.
 tag.width=256;tag.height=2048
 const ctx=tag.getContext('2d')
 ctx.textAlign='center'
 for(let i=0;i<32;i++){
   const y=i*64
   ctx.fillStyle='#061628';ctx.fillRect(0,y,256,64)
   ctx.fillStyle='#edffff';ctx.font='900 48px Arial'
   ctx.fillText('POLICÍA',96,y+51,177)
   ctx.fillStyle=['#a5f8ff','#8ccaff','#7cead8','#e0f5ff'][i%4]
   ctx.fillRect(190,y+7,62,50)
   ctx.fillStyle='#081624';ctx.font='900 44px Arial'
   ctx.fillText(String(i+1).padStart(2,'0'),221,y+48,56)
 }
 const stencil=new T.CanvasTexture(tag)
 stencil.colorSpace=T.SRGBColorSpace;stencil.anisotropy=4
 const bins=new Map()
 function part(parent,x,y,z,w,h,d,tint,type=0,angle=0){
   const b=bone(parent,x,y,z);b.scale.set(w,h,d);b.rotation.x=angle
   if(!bins.has(type))bins.set(type,[])
   bins.get(type).push({b,tint})
   return b
 }
 const groups=[]
 function finish(){
   for(const [type,parts] of bins){
     const geo=type===7?carrier():type===6?new T.LatheGeometry([[.455,-.495],[.489,-.432],[.504,-.30],[.484,-.061],
       [.426,.198],[.313,.379],[.164,.484],[0,.5]].map(([x,y])=>new T.Vector2(x,y)),18):
       type===5?new T.LatheGeometry([[.04,-.497],[.28,-.482],[.393,-.419],[.412,-.332],
       [.461,-.298],[.403,-.25],[.48,-.18],[.471,-.065],[.508,.08],[.488,.18],
       [.453,.26],[.472,.314],[.425,.397],[.345,.458],[.18,.493],[0,.5]].map(([x,y])=>new T.Vector2(x,y)),12):type===1?new T.SphereGeometry(.5,10,7):type===2?new T.CylinderGeometry(.485,.5,1,12):
       type===3?new T.PlaneGeometry():new T.BoxGeometry()
     const mat=type===3?new T.MeshBasicMaterial({map:stencil}):type===4?new T.MeshBasicMaterial():
       new T.MeshStandardMaterial({metalness:type===0?.29:type===6?.21:.085,roughness:type===0?.5:type===6?.42:.78})
     let rows
     if(type===3){
       rows=new T.InstancedBufferAttribute(new Float32Array(parts.length),1)
       geo.setAttribute('insignia',rows)
       mat.onBeforeCompile=shader=>{
         shader.vertexShader='attribute float insignia;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
           #include <uv_vertex>
           vMapUv.y=(31.-insignia+.035+.93*vMapUv.y)/32.;
         `)
       }
     }
     if(type<3||type>=6)mat.onBeforeCompile=shader=>{
       outline(shader)
       shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
         float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
         float top=clamp(.48+.46*normal.y-.27*normal.x,0.,1.);
         outgoingLight+=rimColor*rim*rim*(.18+top)+diffuseColor.rgb*.31;
         #include <opaque_fragment>
       `)
     }
     if(type===5)mat.onBeforeCompile=shader=>{
       outline(shader)
       shader.vertexShader='varying vec2 twill;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
         #include <begin_vertex>
         twill=uv;
         float crease=3.*atan(position.x,position.z+.00001)+18.*position.y;
         transformed.xz*=1.+.031*cos(crease)+.016*sin(crease*2.+.57);
       `)
       shader.fragmentShader='varying vec2 twill;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
         #include <color_fragment>
         float thread=abs(fract(2.*twill.x+.5)-.5);
         float along=twill.y+.019*sin(twill.x*18.8496+twill.y*3.);
         float crease=sin(1.7*cos(6.2832*twill.x)+along*41.);
         float shadow=smoothstep(.04,.21,twill.y)*(1.-smoothstep(.76,.98,twill.y));
         float weave=1.-smoothstep(.004,.019,fwidth(twill.y));
         diffuseColor.rgb*=.74+.31*shadow+.21*crease+weave*.068*sin(87.*along);
         diffuseColor.rgb*=1.-.49*exp(-92.*thread);
         diffuseColor.rgb+=weave*.042*exp(-210.*abs(thread-.024))*step(.36,fract(57.*along));
       `).replace('#include <normal_fragment_maps>',`
         #include <normal_fragment_maps>
         normal=normalize(normal+vec3(.025*crease,.046*crease,.02));
       `).replace('#include <opaque_fragment>',`
         float halo=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
         outgoingLight+=rimColor*.79*halo*halo+diffuseColor.rgb*.23;
         #include <opaque_fragment>
       `)
     }
     const batch=new T.InstancedMesh(geo,mat,parts.length)
     batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
     batch.frustumCulled=false
     batch.receiveShadow=type<3||type>=5
     const color=new T.Color()
     parts.forEach(({b,tint},i)=>{
       batch.setColorAt(i,color.setHex(tint))
       // Sólo se animan los huesos de soporte. Las piezas cosidas no
       // requieren recomponer centenares de matrices locales por cuadro.
       b.updateMatrix();b.matrixAutoUpdate=false
     })
     groups.push({batch,parts,rows});root.add(batch)
   }
 }
 return {part,finish,draw(){
   for(const {batch,parts,rows} of groups){
     for(let i=0;i<parts.length;i++)batch.setMatrixAt(i,parts[i].b.matrixWorld)
     if(rows)for(let i=0;i<parts.length;i++){
       const next=parts[i].b.number
       if(rows.array[i]!==next){rows.array[i]=next;rows.needsUpdate=true}
     }
     batch.instanceMatrix.needsUpdate=true
   }
 },dispose(){
   stencil.dispose()
   for(const {batch} of groups){batch.dispose();batch.geometry.dispose();batch.material.dispose()}
 }}
}

// Dos tramos de longitud fija. El polo orienta codos hacia atrás y rodillas
// hacia delante. El apoyo en el suelo y la empuñadura son los extremos.
const axis=V(),joint=V(),dir=V()
function span(node,a,b){
 node.position.copy(a).lerp(b,.5)
 node.scale.y=dir.subVectors(b,a).length()
 node.quaternion.setFromUnitVectors(yAxis,dir.normalize())
}
function bend(upper,lower,a,b,length,s){
 const n=axis.subVectors(b,a).length()
 axis.normalize()
 joint.set(s*(upper.leg?.167:.38),upper.leg?0:-1,upper.leg?-1:.37)
 joint.addScaledVector(axis,-axis.dot(joint)).setLength(Math.sqrt(Math.max(0,length*length-.25*n*n)))
 joint.addScaledVector(axis,.5*n).add(a)
 span(upper,a,joint);span(lower,joint,b)
 return joint
}
function officer(rig,part,side,slot=side>0?1:0){
 const suit=bone(rig),torso=bone(suit),head=bone(torso,0,.64,-.034)
 const gun=bone(suit)
 const paint=[0x214870,navy,0x244658,0x355777][slot]
 const armor=[0x32526c,plate,0x31505a,0x43586d][slot]
 const stripe=[tape,0x7ac1ff,0x68d8c4,0xb7e5fc][slot]
 const helmet=[1,.975,1.038,.99][slot]
 const build=[1.03,.92,1.095,.968][slot]
 const stature=[.014,-.052,.026,-.027][slot]
 const stance=[.171,.143,.19,.134][slot]
 // No escalar el esqueleto entero. Codos, botas y asa se resuelven en metros.
 torso.scale.set(build,1,1)
 head.scale.set(helmet,helmet,helmet)
 head.scale.x/=build
 head.position.y+=[0,-.011,.014,-.004][slot]
 const ell=(b,x,y,z,w,h,d,c)=>part(b,x,y,z,w,h,d,c,1)
 const band=(b,x,y,z,w,h,d,c)=>part(b,x,y,z,w,h,d,c,2)
 ell(torso,0,.026,0,.409,.297,.276,web)
 ell(torso,0,.321,-.008,.472,.557,.312,paint)
 part(torso,0,.334,.006,.428,.448,.32,web,7)
 band(torso,0,.083,0,.459,.085,.331,rubber)
 band(torso,0,.542,0,.174,.178,.164,web)
 part(torso,0,.326,.159,.398,.383,.109,armor,7)
 part(torso,0,.412,.214,.357,.099,.018,rubber)
 const backID=part(torso,0,.412,.226,.349,.087,1,0xffffff,3)
 const frontID=part(torso,0,.377,-.172,.3,.079,1,0xffffff,3)
 frontID.rotation.y=pi
 function setRelief(generation){
   frontID.number=backID.number=slot+4*(generation%8)
 }
 setRelief(0)
 // Asa de extracción. El centro del tramo libre es también el blanco
 // de la mano del compañero en coordenadas locales del chaleco.
 part(torso,0,.475,.25,.184,.028,.018,0xbaa06a)
 part(torso,0,.475,.26,.092,.029,.006,cloth)
 for(const s of [-1,1]){
   part(torso,s*.096,.475,.232,.023,.031,.05,0xb19363).rotation.y=-s*.41
   part(torso,s*.105,.484,.215,.04,.051,.016,web)
   part(torso,s*.114,.49,.225,.012,.026,.006,trim)
 }
 for(let j=0;j<4;j++){
   part(torso,0,.217+.038*j,.22,.333,.025,.018,web)
   part(torso,(j-1.5)*.078,.24,-.17,.07,.163,.06,plate)
   part(torso,(j-1.5)*.078,.295,-.2,.069,.042,.02,cloth)
 }
 for(let j=-2;j<=2;j++)part(torso,.056*j,.273,.231,.012,.147,.008,armor)
 // Radio, botiquín, baterías y portacargadores identifican las parejas
 // también de perfil o con muy poca luz en el dorsal.
 if(slot===0||slot===3){
   const s=slot===0?-1:1
   part(torso,s*.181,.337,.176,.073,.18,.091,rubber)
   band(torso,s*.191,.515,.158,.01,slot?.195:.228,.01,cloth)
   part(torso,s*.18,.358,.225,.046,.029,.008,stripe)
   for(let j=0;j<3;j++)part(torso,s*.176,.281+.014*j,.225,.039,.006,.008,trim)
 }
 if(slot===2){
   part(torso,0,.258,.243,.208,.126,.062,0x426469)
   part(torso,0,.286,.278,.197,.01,.008,web)
   part(torso,0,.25,.28,.063,.022,.009,ivory)
   part(torso,0,.25,.28,.022,.063,.009,ivory)
 }else{
   for(let j=0;j<(slot===0?1:2);j++){
     const x=(slot===0?1:-1)*(.108-j*.077)
     part(torso,x,.256,.245,.07,.133,.052,cloth)
     part(torso,x,.295,.274,.066,.039,.014,web)
     part(torso,x,.283,.284,.031,.027,.007,trim)
   }
 }
 for(const s of [-1,1]){
   part(torso,.154*s,.44,.024,.071,.165,.313,cloth)
   part(torso,.154*s,.463,.181,.061,.039,.028,rubber)
   part(torso,.151*s,.481,.219,.047,.013,.012,stripe,4)
   part(torso,.154*s,.519,.023,.056,.018,.218,armor)
   part(torso,.154*s,.529,.061,.058,.012,.041,rubber)
   part(torso,.198*s,.06,.075,.084,.146,.115,plate)
   part(torso,.203*s,.089,.126,.087,.05,.02,web)
   // Los tirantes envuelven el hombro. Las correas caen sobre el costado.
   part(torso,s*.147,.483,.091,.069,.141,.198,web,7,-.62)
   part(torso,s*.194,.292,.082,.071,.168,.173,cloth,7)
   for(const y of [.244,.308])part(torso,s*.208,y,.068,.057,.029,.191,web)
   part(torso,s*.186,.142,.12,.087,.104,.12,rubber,7)
 }
 // El último agente lleva el repetidor del grupo y el segundo, la cuerda.
 if(slot===3){
   part(torso,-.115,.253,.248,.104,.206,.09,web,7)
   for(let i=0;i<4;i++)part(torso,-.115,.238+i*.019,.294,.065,.008,.01,trim)
   part(torso,-.115,.316,.293,.049,.014,.009,stripe)
   band(torso,-.148,.431,.225,.011,.24,.011,rubber)
 }else if(slot===1){
   for(let i=0;i<4;i++)band(torso,.091,.224+i*.021,.235,.122,.017,.107,0x877557)
   part(torso,.091,.257,.29,.032,.127,.012,web)
 }
 // Casco de intervención con visera elevada, orejeras, cámara y radio.
 ell(head,0,-.007,-.009,.209,.263,.224,web)
 part(head,0,.103,.009,.29,.132,.316,armor,6)
 band(head,0,.033,.007,.301,.034,.326,rubber)
 band(head,0,.058,.008,.298,.014,.324,stripe)
 part(head,0,.092,.15,.116,.053,.033,web,0,-.32)
 for(let j=0;j<slot+1;j++)part(head,(j-slot*.5)*.022,.095,.168,.014,.029,.008,stripe,4,-.24)
 ell(head,0,.008,-.095,.204,.094,.09,0x102330)
 part(head,0,.015,-.143,.157,.012,.007,trim)
 part(head,0,.092,-.14,.054,.048,.044,web)
 part(head,0,.092,-.162,.022,.021,.004,tape,4)
 ell(head,0,-.048,-.11,.101,.105,.101,cloth)
 for(const s of [-1,1]){
   ell(head,s*.115,-.009,0,.063,.126,.103,rubber)
   ell(head,s*.134,-.012,0,.043,.106,.087,armor)
   band(head,s*.151,-.004,0,.056,.01,.056,trim).rotation.z=pi/2
   part(head,s*.105,.101,0,.055,.037,.148,web)
   part(head,s*.108,.121,.011,.025,.006,.064,stripe)
   part(head,s*.135,.102,-.018,.009,.011,.072,trim)
 }
 part(head,0,.045,.17,.112,.017,.01,stripe,4)
 part(head,.117,-.043,-.076,.008,.009,.152,trim,0,-.32)
 ell(head,.113,-.067,-.142,.026,.026,.047,rubber)
 for(const s of [-1,1]){
   // Carril para la linterna y anclajes curvos de la correa del casco.
   part(head,.128*s,.07,.034,.026,.029,.139,web,0,-.12)
   part(head,.093*s,.125,.065,.021,.013,.151,rubber,0,.41)
   part(head,.095*s,.082,.128,.023,.091,.014,rubber,0,.45)
   part(head,.097*s,-.019,.074,.029,.107,.021,cloth,0,.3)
   if(s===side&&slot!==2){
     part(head,.146*s,.091,.014,.042,.117,.042,rubber,2,pi/2)
     part(head,.146*s,.091,-.052,.033,.014,.033,ivory,2,pi/2)
   }
 }
 // Carabina de apoyo con culata corta, punto luminoso y linterna.
 part(gun,0,0,-.11,.073,.125,.334,rubber)
 part(gun,0,.019,-.387,.065,.079,.239,cloth)
 part(gun,0,.055,-.237,.04,.012,.49,trim)
 for(let i=0;i<8;i++)part(gun,0,.067,-.27-i*.029,.046,.013,.014,web)
 part(gun,0,-.102,-.188,.047,.151,.07,web,0,.17)
 part(gun,0,-.072,-.062,.049,.105,.044,web,0,-.31)
 part(gun,0,.096,-.13,.063,.071,.087,web)
 part(gun,0,.096,-.086,.046,.048,.004,0x205b72)
 part(gun,0,0,.114,.053,.048,.14,plate)
 part(gun,0,-.025,.171,.06,.121,.035,rubber)
 part(gun,0,.006,-.562,.033,.161,.033,rubber,2,pi/2)
 part(gun,0,.006,-.619,.046,.085,.046,plate,2,pi/2)
 part(gun,.038,.018,-.444,.042,.144,.042,web,2,pi/2)
 part(gun,.038,.018,-.518,.034,.011,.034,ivory,2,pi/2)
 const muzzle=bone(gun,0,.006,-.67)
 const limbs=[-1,1].map(s=>{
   const thigh=bone(suit),shin=bone(suit),knee=bone(suit),boot=bone(suit)
   const upper=bone(suit),lower=bone(suit),hand=bone(suit),elbow=bone(suit)
   thigh.leg=true
   part(thigh,0,.016,0,.196*build,1.16,.211,cloth,5,pi)
   part(thigh,s*.103,.055,.012,.039,.233,.124,web)
   part(thigh,s*.125,.128,.012,.014,.057,.114,rubber)
   band(thigh,0,.032,0,.218,.119,.237,web)
   part(thigh,s*.091,.05,0,.055,.34,.135,plate)
   part(shin,0,0,0,.158*build,1.15,.168,cloth,5,pi)
   band(shin,0,.039,0,.156,.137,.178,rubber)
   ell(knee,0,0,0,.152,.174,.173,cloth)
   ell(knee,0,0,-.064,.158,.174,.093,plate)
   for(const i of [-1,1])part(knee,0,.027*i,-.105,.086,.013,.01,web)
   band(boot,0,.084,0,.154,.047,.163,web)
   band(boot,0,.02,0,.147,.178,.158,rubber)
   ell(boot,0,-.041,-.053,.155,.124,.289,rubber)
   part(boot,0,-.086,-.051,.148,.03,.269,web)
   for(let i=0;i<3;i++)part(boot,0,-.017+i*.023,-.107+i*.012,.094,.011,.022,cloth)
   // El eje local va del hombro (-Y) al codo (+Y).
   part(upper,0,0,0,.17*build,1.2,.177,paint,5,pi)
   ell(upper,0,-.402,0,.191*build,.7,.201,paint)
   part(upper,.009*s,-.361,0,.203*build,.521,.211,armor,7)
   band(upper,0,-.11,0,.184*build,.088,.19,stripe)
   ell(upper,s*.091,-.31,.004,.04,.364,.116,web)
   ell(upper,s*.104,-.31,.006,.025,.217,.076,slot<2?gold:stripe)
   part(lower,0,0,0,.143*build,1.16,.15,paint,5,pi)
   band(lower,0,.292,0,.131*build,.181,.141,rubber)
   ell(elbow,0,0,.015,.133,.144,.146,web)
   ell(hand,0,0,0,.11,.115,.148,rubber)
   ell(hand,s*.044,0,0,.035,.07,.113,plate)
   for(let j=-1;j<3;j++)ell(hand,s*.016,.026*j-.013,-.051,.083,.031,.069,rubber)
   ell(hand,-s*.045,.031,-.018,.046,.041,.103,web)
   for(const side of [-1,1]){
     part(boot,.067*side,-.064,-.072,.013,.036,.174,cloth)
     for(let j=0;j<6;j++)part(boot,.07*side,-.086,-.146+j*.038,.014,.029,.021,rubber)
   }
   return {s,thigh,shin,knee,boot,upper,lower,elbow,hand}
 })
 const aim=V(),offset=V(),shoulder=V(),hip=V(),point=V(),q=new T.Quaternion(),strap=V()
 const sling=new T.Quaternion().setFromEuler(new T.Euler(-.42,1.48,0,'YXZ'))
 const gunRest=new T.Quaternion(),rot=new T.Euler()
 const mix=(a,b,k)=>a+(b-a)*k
 let recoil=0,phase=side*1.58+slot*1.32,approach=0,duck=0,lastX,lastZ,move=0,yaw
 let listen=0,signal=0,flinch=0,focus=0
 function pose(g,dt,active,target,suspect,pair){
   const {camera:c,terminal,phase:state,reduced}=g
   const a=g.allies[slot],e=g.evac
   setRelief(a.generation)
   const hit=e?.casualty===slot,helper=e?.helper===slot
   const life=e?.time||0
   // Ambos vuelven a una postura de carrera detrás del campo de visión.
   const down=hit?ease(life/.54)*(1-ease((life-3.32)/.63)):0
   const grip=helper?ease((life-.44)/.48)*(1-ease((life-3.13)/.33)):0
   const leanIn=helper?ease((life-.16)/.62)*(1-ease((life-3.28)/.41)):0
   const stow=Math.max(down,leanIn)
   const hauling=!reduced&&e?ease((life-1.18)/.34)*(1-ease((life-2.78)/.35)):0
   const step=sat((life-1.18)/1.95)
   const pace=pi*5*ease(step*(.49+.51*step))
   const inspect=g.sector.index===17,run=state==='travel'&&!reduced,clear=state==='clear'
   const assisting=a.ready&&active&&active.slot===slot
   const arrest=terminal&&g.custodian===slot&&(state==='task'||clear)
   const secure=clear&&arrest
   const t=reduced?0:g.t
   if(arrest)approach=reduced?1:Math.min(1,approach+dt*1.47)
   const close=ease(approach)
   let {x,z}=a
   if(arrest){
     x+=(suspect.x+suspect.sign*.654-x)*close
     z+=(suspect.z+.321-z)*close
   }
   if(lastX===undefined){lastX=x;lastZ=z}
   const distance=Math.hypot(x-lastX,z-lastZ)
   lastX=x;lastZ=z
   if(!reduced)phase+=Math.min(.46,distance*4.71)
   move+=((reduced?0:sat(distance/Math.max(.0001,dt)*.87))-move)*(1-Math.exp(-12*dt))
   const evade=g.inbound?.slot===slot&&!reduced
   if(g.armorContact===slot&&!reduced)recoil=1 // Sólo la placa alcanzada.
   else recoil=Math.max(0,recoil-5.3*dt)
   const aside=active&&!assisting&&!reduced?1:0
   // El escolta de retaguardia escucha el parte o guía al evacuado por su
   // flanco. La intercomunicación se corta al disparar o ayudar al herido.
   const free=!reduced&&!assisting&&!arrest&&!helper&&!hit
   const lane=free&&!a.front&&state==='fight'&&!terminal&&g.allies[slot-2].yield>.2
   const guiding=lane&&side>0
   const radio=free&&(lane&&side<0||slot===3&&inspect||e&&!a.front&&life>.17&&life<1.49||slot===0&&clear&&g.transition<.77)
   const flash=g.dazzle&&g.dazzle.age<.45
   const threatened=flash||target&&target.flash>.27&&side*target.x>0||g.lockOn?.slot===slot
   const react=free&&state==='fight'&&threatened
   listen+=((radio&&!guiding&&!react?1:0)-listen)*(1-Math.exp(-dt*10))
   signal+=((guiding&&!react?1:0)-signal)*(1-Math.exp(-dt*8))
   flinch+=((react?1:0)-flinch)*(1-Math.exp(-dt*(react?23:5)))
   if(!free)signal=listen=flinch=0
   const targeting=free&&target&&(target.warn||target.throwing||g.inbound?.source===target)
   focus+=((targeting?1:0)-focus)*(1-Math.exp(-dt*7))
   const scan=reduced?0:Math.sin(t*(1.07+.14*slot)+slot*1.93+g.sector.index*.53)
   const settle=free?(1-focus)*(.5+.5*scan):0
   const lean=evade?.68:assisting?0:!run&&!arrest&&!inspect&&!clear?
     Math.max((g.cover||0)*(a.front?1:.73),a.space*.61,.45*aside,
       [.43,.68,.06,.21][slot]+.18*settle,.93*flinch,.45*signal):0
   duck+=((reduced?0:lean)-duck)*(1-Math.exp(-11*dt))
   suit.position.set(x,0,z)
   const deadZone=inspect||state==='task'||clear
   if(arrest)aim.set(suspect.x,1.33,suspect.z)
   else if(inspect&&!g.exit)aim.set(c.x,c.y,c.z)
   else if(g.exit)aim.set(g.exit.x,1.47,-g.exit.depth)
   else if(target&&!deadZone)aim.set(target.x,target.y+target.weak-(target.duck||0)*.4,target.z)
   else aim.set(side*.6,1.38,-10)
   aim.sub(suit.position)
   const turn=Math.atan2(-aim.x,-aim.z)
   if(yaw===undefined||reduced||assisting)yaw=turn
   else yaw+=Math.atan2(Math.sin(turn-yaw),Math.cos(turn-yaw))*(1-Math.exp(-dt*9))
   suit.rotation.y=mix(yaw,hit?side*.053:0,stow)
   const breath=reduced?0:Math.sin(t*(2.9+.19*slot)+slot*2.12)
   const bounce=.022*move*Math.cos(phase*2)+.006*breath
   const sag=hauling*Math.cos(2*pace)
   const pulled=ease((life-.94)/.36)
   const hips=mix(mix(.916+stature+bounce-.066*move-.251*duck-.049*close,
     .204+.029*pulled+.011*sag,down),.602+.044*pulled+.018*sag,leanIn)
   const stride=Math.sin(phase)*move
   const balance=(.027*stride+side*(.029*settle-.032*signal-.04*flinch))*(1-stow)
   torso.position.set(balance,hips,0)
   const pulse=assisting&&!reduced?(active.duration-active.remaining)% .17:1
   const kick=pulse<.087?1-pulse/.087:0
   const twist=side*(.14-.09*pulled)
   torso.rotation.set(mix(-.15-.15*move-.25*duck-.18*Number(evade)*duck+.045*kick+.12*Number(inspect)+.134*recoil-.13*flinch,
     hit?.77-.22*pulled+.027*sag:-.74+.18*pulled-.045*sag,stow),
     mix(-.16+.105*stride-side*recoil*.15+side*(.165*settle+.28*signal),hit?twist:-.039*side,stow),
     mix(.057*stride-.11*side*recoil+side*(.11*signal-.07*focus+.087*flinch),hit?-.62*twist:.045*hauling*Math.sin(pace),stow))
   const pitch=Math.atan2(aim.y-hips-.46,Math.hypot(aim.x,aim.z))
   const low=assisting||deadZone?0:Math.max(a.front?0:(.39+.19*settle+.084*breath+.145*Number(evade))*(1-focus),.64*signal,.59*listen,.51*flinch)
   const sweep=free?.22*scan*(1-focus)+.26*side*aside+.81*side*signal-.48*listen+.34*side*flinch:0
   head.rotation.set(mix(-torso.rotation.x+.71*pitch-.23*listen-.35*flinch-.18*signal,hit?-.32-.13*pulled:.045+.28*pulled,stow),
     mix(-torso.rotation.y+sweep,side*(hit?.26:.15),stow),
     mix(-.039+.161*side*recoil+.27*listen,hit?-.21*side:.06,stow))
   torso.updateMatrix()
   suit.updateMatrix()
   a.mark??=V()
   a.mark.set(-.214*side,.406,.026).applyMatrix4(torso.matrix).applyMatrix4(suit.matrix)
   strap.set(0,.475,.25).applyMatrix4(torso.matrix).applyMatrix4(suit.matrix)
   gun.position.set((deadZone?.202:.126)+balance,hips+.437-.149*duck-.12*low,-.247+.034*kick)
   gun.position.lerp(offset.set(.144,.294,-.258).applyMatrix4(torso.matrix),stow)
   // La pareja trasera deja libre la cara del viajero al mostrar la salida.
   const downrange=pitch+.087*kick-.16*move-.15*recoil-low
   gun.quaternion.setFromEuler(rot.set(deadZone?-1.02:mix(downrange,-1.17,Math.max(signal,listen)),0,0))
   gun.quaternion.slerp(gunRest.copy(torso.quaternion).multiply(sling),stow)
   // Acercar la carabina al pecho si el guardamanos excede el alcance.
   // Se conserva la dirección de tiro, incluso al bajar el arma.
   shoulder.set(-.219,.436,0).applyMatrix4(torso.matrix)
   offset.set(-.022,-.064,-.338).applyQuaternion(gun.quaternion).add(gun.position).sub(shoulder)
   const reach=offset.length()
   if(reach>.612)gun.position.addScaledVector(offset,(.612/reach-1)*(1-stow))
   gun.updateMatrix()
   for(const {s,thigh,shin,knee,boot,upper,lower,elbow,hand} of limbs){
     const lift=Math.max(0,s*Math.cos(phase))*move
     boot.position.set(s*(stance+.049*duck),.103+.138*lift,s*((stance-.01)*(1-move)+.319*stride+.128*duck))
     if(hit){
       // Los talones siguen el suelo. Las piernas se extienden con el tirón.
       boot.position.lerp(offset.set(s*(.204+.032*pulled),.115,-.55-.114*s*side-(.166-.052*s*side)*pulled+.012*sag),down)
     }else if(helper){
       boot.position.lerp(offset.set(s*.228,.103+.091*hauling*Math.max(0,-s*Math.cos(pace)),
         s*(.194-.28*hauling*Math.sin(pace))),leanIn)
     }
     boot.rotation.set(mix(-.32*lift,1.02+.15*s*side,down),-s*.26*stow,.093*s*down)
     hip.set(s*.095*build+balance,hips,0)
     knee.position.copy(bend(thigh,shin,hip,boot.position,.435+.5*stature,s))
     knee.rotation.x=.81*down
     shoulder.set(s*.219,.436,0).applyMatrix4(torso.matrix)
     hand.position.set(s===1?0:-.022,-.064,s===1?-.056:-.338).applyMatrix4(gun.matrix)
     if(hit){
       if(s===side)offset.set(side*.175,.231,-.212).applyMatrix4(torso.matrix)
       else offset.set(s*.383,.108+.028*pulled,.184+.054*hauling*Math.sin(pace))
       hand.position.lerp(offset,down)
     }else if(helper){
       // Resolver en el espacio local del rescatista contra el asa ya
       // animada. No integrar otra copia de la posición del herido.
       offset.copy(pair.strap).sub(suit.position).applyQuaternion(q.copy(suit.quaternion).invert())
       offset.x+=s*.049
       hand.position.lerp(offset,grip)
     }else if(s===-1&&arrest){
       offset.set(side*.173,1.356-suspect.duck*.35,.061)
       offset.add(aim).sub(point.set(0,1.33,0)).applyQuaternion(q.copy(suit.quaternion).invert())
       hand.position.lerp(offset,close*(secure?1:.56))
     }else if(s<0&&free){
       if(listen)hand.position.lerp(offset.set(-.173,.63,-.029).applyMatrix4(torso.matrix),listen)
       if(signal){
         const beckon=Math.sin(7.3*t+slot)
         hand.position.lerp(offset.set(-.537,.416+.14*beckon,-.15+.227*beckon).applyMatrix4(torso.matrix),signal)
       }
     }
     elbow.position.copy(bend(upper,lower,shoulder,hand.position,.317,s))
     hand.quaternion.copy(gun.quaternion)
     if(s<0)hand.quaternion.slerp(torso.quaternion,Math.max(signal,listen,grip,close))
   }
   return pulse<.055&&assisting&&!deadZone
 }
 return {pose,muzzle,suit,side,slot,strap,limbs}
}

export function squad(scene,g){
 if(g.sector.index<17)return {update(){},dispose(){}}
 const root=new T.Group(),rig=new T.Group()
 scene.add(root)
 const kit=atelier(root,g.sector.index),agents=g.allies.map(a=>officer(rig,kit.part,a.side,a.slot))
 kit.finish()
 const bolt=new T.Mesh(new T.CylinderGeometry(.006,.012,1,5),new T.MeshBasicMaterial({
   color:0x92defe,transparent:true,opacity:.84,depthWrite:false,blending:T.AdditiveBlending
 }))
 root.add(bolt)
 const shade=new T.InstancedMesh(new T.PlaneGeometry(1.17,.87),new T.ShaderMaterial({
   vertexShader:'varying vec2 v; void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 v; void main(){gl_FragColor=vec4(.004,.007,.011,.73*exp(-4.*dot(v,v)));}',
   transparent:true,depthWrite:false
 }),agents.length*3)
 shade.frustumCulled=false
 root.add(shade)
 const plane=new T.Matrix4().makeRotationX(-pi/2),spread=V(),sole=V()
 const from=V(),to=V()
 let eventBurst,burstOn=false
 function update(g,dt,events=[]){
   for(const e of events)if(e.name==='squad')eventBurst={slot:e.slot,side:e.side,duration:e.duration,remaining:e.duration,u:e.u}
   const active=g.phase==='fight'?(g.squad||eventBurst):null
   if(eventBurst&&(eventBurst.remaining-=dt)<=0)eventBurst=null
   let suspect,target=active?.u
   if(target?.hp<=0)target=null
   for(const u of g.units){
     if(u.kind==='suspect')suspect=u
     if(!target&&!u.friend&&u.hp>0&&u.age>=0&&!u.inside)target=u
   }
   if(suspect&&(g.phase==='task'||g.phase==='clear')&&g.custodian==null){
     const seat=suspect.sign===1?1:0
     g.custodian=g.allies[seat].ready?seat:g.allies[seat+2].ready?seat+2:1-seat
   }
   let muzzle
   for(const a of agents){
     // Solo un tirador hace apoyo. Los otros conservan sus sectores.
     let watch=target,risk=Infinity
     if(!active||a.slot!==active.slot)for(const u of g.units){
       if(u.friend||!u.hp||u.age<0||u.inside||active?.u===u)continue
       const priority=Math.max(0,u.next)+(a.slot<2?.59:.23)*Math.abs(a.side*3.1-u.x)+(a.slot>=2&&u.kind!=='drone'?.86:0)
       if(priority<risk){watch=u;risk=priority}
     }
     if(a.pose(g,dt,active,watch,suspect,agents[a.slot-2]))muzzle=a.muzzle
   }
   g.armorContact=null
   rig.updateMatrixWorld(true);kit.draw()
   for(let i=0;i<agents.length;i++){
     const {x,z}=agents[i].suit.position
     const flat=g.evac?.casualty===i?ease(g.evac.time/.53)*(1-ease((g.evac.time-3.28)/.38)):0
     shade.setMatrixAt(i,plane.makeRotationX(-pi/2).scale(spread.set(1+flat*.13,1+flat*1.41,1)).setPosition(x,.023,z-.14*flat))
     // El apoyo estrecho acompaña a cada suela, también al cargar al
     // compañero. Al despegar el pie se recoge dentro de la penumbra.
     for(let j=0;j<2;j++){
       const foot=agents[i].limbs[j].boot.matrixWorld,e=foot.elements
       sole.set(0,-.078,-.051).applyMatrix4(foot)
       const support=1-T.MathUtils.smoothstep(sole.y,.033,.168)
       const yaw=Math.atan2(e[8],e[10])
       const c=Math.cos(yaw),s=Math.sin(yaw)
       plane.set(.34*support*c,-.57*support*s,0,sole.x,
                  0,0,1,.018,-.34*support*s,-.57*support*c,0,sole.z,0,0,0,1)
       shade.setMatrixAt(agents.length+2*i+j,plane)
     }
   }
   shade.instanceMatrix.needsUpdate=true
   bolt.visible=!!(muzzle&&target&&target===active?.u&&target.hp>0&&!g.reduced)
   g.policeMuzzle=null
   if(bolt.visible){
     from.setFromMatrixPosition(muzzle.matrixWorld)
     to.set(target.x,target.y+target.weak-target.duck*.4,target.z)
     bolt.visible=clearPulse(g,from.x,from.y,from.z,to.x,to.y,to.z)
     if(bolt.visible){
       span(bolt,from,to)
       if(!burstOn)g.policeMuzzle={from,to}
     }
   }
   burstOn=bolt.visible
 }
 function dispose(){
   root.removeFromParent();kit.dispose()
   for(const m of [bolt,shade]){m.geometry.dispose();m.material.dispose()}
   shade.dispose()
 }
 update(g,0)
 return {update,dispose,agents}
}
