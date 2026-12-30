import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {moduleOn} from './plates.js'

// Una sola llamada para las dos semialas. Reflejar el ala en la CPU una
// vez y corregir el orden de sus caras permite mantener el descarte trasero.
let airfoils
function fitWings(body){
 const wings=moduleOn(body,'zwing',0,.004,-.015)
 if(!airfoils){
   const r=wings.geometry.clone().translate(.13,0,0)
   const l=r.clone().scale(-1,1,1),idx=l.index.array
   for(let i=0;i<idx.length;i+=3){
     const a=idx[i];idx[i]=idx[i+1];idx[i+1]=a
   }
   airfoils=mergeGeometries([r,l])
   airfoils.computeBoundingSphere()
   airfoils.boundingSphere.radius+=.034 // recorrido de la punta a 9°
   r.dispose();l.dispose()
 }
 wings.geometry=airfoils
 const material=wings.material,base=material.onBeforeCompile
 const fold=material.userData.fold=new T.Vector4(1,0,1,0)
 material.customProgramCacheKey=()=>'vz02-zero-foils'
 material.onBeforeCompile=(shader,renderer)=>{
   base.call(material,shader,renderer)
   shader.uniforms.zFold={value:fold}
   shader.vertexShader='uniform vec4 zFold;\n'+shader.vertexShader
    .replace('#include <beginnormal_vertex>',`
       #include <beginnormal_vertex>
       vec2 cs=position.x>0.?zFold.xy:zFold.zw;
       mat2 hinge=mat2(cs.x,cs.y,-cs.y,cs.x);
       objectNormal.xy=hinge*objectNormal.xy;
    `)
    .replace('#include <begin_vertex>',`
       #include <begin_vertex>
       vec2 pivot=vec2(sign(position.x)*.13,0.);
       transformed.xy=pivot+hinge*(position.xy-pivot);
    `)
 }
 return wings
}

