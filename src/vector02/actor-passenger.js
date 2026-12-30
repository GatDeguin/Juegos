import * as T from 'three'
import {expression} from './expression.js'
import {civilFace} from './civil-face.js'
import {civilCloth} from './civil-cloth.js'
import {civilHands} from './civil-hands.js'
import {civilGroom} from './civil-groom.js'

// La sarga se desplaza sobre la superficie del cuerpo. Cada punto conserva
// su velocidad normal, con resortes de trama y urdimbre y cuello fijo.
// La última columna de UV comparte masa con la primera.
function garment(){
  const cols=22,rows=20,n=cols*rows
  const offset=new Float32Array(n),speed=new Float32Array(n)
  const axis=new Float32Array(cols),side=new Float32Array(cols)
  for(let j=0;j<cols;j++){
  axis[j]=Math.sin(j*2*Math.PI/cols)
  side[j]=Math.cos(j*2*Math.PI/cols)
  }
  let old,oldSpeed=0,oldDuck=0,elapsed=0
  return (p,dt,motion,step,run)=>{
  if(!motion||old!==p){
    offset.fill(0);speed.fill(0)
    old=p;oldSpeed=run;oldDuck=p.duck;elapsed=0
    if(!motion)return offset
  }
  const span=Math.min(.08,dt),h=1/120
  if(!(span>0))return offset
  const thrust=T.MathUtils.clamp((run-oldSpeed)/span,-5,5)
  const crouch=T.MathUtils.clamp((p.duck-oldDuck)/span,-6,6)
  oldDuck=p.duck;oldSpeed=run
  elapsed+=span
  while(elapsed>=h){
    elapsed-=h
    for(let i=cols;i<n;i++){
      const j=i%cols,w=Math.floor(i/cols)/19
      const d=offset[i],across=offset[i+(j===0?cols-1:-1)]+offset[i+(j===cols-1?1-cols:1)]-2*d
      const length=offset[i-cols]+(i+cols<n?offset[i+cols]:d)-2*d
      const force=side[j]*(-.75*thrust-1.25*run)+.9*step*axis[j]+crouch*(.64-.46*side[j])
      speed[i]+=h*(w*w*force+192*across+315*length-166*d-14*speed[i])
    }
    for(let i=cols;i<n;i++)offset[i]=T.MathUtils.clamp(offset[i]+h*speed[i],-.012,.038)
  }
  return offset
  }
}

