import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {moduleOn} from './plates.js'

// Dos turbinas auxiliares bajo las raíces de las alas. Aprovechar la
// campana, tobera y válvulas ventrales de Blender a escala reducida.
function sideEngine(frame){
 const pod=new T.BufferGeometry(),p=frame.attributes.position
 const remap=new Map(),indices=[]
 const inside=i=>p.getX(i)>.033&&p.getX(i)<.119&&p.getY(i)<-.029&&p.getZ(i)>0&&p.getZ(i)<.081
 const src=frame.index.array
 for(let i=0;i<src.length;i+=3){
   if(!inside(src[i])||!inside(src[i+1])||!inside(src[i+2]))continue
   for(let j=i;j<i+3;j++){
     if(!remap.has(src[j]))remap.set(src[j],remap.size)
     indices.push(remap.get(src[j]))
   }
 }
 for(const [name,attr] of Object.entries(frame.attributes)){
   const n=attr.itemSize,data=new attr.array.constructor(remap.size*n)
   for(const [from,to] of remap)
     for(let i=0;i<n;i++)data[to*n+i]=attr.array[from*n+i]
   pod.setAttribute(name,new T.BufferAttribute(data,n,attr.normalized))
 }
 pod.setIndex(indices)
 return pod.translate(-.074,.03,-.037).scale(.64,.66,.82).translate(.034,.002,.026)
}

// Blindaje de primer plano en milímetros del fuselaje. El reborde de cada
// tapa tiene sus propias normales. Un solo lote con el casco que la sostiene.
function fairings(frame){
 const position=[],normal=[],color=[],finish=[],indices=[]
 const steel=[0x526079,.32,.85],lacquer=[0xb81323,.325,.39],dark=[0x58101b,.37,.46]
 const seal=[0x13111b,.78,.02],edge=[0x84989f,.23,.89]
 const rgb=new T.Color()
 function face(a,b,c,paint){
   const n=b.clone().sub(a).cross(c.clone().sub(a)).normalize()
   rgb.set(paint[0])
   for(const v of [a,b,c]){
     indices.push(position.length/3)
     position.push(v.x*.001,v.y*.001,v.z*.001)
     normal.push(Math.round(127*n.x),Math.round(127*n.y),Math.round(127*n.z))
     color.push(rgb.r,rgb.g,rgb.b)
     finish.push(paint[1],paint[2],0,0)
   }
 }
 function plate(side,paint,depth,outline,rim=steel){
   const shift=new T.Vector3(...depth)
   shift.x*=side
   const ring=outline.map(([x,y,z])=>new T.Vector3(x*side,y,z))
   const [a,b,c]=ring
   if(b.clone().sub(a).cross(c.clone().sub(a)).dot(shift)>0)ring.reverse()
   const mid=ring.reduce((sum,v)=>sum.add(v),new T.Vector3()).divideScalar(ring.length)
   const top=ring.map(v=>v.clone().lerp(mid,.083))
   const lip=ring.map(v=>v.clone().addScaledVector(shift,.16))
   const base=ring.map(v=>v.clone().add(shift))
   for(let i=0;i<ring.length;i++){
     const j=(i+1)%ring.length
     face(mid,top[i],top[j],paint)
     face(top[i],lip[i],lip[j],rim);face(top[i],lip[j],top[j],rim)
     face(lip[i],base[i],base[j],seal);face(lip[i],base[j],lip[j],seal)
     if(i>0&&j>0)face(base[0],base[j],base[i],seal)
   }
 }
 for(const s of [-1,1]){
   // Capó en dos tramos y deflector lateral sobre la entrada de aire.
   plate(s,lacquer,[0,-7,0],[[2,63,112],[27,63,112],[40,55,125],[29,33,175],[2,33,175]],dark)
   plate(s,seal,[-6,-5,0],[[71,52,80],[96,26,83],[111,22,58],[97,46,48],[81,58,56]])
   plate(s,dark,[0,-8,0],[[82,56,59],[109,33,54],[138,22,-53],[91,53,-47]])
   plate(s,lacquer,[0,-6,0],[[84,58,52],[109,37,47],[127,27,-28],[113,41,-39],[91,58,-25]],dark)
   plate(s,steel,[-6,-3,0],[[126,31,-32],[136,22,-37],[127,31,16],[120,37,12]],edge)
   // Asiento fijo del cardán. El iris y el cristal son piezas móviles.
   plate(s,dark,[0,0,-19],[[1,27,178],[28,26,178],[52,4,175],[49,-15,173],[32,3,177],[1,18,179]],steel)
   plate(s,steel,[0,0,-14],[[47,2,179],[55,-6,180],[53,-45,177],[46,-51,177],[44,-27,180]])
   plate(s,steel,[0,0,-9],[[23,-52,153],[43,-34,154],[51,-49,156],[40,-62,159],[23,-62,159]])
   // Refuerzos y rejillas de las campanas de sustentación.
   plate(s,steel,[0,0,-15],[[43,-58,73],[98,-54,73],[99,-70,74],[89,-78,75],[53,-75,75]])
   plate(s,dark,[0,0,-7],[[48,-57,76],[95,-55,76],[91,-64,77],[53,-67,77]],edge)
   plate(s,steel,[0,0,-7],[[57,-81,74],[91,-81,74],[87,-108,69],[61,-108,69]])
   for(let i=0;i<3;i++){
     const y=-85-i*8,z=75-i*1.5
     plate(s,seal,[0,0,-4],[[62,y,z],[86,y,z],[85,y-4,z],[63,y-4,z]],edge)
   }
 }
 const shell=new T.BufferGeometry()
 shell.setAttribute('position',new T.Float32BufferAttribute(position,3))
 shell.setAttribute('normal',new T.Int8BufferAttribute(normal,3,true))
 shell.setAttribute('color',new T.Float32BufferAttribute(color,3))
 shell.setAttribute('finish',new T.Float32BufferAttribute(finish,4))
 shell.setIndex(indices)
 const result=mergeGeometries([frame,shell])
 shell.dispose()
 return result
}

