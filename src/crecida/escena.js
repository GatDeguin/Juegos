import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import horse from './modelos/10_caballo.glb'
import house from './modelos/20_casa.glb'
import human from './modelos/30_persona.glb'
import {maps,Batch,forest,river,lance} from './monte.js'
import {desert,road,dune} from './desierto.js'
import {adobe,sign} from './posta.js'
import {FIN,RIO,center,grade,ground,yaw,slope,delta,lamps,obstacles,smooth,clamp,mix,water,seed,stride} from './trayecto.js'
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
// Cinta de sarga de señalización tensada por la corteza. Todas las ramas
// reutilizan la misma malla. La doble vuelta tiene dos orillos más claros.
function trailBand(){
  const geo=new T.CylinderGeometry(1,1,1,48,18,true),p=geo.attributes.position
  const uv=geo.attributes.uv,color=[]
  for(let k=0;k<p.count;k++){
    const u=uv.getX(k),v=uv.getY(k),a=u*2*PI
    const fold=sin(9*a+3.4*v+sin(3*a))+sin(15*a-2.1*v)*.45
    const selvedge=abs(2*v-1)
    const r=1.007+.015*fold+.009*sin(4*a+v*8)+.012*smooth((selvedge-.75)/.24)
    const tilt=.039*sin(2*a+.3)+.013*cos(5*a)
    p.setXYZ(k,sin(a)*r,v-.5+tilt,cos(a)*r)
    const shade=.85+.087*fold+.05*cos(a*5)
    color.push(shade,shade,shade)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
  geo.computeVertexNormals()
  const fabric=document.createElement('canvas');fabric.width=512;fabric.height=96
  const ctx=fabric.getContext('2d'),rng=seed(819)
  ctx.fillStyle='#ff902a';ctx.fillRect(0,0,512,96)
  for(let i=0;i<512;i++){
    ctx.fillStyle='rgba(82,34,9,'+(.025+.11*rng())+')'
    ctx.fillRect(i,0,1,96)
  }
  for(let i=0;i<96;i+=2){
    ctx.fillStyle=i%4?'#862e142a':'#ffd7a244';ctx.fillRect(0,i,512,1)
  }
  for(const y of [5,89]){
    ctx.fillStyle='#702b12';ctx.fillRect(0,y-3,512,7)
    ctx.fillStyle='#ffe1a6';ctx.fillRect(0,y-2,512,4)
    for(let i=0;i<512;i+=8){
      ctx.fillStyle='#773a1588';ctx.fillRect(i,y-2,2,4)
    }
  }
  for(let j=0;j<200;j++){
    ctx.fillStyle='rgba(80,37,13,'+(.04+.24*rng())+')'
    ctx.fillRect(rng()*512,rng()*96,1+rng()*6,1+rng()*2)
  }
  const map=new T.CanvasTexture(fabric)
  map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;map.anisotropy=4
  return new Batch(geo,new T.MeshStandardMaterial({map,vertexColors:true,bumpMap:map,
    bumpScale:.00091,roughness:.53,emissive:0x5f3118,emissiveMap:map,side:T.DoubleSide}))
}
function landmarks(scene,t,glow){
  const wood=new T.MeshLambertMaterial({map:t.planks}),bark=new T.MeshStandardMaterial({map:t.bark,bumpMap:t.bark,bumpScale:.008,roughness:.53})
  const board=new Batch(new T.BoxGeometry(),wood),logs=new Batch(new T.CylinderGeometry(.94,1,1,14),bark)
  const basalt=new T.MeshStandardMaterial({map:t.stone,bumpMap:t.stone,bumpScale:.006,roughness:.49})
  basalt.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 blockP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n blockP=position;')
    s.fragmentShader='varying vec3 blockP;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 coarse=texture2D(map,2.34*vMapUv+.15*blockP.xz).rgb;
      float shelf=blockP.y+coarse.g*.39;
      float stain=1.-smoothstep(.02,.65,shelf);
      diffuseColor.rgb=mix(diffuseColor.rgb,coarse,.37)*vec3(.84,1.05,1.09);
      diffuseColor.rgb*=.61+.6*smoothstep(-.19,.74,shelf);
      diffuseColor.rgb+=vec3(.014,.021,.024);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.044,.083,.021)*(.42+coarse.g*3.1),smoothstep(.71,1.28,shelf)*.67);
    `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor+=.25*(1.-stain)-.13*stain;')
  }
  const boulder=new T.DodecahedronGeometry(1,4),q=boulder.attributes.position
  for(let j=0;j<q.count;j++){
    const x=q.getX(j),y=q.getY(j),z=q.getZ(j)
    const d=1+.092*sin(4*x+2*z)*cos(6*y)+.032*sin(9*z+5*y)*cos(10*x)
    q.setXYZ(j,x*d+.16*y,Math.min(y*d,.78+.13*x+.034*sin(z*6))+x*.14,z*d-.07*x)
  }
  boulder.computeVertexNormals()
  const stone=new Batch(boulder,basalt)
  const shoots=new Batch(lance(),new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}))
  const forks=new Batch(new T.CylinderGeometry(.43,1,1,8),bark)
  const ribbon=trailBand()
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
      // Rodear los segmentos que se dibujan, incluso cuando la curva
      // ideal se aparte de la cuerda recta entre muestras.
      for(const j of [4,10]){
        const u=j*.447-3.52,from=stem(u-.019),to=stem(u+.478)
        const mark=v=>from.clone().lerp(to,v)
        ribbon.between(mark(.42),mark(.76),(.19-.0052*j)*1.007)
      }
      for(let j=0;j<7;j++){
        const u=-3.22+j+.33*rnd(),base=stem(u),sign=limb()<.5?1:-1
        const knot=base.clone().add(V((limb()-.39)*.89,.14+limb()*.64,sign*(.05+limb()*.52)))
        forks.between(base,knot,.076,0x887567)
        for(let k=0;k<3;k++){
          const end=knot.clone().add(V(limb()*1.02-.38,-.12+limb()*.64,(k-1)*.39))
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
      for(let j=0;j<7;j++){
        const off=side*(.74+.49*j),z=s+.52-rnd(),height=.62+rnd()*.63
        stone.add(x+off,ground(z,x+off-center(z))+.12,-z,.84,height,.86+.14*cos(j*3),.12*sin(j),rnd()*5,.16*cos(j*4),0x879299)
      }
    }
  }
  for(const b of [stone,logs,board,markers,forks,shoots,ribbon])b.finish(scene)
}
// Mechones independientes sobre la cresta del zaino. El anclaje en
// coordenadas de Cuello conserva las riendas y el apoyo al agachar.
function forelock(neck,U){
  const rnd=seed(302),p=[],col=[],idx=[],a=[],ride={value:0},wet={value:1}
  for(let i=0;i<86;i++){
    const z=-.617+rnd()*.58, h=.553-.38*(z+.61)-.48*(z+.61)**2
    const side=rnd()<.26?-1:1, spread=.058+.072*rnd(), curl=.014+.065*rnd(), length=.029+.081*rnd()
    for(let k=0;k<8;k++){
      const x=(rnd()-.5)*.019, offset=(rnd()-.5)*.029,l=length*(.7+rnd()*.58)
      const w=.00055+.00142*rnd(),shine=.004+.027*rnd()**2,run=spread*(.85+.24*rnd())
      for(let j=0;j<=8;j++){
        const t=j/8,u=1-t,base=p.length/3
        for(const s of [-1,1]){
          p.push(x+side*(run*t+.014*sin(PI*t))+s*w*(1-t*.94),h+curl*sin(t*3.51)-t*t*(.086+run*.6)+.003*sin(i+t*5+k*.18),z+offset+l*t+s*w*t)
          col.push(shine,shine*.69,shine*.54)
          a.push(t*t,i*.83)
        }
        if(j)idx.push(base-2,base,base-1,base,base+1,base-1)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
  geo.setAttribute('lock',new T.Float32BufferAttribute(a,2));geo.setIndex(idx);geo.computeVertexNormals()
  const hair=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.49})
  hair.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{clock:U.time,ride})
    s.vertexShader='uniform float clock,ride;attribute vec2 lock;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    float flutter=sin(clock*8.3+lock.y+position.z*7.)+.4*sin(clock*16.-position.z*11.);
    transformed.x+=lock.x*(.008+ride*.012)*flutter;
    transformed.z+=lock.x*ride*.047;
    transformed.y+=lock.x*.013*ride*flutter;`)
  }
  neck.add(new T.Mesh(geo,hair))
  const coats=new Set()
  neck.traverse(o=>{if(o.material?.name==='Zaino')coats.add(o.material)})
  for(const mat of coats)mat.onBeforeCompile=s=>{
    s.uniforms.wet=wet
    s.vertexShader='varying vec3 coatP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncoatP=position;')
    s.fragmentShader='varying vec3 coatP;uniform float wet;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    vec3 hairUV=coatP*vec3(410.,63.,375.);
    vec3 fiberCell=floor(hairUV+sin(coatP.yzx*32.)*2.);
    float grain=fract(52.98*fract(dot(fiberCell,vec3(.0671,.00583,.063))));
    float fur=1.-smoothstep(.9,2.7,length(fwidth(hairUV)));
    diffuseColor.rgb*=1.+fur*(grain-.5)*.35-.08*wet;
    roughnessFactor=mix(.77,.41,wet)+fur*(grain-.5)*.14;`)
    .replace('#include <opaque_fragment>',`
    outgoingLight+=vec3(.16,.044,.013)*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.)*smoothstep(.04,.17,coatP.y);
    #include <opaque_fragment>`)
  }
  return (motion,dry)=>{ride.value=motion;wet.value=dry?0:1;hair.roughness=dry?.59:.39}
}
function rain(scene,U){
  const rnd=seed(190),p=[]
  for(let i=0;i<9100;i++){
    const x=rnd()*27,y=rnd()*16,z=rnd()*27
    p.push(x,y,z,x,y,z)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  const mat=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,vertexShader:`
    uniform float time,flash,squall;varying float alpha;
    void main(){
      float k=mod(float(gl_VertexID),2.);
      float mass=fract(position.x*11.72+position.y*1.37);
      float wind=2.2+1.9*sin(time*.74)+.65*sin(time*2.8);
      vec3 off=vec3(2.2*time-2.56*cos(time*.74)-.23*cos(time*2.8),-time*(9.+mass*8.),-time*1.1);
      vec3 w=mod(position+off-cameraPosition,vec3(27.,16.,27.))-vec3(13.5,8.,13.5);
      w+=vec3(-.021*wind,.18+mass*.24,.023)*k;
      alpha=(.28-.247*k)*(.42+mass*.9)*(.83+squall*.58+flash*.8)*smoothstep(.83,2.7,length(w))*(1.-smoothstep(8.,13.,length(w)));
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
  const mist=new T.Color(0x99b6bd),U={squall:{value:0},time:{value:0},flash:{value:0},mist:{value:mist},fogRate:{value:.03}}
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
  const grip=reins(neck,U),groom=forelock(neck,U)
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
    groom(moving,arid)
    U.squall.value=.5+.5*sin(time*.74+sin(time*.37))
    U.time.value=time;U.flash.value=flash
    mist.setHex(0x99b6bd).multiplyScalar(.71+.47*flash+.085*sin(time*.19)+.1*U.squall.value)
    const sunset=smooth(g.clock/g.limit)
    if(arid)mist.setHex(0xffc28a).lerp(new T.Color(0xca7260),sunset)
    scene.fog.density=arid?.012:.029+.005*sin(s*.063)+.004*sunset+.009*U.squall.value**2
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
      const swivel=Math.max(0,cos(time*(1.78+i*.27)+4*i+.72*sin(time*.83)))**12
      ears[i].rotation.y=(i?1:-1)*(.13+.62*swivel+.11*sin(theta+i)+.42*flash)+turn*.38
      ears[i].rotation.x=.08*still+.17*swivel+.04*cos(theta)
      ears[i].rotation.z=(i?1:-1)*(.13*swivel+.037*sin(time*3.6+i*1.23)+.045*motion)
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
