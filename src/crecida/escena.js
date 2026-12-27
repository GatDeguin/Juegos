import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import horse from './modelos/10_caballo.glb'
import house from './modelos/20_casa.glb'
import human from './modelos/30_persona.glb'
import {maps,Batch,forest,river,lance} from './monte.js'
import {desert,road,dune} from './desierto.js'
import {adobe,sign} from './posta.js'
import {FIN,RIO,center,grade,yaw,slope,delta,lamps,obstacles,smooth,clamp,mix,water,seed,stride} from './trayecto.js'
import {reins} from './riendas.js'
import {contacts} from './apoyos.js'
const {sin,cos,PI,abs}=Math,V=(...a)=>new T.Vector3(...a)
const lampColor=0xffad54
function glowMap(){
  const c=document.createElement('canvas');c.width=c.height=128
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
  for(const [t,a] of [[0,1],[.07,.69],[.24,.29],[.6,.075],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+a+')')
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
  return new T.CanvasTexture(c)
}
function landmarks(scene,t,glow){
  const wood=new T.MeshLambertMaterial({map:t.planks}),bark=new T.MeshLambertMaterial({map:t.bark})
  const board=new Batch(new T.BoxGeometry(),wood),logs=new Batch(new T.CylinderGeometry(.94,1,1,14),bark)
  const stone=new Batch(new T.DodecahedronGeometry(1,1),new T.MeshLambertMaterial({map:t.stone}))
  const shoots=new Batch(lance(),new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}))
  const forks=new Batch(new T.CylinderGeometry(.43,1,1,8),bark)
  const ribbon=new Batch(new T.CylinderGeometry(1,1,1,16,1,true),new T.MeshStandardMaterial({color:0xf49d38,roughness:.68,emissive:0x572103}))
  const markers=new Batch(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0xffeeb2}))
  const flare=new T.SpriteMaterial({map:glow,color:0xff852a,opacity:.77,depthWrite:false,blending:T.AdditiveBlending})
  const rnd=seed(101)
  function torch(x,y,s){
    board.add(x,y+.97,-s,.156,2.12,.156,0,0,0,0x82573f)
    board.add(x,y+2.14,-s,.32,.09,.32)
    markers.add(x,y+2.31,-s,.21,.28,.21)
    board.add(x,y+2.49,-s,.33,.09,.33)
    const halo=new T.Sprite(flare);halo.position.set(x,y+2.31,-s);halo.scale.setScalar(2.84);scene.add(halo)
  }
  for(const [i,s] of lamps.entries())torch(center(s)+(i%2?1:-1)*(delta(s)<14?2.25:2.94),grade(s),s)
  for(const a of [-1,1]){
    for(const s of [0,FIN]){
      for(let j=0;j<6;j++){
        const f=s+(s? -1:1)*(j*2.3)
        board.add(a*3.45,grade(f)+.56,-f,.2,1.25,.2)
        if(j<5)for(const h of [.52,1])board.add(a*3.45,grade(f)+h,-f+(s?1:-1)*1.15,.116,.153,2.36)
      }
    }
    for(let j=-10;j<=10;j+=2){
      board.add(a*1.76,-.64,-RIO+j,.235,3.53,.23)
      board.add(a*1.76,1.13,-RIO+j,.28,.095,.28,0,0,0,0xdd9139)
    }
    for(const h of [.48,1.02,-.29])board.add(a*1.76,h,-RIO,.16,.152,20.18)
    torch(1.99*a,0,RIO-10.46);torch(1.99*a,0,RIO+10.46)
  }
  for(let i=0;i<80;i++)board.add(0,-.063,-RIO-9.875+i*.25,3.62,.142,.243,0,0,0,new T.Color().setScalar(.47+.42*rnd()))
  for(const {s,side,kind} of obstacles){
    const x=center(s),y=grade(s)
    if(kind==='rama'){
      logs.between(V(x-3.67,y-.25,-s),V(x-3.37,y+4.8,-s),.42)
      // La bifurcación nace del tronco. Dos cintas rodean la corteza en los mismos puntos de paso a la ida y a la vuelta.
      const limb=seed(s*103),stem=u=>V(x+u,y+2.39+.014*u+.051*sin(u*2.68+s),-s+.079*sin(u*2.01))
      for(let j=0;j<16;j++){
        const u=j*.447-3.52
        logs.between(stem(u-.019),stem(u+.478),.19-.0052*j,0x998375)
      }
      for(const a of [-1,1]){
        const u=a*1.37
        ribbon.between(stem(u-.084),stem(u+.084),a===1?.151:.189)
      }
      for(let j=0;j<7;j++){
        const u=-3.22+j+.33*rnd(),base=stem(u),sign=limb()<.5?1:-1
        const knot=base.clone().add(V(.24+limb()*.35,.32+limb()*.48,sign*(.05+limb()*.43)))
        forks.between(base,knot,.076,0x887567)
        for(let k=0;k<3;k++){
          const end=knot.clone().add(V(limb()*.78-.18,.01+limb()*.52,(k-1)*.39))
          forks.between(knot,end,.031,0xa29374)
          for(let h=0;h<7;h++){
            const pos=knot.clone().lerp(end,.2+.13*h),l=.12+.23*limb()
            shoots.add(pos.x,pos.y,pos.z,l,l,l,.2+.91*limb(),h*2.4,j*.3,h%3?0x56772f:0x799744)
          }
        }
      }
    }else if(kind==='tronco'){
      logs.between(V(x-side*.1,y+.31,-s),V(x+side*5,y+.64,-s-.14),.414)
      for(let j=0;j<5;j++)logs.between(V(x+side*(.5+j*.83),y+.36,-s),V(x+side*(1.1+j*.83),y+.88+rnd()*.61,-s+rnd()),.085)
      for(let j=0;j<3;j++)board.add(x+side*(.32+.3*j),y+.34,-s,.125,.85,.86,0,0,0,0xffa947)
    }else{
      for(let j=0;j<7;j++)stone.add(x+side*(.74+.49*j),y+.16,-s+rnd()-.52,.83,.72+rnd()*.54,.92,.3,rnd(),.1,0x897c69)
    }
  }
  for(const b of [stone,logs,board,markers,forks,shoots,ribbon])b.finish(scene)
}
function rain(scene,U){
  const rnd=seed(190),p=[]
  for(let i=0;i<4600;i++){
    const x=rnd()*27,y=rnd()*16,z=rnd()*27
    p.push(x,y,z,x,y,z)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  const mat=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,vertexShader:`
    uniform float time;varying float alpha;
    void main(){
      float k=mod(float(gl_VertexID),2.);
      vec3 off=vec3(1.4*time+.6*sin(time*.89),-time*14.,-time*1.1);
      vec3 w=mod(position+off-cameraPosition,vec3(27.,16.,27.))-vec3(13.5,8.,13.5);
      w+=vec3(-.044,.32,.02)*k;
      alpha=(.22-.15*k)*smoothstep(.65,2.4,length(w))*(1.-smoothstep(7.,13.,length(w)));
      gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+w,1.);
    }`,fragmentShader:'varying float alpha; void main(){ gl_FragColor=vec4(.78,.87,.98,alpha); }'})
  const lines=new T.LineSegments(g,mat)
  lines.frustumCulled=false;lines.renderOrder=5;scene.add(lines)
}
// Los GLB tienen el origen en hombro o cadera. La mezcla alrededor de la articulación
// evita cortes entre la manga y el antebrazo y conserva la forma de la mano.
function flex(mesh,pivot){
  const {position:p,normal:n}=mesh.geometry.attributes
  const rest=p.clone(),norm=n.clone()
  const weight=Array.from({length:p.count},(_,i)=>smooth((pivot+.074-rest.getY(i))/.148))
  let previous=NaN
  return (angle,anchor)=>{
    if(Math.abs(angle-previous)>.001||!Number.isFinite(previous)){
      previous=angle
      const c=cos(angle),s=sin(angle)
      for(let i=0;i<p.count;i++){
        const w=weight[i]
        if(!w)continue
        const y=rest.getY(i)-pivot,z=rest.getZ(i),ny=norm.getY(i),nz=norm.getZ(i)
        p.setY(i,pivot+mix(y,c*y-s*z,w));p.setZ(i,mix(z,y*s+c*z,w))
        n.setY(i,mix(ny,c*ny-s*nz,w));n.setZ(i,mix(nz,ny*s+c*nz,w))
      }
      p.needsUpdate=n.needsUpdate=true
    }
    if(anchor){
      anchor.y-=pivot;anchor.applyAxisAngle(V(1,0,0),previous);anchor.y+=pivot
      return mesh.localToWorld(anchor)
    }
  }
}
function actor(scene,person,glow){
  const node=name=>person.getObjectByName(name)
  const joints=['BrazoL','BrazoR','PiernaL','PiernaR'].map((key,i)=>flex(node(key),i<2?-.305:-.456))
  scene.add(person)
  const shadow=new T.Mesh(new T.PlaneGeometry(1.76,1.18),new T.MeshBasicMaterial({map:glow,color:0x090606,transparent:true,opacity:.92,depthWrite:false}))
  shadow.rotation.x=-PI/2;scene.add(shadow)
  const bag=new T.Group()
  bag.name='botiquin'
  const box=(x,y,z,w,h,d,c)=>{
    const part=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color:c}))
    part.position.set(x,y,z);bag.add(part)
  }
  box(0,0,0,.38,.27,.16,0xc69955)
  for(const x of [-.152,.152])box(x,0,0,.03,.28,.166,0x462516)
  box(0,.185,0,.15,.028,.042,0x493021)
  for(const x of [-.063,.063])box(x,.16,0,.024,.048,.042,0x493021)
  for(const x of [-.151,.151])box(x,.059,.086,.045,.033,.009,0xcda559)
  box(0,0,.083,.142,.044,.01,0xfff4cc);box(0,0,.084,.044,.142,.01,0xfff4cc)
  scene.add(bag)
  return (g,time,cam)=>{
    const home=g.stage==='baja'||(g.stage==='ganada'&&g.mission==='rescate')
    const delivery=g.stage==='entrega'||(g.stage==='ganada'&&g.mission==='botiquin')
    const med=g.mission==='botiquin'
    const b=home?1-smooth(g.phase/3.1):g.boarding,move=med&&delivery?smooth(g.phase/1):0
    const a=smooth(b/.34),c=smooth((b-.33)/.4),up=smooth((b-.7)/.3)
    const rot=home?PI:0
    const px=mix(-1.13*a,0,up)-.73*move,pz=(med?2.97:4.15)-1.85*a-2.1*c-.89*up-1.55*move
    const travel=med?move*1.71:1.85*a+2.1*c
    const stepping=med?sin(PI*move):smooth(b/.1)*(1-smooth((b-.64)/.17))
    const h=g.dry?dune(g.finish):grade(home?0:FIN),walk=sin(travel*4.85)*stepping*.36
    // El origen sigue en el puesto. En la vuelta, la galería está en +Z.
    person.position.set(home?-px:px,h+.93*up-.046*abs(walk)-.038*sin(up*PI),home?pz:-g.finish-pz)
    person.rotation.y=rot-.43*sin(a*PI)+PI*up
    person.visible=home?b<.998:g.boarding<.998
    shadow.visible=person.visible;shadow.position.copy(person.position);shadow.position.y=h+.024
    const wave=(.5+.5*sin(time*4.25))*.36+2.28
    node('BrazoL').rotation.z=wave*(1-smooth(b*8+move*4))*(home?.92:1)
    node('BrazoL').rotation.z-=move*.105
    node('BrazoR').rotation.z=-.06-up*.39+move*.165
    const reach=smooth((move-.22)/.78),rest=.11+.2*sin(b*PI)
    node('BrazoL').rotation.x=.68*walk*(1-reach)-reach*.97
    node('BrazoR').rotation.x=-.68*walk*(1-reach)-reach*.97
    const elbow=mix(-rest,-.69,reach)
    const palms=[joints[0](elbow,V(.059,-.634,.083)),joints[1](elbow,V(-.059,-.634,.083))]
    for(let i=0;i<2;i++){
      const step=i?walk:-walk,climb=sin(up*PI)*(i?.41:1)
      node(i?'PiernaR':'PiernaL').rotation.x=step-.68*climb
      joints[2+i](Math.max(0,-step)*.93+.8*climb)
    }
    node('Cabeza').rotation.x=-.13-.19*a-.13*move+.033*sin(time*3.1)
    node('Cabeza').rotation.y=.32*a
    bag.visible=delivery
    if(delivery){
      const k=smooth((g.phase-.14)/1.31)
      const grip=palms[0].clone().lerp(palms[1],.5)
      bag.userData.error=Math.abs(palms[0].distanceTo(palms[1])-.38)*.5
      bag.position.set(-.32,h+1.78,-g.finish-.36).lerp(grip,k)
      bag.rotation.set(.12*k,-.19*(1-k),.09*(1-k))
    }
  }
}
export async function scene3d(canvas,lost,restored){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(65,1,.035,126),loader=new GLTFLoader()
  const load=bytes=>loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'').then(obj=>obj.scene)
  const [t,steed,cabin,person]=await Promise.all([maps(),load(horse),load(house),load(human)])
  const glow=glowMap()
  const marks=contacts(scene)
  const mist=new T.Color(0x99b6bd),U={time:{value:0},flash:{value:0},mist:{value:mist},fogRate:{value:.03}}
  scene.background=mist;scene.fog=new T.FogExp2(mist,.034)
  const key=new T.DirectionalLight(0xcde4ff,1.83),sky=new T.HemisphereLight(0xd6efff,0xa17966,1.14)
  key.position.set(-5,9,-3);scene.add(key,sky,steed)
  const rim=new T.DirectionalLight(0xffc884,.73);rim.position.set(3,2,4);scene.add(rim)
  const grove=new T.Group(),canyon=new T.Group()
  scene.add(grove,canyon)
  const cull=forest(grove,t,U),stream=river(grove,U)
  landmarks(grove,t,glow);rain(grove,U)
  const sand=await desert(canyon,U,glow)
  const base=cabin.clone()
  base.traverse(m=>{
    if(!m.material)return
    const tint={Tablas:0x689fa3,Chapa:0xa73f28,Postigos:0xe79139}[m.material.name]
    if(tint){m.material=m.material.clone();m.material.color.setHex(tint)}
  })
  base.rotation.y=PI;base.position.set(0,grade(0),7);cabin.position.set(0,grade(FIN),-FIN-7)
  grove.add(cabin,base)
  adobe(canyon,t,glow)
  sign(grove,-3.59,8.4,'EL PUESTO',.36,false)
  sign(grove,3.45,FIN-7,'LA CASA',-.38,false)
  sign(canyon,3.71,12,'CAÑADÓN',-.5,true)
  // Cambiar sólo la tela ocre por tela cruda en el desierto. La cara conserva su color.
  person.traverse(m=>{
    const src=m.geometry?.attributes.color
    if(!src)return
    const dry=src.clone()
    for(let k=0;k<src.count;k++){
      const r=src.getX(k),b=src.getZ(k)
      if(r>.05&&b<r*.075)dry.setXYZ(k,r*.81,r*.78,r*.64)
    }
    m.userData.palette=[src,dry]
  })
  for(const b of [base,cabin]){
    const light=new T.PointLight(0xff942e,9,6)
    light.position.set(1.12,2.09,1.24);b.add(light)
    for(const x of [-2.12,2.12]){
      const halo=new T.Sprite(new T.SpriteMaterial({map:glow,color:lampColor,depthWrite:false,opacity:.46,blending:T.AdditiveBlending}))
      halo.position.set(x,1.68,.34);halo.scale.setScalar(4.1);b.add(halo)
    }
  }
  const warm=new T.PointLight(lampColor,4,5);scene.add(warm)
  const updateActor=actor(scene,person,glow)
  const neck=steed.getObjectByName('Cuello'),ears=['OrejaL','OrejaR'].map(n=>steed.getObjectByName(n))
  const grip=reins(neck)
  const legs=['DelanteraL','DelanteraR','TraseraL','TraseraR'].map(n=>steed.getObjectByName(n))
  let budget=1,frames=0,frameCost=0
  function resize(){
    cam.aspect=innerWidth/innerHeight;cam.fov=cam.aspect<.91?76:65;cam.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(2150000/(innerWidth*innerHeight)))*budget)
    renderer.setSize(innerWidth,innerHeight,false)
  }
  resize();addEventListener('resize',resize)
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost()})
  canvas.addEventListener('webglcontextrestored',restored)
  const calm=matchMedia('(prefers-reduced-motion: reduce)')
  function draw(g,time,dt,cover){
    const s=g.s,theta=PI*2*g.pace,moving=clamp(g.speed/6),still=sin(time*1.9)
    const arid=g.dry
    const axis=arid?road:center,level=arid?dune:grade
    const flash=calm.matches||arid?0:lightning(time)
    grove.visible=!arid;canyon.visible=arid
    if(cam.far!==(arid?330:126)){cam.far=arid?330:126;cam.updateProjectionMatrix()}
    person.traverse(m=>{if(m.userData.palette)m.geometry.setAttribute('color',m.userData.palette[+arid])})
    U.time.value=time;U.flash.value=flash
    mist.setHex(0x99b6bd).multiplyScalar(.84+.52*flash+.11*sin(time*.19))
    const sunset=smooth(g.clock/g.limit)
    if(arid)mist.setHex(0xffc28a).lerp(new T.Color(0xca7260),sunset)
    scene.fog.density=arid?.012:.028+.004*sin(s*.063)+.003*sunset
    U.fogRate.value=scene.fog.density
    scene.fog.color.copy(mist)
    sky.color.setHex(arid?0xffebd3:0xd6efff);key.color.setHex(arid?0xffd2a3:0xcde4ff)
    if(arid)key.position.set(.38,.25-sunset*.28,-1)
    else key.position.set(-5,9,-3)
    sky.intensity=arid?1.34-.67*sunset:1.23+flash*.83;key.intensity=arid?2.5-1.48*sunset:1.7+flash*2.6
    stream.position.y=water(g)
    cull(s)
    let near=0
    for(let i=1;i<lamps.length;i++)if(abs(s-lamps[i])<abs(s-lamps[near]))near=i
    const f=lamps[near]
    warm.position.set(center(f)+(near%2?1:-1)*(delta(f)<14?2.25:2.94),grade(f)+2.37,-f)
    warm.intensity=arid?0:12+1.2*sin(time*10)
    const bearing=arid?(v=>-Math.atan((road(v+1)-road(v-1))/2)):yaw
    const dir=g.dir,incline=arid?Math.atan((dune(s+1)-dune(s-1))/2):slope(s)*dir
    const look=PI*g.turn+bearing(s+dir*(1.75+.18*g.speed))
    const bend=(bearing(s+dir*5)-bearing(s))*moving
    const {trot,fast}=stride(g.speed),motion=clamp(g.speed/2.6)
    const walk=sin(2*theta-.63),diagonal=-cos(2*theta-.34),canter=sin(theta+2.05)
    const lift=mix(mix(walk*.018,diagonal*.039,trot),canter*.054-.016*cos(theta*2),fast)
    const load=g.load*.76,turn=clamp(g.roll*.29,-1,1)
    const bob=motion*lift+.006*still-.014*g.impact
    const x=axis(s)+g.x,y=level(s)+(!arid&&delta(s)<10?.008:0)
    steed.position.set(x,y+bob,-s)
    steed.rotation.set(incline+.022*load,PI*g.turn+bearing(s)-.095*turn-dir*.016*g.x,
      .016*sin(theta-.63)*motion-.038*turn+.04*bend,'YXZ')
    // En el paso el cuello compensa el movimiento vertical de la cruz dos veces por tranco.
    const nod=mix(mix(-.049*sin(theta*2-.92),.023*sin(theta*2-1.8),trot),.056*cos(theta-1.2),fast)
    neck.rotation.x=.016*still+motion*nod+.021*load-.026*g.impact-.055*g.duck-.019*incline
    neck.rotation.y=.016*sin(theta-.63)*motion+.011*sin(time*1.51)-.083*turn+.18*bend
    for(let i=0;i<2;i++){
      const swivel=Math.max(0,cos(time*2.21+4*i))**18
      ears[i].rotation.x=.08*still+.17*swivel+.04*cos(theta)
      ears[i].rotation.z=(i?1:-1)*(.24*swivel+.042*sin(time*3.6))
    }
    for(let i=0;i<4;i++){
      const phase=theta-2*PI*g.steps[i]
      legs[i].rotation.x=motion*(.24+.23*fast)*cos(phase+.39)
    }
    const side=(g.stage==='sube'?smooth(g.boarding/.68)*(1-smooth((g.boarding-.7)/.3)):g.stage==='baja'?1-smooth(g.phase/2.9):0)
    const reduced=calm.matches?.19:1
    const crouch=g.stage==='viaje'?g.duck:0
    const follow=motion*mix(mix(.010*sin(2*theta-1.15),.021*sin(2*theta-2.16),trot),.033*sin(theta+1.42),fast)
    const height=2.36-.24*crouch+reduced*(follow-.008*g.impact+.013*load+.004*still)
    const sway=motion*.023*sin(theta-.69)-.006*g.push+.066*turn
    cam.position.set(x+dir*sway*reduced+.026*g.x,y+height,-s+dir*reduced*(.058*load-.18*crouch))
    const give=g.stage==='entrega'||(g.dry&&g.stage==='ganada')?smooth(g.phase/1.15):0
    cam.rotation.set(-.12+.84*incline+.055*crouch-.18*side-.45*give+reduced*(.003*still+.13*follow+.015*load),
      look+1.09*side+.65*give-.018*g.x*dir-.028*turn,reduced*(-.006*motion*sin(theta-.63)-.017*turn+.046*bend),'YXZ')
    grip(g,turn,bob)
    marks.update(g)
    if(arid)sand(s,time,sunset,cam)
    updateActor(g,time,cam)
    renderer.render(scene,cam)
    if(dt>0&&!cover&&dt<.21){
      frameCost+=dt
      if(++frames>=80){if(frameCost>3.3&&budget>.69){budget*=.83;resize()}frames=frameCost=0}
    }
  }
  return {draw,hit:marks.hit,stats:()=>({...renderer.info.render,budget,w:canvas.width,h:canvas.height,footing:marks.report(),
    grip:scene.getObjectByName('botiquin')?.userData.error,
    passenger:person.visible?person.position.clone().add(V(0,1.58,0)).project(cam).toArray():null})}
}
export function lightning(t){
  const u=(t+9)%14.85
  return Math.exp(-u*6.5)+.67*Math.exp(-abs(u-.27)*19)
}