// El color y la rugosidad provienen de las piezas de Blender. El reflejo
// frío en el canto del esmalte varía con el alabeo y con la luz del menú.
function enamel(part){
 const mat=part.material,base=mat.onBeforeCompile
 mat.customProgramCacheKey=()=>'vz02-zero-esmalte'
 mat.onBeforeCompile=(shader,renderer)=>{
   base.call(mat,shader,renderer)
   shader.fragmentShader=shader.fragmentShader
    .replace('#include <tonemapping_fragment>',`
      #include <tonemapping_fragment>
      float lacquer=1.-smoothstep(.01,.04,min(abs(alloy.y-.39),abs(alloy.y-.46)));
      float trim=step(.87,alloy.y);
      float crown=smoothstep(-.008,.055,coordinate.y);
      if(moduleType==10.)crown=smoothstep(-.003,.009,coordinate.y);
      vec3 color=gl_FragColor.rgb;
      vec3 panel=vec3(.005,.003,.009)+color*vec3(.12,.076,.082)*(.71+.29*crown+.68*trim);
      panel+=color*vec3(.21,.013,.021)*lacquer*(.51+.49*crown);
      float moon=pow(max(0.,dot(normal,normalize(vec3(.31,.93,.09)))),10.);
      float wet=exp(-46.*abs(r.y-.26-.17*r.x));
      float edge=pow(1.-clamp(normal.z,0.,1.),3.);
      panel+=vec3(.18,.29,.61)*crown*(moon*(.19+.81*edge)+.081*wet);
      float uplight=smoothstep(.45,.96,normal.y)*crown;
      float backLight=edge*(1.-clamp(normal.z,0.,1.));
      vec3 cold=vec3(.24,.47,.96);
      panel+=cold*uplight*(.006+backLight*.38+trim*.11);
      if(moduleType==8.){
        float collar=smoothstep(.07,.078,coordinate.y);
        float rail=smoothstep(.08,.138,abs(coordinate.x))*smoothstep(.02,.07,coordinate.y);
        panel+=cold*max(rail,collar)*(.014+.42*backLight)*smoothstep(.07,.87,normal.x+.38);
        panel+=cold*collar*smoothstep(.086,.097,coordinate.y)*(.08+.22*normal.z);
      }
      // Marcas de humedad ancladas en el metal, con más brillo en la cara superior.
      vec3 cell=(coordinate+coordinate.zxy*.38)*vec3(161.,82.,182.);
      vec3 id=fract(floor(cell)*vec3(.2351,.3717,.6489));
      float chip=fract(78.251*dot(id,id.yzx+.795));
      vec3 grain3=fract(cell)-.5+(id-.5)*.34;
      float size=dot(grain3,grain3);
      float scratch=(1.-smoothstep(.01,.12,size))*smoothstep(.79,.995,chip);
      float detail=1.-smoothstep(.002,.006,length(fwidth(coordinate)));
      panel*=1.-.26*(1.-chip)*detail;
      panel+=scratch*detail*vec3(.29,.39,.76)*(.038+.35*crown)*(.31+.69*uplight);
      panel+=vec3(.065,.008,.012)*smoothstep(.38,1.,normal.x)*edge;
      if(coordinate.y<-.029){
        float pod=moduleType==10.?1.:0.;
        vec2 jet=vec2(abs(coordinate.x),coordinate.y);
        vec2 vent=(jet-mix(vec2(.079,-.099),vec2(.05,-.039),pod))*vec2(638.,398.);
        float pin=exp(-dot(vent,vent))*(.26+.74*step(.033,coordinate.z));
        float fins=.5+.5*cos(630.*jet.y);
        panel+=vec3(.018,.022,.051)*(.06+.44*trim+.21*fins)*max(normal.y,.0);
        panel+=vec3(.48,.01,.003)*pin;
      }
      if(alloy.z>.1){
        float lead=moduleType==10.&&coordinate.x>.09?1.:0.;
        panel=vec3(.046,.006,.012)+vec3(.24,.01,.006)*max(edge,lead);
        if(moduleType==8.&&coordinate.y>.09)panel+=vec3(.27,.18,.32);
      }
      if(moduleType==8. && alloy.w>.5 && coordinate.y>.05){
        float cabin=exp(-14500.*pow(abs(coordinate.x+.017-.024*normal.x),2.));
        panel=vec3(.001,.003,.009)+vec3(.059,.151,.35)*(cabin*.69+.23*moon+wet)*(.6+.4*chip);
      }
      if(moduleType==9.){
        // El punto caliente retrocede bajo el cristal al girar el cardán.
        vec2 disc=coordinate.xy/.025;
        float d=length(disc+.17*normalize(plateEye).xy);
        float band=1.-smoothstep(.94,1.03,length(disc));
        vec3 core=vec3(.24,.001,.002)+vec3(.86,.019,.005)*exp(-2.8*d*d);
        vec2 spot=disc+vec2(.05,-.16);
        core+=vec3(.90,.85,.58)*exp(-24.*dot(spot,spot));
        float gleam=exp(-34.*dot(normal.xy-vec2(-.16,.34),normal.xy-vec2(-.16,.34)));
        core+=vec3(.26,.077,.028)*gleam;
        panel+=vec3(.12,.003,.002)*exp(-4.*abs(d-1.));
        panel+=vec3(.27,.027,.019)*exp(-22.*abs(length(disc)-1.25));
        panel=mix(panel,core*vzLight,band*step(.024,coordinate.z));
        panel+=vec3(.27,.012,.003)*exp(-1.85*d*d);
      }
      gl_FragColor.rgb=panel;
    `)
 }
 part.castShadow=part.receiveShadow=true
}

