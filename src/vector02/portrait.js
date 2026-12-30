import * as T from 'three'
import {scarfFlight} from './scarf.js'
import {storm,waterOn,hemWater} from './rain-portrait.js'
import {coverPort} from './cover-port.js'
import {coverSky} from './cover-sky.js'
import {coverZero} from './cover-zero.js'
import {menuSet,framing} from './menu-set.js'
import {vectorPlate} from './vector-suit.js'

// Retrato desde el enlace de Zero. No crear otro contexto, reproducir el
// combate, simular el reloj de la misión ni guardar imágenes del dispositivo.
export function agentPortrait(view,home=false,page=home?'home':'pause'){
 const pose=framing[page]
 const tableau=!home&&page!=='pause'
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-8/15,8/15,.30,-.30,.02,4)
 camera.position.set(0,-.021,1.6);camera.lookAt(0,0,0)
 camera.zoom=1.25;camera.updateProjectionMatrix()
 const time={value:0},rain={value:0}
 const body=new T.Group(),head=new T.Group()
 scene.add(body);body.add(head)
 head.position.set(0,.268,.022)
 const chest=vectorPlate(body,'vchest',time,rain),scarf=vectorPlate(body,'vscarf',time,rain)
 const helm=vectorPlate(head,'vhelm',time,rain),face=vectorPlate(head,'vface',time,rain)
 const cloth=scarfFlight()
 scarf.material.userData.nodes=cloth.nodes
 const hinge=vectorPlate(head,'vhinge',time,rain),rivets=vectorPlate(body,'vrivet',time,rain)
 const nick=vectorPlate(head,'vnick',time,rain),wear=vectorPlate(body,'vwear',time,rain)
 const suit=[helm,face,chest,scarf,hinge,rivets,nick,wear]
 let x=0,y=0,shoulders=0
 let last=-1
 if(home)for(const mesh of suit)mesh.material.defines.VZ_COVER=1
 body.position.set(.248,-.150,0)
 body.rotation.set(0,-1.927,.004,'YXZ')
 head.rotation.set(.249,.778,-.003,'YXZ')
 camera.updateMatrixWorld()
 body.updateMatrixWorld(true)
 const lenses=[]
 const drops=storm(camera,head,body,time)
 scene.add(drops)
 for(const mesh of suit)mesh.castShadow=mesh.receiveShadow=true
 const light=(hex,level,x,y,z)=>{
   const lamp=new T.DirectionalLight(hex,level)
   lamp.position.set(x,y,z)
   scene.add(lamp);return lamp
 }
 scene.add(new T.HemisphereLight(0xbaceff,0x844253,.84))
 const key=light(0xffd3d0,1.28,-.95,1.63,1.26)
 light(0x35b9ff,5.6,-1,.78,-1.53)
 light(0xff394f,1.62,1.21,-.28,-.98)
 key.target.position.set(.28,0,0)
 scene.add(key.target)
 key.castShadow=true
 key.shadow.mapSize.set(1024,1024)
 Object.assign(key.shadow.camera,{left:-.44,right:.44,top:.43,bottom:-.43,near:.6,far:4})
 key.shadow.camera.updateProjectionMatrix()
 key.shadow.normalBias=.00065;key.shadow.bias=-.00016
 const backdrop=page==='pause'?pauseBackground(scene,time,rain):null
 const location=tableau?menuSet(scene,page,time):null
 if(pose){
   const [cx,cy,scale,bank]=pose.vector

   // El eje del encuadre es el visor. Rotar la figura, nunca el menú.
   const anchor=new T.Vector3(1060/800-1,1-288/450,0).unproject(camera)
   const axis=camera.getWorldDirection(new T.Vector3())
   anchor.addScaledVector(axis,-anchor.z/axis.z)
   const rig=new T.Group(),pivot=new T.Group()
   scene.add(rig);rig.add(pivot);pivot.add(body)
   pivot.position.copy(anchor).negate()
   rig.position.copy(anchor);rig.position.x+=(cx-1060)*.48/900;rig.position.y-=(cy-288)*.48/900
   rig.rotation.z=bank;rig.scale.setScalar(scale)
   key.target.position.copy(rig.position)
   key.color.set(pose.key)
 }
 if(tableau)drops.visible=false
 const sky=home?coverSky(scene,camera):null
 const dock=home?coverPort(scene,camera):null
 const zero=coverZero(scene,camera)
 const mark=new T.Vector3()
 if(home){
   rain.value=1
   lenses.push(waterOn(helm,camera,817),waterOn(chest,camera,319),hemWater(scarf,camera,time))
 }
 function draw(g,age,end){
   if(backdrop&&(last===-1||age===0)){
     const gun=view.hand.root,visible=gun.visible
     try{
       gun.visible=false
       backdrop.render(view)
     }finally{gun.visible=visible}
     rain.value=view.world.rain?1:0
     drops.visible=!!rain.value
     if(drops.visible&&!lenses.length)lenses.push(waterOn(helm,camera,817),waterOn(chest,camera,319))
     for(const beads of lenses)beads.visible=drops.visible
     last=-1
   }
   const t=g.reduced?0:age
   const X=end?0:view.gaze.x,Y=end?0:view.gaze.y
   if(age===0){x=y=shoulders=0;last=-1}
   const moving=Math.abs(X-x)+Math.abs(Y-y)+Math.abs(X-shoulders)>.0002
   const dt=Math.min(.09,Math.max(0,t-last))
   if(last>=0&&t>=last&&dt<(moving?1/65:1/31)&&!(g.reduced&&moving))return
   const neck=g.reduced?1:1-Math.exp(-16*dt)
   x+=(X-x)*neck;y+=(Y-y)*neck
   shoulders+=(X-shoulders)*(g.reduced?1:1-Math.exp(-9*dt))
   const amount=(g.reduced?.24:1)*(home?.34:tableau?.43:1)
   last=t;time.value=t
   cloth.advance(t,rain.value)
   const breathe=Math.sin(2.33*t),look=Math.sin(.84*t-.75)
   const settle=end?T.MathUtils.smoothstep(t,0,2.35):0
   const idle=home?.16:1
   const pan=g.reduced?.24:1
   body.position.set(.248-(home?.005:0)*x*pan,-.150+.0027*breathe*idle+(home?.002:0)*y*pan,0)
   body.rotation.set(.021*y*amount,-1.927+.014*look*idle+.029*settle+.085*shoulders*amount,.004+.009*breathe*idle+.022*y*amount,'YXZ')
   head.rotation.set(.249+.011*breathe*idle-.019*settle+.106*y*amount,.778+.021*look*idle+.17*x*amount,-.003-.013*look*idle+.015*(x-shoulders)*amount,'YXZ')
   if(pose){
     head.rotation.y+=pose.vector[4]
     head.rotation.x+=pose.vector[5]
     location?.update(x*pan,y*pan)
   }
   zero.update(t,x*pan,y*pan,pose?.drone)
   if(home){
     sky.update(t,x*pan,y*pan)
     dock.update(t,x*pan,y*pan)
     mark.copy(zero.root.position).project(camera)
   }
   key.position.x=-.95+.18*look
   const signal=.98+.048*Math.sin(t*3.9)
   helm.material.userData.light.value.setRGB(1.28,.29,.28).multiplyScalar(signal)
   view.gl.render(scene,camera)
   return true
 }
 function dispose(){
   key.shadow.dispose()
   for(const beads of lenses){beads.geometry.dispose();beads.material.dispose();beads.dispose?.()}
   drops.material.dispose();drops.geometry.dispose()
   location?.dispose();backdrop?.dispose();sky?.dispose();dock?.dispose();zero?.dispose()
   for(const o of suit)o.material.dispose()
 }
 return {page,draw,dispose,body,head,scene,camera,zero,mark}
}

