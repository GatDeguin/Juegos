import * as T from 'three'
import parts from './parts.json' with {type:'json'}
import {outfit} from './armor.js'

// La malla se comparte por tipo. Los tornillos, cerámicas y vidrios son
// superficies de una misma pieza, sin un draw por material.
const paints={
 rubber:[0x182027,.81,.02],gunmetal:[0x334555,.34,.81],steel_bare:[0xbecad0,.23,.89],
 steel_dark:[0x50616a,.32,.85],paint_dark:[0x273443,.52,.29],blue:[0x24486d,.37,.45],
 pearl:[0xd9dad1,.29,.28],gold:[0xe4a354,.35,.82],braid:[0x45525b,.79,.06],
 lens:[0x0b2333,.102,.65,0,1],cyan:[0x39eaef,.21,.15,2.3],red:[0xff1907,.18,.13,5.1],
 warm:[0xff9d22,.19,.14,1.74],
 carmine:[0xb81323,.325,.39],oxblood:[0x57101b,.37,.46],
 complexion:[0xce886c,.58,0],shadow_skin:[0x995348,.58,0],lips:[0xad574f,.49,0],
 hair:[0x17121c,.39,0],vermilion:[0xdc081e,.78,0],garnet:[0xc8071a,.79,0]
}
const cache=new Map()
const unpack=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
export function geometry(id){
 if(cache.has(id))return cache.get(id)
 const data=parts[id],vertices=new DataView(unpack(data.v).buffer)
 const n=vertices.byteLength/10,g=new T.BufferGeometry()
 const p=new Float32Array(n*3),normal=new Int8Array(n*3),rgb=new Float32Array(n*3),surface=new Float32Array(n*4)
 const amber=['radiator','brow','tendon'].includes(id)
 const table=parts.palette.map(key=>{
   const [color,r,m,e=0,glass=0]=amber&&key==='gold'?[0xffb51f,.33,.23]:paints[key]
   return [new T.Color(color),[r,m,e,glass]]
 })
 for(let i=0;i<n;i++){
   const a=i*10
   for(let j=0;j<3;j++){
     p[3*i+j]=vertices.getInt16(a+2*j,true)/(data.scale??60000)
     normal[3*i+j]=vertices.getInt8(a+6+j)
   }
   const [color,pbr]=table[vertices.getUint8(a+9)]
   color.toArray(rgb,3*i);surface.set(pbr,i*4)
 }
 g.setAttribute('position',new T.BufferAttribute(p,3))
 g.setAttribute('normal',new T.BufferAttribute(normal,3,true))
 g.setAttribute('color',new T.BufferAttribute(rgb,3))
 g.setAttribute('finish',new T.BufferAttribute(surface,4))
 g.setIndex(new T.BufferAttribute(new Uint16Array(unpack(data.i).buffer),1))
 g.computeBoundingSphere()
 cache.set(id,g)
 return g
}
function finish(id,armor=false){
 const type=armor?4:id==='optic'?1:id==='station'?2:id==='brake'?3:
   id==='cuff'?5:id==='sight'?6:['pulse','flux','twin'].includes(id)?7:
   id==='zbody'?8:id==='zeye'?9:id==='zwing'?10:0
 const m=new T.MeshPhysicalMaterial({vertexColors:true,clearcoat:.35,clearcoatRoughness:.17})
 const light=m.userData.light={value:new T.Color(1,1,1)}
 m.onBeforeCompile=s=>{
   s.uniforms.vzLight=light
   s.uniforms.moduleType={value:type}
   const def='varying vec4 alloy; varying vec3 coordinate,plateEye; varying float signalStrength;\n'
   s.vertexShader=def+'attribute vec4 finish;\n'+s.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\nalloy=finish;coordinate=position;signalStrength=1.;\n#ifdef USE_INSTANCING_COLOR\nsignalStrength=instanceColor.r;\n#endif\n')
     .replace('#include <project_vertex>','#include <project_vertex>\nplateEye=-mvPosition.xyz*mat3(modelViewMatrix);\n')
   s.fragmentShader=def+'uniform vec3 vzLight;uniform float moduleType;\n'+s.fragmentShader
     .replace('#include <color_fragment>',`
       #include <color_fragment>
       vec3 grain=fract(coordinate*vec3(931.,537.,439.));
       float micro=(fract(73.21*dot(grain,grain.yzx+.237))-.5)
         *(1.-smoothstep(.0008,.005,length(fwidth(coordinate))));
       diffuseColor.rgb*=1.+micro*.14;`)
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(alloy.x+.091*micro,.09,1.);')
     .replace('#include <metalnessmap_fragment>','float metalnessFactor=alloy.y;')
     .replace('#include <normal_fragment_maps>',`
       #include <normal_fragment_maps>
       normal=normalize(normal+.019*micro*vec3(1.,-.48,.22));
     `)
     .replace('#include <emissivemap_fragment>',`
       // El pigmento del LED también se oscurece al cortar corriente.
       // Así, una celda expulsada no conserva una escala llena por luz difusa.
       float displayGain=1.;
       if(moduleType==7.){
         float live=smoothstep(.03,.62,max(vzLight.r,max(vzLight.g,vzLight.b)));
         diffuseColor.rgb*=mix(1.,.035+.965*live,step(.5,alloy.z));
         // La carga lateral va debajo del pulgar. Material aislante
         // mate, cerco oscuro y zona de contacto en la base de la celda.
         float lower=1.-smoothstep(-.013,.004,coordinate.y);
         diffuseColor.rgb*=1.-lower*.42;
         roughnessFactor=mix(roughnessFactor,.69,lower*.82);
         displayGain=.55;
       }else if(moduleType==5.||moduleType==6.)displayGain=.52;
       totalEmissiveRadiance+=diffuseColor.rgb*alloy.z*vzLight*displayGain;
       vec3 ray=normalize(-vViewPosition);
       vec3 axis=refract(ray,normal,1./1.52);
       float frost=pow(1.-clamp(dot(-ray,normal),0.,1.),3.);
       float catchlight=exp(-66.*abs(axis.y+.135+.21*axis.x));
       vec3 r=reflect(ray,normal);
       float lamp=exp(-32.*abs(r.y-.61+.14*r.x));
       float ceramic=1.-smoothstep(.009,.03,abs(alloy.y-.28));
       totalEmissiveRadiance+=ceramic*(vec3(.36,.54,.7)*lamp+vec3(.26,.33,.44)*frost+vec3(.31,.29,.23)*exp(-6.*abs(r.y-.46)));
       totalEmissiveRadiance+=alloy.w*vec3(.51,.79,1.)*(frost*.62+catchlight*.84+lamp*.38)*(moduleType>=5.?.24:1.);
       if(moduleType==1.){
         // El anillo físico mide 6 mm. Integrar su resplandor cuando cae
         // por debajo de un píxel, sin agrandar la zona de impacto.
         float dist=length(coordinate.xy);
         float blur=clamp(length(fwidth(coordinate.xy)),.003,.022);
         float halo=exp(-abs(dist-.011)/(.004+.88*blur));
         // Conservar un diafragma oscuro y un reflejo descentrado en
         // primer plano. A distancia se integra la energía de todo el aro.
         float near=1.-smoothstep(.004,.013,blur);
         float mask=step(.0241,coordinate.z);
         float glass=mask*(1.-smoothstep(.014,.019,dist))*near;
         vec2 dome=coordinate.xy/.018;
         float iris=length(dome+axis.xy*.18);
         float stop=1.-smoothstep(.16,.36,iris);
         float glint=1.-smoothstep(.045,.21,length(dome+axis.xy*.32-vec2(-.21,.32)));
         totalEmissiveRadiance*=1.-glass*(.4+.56*stop);
         totalEmissiveRadiance+=vec3(1.83,.044,.006)*halo*mask*signalStrength*(1.-.83*stop*near);
         totalEmissiveRadiance+=glass*glint*vec3(1.32,1.68,1.9);
         diffuseColor.rgb*=1.-glass*(.46+.48*stop);
         float bezel=1.-smoothstep(.004,.009+blur*.36,abs(dist-.022));
         totalEmissiveRadiance+=vec3(.22,.26,.33)*bezel*step(.025,coordinate.z);
         vec2 uv=vec2(abs(coordinate.x)-.053,coordinate.y);
         float dotLens=length(uv);
         float slope=dot(normalize(vec2(-.52,.85)),uv+.005*axis.xy);
         float reflection=1.-smoothstep(.0004,.003+blur*.42,abs(slope-.004));
         float rimLens=smoothstep(.004,.01,dotLens);
         totalEmissiveRadiance+=vec3(.163,.54,.86)*step(.025,coordinate.z)*exp(-64.*dotLens)*
           mix(1.,.22+rimLens*.62+reflection*1.07,near);
       }else if(moduleType==5.||moduleType==6.){
         // Cristal curvo sobre el reloj y el colimador. El reflejo cercano
         // y el borde hundido del dial se desplazan en planos distintos.
         bool wrist=moduleType==5.;
         vec2 uv=(coordinate.xy+vec2(0.,wrist?.009:0.))/(wrist?.014:.009);
         vec3 viewLocal=normalize(plateEye);
         vec2 inside=uv-.18*viewLocal.xy;
         float cover=step(wrist?.017:.013,coordinate.z)*(1.-smoothstep(.95,1.02,length(uv)));
         float ledge=smoothstep(.71,1.03,length(inside));
         float line=dot(uv,vec2(-.47,.88))+.68*viewLocal.y-.43*viewLocal.x;
         float width=clamp(fwidth(line),.025,.25);
         float key=1.-smoothstep(.046,.078+width,abs(line-.34));
         float echo=1.-smoothstep(.015,.029+width,abs(line-.49));
         float bevel=1.-smoothstep(.024,.12+width,abs(length(uv)-.92));
         // Doble retorno del borde superior y del tubo de techo.
         // El reflejo cruza la lente de forma continua al rotar la muñeca.
         float tube=dot(uv,vec2(.78,.624))+.49-.33*viewLocal.y+.29*viewLocal.x;
         float crest=1.-smoothstep(.016,.058+width,abs(tube));
         float reflection=key*.52+echo*.145+bevel*(.17+.38*frost)+crest*.84;
         totalEmissiveRadiance*=1.-cover*(.36*ledge+.14*frost);
         totalEmissiveRadiance+=cover*vec3(.68,.87,1.)*reflection*(.76+.24*frost);
         diffuseColor.rgb*=1.-cover*(.27+.36*ledge);
       }else if(moduleType>=8.){
         // Reflejo del techo en el barniz del ala y retorno de luz del cielo
         // sobre los biseles. La cara inferior conserva el grafito.
         float lacquer=1.-smoothstep(.01,.04,min(abs(alloy.y-.39),abs(alloy.y-.46)));
         float edge=pow(1.-clamp(dot(normal,-ray),0.,1.),2.);
         float strip=exp(-24.*abs(r.y-.51-.32*r.x));
         float sky=smoothstep(-.24,.86,r.y);
         totalEmissiveRadiance+=vec3(.41,.61,.89)*(.33*edge+.31*strip+.043*sky)*(1.-.26*lacquer);
         totalEmissiveRadiance+=lacquer*(diffuseColor.rgb*(.16+.36*sky)+vec3(.28,.12,.09)*lamp);
         if(moduleType==10.){
           // Línea de fuga del borde de ataque del ala en su espacio local.
           // Filtrar su anchura en pantalla para no encender el ala entera.
           float run=abs(coordinate.x)-.137;
           float nose=coordinate.z-(.073-.565*run);
           float width=clamp(fwidth(nose),.001,.005);
           float seam=1.-smoothstep(.0006,.0014+width,abs(nose+.0016));
           totalEmissiveRadiance+=vec3(.28,.50,.72)*seam*(.12+.88*sky)*smoothstep(.01,.069,run);
         }
         if(moduleType==9.){
           // La pupila se ve a través de la cúpula. Desplazar el reflejo
           // y la imagen interior en sentidos opuestos al girar el cardán.
           vec2 uv=coordinate.xy/.027;
           vec2 offset=normalize(plateEye).xy;
           float radial=length(uv);
           float footprint=clamp(fwidth(radial),.036,.42);
           float lens=step(.018,coordinate.z)*(1.-smoothstep(.92,1.+footprint,radial));
           float inner=length(uv+.20*offset);
           float iris=exp(-4.8*inner*inner);
           float filament=1.-smoothstep(.017,.045+footprint,abs(inner-.78));
           float spec=1.-smoothstep(.032,.15+footprint*.5,length(uv-.27*offset-vec2(-.21,.32)));
           vec3 beam=vec3(1.,.009,.004)*(.36+3.8*iris+.92*filament)
                    +vec3(3.2,1.26,.61)*exp(-25.*inner*inner);
           totalEmissiveRadiance=mix(totalEmissiveRadiance,beam*vzLight+vec3(1.8,2.4,3.)*spec,lens);
           diffuseColor.rgb*=1.-.83*lens;
         }
       }else if(moduleType==4.){
         // El reflejo de las ventanas se desplaza con la normal del bisel.
         float metal=smoothstep(.55,.85,alloy.y);
         float band=abs(r.y+.22*r.x-.27);
         float strip=1.-smoothstep(.025,.082+fwidth(band),band);
         vec3 cool=vec3(.27,.37,.48)*(.078+.65*lamp+.54*strip+.22*frost);
         vec3 warm=vec3(.14,.06,.019)*smoothstep(.05,.58,-r.y);
         totalEmissiveRadiance+=(cool+warm)*(.15+.85*metal)*min(1.,signalStrength);
       }else if(moduleType==3.){
         // La tira del techo devuelve una línea sólo en los cantos del acero.
         float machined=smoothstep(.77,.89,alloy.y);
         float spec=.24+.76*smoothstep(-.3,.61,r.y);
         totalEmissiveRadiance+=machined*spec*vec3(.273,.325,.36);
       }else if(moduleType==2.){
         float streak=coordinate.y-.153-.49*coordinate.x+.083*axis.x;
         totalEmissiveRadiance+=alloy.w*vec3(.182,.264,.32)*
           (exp(-94.*abs(streak))+.52*exp(-52.*abs(streak+.032)));
       }
     `)
     .replace('#include <lights_physical_fragment>',`
       #include <lights_physical_fragment>
       material.clearcoat=mix(.21*(1.-alloy.x)+ceramic*.58,1.,alloy.w);
       if(moduleType==8.||moduleType==10.)material.clearcoat=max(material.clearcoat,.38*(1.-smoothstep(.46,.58,alloy.x)));
     `)
 }
 return m
}
export function moduleOn(parent,id,x,y,z,scale=1){
 const node=new T.Mesh(geometry(id),finish(id))
 node.position.set(x,y,z);node.scale.setScalar(scale)
 node.name='VZ02/'+id;parent.add(node)
 return node
}
export function sensor(rig,kind){
 const {head,plates}=rig.bones
 if(kind==='boss')return moduleOn(plates.head[0],'optic',0,0,.057,1.8)
 const mount={guard:[0,-.031,.124,1.12],hound:[0,.012,.156,1.29],drone:[0,0,.097,1.28]}[kind]
 if(!mount)return
 const node=moduleOn(head,'optic',...mount)
 plates.head.unshift(node)
 return node
}
export function emergency(root,k,m,sector,roof){
 // Columnas ancladas al piso con el dorso de la caja sobre la placa de montaje.
 const a=(m+sector)%2?-1:1
 const points=m===1||roof||m===2?[]:m===0?[[1,-5.61],[-1,-11.2]]:m===6?[[-1,-6.61],[1,-11.6]]:
   m===3&&sector===2?[[-1,-7.8],[1,-9.3]]:[[a,-7.8],[-a,-12.2]]
 if(!points.length)return
 const rack=new T.InstancedMesh(geometry('station'),finish('station'),points.length)
 rack.name='VZ02/estaciones SOS'
 const tr=new T.Object3D()
 for(let i=0;i<points.length;i++){
    const [side,z]=points[i],x=side*(m===3?4.48:m===0&&side===1?4.53:m===6?4.37:4.71),yaw=-side*(Math.atan2(Math.abs(x),-z)-.04)
    k.box(x,.845,z,.213,1.69,.222,0x21303a)
    k.box(x,.095,z,.48,.19,.423,0x27303b)
    k.box(x,.932,z,.309,.138,.279,0xe69529)
    k.box(x,1.398,z,.32,.521,.32,0x27303b,[0,yaw,0])
    tr.position.set(x+Math.sin(yaw)*.16,1.398,z+Math.cos(yaw)*.16)
    tr.rotation.y=yaw;tr.updateMatrix();rack.setMatrixAt(i,tr.matrix)
 }
 root.add(rack)
}

