import * as T from 'three'
import {complexion} from './expression.js'
import {civilFace} from './civil-face.js'
import {civilGroom} from './civil-groom.js'
import {canSee,defiance,react} from './defiance.js'
import {crowdHands} from './civil-hands.js'
import {perfilGrada} from '../gnm/grada.js'

const {sin,cos,PI}=Math
const sat=x=>Math.min(1,Math.max(0,x)),V=()=>new T.Vector3()
const coats=[0xba7349,0x52647a,0x92536a,0x679588,0x694f50,0xbda585,0x5779a3,0x868489,0x597068,0x7b6386,0xae8b56]
const tones=[0xbc815e,0x764630,0xe3ad85,0x9d6448,0xcc9870]
const hair=[0x493229,0x191416,0xa29583,0x271e1a,0x583322,0x302425]
const boots=0x161c22,strap=0x292d34

function outboard(g,side,z,x){
 for(const bay of g.docks||[]){
   if(side*bay.x>0&&Math.abs(z-bay.z)<1.59)x=Math.max(x,Math.abs(bay.x)+bay.w*.5+.36)
 }
 return x
}

// El pasaje de fondo nunca ingresa en g.units. Las salidas sólo usan
// corredores laterales despejados. Los grupos de altura quedan en su piso.
function extras(g){
 const cast=[],queue=[],{index:i,m,s,people}=g.sector
 if(!people||g.terminal)return cast
 function add(x,z,job,y=0,exit=false){
   const n=cast.length,seed=i*29+n*17
   if(!y)x=(Math.sign(x)||1)*outboard(g,Math.sign(x)||1,z,Math.abs(x))
   cast.push({x,y,z,job,exit,seed,side:Math.sign(x)||1,scale:.889+.155*(.5+.5*sin(seed*3.61)),
     width:.87+.279*(.5+.5*sin(seed*1.119)),chest:.898+.229*(.5+.5*cos(seed*3.115)),
     wave:0,shade:0,haze:0,answer:0,
     haste:.5+.5*cos(seed*1.83),scatter:.5+.5*sin(seed*1.05),startle:0,
     delay:.16+.39*(.5+.5*cos(seed*4)),phase:seed*1.31,duck:0,turn:0,speed:0,fear:0,flight:0,
     watch:0,brace:0,reach:0,shoulder:V(),bearing:0,temper:.5+.5*sin(seed*.312+z)})
 }
 // Separar la fila del umbral de quienes esperan en el andén lateral.
 // La distancia se mide desde la puerta por la que viene el relevo.
 function atDoor(x,depth){
   add(x,g.access.z+depth,'queue')
   queue.push(cast[cast.length-1])
 }
 if(m===0){
   for(const a of [-1,1]){
     for(let j=0;j<10;j++){
       if(j===2+(a+s+1)%3||j===6+(2*s+a+1)%3)continue
       const boarding=s===1&&a<0
       const x=3.682+.334*sin(2.31*j+a+s*.53)+(j>4?.11*cos(j*1.53):0)
       const z=-6.12-1.09*j-.42*(a>0)+.209*cos(j*2.01+a)
       add(a*x,z,boarding?'queue':(j+s)%4?'travel':'porter',0,!boarding)
       if(!i&&a<0&&j===1)cast[cast.length-1].hesitate=3.62
     }
     for(let j=0;j<4;j++)atDoor(a*(.71+j*.79),2.23-.56*sin(j*1.67+a))
   }
   for(let j=0;j<7;j++)add(1.59-1.53*s-3.73+j*1.26,-19.24,'rail',4.47)
 }else if(m===1){
   for(const x of [-6,-5.1,-3.4,2.8,3.7,4.9])add(x,-18,'rail',4.58)
 }else if(m===2){
   // Mismo paso de los módulos y cojines de carriage() en world.js.
   for(const a of [-1,1])for(let j=4;j<=7;j++)for(let b=0;b<3;b++){
     if((j*3+b+s*2+a)%7===0)continue
     add(4.61*a,4.4-2.34*j-.52-.664*b,'seat')
   }
   for(const a of [-1,1])for(let j=0;j<3;j++){
     if(s===1&&a<0)continue
     atDoor(a*(1.18+.78*j),.99)
   }
   const side=i===6?1:-1
   add(side*3.73,-7.92,'aid',0,true)
   add(side*3.78,-9.68,'travel',0,true)
 }else if(m===4||m===5){
   for(const a of [-1,1]){
     for(let j=0;j<(i===12?8:6);j++){
       // Los vecinos del cerco esperan al costado de la entrada a Coordinación.
       if(i===16&&a>0&&j>=3)continue
       const lead=j===0&&i!==12
       add(a*(3.94+.173*cos(j*2.7+a)), -6.16-j*.98-.25*(a>0)+.092*sin(2*j+a),lead?'aid':j%3?'travel':'porter',0,i===12||j<(a<0?2:3))
     }
     if(i===12)for(let j=0;j<4;j++)atDoor(a*(.64+j*.74),1.83)
   }
 }else if(m===6&&s===1){
   for(let j=-5;j<=5;j++){
     if(j===-2||j===3)continue
     add(1.062*j+.153*sin(j*1.64),-13.84+.21*cos(j*2.44),j%4?'rail':'aid',3.89)
   }
 }else if(m===7){
   // El borde del depósito más próximo está a 4,66 m del eje. Agrupar
   // al personal en los huecos de servicio, fuera de la calle de máquinas.
   function worker(x,z,role,size,color,helmet=0){
     add(x,-z,role==='medic'?'aid':role==='meter'?'lab':'crew')
     const p=cast.at(-1)
     p.work=role;p.scale=size;p.uniform=color;p.helmet=helmet
     p.crouch=0;p.stationX=x;p.stationZ=-z
     return p
   }
function assist(a,b){a.protect=b;b.guided=true;b.helper=a;b.contact=V()}
   if(i===21){
     // A la izquierda una operaria señala el acceso. Más atrás atienden
     // a un compañero. En la otra banda se repliegan hacia la bomba.
     worker(-4.12,6.33,'marshal',1.035,0xc3672d,0xf1e6c8)
     const nurse=worker(-3.84,10.72,'medic',.954,0x316882)
     assist(nurse,worker(-4.24,11.32,'down',1.015,0xa99d82,0xe7a83d))
     worker(-3.89,12.98,'radio',1.07,0x364960)
     const helper=worker(3.77,7.81,'medic',1.064,0xb9cdce,0xe1efea)
     assist(helper,worker(4.16,7.18,'down',.911,0x83382b))
     worker(4.02,8.95,'look',.979,0x374f63,0xd8873e)
     worker(4.21,11.92,'brace',.902,0x5f846e)
     worker(3.74,12.79,'signal',1.019,0xd49f48,0x344151)
   }else{
     // Segundo encuentro. Los dos técnicos con medidor conservan sus
     // posiciones de lanzamiento y las vías libres hasta el escáner.
     worker(-4.107,6.616,'brace',.935,0x975c42)
     worker(-4.107,7.244,'meter',1.039,0x607d87,0xe5ae47)
     worker(-4.024,9.42,'radio',1.068,0xc9ba90)
     const helper=worker(-3.79,11.48,'medic',1.022,0x497269,0xf5e7cf)
     assist(helper,worker(-4.224,12.067,'down',.967,0x435877))
     worker(-4.13,13.024,'brace',.932,0x7b695c,0xcc7b34)
     worker(4.107,6.364,'signal',1.012,0x32537e,0xe9f2f4)
     worker(3.922,7.254,'meter',.91,0xabb3bc,0xd17528)
     worker(4.11,9.925,'look',.981,0x927757,0xa7b9bc)
     worker(3.777,11.06,'marshal',1.073,0xb66537)
   }
 }
 // Despejar las dos hojas y las jambas durante la aproximación de Vector.
 // Toda la fila avanza con el mismo reloj para que nadie se cruce.
 queue.sort((a,b)=>a.x-b.x)
 const door=g.access.x,margin=m===2?2.46:g.access.w*.5+.38
 const left=queue.filter(p=>p.x<door).length
 queue.forEach((p,j)=>{
   p.origin=p.x
   p.aside=j<left?Math.min(p.x,door-margin-(left-1-j)*.701):Math.max(p.x,door+margin+(j-left)*.701)
   p.moved=0
 })
 // La galería elevada tiene su propia vía de escape. El personal más
 // alejado abandona el claro antes que quienes esperan bajo la baranda.
 for(const a of [-1,1]){
   const rail=cast.filter(p=>p.y>0&&p.side===a).sort((p,q)=>a*(q.x-p.x))
   rail.forEach((p,j)=>{
     const edge=m===6?5.62:m===1?6.4:5.22
     p.origin=p.x
     p.aside=a*Math.max(Math.abs(p.x),edge-.74*j)
   })
 }
 // Elegir parejas alcanzables. La separación entre butacas corresponde
 // al decorado. En las demás zonas sólo se modifica el rumbo del torso.
 for(let j=1;j<cast.length;j++){
   const p=cast[j],other=cast[j-1]
   if(p.work||p.exit||other.exit||other.protect||other.guided||p.y!==other.y||p.side!==other.side||p.aside!==undefined||other.aside!==undefined)continue
   if(Math.hypot(p.x-other.x,p.z-other.z)>.93||p.job==='porter'||other.job==='porter')continue
   if(p.job!=='seat'&&other.job!=='aid'&&p.temper<.4)continue
   if(other.job==='aid'){other.protect=p;p.guided=true}
   else {p.protect=other;other.guided=true}
 }
 // Objetos personales visibles desde la entrada en escena. Sólo unos
 // pocos testigos se enfrentan al escáner en todo el recorrido.
 for(const p of cast){
   const item=p.hesitate?'thermos':i===6&&p.job==='aid'?'pack':
     i===13&&p.job==='aid'?'tool':i===16&&p.job==='travel'&&p.z>-8?'radio':
     i===23&&p.job==='lab'&&p.z>-9?'meter':null
   if(!item)continue
   p.hand=V()
   p.gripItem=item
   p.carried={item,pos:p.hand,roll:0}
 }
 return cast
}