// El bastidor, el cardán y la semiala se exportan en metros desde
// tools/vector02-parts/parts/24_zero.py. La nariz mira a +Z en Three.
export function partner(scene,camera){
 const pod=new T.Group()
 pod.name='Zero';pod.visible=false
 scene.add(pod)
 const body=moduleOn(pod,'zbody',0,0,0)
 const eye=moduleOn(body,'zeye',0,-.028,.183)
 const wings=fitWings(body)
 const emitter=new T.Vector3()
 const link={x:0,y:0,alpha:0,code:''}
 const {clamp,smoothstep:ease,damp}=T.MathUtils
 // El campo está en la periferia y sólo durante los segundos que
 // concede la racha. Su energía se agota al mismo ritmo que el bloqueo.
 const field=new T.Mesh(new T.PlaneGeometry(1.971,1.109),new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:{charge:{value:0},pulse:{value:0}},
   vertexShader:`varying vec2 st;
    void main(){st=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 st;
    uniform float charge, pulse;
    void main(){
      vec2 edge=min(st,1.-st)*vec2(1.7778,1.);
      float d=min(edge.x,edge.y);
      if(d>.12)discard;
      float rail=1.-smoothstep(.002,.005,abs(d-.015));
      float a=.25*exp(-d*50.)+rail*.55;
      float wave=1.-smoothstep(0.,.012,abs(d-.11*(1.-pulse)));
      gl_FragColor=vec4(.08,.92,1.,(a+wave*pulse*.28)*charge);
    }`
 }))
 field.visible=false;scene.add(field)
 let approach=0,deflect=0,scan=0
 function update(g,t,dt){
   const {index,job}=g.sector,still=g.reduced
   const intro=index===0&&g.phase==='travel'
   const shield=g.phase==='fight'&&g.relay>0
   const custody=g.file.chip==='vector'
   const follow=custody&&g.phase==='travel'
   const project=g.phase==='task'&&!g.terminal
   const active=intro||shield||follow||project||g.file.finished&&job==='off'
   field.visible=shield
   if(shield){
     field.position.set(0,0,-.24).applyMatrix4(camera.matrixWorld)
     field.quaternion.copy(camera.quaternion)
     field.scale.setScalar(.24)
     field.material.uniforms.charge.value=still?.8:ease(g.relay,0,.45)
     field.material.uniforms.pulse.value=still?0:Math.max(0,1-(2.8-g.relay)*1.65)
   }
   g.castX=g.castY=g.zeroLink=null
   approach=still?Number(active):clamp(approach+(active?2.72:-2.44)*dt,0,1)
   pod.visible=approach>0
   if(!pod.visible)return
   // Separar inercia del fuselaje, orientación del ojo y sustentación.
   // Evitar saltos de profundidad si se activa el escudo mientras se acerca.
   const enter=ease(approach,0,1),swoop=1-enter
   const wave=still?0:Math.sin(t*3.13+.36)
   const drift=still?0:Math.sin(t*1.87)
   const greet=intro&&!still?Math.sin(Math.PI*g.progress):0
   deflect=still?Number(shield):damp(deflect,Number(shield),8,dt)
   scan=still?Number(project):damp(scan,Number(project),10,dt)
   const depth=1.94-.60*greet-.21*scan+.18*deflect+.42*swoop
   const x=.157+.032*greet+.006*drift-.012*deflect+.012*scan-.36*swoop
   const y=.284-.026*greet+.05*scan+.009*wave-.067*swoop
   const projection=camera.projectionMatrix.elements
   pod.position.set((2*x-1)*depth/projection[0],(1-2*y)*depth/projection[5],-depth)
   const yaw=Math.atan2(-pod.position.x,depth)
   const pitch=Math.atan2(pod.position.y,Math.hypot(depth,pod.position.x))
   const bank=still?0:.014-.023*drift-.32*swoop*(active?1:-1)+.024*deflect
   pod.rotation.set(pitch+.036+.024*wave+.058*scan,
     yaw+.326+.081*drift+.035*scan-.145*greet+.35*swoop,bank,'YXZ')
   pod.position.applyMatrix4(camera.matrixWorld)
   pod.quaternion.premultiply(camera.quaternion)
   const fold=.052+.062*deflect+.016*wave
   const r=fold-bank*.065,l=-fold-bank*.065
   wings.material.userData.fold.set(Math.cos(r),Math.sin(r),Math.cos(l),Math.sin(l))
   // Giro máximo de 8° en cada eje. Al desplegar el plano, el ojo sigue
   // la selección del jugador y el proyector ventral queda fijo al dron.
   const track=scan+deflect
   const lookX=clamp((g.aim.x-.5)*2,-1,1),lookY=clamp((g.aim.y-.5)*2,-1,1)
   const aimX=still?0:clamp(-.09+.059*wave+track*lookX*.17,-.139,.139)
   const aimY=still?0:clamp(-.064+.032*drift+track*(.092+lookY*.15),-.139,.139)
   eye.rotation.y=still?0:damp(eye.rotation.y,aimX,13,dt)
   eye.rotation.x=still?0:damp(eye.rotation.x,aimY,13,dt)
   const power=still?1:.95+.14*wave+.26*deflect+.19*greet+.22*scan
   eye.material.userData.light.value.setScalar(power)
   pod.updateMatrixWorld(true)
   emitter.set(0,-.101,.149).applyMatrix4(body.matrixWorld).project(camera)
   link.x=.5+.5*emitter.x;link.y=.5-.5*emitter.y
   link.alpha=ease(enter,.62,1)
   if(project){g.castX=link.x;g.castY=link.y}
   link.code=shield?g.relay.toFixed(1)+' s':project&&job==='verify'?'7C-41':
     custody||project&&(job==='locks'||job==='case')?'Q-17':g.file.chip==='04'?'04':''
   if(link.alpha>0)g.zeroLink=link
 }
 function dispose(){
   pod.removeFromParent()
   field.removeFromParent()
   // Las geometrías cuantizadas se comparten entre sectores. Las dos alas
   // también comparten material dentro de la misma instancia.
   for(const m of [body,eye,wings,field])m.material.dispose()
   field.geometry.dispose()
 }
 return {update,dispose}
}