export function coverZero(scene,camera){
 camera.updateMatrixWorld()
 const root=new T.Group()
 root.name='Zero/portada'
 scene.add(root)
 const pixel=(camera.top-camera.bottom)/(900*camera.zoom)
 const at=new T.Vector3(0,0,-.42).project(camera)
 at.set(850/800-1,1-466/450,at.z).unproject(camera)
 root.quaternion.copy(camera.quaternion)
 const craft=moduleOn(root,'zbody',-3*pixel,-3.6*pixel,0)
 craft.scale.set(375*pixel,345*pixel,375*pixel)
 const lens=moduleOn(craft,'zeye',.007,-.026,.183,.77)
 // Acortar la deriva por encima del fuselaje y estrechar las toberas.
 // Sólo se adapta la copia del retrato. El modelo de combate se conserva.
 const pod=sideEngine(craft.geometry)
 craft.geometry=fairings(craft.geometry)
 const {position:p,finish}=craft.geometry.attributes
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   const mullion=Math.abs(x)<.0026&&z<.104
   const glass=y>.054&&z>.053&&(finish.getW(i)>.5||mullion) ? .011 : 0
   const tip=T.MathUtils.smoothstep(y,.076,.137)
   const lift=T.MathUtils.smoothstep(-y,.04,.117)*T.MathUtils.smoothstep(Math.abs(x),.016,.042)
   const fin=T.MathUtils.smoothstep(-z,.062,.14)*T.MathUtils.smoothstep(y,.033,.077)
   const aft=.004*T.MathUtils.smoothstep(-z,.07,.14)*(1-tip)
   p.setXYZ(i,
     x*(1+(x<0 ? .047 : .017)*tip-.15*lift),
     y-.24*glass-.038*tip-aft-(x>0 ? .008 : -.003)*lift,
     z+glass-.021*lift-.013*fin*(1-tip))
 }
 // Las dos semialas comparten la misma cuerda y conservan el pivote del
 // larguero de Blender. Three invierte las caras de la instancia reflejada.
 const left=moduleOn(craft,'zwing',-.13,.004,-.015)
 const right=moduleOn(craft,'zwing',.13,.004,-.015)
 const panel=right.geometry.clone().applyMatrix4(new T.Matrix4().set(
   .84,0,0,0, .026,1,0,0, .64,0,1,0, 0,0,0,1))
 const wing=mergeGeometries([panel,pod])
 panel.dispose();pod.dispose()
 left.geometry=right.geometry=wing
 left.scale.x=-1
 // Halo de la óptica bajo la lluvia. Anclado al cardán para que la
 // abertura roja y el destello se desplacen juntos al virar.
 const flare=new T.Mesh(new T.PlaneGeometry(.125,.125),new T.ShaderMaterial({
   transparent:true,blending:T.AdditiveBlending,depthWrite:false,
   uniforms:{signal:lens.material.userData.light},
   vertexShader:`
     varying vec2 st;
     void main(){
       st=position.xy/.0625;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
   fragmentShader:`
     varying vec2 st;
     uniform vec3 signal;
     void main(){
       float d=dot(st,st);
       vec3 color=vec3(.22,.015,.003)*exp(-4.6*d)+vec3(.10,.085,.05)*exp(-58.*d);
       gl_FragColor=vec4(color*signal,1.);
     }`
 }))
 flare.position.z=.051
 lens.add(flare)
 function update(t,x=0,y=0,shot){
   const hover=Math.sin(2.18*t),glide=Math.sin(1.27*t),trim=Math.sin(3.21*t)
   root.position.copy(at)
   root.scale.setScalar(shot?.scale??1)
   if(shot){
     root.translateX(pixel*(shot.x-850))
     root.translateY(pixel*(466-shot.y))
     root.translateZ(shot.front?.9:0)
     root.translateX(pixel*(6*glide+7*x))
     root.translateY(pixel*(5*hover-4*y))
   }
   root.translateX(pixel*(2.5*glide+8*x))
   root.translateY(pixel*(4*hover-5*y))
   craft.rotation.set(.045+.013*hover+.086*y,.425+.018*glide+.145*x,
     -.17+.013*trim-.051*x,'ZXY')
   if(shot){
     craft.rotation.x+=shot.pitch
     craft.rotation.y+=shot.yaw
     craft.rotation.z+=shot.roll
   }
   left.rotation.z=.042+.036*trim-.048*x
   right.rotation.z=-.042-.033*trim-.048*x
   lens.rotation.set(.18*y-.025*trim,-.19+.27*x+.034*glide,0,'YXZ')
   lens.material.userData.light.value.setScalar(1+.051*Math.sin(3.97*t))
 }
 update(0)
 root.updateMatrixWorld(true)
 const parts=[craft,lens,left,right]
 for(const part of parts)enamel(part)
 function dispose(){
   root.removeFromParent()
   for(const part of parts)part.material.dispose()
   flare.geometry.dispose();flare.material.dispose()
   wing.dispose();craft.geometry.dispose()
 }
 return {root,update,dispose}
}