function pauseBackground(scene,time,rain){
 // Volver a renderizar el sector y su cámara en GPU al pausar o al cambiar
 // el tamaño. El estado queda congelado hasta que el jugador reanude.
 const buffer=new T.WebGLRenderTarget(640,360,{generateMipmaps:false})
 const back=buffer.texture
 const backdrop=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   uniforms:{place:{value:back},wind:time,rain},
   depthTest:false,depthWrite:false,
   vertexShader:`varying vec2 st;
     void main(){st=uv;gl_Position=vec4(position.xy,.999,1.);}`,
   fragmentShader:`varying vec2 st;
     uniform sampler2D place;
     uniform float wind,rain;
     float hash(float x){return fract(sin(x*27.73)*2456.11);}
     void main(){
       vec2 d=vec2(.0025,.0044);
       vec3 area=texture2D(place,st).rgb*.28;
       area+=.18*(texture2D(place,st+d).rgb+texture2D(place,st-d).rgb
          +texture2D(place,st+vec2(d.x,-d.y)).rgb+texture2D(place,st-vec2(d.x,-d.y)).rgb);
       vec2 p=(st-vec2(.676,.74))*vec2(1.778,1.);
       float sky=exp(-dot(p,p)*7.);
       vec3 color=mix(area,vec3(.003,.012,.032),.77)+sky*vec3(.013,.05,.147);
       color+=exp(-dot(p,p)*43.)*vec3(.132,.296,.49);
       float lane=st.x*492.-st.y*53.;
       float r=hash(floor(lane));
       float line=abs(fract(lane)-.5);
       float drop=fract(st.y*1.94+r*79.+wind*(1.+r*.61));
       color+=rain*(1.-smoothstep(.0,.35,line))*smoothstep(.9+.084*hash(r),1.,drop)*smoothstep(.16,.77,r)*vec3(.103,.175,.263);
       gl_FragColor=vec4(color,1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
 }))
 backdrop.frustumCulled=false;backdrop.renderOrder=-50;scene.add(backdrop)
 return {
   render(view){
     const gl=view.gl,prior=gl.getRenderTarget()
     try{gl.setRenderTarget(buffer);gl.render(view.scene,view.camera)}
     finally{gl.setRenderTarget(prior)}
   },
   dispose(){buffer.dispose();backdrop.geometry.dispose();backdrop.material.dispose()}
 }
}