// Proyección ortográfica del módulo de Vector para la interfaz. Se hornea una
// vez desde los mismos triángulos empaquetados. No hay un SVG distinto por arma.
const icons=new Map()
export function schematic(key){
 if(icons.has(key))return icons.get(key)
 const g=geometry(key),{position:p,finish:f}=g.attributes,index=g.index.array
 const tile=document.createElement('canvas')
 tile.width=tile.height=256
 const c=tile.getContext('2d'),s={sight:4550,cuff:2340,optic:1240,brake:2180,knuckle:3170,keel:1440}[key]
 const faces=[]
 for(let i=0;i<index.length;i+=3){
   const a=index[i],b=index[i+1],d=index[i+2]
   const x=p.getX(a),y=p.getY(a)
   const area=(p.getX(b)-x)*(p.getY(d)-y)-(p.getX(d)-x)*(p.getY(b)-y)
   if(area>0)faces.push([a,b,d,p.getZ(a)+p.getZ(b)+p.getZ(d)])
 }
 faces.sort((a,b)=>a[3]-b[3])
 c.lineJoin='round';c.lineWidth=1
 for(const [a,b,d] of faces){
    c.beginPath()
    for(const i of [a,b,d])c.lineTo(128+s*(p.getX(i)-p.getZ(i)*.25),128-s*(p.getY(i)+.17*p.getZ(i)))
    c.closePath()
    c.fillStyle=f.getZ(a)>0?'#bfffff':f.getY(a)>.5?'#176178':'#092536'
    c.fill();c.strokeStyle=f.getZ(a)>0?'#bfffff':'#6ce9f590';c.stroke()
 }
 icons.set(key,tile)
 return tile
}