// Lotes por perfil, con color por instancia. Los pliegues de una manga
// siguen al codo y la parte baja del abrigo responde a la zancada.
function wardrobe(root,total,q,rain){
 const mats=[],batches=[]
 const hands=crowdHands(root,q,total)
 function batch(geo,n,mat=new T.MeshStandardMaterial({roughness:.81})){
   const b=new T.InstancedMesh(geo,mat,total*n)
   b.frustumCulled=false;b.instanceMatrix.setUsage(T.DynamicDrawUsage)
   root.add(b);batches.push(b);mats.push(mat)
   return b
 }
 const lathe=points=>new T.LatheGeometry(points.map(([x,y])=>new T.Vector2(x,y)),q?10:7)
 const ball=batch(new T.SphereGeometry(1,q?8:6,q?5:4),45)
 const box=batch(new T.BoxGeometry(),21)
 const coat=batch(lathe([[0,0],[1,0],[.98,.06],[.87,.26],[.83,.44],[.86,.49],
   [.98,.78],[1,.88],[.78,.95],[.34,1.017],[0,1.017]]),1)
 const drape=new T.InstancedBufferAttribute(new Float32Array(total),1)
 drape.setUsage(T.DynamicDrawUsage)
 coat.geometry.setAttribute('drape',drape)
 const sleeve=batch(lathe([[0,-.62],[.74,-.56],[1,-.4],[.95,-.15],[.84,.15],[.9,.24],
   [.79,.32],[.81,.39],[.68,.52],[.45,.57],[0,.59]]),8)
 const faces=[0,1,2].map(i=>{
   if(!q)return batch(perfilGrada(T,i),1,complexion())
   const head=civilFace(null,i+1,q)
   head.material.userData.rain.value=rain?1:0
   return batch(head.geometry,1,head.material)
 })
 const scalps=faces.map(({geometry},i)=>{
   const piece=civilGroom(geometry,0xffffff,[1,2,3][i],q,i,true)
   piece.material.userData.swing.value.w=rain?1:0
   return batch(piece.geometry,1,piece.material)
 })
 const shade=batch(new T.PlaneGeometry(),3,new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   vertexShader:'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 p;void main(){gl_FragColor=vec4(.003,.005,.01,.56*exp(-3.91*dot(p,p)));}'
 }))
 const local=new T.Object3D(),piece=new T.Object3D(),body=new T.Matrix4(),face=new T.Matrix4()
 const color=new T.Color(),up=V().set(0,1,0),dir=V(),mid=V(),a=V(),b=V()
 function push(batch,base,c){
   piece.updateMatrix();piece.matrix.premultiply(base)
   batch.setMatrixAt(batch.count,piece.matrix)
   if(c!==undefined)batch.setColorAt(batch.count,color.set(c))
   batch.count++
 }
 function part(batch,base,x,y,z,w,h,d,c,pitch=0,yaw=0,roll=0){
   piece.position.set(x,y,z);piece.scale.set(w,h,d);piece.rotation.set(pitch,yaw,roll)
   push(batch,base,c)
 }
 function link(start,end,r,c){
   piece.position.copy(start).lerp(end,.5)
   piece.scale.set(r,dir.subVectors(end,start).length(),r*1.025)
   piece.quaternion.setFromUnitVectors(up,dir.normalize())
   push(sleeve,local.matrix,c)
 }
 function bend(sign,r,col,length,leg){
   const d=dir.subVectors(b,a).length()
   dir.normalize()
   if(d>2*length)b.copy(a).addScaledVector(dir,2*length)
   mid.set(sign*(leg?.09:.58),leg?0:-1,leg?1:-.6)
   mid.addScaledVector(dir,-mid.dot(dir)).setLength(Math.sqrt(Math.max(0,length*length-.25*d*d)))
   mid.addScaledVector(dir,Math.min(length,d*.5)).add(a)
   link(a,mid,r,col);link(mid,b,r*.85,col)
   part(ball,local.matrix,mid.x,mid.y,mid.z,r*.89,r,r*.91,col)
 }
 // Tejido con dobleces en coordenadas locales. La variación de fase depende
 // de cada pasajero para evitar una fila de abrigos con costuras idénticas.
 for(const b of [coat,sleeve]){
   b.material.customProgramCacheKey=()=>b===coat?'vz-faldon':'vz-mangas'
   b.material.onBeforeCompile=s=>{
     const def='varying vec2 weaveUV;varying float cut;\n'
     s.vertexShader=def+(b===coat?'attribute float drape;\n':'')+s.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       cut=instanceColor.g*18.;
       weaveUV=uv;
       float f=sin(position.y*32.+cut+2.*position.x)*sin(position.y*7.+position.z);
       transformed.xz*=1.+.039*f;
       ${b===coat?'transformed.z+=drape*pow(1.-uv.y,3.);':''}`)
     s.fragmentShader=def+s.fragmentShader.replace('#include <color_fragment>',`
       #include <color_fragment>
       float seam=abs(fract(weaveUV.x*2.+.5)-.5);
       float thread=sin(weaveUV.y*78.+sin(weaveUV.x*12.566+cut)*3.);
       float ao=1.-.24*exp(-seam*63.)-.14*pow(max(0.,thread),3.);
       diffuseColor.rgb*=ao;
       ${b===coat?`
       float opening=abs(fract(weaveUV.x+.5)-.5);
       float lapel=.19*smoothstep(.59,.95,weaveUV.y);
       float edge=abs(opening-lapel);
       diffuseColor.rgb*=1.-.36*exp(-39.*edge);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.049,.057),
         (1.-smoothstep(lapel-.013,lapel+.013,opening))*smoothstep(.59,.68,weaveUV.y));`:''}
     `)
   }
 }
 function person(p,t,sway){
   const {side,seed:k,job,scale,duck,turn,speed,phase,width,chest}=p
   const seated=job==='seat',work=job==='lab'||job==='rail',aid=job==='aid'
   const run=sat(speed/3.33),step=sin(phase)*run,breath=sin(t*2.53+k)
   const cap=p.work?!!p.helmet:work||k%7===3,pack=p.work?aid||p.work==='radio':!seated&&k%3===1
   const top=p.uniform??(work?(job==='lab'?[0xbed0cc,0x7b969a,0x9fb9ba][k%3]:0xd28a35):aid?0x438078:coats[k%coats.length])
   const skin=tones[k%5],pants=[0x243245,0x343539,0x48403f,0x354554][k%4],locks=hair[k%6]
   const kneel=p.crouch||0
   local.position.set(p.x,p.y,p.z)
   local.rotation.y=turn;local.scale.setScalar(scale);local.updateMatrix()
   const root=local.matrix
   inverse.copy(root).invert()
   const hip=seated?.542/scale+.091:.921-.376*duck-run*(.082+.041*cos(phase*2))-.055*kneel
   const cough=p.haze*Math.max(0,sin(t*5.17+k))**6
   const lean=.052+.06*sin(k+1)+(seated?.78:.56)*duck+.32*run+sway*.04-.13*p.startle+.21*(p.follow||0)+.09*cough
   const rock=.046*sin(k)+.016*breath+.049*step+sway*.061+.117*sin(k*.83)*duck+.125*p.startle*side+.09*side*p.wave
   part(shade,root,0,.018,seated?.33:0,1.13,.83,1,undefined,-PI/2)
   part(ball,root,0,hip,0,.168*width,.125,.123*chest,pants)
   drape.setX(coat.count,p.hem||0)
   const hem=seated?.036:p.work==='medic'?.18:.062+.077*p.temper
   part(coat,root,0,hip-hem,0,(.184+.013*sin(k*4.51))*width,.562+hem,(.118+.009*cos(k))*chest,top,lean,-.155*step+.071*breath,rock)
   body.copy(piece.matrix).scale(dir.set(1/piece.scale.x,1/piece.scale.y,1/piece.scale.z))
   body.multiply(shift.makeTranslation(0,hem-.044,0))
   p.shoulder.set(0,.495,0).applyMatrix4(body)
   part(ball,body,0,.613,0,.057,.104,.058,skin)
   part(ball,body,0,.561,0,.104,.037,.101,k%3===0?0xc8b28d:top)
   if(k%4===2){
     for(const s of [-1,1])part(ball,body,.077*s,.171,.09,.058,.009,.012,pants,.08,0,s*.36)
     part(ball,body,0,.545,.02,.119,.039,.106,coats[(k+6)%coats.length])
   }
   if(pack){
     part(ball,body,0,.29,-.181,.162,.224,.105,strap)
     part(ball,body,0,.242,-.262,.152,.153,.07,pants)
     for(const s of [-1,1])part(box,body,s*.13,.355,.074,.031,.38,.026,strap,.09,0,-.15*s)
   }
   if(p.work==='marshal'||p.work==='signal'){
     for(const s of [-1,1])part(box,body,s*.104,.352,.104,.031,.347,.022,0xf0dc91,.076,.12*s,-.18*s)
     part(box,body,0,.194,.118,.307,.026,.015,0xe4d791)
   }else if(p.work==='medic'){
     part(box,body,.09,.405,.118,.093,.077,.017,0xd4eded)
     for(const i of [0,1])part(box,body,.09,.405,.129,i?.014:.055,i?.055:.014,.01,0xbb402c)
   }else if(work||aid){
     part(box,body,.104,.418,.097,.071,.043,.014,0xe9eeec,.04,.42)
   }
   faces[k%3].material.userData.pose.w=t
   part(faces[k%3],body,0,.738,.064,1,1,1,skin,.119*duck-.21*run+.21*cough+.23*p.shade,p.watch+.094*sin(k+t*1.72)+.31*p.shade*side,.042*breath)
   face.copy(piece.matrix)
   const scalp=scalps[k%3]
   // Compartir orientación y pivote de cada cara, incluso al agacharse.
   scalp.setMatrixAt(scalp.count,face)
   scalp.setColorAt(scalp.count++,color.set(locks))
   if(cap){
     part(ball,face,0,.076,-.046,.103,.075,.123,p.helmet||(work?0xd6ab57:pants))
     part(ball,face,0,.047,.021,.109,.012,.093,p.helmet||(work?0xc8852b:pants))
     if(p.helmet)part(ball,face,0,.056,-.029,.11,.013,.118,0x665436)
   }
   for(const s of [-1,1]){
     if(!q)part(ball,face,s*.079,-.022,-.038,.014,.03,.018,skin)
     const lift=Math.max(0,s*cos(phase))*run
     a.set(s*.098*width,hip,0)
     b.set(s*(.13*width+.061*duck),.082+.2*lift,seated?.432:s*(.067*(1-run)+.31*step)-.082*duck)
     if(kneel)b.z+=kneel*(s===side?-.342:.364)
     bend(s,.088*Math.sqrt(width),pants,.433,true)
     const touch=1-sat((b.y-.085)*6.2)
     if(touch>0)part(shade,root,b.x,.016,b.z+.051,.38*touch,.517*touch,1,undefined,-PI/2)
     part(ball,root,b.x,b.y-.018,b.z+.051,.076,.062,.15,boots,.41*lift)
     part(ball,root,b.x,b.y-.047,b.z+.051,.078,.033,.155,0x666561,.41*lift)
     a.set(s*.172*width,.49,0).applyMatrix4(body).applyMatrix4(inverse)
     part(ball,root,a.x,a.y,a.z,.074,.079,.078,top)
     if(p.helper&&s<0){
       p.contact.copy(a).applyMatrix4(root)
       p.contact.y+=.087*scale
     }
     const bag=job==='porter'&&s<0
     const phone=p.work?p.work==='radio'&&s>0:!p.hand&&!work&&!aid&&job!=='porter'&&k%4===0&&s>0
     b.set(s*.199,a.y-(seated?.36:.493)+.034*breath,(seated?.36:.173)+.03*breath)
     if(phone)b.set(.13,a.y+.105-.426*p.brace,.094+.091*p.brace)
     const cover=s===(k%2?1:-1)||p.guided||k%5===1
     if(cover)dir.set(.115*s,.756,.053)
     else dir.set(-.063*s,.326,.184)
     dir.applyMatrix4(body).applyMatrix4(inverse)
     if(!phone)b.lerp(dir,p.brace)
     if(kneel&&s!==side){
       dir.set(s*.18,.48,.332)
       b.lerp(dir,kneel)
     }
     // La persona más próxima a la salida llama a los rezagados. Si llega
     // una granada baja la mano para taparse. El brazo ocupado no participa.
     if(!bag&&!phone&&!p.hand){
       if(s===-side&&p.wave){
         const call=sin(t*6.51+k)
         dir.set(s*(.386+.196*call),.578+.17*cos(t*6.51+k),.32-.17*call).applyMatrix4(body).applyMatrix4(inverse)
         b.lerp(dir,p.wave)
       }
       if(s===side&&p.haze)b.lerp(dir.set(.031*s,.656,.171).applyMatrix4(body).applyMatrix4(inverse),p.haze)
       if(p.shade)b.lerp(dir.set(s*.08,.759,.158).applyMatrix4(body).applyMatrix4(inverse),p.shade)
     }
     if(p.protect?.contact){
       if(s===side)b.lerp(dir.copy(p.protect.contact).applyMatrix4(inverse),p.reach)
     }else if(p.protect){
       dir.copy(p.protect.shoulder).applyMatrix4(inverse)
       if(dir.x*s>0){
         dir.x-=s*.165
         dir.y+=.048
         b.lerp(dir,p.reach)
       }
     }
     dir.set(s*.251,a.y-.30-.14*s*step,.19-.39*s*step)
     b.lerp(dir,run)
     if(bag)b.set(-.294,a.y-.49+.11*duck,.095+.19*step)
     if(p.hurl){
       const lift=sat(p.hurl/.24),snap=sat((p.hurl-.25)/.19),drop=sat((p.hurl-.44)/.26)
       if(s===1)dir.set(.29-.24*snap,a.y-.17+.59*lift-.23*snap-.32*drop,.31-.47*lift+.82*snap-.34*drop)
       else dir.set(-.23,a.y-.12+.16*lift-.26*snap,.39-.23*snap)
       b.lerp(dir,sat(p.hurl/.12)*(1-drop))
     }
     bend(s,.069*Math.sqrt(width),top,.298,false)
     if(s===1&&p.hand)p.hand.copy(b).applyMatrix4(root)
     hands.hand(p,root,s,b,mid,skin,run,step,cover,phone,bag)
     if(phone)part(box,root,b.x-.025,b.y+.02,b.z,.018,.145,.069,boots)
     if(bag){
       const swing=.15*step
       part(box,root,b.x,b.y-.243,b.z,.149,.314,.411,k%3?0x663b27:0x423932,swing)
       bagFrame.copy(piece.matrix).scale(dir.set(1/.149,1/.314,1/.411))
       for(const end of [-1,1]){
         part(box,bagFrame,0,.194,end*.068,.025,.078,.025,strap)
         part(box,bagFrame,0,0,end*.145,.155,.321,.034,strap)
         part(box,bagFrame,.08,.078,end*.145,.008,.047,.036,0xb18d55)
       }
       part(box,bagFrame,0,.23,0,.03,.03,.156,strap)
       part(box,bagFrame,.078,.071,0,.008,.014,.385,strap)
       part(box,bagFrame,.081,-.014,.062,.007,.082,.049,0xe0d4ba)
     }
   }
 }
 const inverse=new T.Matrix4(),bagFrame=new T.Matrix4(),shift=new T.Matrix4()
 return {
   begin(){hands.begin();for(const b of batches)b.count=0},
   person,
   flask(f){
     local.position.copy(f.pos);local.rotation.set(f.roll,.4,f.roll*.26)
     local.scale.setScalar(1);local.updateMatrix()
     const base=local.matrix
     if(f.item==='thermos'){
       part(ball,base,0,0,0,.072,.142,.067,0xe75d19)
       part(box,base,0,.008,0,.118,.066,.116,0xffcc70)
       part(box,base,0,.133,0,.08,.057,.08,0x394d65)
     }else if(f.item==='tool'){
       part(box,base,0,.008,0,.048,.29,.042,0xf88e1c)
       part(box,base,0,.14,0,.18,.08,.071,0x969da4)
     }else if(f.item==='pack'){
       part(ball,base,0,0,0,.106,.129,.07,0xaf3525)
       part(box,base,0,.018,0,.169,.041,.141,0xd4ded7)
       part(box,base,0,.018,0,.042,.155,.141,0xd4ded7)
     }else{
       const radio=f.item==='radio'
       part(box,base,0,.04,0,.127,.231,.077,radio?0x343739:0xe8b41e)
       part(box,base,0,.086,0,.102,.062,.08,radio?0x759597:0x324456)
       part(box,base,.037,.206,0,.017,.127,.023,radio?0x22282c:0x808d95)
     }
     local.rotation.set(0,0,0)
   },
   finish(){
     hands.finish()
     drape.needsUpdate=true
     for(const b of batches){
       b.instanceMatrix.needsUpdate=true
       if(b.instanceColor)b.instanceColor.needsUpdate=true
     }
   },
   dispose(){
     hands.dispose()
     for(const b of batches){b.dispose();b.geometry.dispose()}
     for(const m of mats)m.dispose()
   }
 }
}

// La amenaza visible orienta la mirada y el gesto. Nunca altera la
// cápsula de impacto, el estado de rescate ni las órdenes de la patrulla.
function threat(g,p){
 let best=Infinity,focus
 for(const u of g.units){
   if(u.friend||u.inside||!u.hp||u.age<Math.max(.09,u.entryTime*.6)||u.stun||g.shutdown)continue
   const d=((u.x-p.x)**2+(u.z-p.z)**2+(u.y-(p.y||0))**2)*(u.warn||u.throwing?.47:1)
   if(d<best){focus=u;best=d}
 }
 return focus
}
function glance(g,dt){
 for(const p of g.units){
   if(!p.friend||p.kind==='suspect'||p.rescued)continue
   const focus=g.phase==='fight'&&threat(g,p)
   const follow=focus&&focus.age>.17+.085*(p.panic?.timing??p.variant)&&!g.reduced
   const bearing=follow?Math.atan2(focus.x-p.x,focus.z-p.z)-Math.atan2(g.camera.x-p.x,g.camera.z-p.z):0
   const angle=Math.atan2(sin(bearing),cos(bearing))
   const watch=Math.min(1.34,Math.max(-1.34,angle))
   const startle=follow&&(focus.warn||focus.throwing||focus.flash||g.danger>.28||p.hit)
   const guard=startle?1:follow?.55+.22*Math.sin(g.t*2+p.variant*2.71):0
   p.watch=(p.watch||0)+(watch-(p.watch||0))*(1-Math.exp(-dt*6))
   p.shelter=(p.shelter||0)+(guard-(p.shelter||0))*(1-Math.exp(-dt*(startle?15:4)))
 }
}
export function evacuation(scene,g,rain=false){
 const cast=extras(g)
 if(!cast.length)return {update(g,dt){glance(g,dt)},dispose(){}}
 const root=new T.Group()
 root.name='Evacuación · '+g.sector.title
 scene.add(root)
 const kit=wardrobe(root,cast.length,g.prefs.quality??1,rain)
 const resistance=defiance(cast)
 const laser=new T.Mesh(new T.CylinderGeometry(.005,.009,1,6),new T.MeshBasicMaterial({
   color:0xff5431,transparent:true,opacity:.63,blending:T.AdditiveBlending,depthWrite:false
 }))
 const spot=new T.Mesh(new T.SphereGeometry(.044,8,6),new T.MeshBasicMaterial({color:0xff7645}))
 root.add(laser,spot)
 const dir=V(),up=V().set(0,1,0)
 let lock=null,next=0,cue=0
 function update(g,dt,events=[]){
   glance(g,dt)
   const fight=g.phase==='fight',reduced=g.reduced,t=reduced?0:g.t
   const safe=g.phase==='clear'||g.phase==='task'||g.shutdown>0
   const sway=g.sector.m===2&&!reduced?sin(3.7*t):0
   laser.visible=spot.visible=false
   if(lock&&(!fight||safe||lock.u.inside||!lock.u.hp||lock.u.stun||lock.u.damage?.head||lock.u.warn||g.t>=lock.until||lock.p.z>-4)){
     lock.u.scanning=null;lock=null;next=g.t+.64
   }
   if(!lock&&fight&&!safe&&g.t>=next){
     let best=Infinity
     for(const u of g.units){
       // La patrulla ya está en escena. Esperar a que asiente el primer
       // paso tras el aviso antes de fijar el haz. De otro modo el cruce
       // a corta distancia dispara la huida antes de poder responder.
       const settle=Math.max(u.patrolling?.76:.13,.6*u.entryTime)
       if(u.friend||u.inside||u.hp<=0||u.age<settle||u.damage?.head||u.stun||u.warn||u.next<1.64)continue
       const eye=u.muzzle||{x:u.x,y:u.y+u.weak-.4*u.duck,z:u.z}
       for(const p of cast){
         if(p.y>0||p.z>-5||p.speed>0)continue
         const stands=resistance.candidate(g,p,u)
         const d=Math.hypot(p.x-u.x,p.z-u.z)-(stands?9:0)
         if(d<best&&canSee(g,cast,eye,p.shoulder,p)){best=d;lock={u,p,stands,until:g.t+1.14}}
       }
     }
     if(lock){
       const {p}=lock
       if(lock.stands)resistance.begin(g,p,lock.u)
       lock.u.scanning=p
       for(const other of cast){
         const d=Math.hypot(p.x-other.x,p.z-other.z)
         if(d>2.56)continue
         react(other,d>0?other.delay*.77:0,1.27+other.delay*.49)
       }
     }
   }
   for(const e of events){
     const free=e.name==='rescue'||e.name==='squad'||e.name==='kill'
     if(e.name==='deploy'&&e.at&&!reduced){
       for(const p of cast)if(!p.y&&Math.hypot(p.x-e.at.x,p.z-e.at.z)<(e.payload==='flash'?8.2:5.4))
         react(p,p.delay*.47,1.3+p.delay)
     }
     if(!free&&!['throw','shot','damage','break','intercept'].includes(e.name))continue
     for(const p of cast){
       const x=g.project(p.x,p.y+1,p.z).x
       if(e.name!=='damage'&&Math.abs(x-(e.point?.x??.5))>(free?.26:.17))continue
       if(e.name==='rescue'&&!reduced&&!p.hand&&!p.y)p.answer=g.t+p.delay
       if(free&&p.exit)p.flight=p.flight||g.t+p.delay
       else if(!free)react(p,p.delay*.38,1.05+p.delay)
     }
   }
   resistance.ready(g)
   kit.begin()
   for(const p of cast){
     if(p.z>-.55)continue
     const seat=p.job==='seat'
     p.lag=Math.max(0,(p.lag||0)-dt)
     const entry=g.phase==='travel'&&g.progress>.12+p.delay&&!reduced&&p.y===0
     const alarm=p.fear>0&&!p.lag||lock?.p===p||entry&&p.temper>.47
     p.fear=Math.max(0,p.fear-dt)
     const focus=fight&&!safe&&threat(g,p)
     const aware=focus&&focus.age>p.delay+.036*Math.abs(p.z-focus.z)
     const close=aware&&Math.hypot(focus.x-p.x,focus.z-p.z)<5.5
     const cover=aware&&(close||focus.warn||focus.throwing||p.temper>.18)||fight&&!aware&&g.t<2.86&&p.temper>.47
     const police=g.allies?.find(a=>a.side===p.side&&a.ready)
     if(!reduced&&!p.planted&&!(g.t<p.hesitate)&&p.exit&&(safe||alarm&&!entry||fight&&g.wave>0||
       entry&&p.haste>.85||aware&&focus.age>.91+p.temper*3.6)&&!p.flight)p.flight=g.t+p.delay
     // Dejar libre el paso para la primera persona que empieza a correr.
     if(p.flight)for(const other of cast){
       if(other.exit&&!other.planted&&!(g.t<other.hesitate)&&other.side===p.side&&other.z>p.z)
         other.flight=Math.min(other.flight||Infinity,p.flight+.24*other.scatter)
     }
     const running=!p.planted&&p.flight&&g.t>=p.flight&&!reduced
     if(running){
       p.speed=Math.min(2.51+1.62*p.haste,p.speed+dt*(4.12+3.91*p.scatter))
       // Los corredores conservan su orden al acelerar. Un rescate
       // que cruza el carril lateral tiene prioridad por delante.
       if(dt>0){
         for(const q of cast)if(q.exit&&q.side===p.side&&q.z>p.z)
           p.speed=Math.min(p.speed,Math.max(0,(q.z-p.z-.813)/dt))
         for(const u of g.units)if(u.friend&&u.sign===p.side&&u.z>p.z&&
           Math.abs(p.x-u.x)<.705&&(!u.rescued||u.leave<.42))
           p.speed=Math.min(p.speed,Math.max(0,(u.z-p.z-.751)/dt))
         for(const u of g.units)if(!u.friend&&u.hp&&u.y<1.57&&!u.inside&&u.age>=0&&
           u.z>p.z&&Math.abs(p.x-u.x)<.712)p.speed=Math.min(p.speed,Math.max(0,(u.z-p.z-.89)/dt))
         for(const b of g.boxes)if(b.hp&&b.z>p.z&&Math.abs(p.x-b.x)<b.width*.5+.27)
           p.speed=Math.min(p.speed,Math.max(0,(b.z-p.z-.64)/dt))
       }
       p.z+=p.speed*dt;p.phase+=dt*p.speed*4.79
       // Eludir la base de la estación de emergencia en la carrera.
       const lane=(g.sector.m===0&&p.side>0?3.51:3.73)+.113*sin(p.z*1.39+p.seed)+.204*(p.scatter-.5)
       const sx=outboard(g,p.side,p.z+p.speed*.3,lane)
       p.x+=(p.side*sx-p.x)*(1-Math.exp(-dt*6))
       p.x=outboard(g,p.side,p.z,Math.abs(p.x))*p.side
     }
     if(p.aside!==undefined&&(p.moved!==undefined||!reduced&&(g.exit||alarm||cover&&p.temper>.16))){
       p.moved??=g.t
       if(reduced)p.moved=-1.58
       const t=sat((g.t-p.moved)/1.58),gap=p.aside-p.origin
       const x=p.origin+gap*t*t*(3-2*t)
       p.speed=Math.abs(gap)*6*t*(1-t)/1.58
       p.phase+=Math.abs(x-p.x)*5.5
       p.x=x
     }
     // La entrada, la orden del responsable y la asistencia no ocurren
     // al mismo tiempo. Apoyar una rodilla antes de tender el brazo.
     const floor=p.work==='down',medic=p.work==='medic',monitor=p.work==='radio'
     const gesture=p.work==='marshal'||p.work==='signal'
     const early=!!p.work&&g.progress>.12+.48*p.delay
     const care=early&&(floor||medic)
     const takingCover=early&&p.work==='brace'
     if(!reduced&&(monitor||p.work==='look')){
       // Un paso de repliegue hacia el tanque al entrar la escolta.
       const phase=sat((g.t-.71-p.delay*1.76)/.83)
       const shift=phase*phase*(3-2*phase)
       const x=p.stationX+p.side*(monitor?.25:.076)*shift
       const z=p.stationZ-(monitor?.37:.47)*shift
       p.phase-=5.8*Math.hypot(x-p.x,z-p.z)
       p.speed=(monitor?.447:.476)*6*phase*(1-phase)/.83
       p.x=x;p.z=z
     }
     const hiding=!safe&&!p.planted&&p.speed<.2&&(alarm||cover||fight&&g.danger>.27+p.delay*.81||care||takingCover)
     const urgent=alarm||focus?.warn||focus?.throwing||p.guided
     const crouched=floor?.99:medic?.63:takingCover?.84:0
     const fold=hiding?(crouched||(urgent?.69+.3*p.haste:.2+.52*p.temper)*(p.protect?.71:1)*(seat?.49+.48*p.temper:1)*(monitor?.42:gesture?.67:1)):0
     if(p.work){
       const bend=hiding&&(floor||takingCover)
       p.crouch+=((bend?(reduced?.41:1):0)-p.crouch)*(reduced?1:1-Math.exp(-dt*(bend?7.6:3.5)))
     }
     p.startle+=((!reduced&&alarm&&!p.planted&&p.fear>.87?1:0)-p.startle)*(1-Math.exp(-dt*12))
     if((hiding&&p.duck<.1)||(running&&p.speed<.4)){
       const x=g.project(p.x,p.y+1,p.z).x
       if(x>0&&x<1&&cue<g.t){g.evacCue={x};cue=g.t+1.72}
     }
     p.duck+=((reduced?fold*.47:fold)-p.duck)*(reduced?1:1-Math.exp(-dt*(hiding?10:4)))
     const brace=hiding?(medic?.28:monitor?.19:urgent?1:.66+.34*p.temper):0
     p.brace+=((reduced?brace*.4:brace)-p.brace)*(reduced?1:1-Math.exp(-dt*(hiding?9:3.5)))
     const help=p.protect&&hiding&&!reduced&&Math.hypot(p.x-p.protect.x,p.z-p.protect.z)<.962
     p.reach+=((help?1:0)-p.reach)*(1-Math.exp(-dt*7))
     const haze=!p.y&&!reduced&&g.smoke?sat(1.57-Math.hypot(p.x-g.smoke.x,p.z-g.smoke.z)/4):0
     const shade=!p.y&&!reduced&&g.dazzle?sat(1-g.dazzle.age/(.53+.56*p.temper)):0
     p.haze+=(haze-p.haze)*(1-Math.exp(-dt*5))
     p.shade+=(shade-p.shade)*(1-Math.exp(-dt*14))
     const invite=p.answer&&g.t>p.answer&&g.t<p.answer+.98
     const rally=p.job==='aid'&&!p.y&&safe&&g.transition<1.45
     const direct=gesture&&early&&g.phase!=='clear'&&(p.work==='marshal'?t<3.15:t>2.48&&t<4.36)
     const call=!reduced&&!p.planted&&(!hiding||direct&&!urgent)&&!running&&!p.reach&&(invite||rally||direct)&&!floor
     p.wave+=((call?1:0)-p.wave)*(1-Math.exp(-dt*8))
     const guide=p.planted?lock?.u:help?p.protect:floor&&care?p.helper:direct?police:aware?focus:police
     const bearing=guide?Math.atan2(guide.x-p.x,guide.z-p.z):0
     const seek=guide?Math.sign(bearing)*Math.min(1.45,Math.abs(bearing)*.69):0
     const target=p.planted?bearing:p.aside!==undefined&&p.speed>.1?Math.sign(p.aside-p.origin)*1.42:running?0:seat?-p.side*PI*.5+.19*sin(p.seed)+.12*p.temper:p.job==='queue'&&p.side<0&&g.sector.index===1?-1.28:
       medic&&help?bearing-p.side*.41:floor&&care?-.71*p.side:help?-.67*p.side:guide?seek+.31*sin(p.seed):-p.side*(.6+.48*sin(p.seed)+.24*sin(t*1.58+p.seed))
     const turn=target-p.turn
     p.turn+=(p.work?Math.atan2(sin(turn),cos(turn)):turn)*(reduced||!g.t?1:1-Math.exp(-dt*7))
     const diff=bearing-p.turn
     const face=guide&&!running?Math.max(-.91,Math.min(.91,Math.atan2(sin(diff),cos(diff)))):
       running?-p.side*.91*sat(2.8*sin(t*3.1+p.seed)-1.67):0
     p.watch+=(face-p.watch)*(reduced?1:1-Math.exp(-dt*8))
     // Borde libre del abrigo. Amortiguar la aceleración de la carrera y el
     // desplazamiento al agacharse, con subpasos de a lo sumo 1/90 s.
     const steps=Math.ceil(Math.min(dt,.1)*90)
     const drive=reduced?0:-.044*p.speed-.08*p.duck+.036*sin(p.phase)*p.speed
     if(p.hem===undefined||reduced)p.hem=p.velocity=0
     for(let j=0;j<steps;j++){
       const h=Math.min(dt,.1)/steps
       p.velocity+=h*((drive-p.hem)*134-p.velocity*11)
       p.hem+=h*p.velocity
     }
     if(!p.protect)kit.person(p,t,sway)
   }
   // El hombro del compañero ya está en su pose de este fotograma.
   for(const p of cast)if(p.protect)kit.person(p,t,sway)
   resistance.show(g,kit)
   for(const p of cast)if(p.carried&&p.z<=-.55){
     p.carried.roll=-p.hurl||.31*sin(p.phase)*p.speed
     kit.flask(p.carried)
   }
   kit.finish()
   if(lock&&!reduced){
     const {u,p}=lock
     const from=u.sensorOrigin||u.muzzle||{x:u.x,y:u.y+u.weak,z:u.z+.14}
     const end=spot.position.copy(p.shoulder)
     end.y+=-.117+.078*sin(t*6)
     dir.subVectors(from,end)
     end.addScaledVector(dir,.128/Math.max(.2,dir.length()))
     if(!canSee(g,cast,from,end,p))return
     laser.position.copy(from).lerp(end,.5)
     laser.scale.y=dir.subVectors(from,end).length()
     laser.quaternion.setFromUnitVectors(up,dir.normalize())
     laser.visible=spot.visible=true
   }
 }
 function dispose(){
   root.removeFromParent();kit.dispose()
   for(const m of [laser,spot]){m.geometry.dispose();m.material.dispose()}
 }
 update(g,0)
 return {update,dispose,cast}
}