// Rig local de cada pasajero, independiente de su ruta de escape.
export function passenger(kind,variant,quality){
  const suspect=kind==='suspect',id=variant%4
  const posture={duck:0}
  const rippleField=garment()
  const frame=suspect?id:Math.floor(variant*1.63)%7
  const cut=[.95,1.022,.894,1.112,.912,1.046,.977][frame]
  const height=[.944,.986,.968,.997,1.043,.916,1.019][frame]
  const depth=[.94,.956,.891,1.127,.936,1.071,1.011][frame]
  const waist=[.026,.013,.032,.006,.031,.004,.022][frame]
  const voiceSide=variant%2?-1:1
  const {sin,cos,PI}=Math, clamp=T.MathUtils.clamp
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
  const group=new T.Group()
  group.userData.platformReflection=true
  group.scale.set(cut,height,depth)
  const mesh=new T.InstancedMesh(new T.SphereGeometry(1,12,9),
  new T.MeshStandardMaterial({roughness:.68}),36)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false
  group.add(mesh)
  // Tubos cerrados con puño y rodilla. Mantener el volumen donde se
  // encuentran dos segmentos, incluso con mucha flexión.
  const sleeveProfile=[[0,-.66],[.50,-.61],[.86,-.54],[1,-.43],[.98,-.28],
  [1.01,-.19],[.96,-.13],[.97,.04],[.90,.21],[.94,.29],[.85,.36],
  [.88,.41],[.81,.46],[.81,.51],[.72,.55],[.49,.59],[0,.61]]
  const limbs=new T.InstancedMesh(new T.LatheGeometry(sleeveProfile.map(v=>new T.Vector2(...v)),14),mesh.material,10)
  limbs.instanceMatrix.setUsage(T.DynamicDrawUsage)
  limbs.frustumCulled=false
  group.add(limbs)
  const tmp=new T.Object3D(),up=V(0,1,0),rgb=new T.Color()
  let count=0,segments=0
  function blob(root,x,y,z,w,h,d,color,rx=0,ry=0,rz=0){
  tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz)
  tmp.scale.set(w,h,d);tmp.updateMatrix()
  tmp.matrix.premultiply(root.matrix)
  mesh.setMatrixAt(count,tmp.matrix)
  mesh.setColorAt(count++,rgb.set(color))
  }
  const dir=V()
  function link(root,a,b,r,col){
  tmp.position.copy(a).lerp(b,.5)
  dir.subVectors(b,a)
  tmp.scale.set(r,dir.length(),r*.96)
  tmp.quaternion.setFromUnitVectors(up,dir.normalize())
  tmp.updateMatrix();tmp.matrix.premultiply(root.matrix)
  limbs.setMatrixAt(segments,tmp.matrix);limbs.setColorAt(segments++,rgb.set(col))
  }
  const tones=[0x99583a,0xe0a47b,0xb46e4d,0x704331,0x894f36,0xd5a078,0xc68666]
  const hair=[0x241c19,0x523224,0x1b1411,0x171817,0x935733,0x8b8380,0x38251e,0xb09466]
  const hairTone=hair[(variant+Math.floor(variant/7))%hair.length]
  const cloth=[0x499088,0xcea15a,0x3e668e,0xa64c39,0x4c8577,0x904764,0xaf7636,0x718294],pants=[0x1b2637,0x272530,0x313341,0x182739]
  // Sarga de la chaqueta. El relieve y el brillo parten de la misma trama.
  const clothMap=new Uint8Array(64*64*4)
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const u=4*(x+y*64)
  clothMap.set([128+15*sin(x*PI*.5),128+11*sin((x+y)*PI*.25),251,255],u)
  }
  const weave=new T.DataTexture(clothMap,64,64)
  weave.userData.garment=true;weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(3,3)
  weave.generateMipmaps=true;weave.minFilter=T.LinearMipmapLinearFilter;weave.needsUpdate=true
  // Las dos mangas de cada abrigo forman un lote continuo por encima
  // del codo. Transportar el plano del pliegue evita que el tejido gire al
  // pasar de pedir ayuda a correr.
  const rings=17,sides=14,stride=(sides+1)*rings
  const sleeve=new T.BufferGeometry(),indices=[]
  const field=new T.Float32BufferAttribute(new Float32Array(stride*2*3),3)
  const textile=new T.Float32BufferAttribute(new Float32Array(stride*2*3),3)
  const pattern=new T.Float32BufferAttribute(new Float32Array(stride*2*2),2)
  for(let i=0;i<2;i++)for(let j=0;j<rings;j++)for(let k=0;k<=sides;k++){
  const v=stride*i+j*(sides+1)+k
  pattern.setXY(v,k/sides,j/(rings-1))
  if(k<sides&&j<rings-1)indices.push(v,v+1,v+sides+1,v+1,v+sides+2,v+sides+1)
  }
  sleeve.setIndex(indices)
  sleeve.setAttribute('position',field.setUsage(T.DynamicDrawUsage))
  sleeve.setAttribute('color',textile.setUsage(T.DynamicDrawUsage))
  sleeve.setAttribute('uv',pattern)
  const sleeves=new T.Mesh(sleeve,new T.MeshStandardMaterial({
  side:T.DoubleSide,vertexColors:true,roughness:.79,normalMap:weave
  }))
  sleeves.frustumCulled=false
  group.add(sleeves)
  const axis=V(),forward=V(),across=V(),prevAxis=V(),roll=new T.Quaternion(),origin=V(),point=V(),u=V(),f=V()
  let arms=0
  function shapeArm(root,shoulder,elbow,cuff,side,tint,flutter){
  u.subVectors(elbow,shoulder).normalize();f.subVectors(cuff,elbow).normalize()
  const flex=1-u.dot(f)
  across.crossVectors(u,f)
  if(across.lengthSq()<.0001)across.set(0,0,1)
  across.normalize()
  // Estirar el exterior y recoger la tela dentro del doblez.
  for(let j=0;j<rings;j++){
    const t=j/8,blend=clamp((j-6)*.25,0,1)
    axis.copy(u).lerp(f,blend).normalize()
    if(j<=8)origin.copy(shoulder).lerp(elbow,t)
    else origin.copy(elbow).lerp(cuff,t-1)
    // La copa de manga vuelve por encima del deltoides hasta debajo del canesú.
    if(j<3){
      origin.x-=side*[.091,.043,.009][j]
      origin.y+=[.026,.035,.022][j]
      axis.lerp(dir.set(side,-.21,.06),[.96,.69,.31][j]).normalize()
    }
    if(!j){
      forward.crossVectors(axis,across)
      if(forward.lengthSq()<.0001)forward.crossVectors(axis,up)
      across.crossVectors(forward,axis).normalize()
    }else across.applyQuaternion(roll.setFromUnitVectors(prevAxis,axis))
    forward.crossVectors(axis,across).normalize()
    prevAxis.copy(axis)
    if(j===7||j===8||j===9)origin.addScaledVector(f,j===7?.008:j===8?.014:0).addScaledVector(u,j===9?-.008:j===8?-.014:0)
    const r=[.047,.071,.079,.071,.066,.067,.06,.065,.061,.059,.061,.057,.052,.054,.046,.048,.043][j]
    rgb.set(outfit?.sleeve??tint).multiplyScalar(j===14||j===6||j===9?.71:j===15?.83:1)
    for(let k=0;k<=sides;k++){
      const a=k*2*PI/sides,x=cos(a),z=sin(a)
      const fold=sin(2.8*j+2.1*x+side*.5)+.6*sin(3*a+1.3*j)
      const radius=(r+.0031*fold+flutter*.078*x)*(1-.13*flex*Math.max(0,z)*Math.max(0,1-Math.abs(j-8)*.32))
      const v=arms*stride+j*(sides+1)+k
      point.copy(origin).addScaledVector(across,x*radius*.95).addScaledVector(forward,z*radius)
      point.applyMatrix4(root.matrix)
      field.setXYZ(v,point.x,point.y,point.z)
      textile.setXYZ(v,rgb.r,rgb.g,rgb.b)
    }
  }
  arms++
  }
  const root=new T.Group(),neck=new T.Group()
  // El ancho del abrigo no debe modificar en igual medida el cráneo.
  neck.scale.set(1/Math.sqrt(cut),1/Math.sqrt(height),1/Math.sqrt(depth))
  group.add(root);root.add(neck)
  const face=civilFace(null,variant,quality),skin=face.material
  face.name='Viajero/rostro'
  const hairMesh=civilGroom(face.geometry,hairTone,suspect?4+id:variant%8,quality,variant)
  neck.add(face,hairMesh)
  const swing=hairMesh.material.userData.swing.value
  function weather(rain){
    skin.userData.rain.value=swing.w=rain?1:0
  }
  const jacket=new T.Mesh(new T.CylinderGeometry(1,1,1,22,19,true),
    new T.MeshStandardMaterial({roughness:.78,normalMap:weave,side:T.DoubleSide}))
  // Solapas e interior del cuello comparten los pliegues de la chaqueta.
  jacket.material.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 fabricUV;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nfabricUV=uv;')
    s.fragmentShader='varying vec2 fabricUV;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float seam=abs(fract(fabricUV.x+.5)-.5);
      float aa=max(.001,fwidth(seam)*.55);
      float y=fabricUV.y;
      float gap=max(0.,(y-.575)*.32);
      float lapel=1.-smoothstep(.001,.009,abs(seam-gap)-.024);
      diffuseColor.rgb*=1.-.23*lapel*smoothstep(.53,.73,y);
      diffuseColor.rgb*=.72+.28*smoothstep(.008,.044,y);
      float zip=1.-smoothstep(.006-aa,.006+aa,seam);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.017,.028,.038),zip);
      float vest=1.-smoothstep(gap-aa,gap+aa,seam);
      diffuseColor.rgb=mix(diffuseColor.rgb,${suspect?'vec3(.23,.27,.3)':'vec3(.024,.038,.053)'}*(1.-.48*smoothstep(.76,1.,y)),vest*step(.575,y));`)
  }
  jacket.material.customProgramCacheKey=()=>suspect?'vz-vest':'vz-travel'
  root.add(jacket)
  const pos=jacket.geometry.attributes.position,base=pos.array.slice()
  pos.setUsage(T.DynamicDrawUsage)
  jacket.frustumCulled=false
  const at=V()
  const top=suspect?(id%2===0?0x34343f:0x373331):cloth[variant%cloth.length]
  const flesh=tones[(variant+Math.floor(variant/7))%tones.length],denim=pants[(variant+frame)%pants.length]
  skin.color.set(flesh);jacket.material.color.set(top)
  const outfit=suspect?null:civilCloth(jacket,sleeves,variant,quality)
  const poseHand=civilHands(group,flesh,quality,variant)
  for(const part of [mesh,limbs,face,jacket,sleeves])part.castShadow=quality>0
  const profile=new T.Group()
  profile.add(group)
  const hands=[new T.Object3D(),new T.Object3D()]
  const feet=[new T.Object3D(),new T.Object3D()]
  const ankle=V(),pelvis=V(),knee=V(),a=V(),elbow=V(),wrist=V(),plane=V(),cuff=V()
  group.add(...hands,...feet)
  function update(state,dt,t){
    count=segments=arms=0
    const {hit=0,fall=0}=state
    const rescued=suspect?(state.surrender||0):(state.rescued||0)
    const duck=posture.duck=clamp(Math.max(state.duck||0,hit*.45,fall*.82),0,1)
    const run=clamp(state.run||0,0,1)
    const panic=suspect?null:state.panic
    const leaving=panic&&rescued?clamp((state.leave||0)/.24,0,1):rescued
    const wait=(1-run)*(1-leaving)
    const call=(panic?.call||0)*wait,reach=(panic?.reach||0)*wait
    const flinch=(panic?.shock||0)*wait
    const recoil=(panic?.recoil||0)*wait
    const haze=(panic?.haze||0)*wait
    const blinded=(panic?.dazzled||0)*wait
    const cough=haze*Math.max(0,sin(4.3*t+variant))**7
    const nod=(panic?.nod||0)*(1-leaving)
    const check=panic&&rescued&&run?sin(PI*clamp(((state.leave||0)-.18)/.68,0,1))*panic.side:0
    const cover=panic?.role==='brace'?.33:0
    const guard=suspect?0:wait*clamp((state.shelter||0)*.6+cover+.45*(panic?.fear||0)+.46*flinch,0,1)*(1-call)
    const alert=wait*((state.watch||0)*(1-Math.max(call,reach))-.82*(panic?.side||0)*reach)
    const brace=clamp(duck+.37*guard,0,1)
    const phase=panic&&rescued?(panic.step||variant*1.79)+(state.z-state.base)*PI/.799:
      panic?.role==='dash'?panic.step:12.3*t+variant*1.79,step=sin(phase)*run
    const hip=.933-.37*duck-.067*guard-.089*run+.033*step*step
    const breath=.006*sin(3.5*t+variant*5)+guard*.009*sin(6.2*t+id)
    const lean=.051+.265*brace+.163*run+.012*step+breath+.046*cough-.053*flinch
    const surrender=suspect?clamp(.05+.95*rescued,0,1):0
    const alarm=wait*(1-duck)*(suspect?0:.16+.84*clamp(guard+.62*call+.81*flinch+.29*reach,0,1))
    group.rotation.y=(panic?.turn||0)*(1-leaving)+alert*.39-.084*step+.12*recoil-.17*check
    const look=voiceSide*(.125*sin(1.17*t+id)+.035*sin(t*3.5))+alert*.39+.43*recoil-.63*check
    const sway=.032*voiceSide*brace+.057*recoil+.011*sin(2.63*t+variant)*wait
    neck.position.set(.018*step+sway+.01*brace*voiceSide,hip+.701-.103*brace+breath,lean+.062)
    neck.rotation.set(-.028+.62*brace-.132*run+.073*surrender+.13*flinch-.075*call+.218*nod+.126*cough,look*(1-.63*run)+.19*recoil-.39*check,.037*cos(t*4)+.049*hit-.121*brace*voiceSide-.182*recoil)
    expression(skin,variant,t,look,Math.min(2.2,guard+1.86*blinded),Math.max(alarm*(.35+.32*sin(7.68*t+id)),flinch,call*(.59+.37*sin(t*13.8+id)),cough))
    neck.updateMatrix()
    swing.x=t
    const response=t>0?1-Math.exp(-Math.max(0,dt)*12):1
    swing.y+=((t>0?.015*step-.014*look:0)-swing.y)*response
    swing.z+=((t>0?.025*run+.017*flinch:0)-swing.z)*response
    const ripple=rippleField(posture,dt,t>0,step,run)
    for(let v=0;v<pos.count;v++){
      const j=v*3,x=base[j],y=base[j+1]+.5,b=base[j+2]
      const delta=ripple[Math.floor(v/23)*22+v%23%22]
      const fold=(.009+.008*duck)*sin(32*y+4*x+step)*(1-y)+.004*sin(16*x+3*y)+delta
      const w=.185+.021*y-waist*Math.exp(-((y-.4)**2)*28)-.129*y**15+.019*(1-y)**5
      const hem=.073+(suspect?.035:outfit.hem)
      pos.setXYZ(v,x*(w+fold)+sway*y,hip-hem+(.571+hem)*y-.087*y**3*brace-.041*x*x*y**6+(1-y)**2*(.010*step*x+.39*Math.abs(delta)+duck*(.052+.024*b)),
        b*(.112+fold+.019*sin(PI*y)-.047*y**10+.019*(1-y)**5)+(y-.03)*lean-.025*run*(1-y))
    }
    outfit?.fit(hip,duck,step,run)
    pos.needsUpdate=true;jacket.geometry.computeVertexNormals()
    const normals=jacket.geometry.attributes.normal
    for(let j=0;j<pos.count;j+=23){
      dir.fromBufferAttribute(normals,j).add(at.fromBufferAttribute(normals,j+22)).normalize()
      normals.setXYZ(j,dir.x,dir.y,dir.z);normals.setXYZ(j+22,dir.x,dir.y,dir.z)
    }
    outfit?.update(duck,step,run)
    const yoke=hip+.484-.071*brace
    blob(root,0,hip,.001,.168,.123,.115,denim)
    blob(root,sway,yoke,.81*lean,.203,.063,.102,top)
    // El cuello GNM cruza la abertura de la prenda. El interior oscuro
    // de las mangas queda bajo la tela incluso durante la flexión.
    blob(root,sway,yoke+.089,.91*lean-.008,.046,.086,.051,flesh,lean)
    if(suspect)blob(root,sway,yoke+.045,.89*lean,.091,.041,.089,0x293339)
    if(suspect){
      // Tarjeta corporativa del técnico y cordón, visibles al rendirse.
      for(const side of [-1,1]){
        blob(root,.054*side,hip+.446,.129+lean*.71,.007,.13,.008,0xb9402b,lean,0,-side*.354)
      }
      blob(root,0,hip+.279,.159+.53*lean,.039,.057,.007,0xe4dfd4,lean)
      blob(root,0,hip+.312,.169+.56*lean,.036,.014,.006,0xb44127,lean)
      blob(neck,.088,.001,-.024,.021,.043,.04,0x232532)
      blob(neck,.076,-.035,.016,.005,.005,.05,0x243540,.54)
    }
    for(const side of [-1,1]){
      const l=side
      // La frenada del cruce termina con un cambio de apoyo. Separar el
      // pie del piso antes de girar hacia la persona que puede ayudar.
      const pivot=panic?.role==='dash'&&!rescued?panic.pivot:0
      const plant=sin(PI*clamp(pivot*2-(panic?.side===l?0:1),0,1))
      const lift=Math.max(Math.max(0,l*cos(phase))*run,.48*plant)
      const stance=voiceSide*(.079+.043*brace)*(1-run)
      ankle.set(l*(.117+.039*brace),.083+.188*lift,l*(step*.319+stance)+.082*duck-.064*lift)
      feet[l>0?1:0].position.copy(ankle)
      pelvis.set(.091*l,hip,0)
      const lengthLeg=dir.subVectors(ankle,pelvis).length()
      dir.normalize()
      knee.set(l*(.12+.155*brace),0,1)
      knee.addScaledVector(dir,-knee.dot(dir)).setLength(Math.sqrt(Math.max(.0004,.439**2-.25*lengthLeg**2)))
      knee.addScaledVector(dir,.5*lengthLeg).add(pelvis)
      link(root,pelvis,knee,.088,denim);link(root,knee,ankle,.067,denim)
      blob(root,ankle.x,ankle.y-.025,ankle.z+.049,.075,.061,.145,0x1a202b,lift*.54)
      blob(root,ankle.x,ankle.y-.056,ankle.z+.053,.075,.026,.147,0x53565a,lift*.54)
      const gesture=sin(t*(1.64+.28*id)+variant*2.54)*.5+.5
      const wave=suspect?surrender:l===voiceSide?call*(.92+.08*gesture):0
      const guide=panic&&l===-panic.side?reach:0
      const protect=l===voiceSide||id===3||panic?.role==='brace'
      const shield=suspect||!protect?0:clamp((guard+duck)*1.34,0,1)*(1-Math.max(wave,guide))
      a.set(sway+l*.182,yoke-.014+.012*l*voiceSide,.805*lean)
      const flutter=sin(7.6*t+id*1.4+voiceSide*.41)*(suspect?.13:1)
      wrist.set(l*(.147+.251*wave+.128*wave*flutter),a.y-.292+.69*wave+.414*duck+.178*l*step+.046*flutter*wave,
        lean+.273-.194*l*step-.124*wave+.044*wave*cos(4*t))
      if(suspect){
        wrist.x=l*(.111+.21*surrender)
        wrist.z=lean+.361-.256*surrender
        wrist.y=a.y-.303+.62*surrender
      }else{
        // Una mano protege la sien, la otra se prepara para apoyar el
        // cuerpo o cubre la nuca. Reservar ambas manos altas al arresto.
        wrist.lerp(at.set(l*.107+sway,neck.position.y+.057,lean-.024),shield)
        if(l!==voiceSide){
          wrist.lerp(at.set(-l*.073,yoke-.128,lean+.199),alarm*(1-shield))
          wrist.lerp(at.set(knee.x,knee.y+.133,knee.z+.03),clamp(guard+duck,0,1)*(1-shield))
        }
        // La mano libre llama hacia el pasillo entre dos ráfagas. La
        // trayectoria se limita a la misma longitud del brazo que al correr.
        if(guide)wrist.lerp(at.set(l*(.52+.129*gesture),yoke+.084*sin(6*t+id),lean+.39-.17*gesture),guide)
        if(l===voiceSide&&haze)wrist.lerp(at.set(sway+.033*l,neck.position.y-.096,lean+.139),haze)
        if(blinded)wrist.lerp(at.set(sway+.081*l,neck.position.y+.019,lean+.108),Math.min(1,1.64*blinded))
        wrist.lerp(at.set(l*.193,a.y-.28+.17*l*step,lean+.145-.341*l*step),run)
      }
      // Codo de dos segmentos: limitar primero la distancia hombro–
      // muñeca y conservar el lado del plano de flexión durante la seña.
      dir.subVectors(wrist,a)
      const length=clamp(dir.length(),.14,.576)
      dir.normalize();wrist.copy(a).addScaledVector(dir,length)
      plane.set(l*(.68-.46*shield),-1+.59*shield,-.55+1.52*shield)
      plane.addScaledVector(dir,-plane.dot(dir)).normalize()
      const fore=(length*length+.306**2-.276**2)/(2*length)
      elbow.copy(a).addScaledVector(dir,fore).addScaledVector(plane,Math.sqrt(Math.max(.0001,.306**2-fore**2)))
      cuff.copy(wrist).lerp(elbow,.213)
      shapeArm(root,a,elbow,cuff,l,top,ripple[l<0?413:425])
      link(root,cuff,wrist,.053,0x263642)
      wrist.addScaledVector(dir.subVectors(wrist,cuff).normalize(),.043-.019*wave-.031*shield)
      hands[l>0?1:0].position.copy(wrist)
      poseHand(l,wrist,cuff,wave,guide,shield,run,l===voiceSide?haze:0,blinded,t?step:0,t?gesture:.5)
    }
  sleeves.visible=arms>0
  if(arms){
    field.needsUpdate=textile.needsUpdate=true
    sleeve.setDrawRange(0,arms*(rings-1)*sides*6)
    sleeve.computeVertexNormals()
    const normals=sleeve.attributes.normal
    for(let j=0;j<arms*stride;j+=sides+1){
      dir.fromBufferAttribute(normals,j).add(at.fromBufferAttribute(normals,j+sides)).normalize()
      normals.setXYZ(j,dir.x,dir.y,dir.z);normals.setXYZ(j+sides,dir.x,dir.y,dir.z)
    }
  }
  mesh.count=count
  mesh.instanceMatrix.needsUpdate=true
  if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
  limbs.count=segments
  limbs.instanceMatrix.needsUpdate=true
  if(limbs.instanceColor)limbs.instanceColor.needsUpdate=true
  }
  return {root:profile,weather,neck,hands,feet,carry:hands[voiceSide>0?1:0],update}
}