// Los soportes hacen de anclajes para la física. El lote usa sus matrices
// mundiales incluso después de que una óptica se desprenda de la cabeza.
export function sensorBatch(scene,quality){
 const batch=new T.InstancedMesh(geometry('optic'),finish('optic'),32)
 batch.castShadow=quality===2
 batch.frustumCulled=false;batch.name='VZ02/ópticas activas'
 batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
 const shell=new T.InstancedMesh(geometry('keel'),finish('keel'),32)
 shell.name='VZ02/núcleos activos'
 shell.castShadow=quality===2;shell.frustumCulled=false
 shell.instanceMatrix.setUsage(T.DynamicDrawUsage)
 const tint=new T.Color()
 scene.add(batch,shell)
 const batches=new Map()
 function hardware(id){
   if(batches.has(id))return batches.get(id)
   const group=new T.InstancedMesh(geometry(id),finish(id,true),64)
   group.name='VZ02/blindaje/'+id
   group.castShadow=quality===2&&group.geometry.boundingSphere.radius>.16
   group.frustumCulled=false
   group.instanceMatrix.setUsage(T.DynamicDrawUsage)
   group.setColorAt(0,tint)
   group.instanceColor.setUsage(T.DynamicDrawUsage)
   group.visible=false
   group.count=0
   scene.add(group)
   batches.set(id,group)
   return group
 }
 return {
   equip:(rig,kind)=>outfit(rig,kind,hardware),
   update(g,actors,eye){
     for(const group of batches.values())group.count=0
     let n=0,plates=0
     for(const u of g.units){
       const rig=actors[u.id],lens=rig.optic
       if(!lens||!rig.root.visible)continue
       rig.root.updateWorldMatrix(true,true)
       const distance=rig.root.position.distanceTo(eye)
       for(const {node,group,zone} of rig.fittings){
         // En perfiles bajos reservar los insertos pequeños para la corta
         // distancia. No ocultar ópticas ni puntos débiles por este criterio.
         if(quality<2&&distance>(quality?115:72)*group.geometry.boundingSphere.radius*node.scale.x)continue
         const i=group.count++
         group.setMatrixAt(i,node.matrixWorld)
         const hurt=Math.min(1,u.damage?.[zone]||0)
         const power=u.hp>0?1-.54*hurt:.41
         const heat=u.hp>0?(u.warn||0)*.29+(u.zone===zone?u.hit||0:0)*1.5:0
         group.setColorAt(i,tint.setRGB(power+heat,power+heat*.31,power))
       }
       if(rig.keel){
         const part=rig.keel
         part.visible=plates>=shell.instanceMatrix.count
         if(!part.visible){
           shell.setMatrixAt(plates,part.matrixWorld)
           const offline=!u.hp||u.damage?.core>=1
           shell.setColorAt(plates++,offline?tint.setRGB(.38,.4,.44):tint.setRGB(1+u.warn*.79,1,1))
         }
       }
       lens.visible=n>=batch.instanceMatrix.count
       if(lens.visible)continue
       batch.setMatrixAt(n,lens.matrixWorld)
       const dim=u.hp<=0||u.disarmed||u.damage?.head>=.45
       batch.setColorAt(n++,tint.setRGB(dim?.14:1+u.warn*.62,dim?.31:1,dim?.38:1))
     }
     for(const group of batches.values()){
       group.visible=group.count>0
       if(group.visible)group.instanceMatrix.needsUpdate=group.instanceColor.needsUpdate=true
     }
     shell.count=plates;shell.visible=plates>0
     if(plates)shell.instanceMatrix.needsUpdate=shell.instanceColor.needsUpdate=true
     batch.count=n;batch.visible=n>0
     if(n)batch.instanceMatrix.needsUpdate=batch.instanceColor.needsUpdate=true
   },
   dispose(){for(const m of [batch,shell,...batches.values()]){m.dispose();m.material.dispose();m.geometry.dispose()}}
 }
}
