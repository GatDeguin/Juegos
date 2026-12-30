import * as T from 'three'
import {geometry} from './plates.js'

// La geometría de Blender se decodifica una vez por referencia. Un lote por
// modelo, incluidos los herrajes de las hojas articuladas y sus pilotos.
const half=Math.PI/2
const accent=[0xffd49c,0xff922d,0x9bffe4,0xffc271,0xffbc73,0x77c4ff,0xf9ac56,0x48ffdb,0x67c7ff,0xd199ff]
function enamel(id,m,s,noise){
 const mat=new T.MeshStandardMaterial({vertexColors:true})
 const tint=m===9&&s===2?0xff4121:id==='array'?0x86ecff:accent[m]
 const lit=mat.userData.power={value:1}
 mat.customProgramCacheKey=()=>noise?'vz-architectural':'vz-shutter'
 mat.onBeforeCompile=sh=>{
  sh.uniforms.circuit=lit
  sh.uniforms.tint={value:new T.Color(tint)}
  sh.uniforms.textile={value:id==='awning'?1:0}
  if(noise)sh.uniforms.oxide={value:noise}
  const v='varying vec4 coating; varying vec3 plate; varying float recess;\n'
  sh.vertexShader=v+'attribute vec4 finish;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   coating=finish;
   plate=position;
   recess=.63+.37*smoothstep(.0,.066,position.z);
  `)
  sh.fragmentShader=v+'uniform vec3 tint;uniform float circuit;uniform float textile;\n'+
   (noise?'uniform sampler2D oxide;\n':'')+sh.fragmentShader
    .replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 uvPart=plate.xy+plate.z*vec2(.49,.27);
      vec4 grime=${noise?'texture2D(oxide,uvPart*1.18)':'vec4(.5)'};
      float seamShade=mix(1.,recess,.74);
      float patina=smoothstep(.43,.79,grime.a);
      float cloth=textile*step(.25,coating.y);
      float hot=step(.01,coating.z);
      if(hot>.5)diffuseColor.rgb=mix(tint,diffuseColor.rgb,.22);
      diffuseColor.rgb*=seamShade*(1.075-.26*patina+.22*(grime.b-.5));
    `)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(coating.x+.17*patina+.45*cloth,.16,.92);')
    .replace('#include <metalnessmap_fragment>','float metalnessFactor=coating.y*(1.-.28*patina)*(1.-.93*cloth);')
    .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      normal=normalize(normal+vec3((grime.rg-.5)*.044,0.));
    `)
    .replace('#include <emissivemap_fragment>',`
      vec3 eye=normalize(vViewPosition);
      vec3 refl=reflect(-eye,normal);
      float edge=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
      float strip=exp(-21.*abs(refl.y-.36+.074*refl.x));
      vec3 sky=vec3(.17,.225,.29)*(.19+.74*strip+.53*edge);
      vec3 bounce=tint*.15*smoothstep(.38,.89,-refl.y);
      totalEmissiveRadiance+=circuit*(diffuseColor.rgb*min(1.45,coating.z)+
         seamShade*(sky+bounce)*(.74*metalnessFactor+.24*coating.w+.16*cloth));
    `)
 }
 return mat
}

export function fixtures(parent,m,s,noise=null){
 const bins=new Map(),p=new T.Object3D()
 function add(id,x,y,z,w=1,h=w,d=w,yaw=0,pitch=0,roll=0,tone=0xffffff,pose=null){
   if(!bins.has(id))bins.set(id,[])
   bins.get(id).push({x,y,z,w,h,d,yaw,pitch,roll,tone,pose})
 }
 function assemble(){
  const movers=[],meshes=[]
  for(const [id,list] of bins){
   const mesh=new T.InstancedMesh(geometry(id),enamel(id,m,s,noise),list.length)
   mesh.name='Línea 07 / '+id
   mesh.receiveShadow=true
   for(const [i,a] of list.entries()){
    p.position.set(a.x,a.y,a.z)
    p.rotation.set(a.pitch,a.yaw,a.roll,'YXZ')
    p.scale.set(a.w,a.h,a.d);p.updateMatrix()
    mesh.setMatrixAt(i,p.matrix)
    mesh.setColorAt(i,new T.Color(a.tone))
    if(a.pose){
     mesh.frustumCulled=false
     mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
     movers.push({mesh,i,a})
    }
   }
   parent.add(mesh);meshes.push(mesh)
  }
  bins.clear()
  return {
   update(t,dt,progress,cut,g){
    for(const {mesh,i,a} of movers){
     p.position.set(a.x,a.y,a.z)
     p.rotation.set(a.pitch,a.yaw,a.roll,'YXZ')
     p.scale.set(a.w,a.h,a.d)
     a.pose(p,t,progress,g)
     p.updateMatrix()
     mesh.setMatrixAt(i,p.matrix);mesh.instanceMatrix.needsUpdate=true
    }
    if(m===9&&s===2){
     const power=1-.985*T.MathUtils.smoothstep(cut||0,.03,.74)
     for(const mesh of meshes)mesh.material.userData.power.value=power
    }
   },
   dispose(){
    for(const mesh of meshes){mesh.removeFromParent();mesh.dispose();mesh.material.dispose();mesh.geometry.dispose()}
   }
  }
 }
 return {add,assemble}
}

// Coordenadas de montaje en metros y en el mismo sistema que world.js.
// Conservar despejadas las dos bocas de despliegue y el eje de evacuación.
export function architecture({root,k,mission:m,sector:s,roof,animate,quality,mount},noise,bake){
 const {add,assemble}=fixtures(root,m,s,noise)
 for(const args of mount)add(...args)
 const {box,pipe}=k,iron=0x334554,dark=0x172734,steel=0x8799a1
 const two=[-1,1]
 const home=g=>g?.phase==='clear'?(g.reduced?1:T.MathUtils.smoothstep(g.transition,0,.74)):0
 const street=m===4||m===5&&s===1
 function bracket(width,top,z,scale){
  for(const a of two){
   // El ala de la ménsula derecha apunta hacia dentro. Girar la pieza
   // entera para no invertir las caras ni la escala de la instancia.
   add('truss',a*(width-1.32*scale),top-.626*scale,z+(a===1?.32*scale:0),
    scale,scale,scale,a===1?Math.PI:0)
  }
 }
 if(m===0){
  for(let j=1;j<5;j++){
   const z=1.8-j*5.03
   bracket(7.41,4.94,z+.162,1.23)
  }
  // Refuerzo del reloj y del cartel de partida en las columnas interiores.
  for(const side of two){
   box(side*3.13,4.803,-9.55,.16,.434,.219,steel)
   for(let i=0;i<2;i++)pipe([side*3.13,4.62,-9.55],[side*(3.13+.89*(i?1:-1)),4.93,-9.55],.039,iron)
  }
 }else if(m===1){
  const dx=[2.57,4.46,1.41][s]
  // El carro se desplaza por el riel superior hasta liberar el acople.
  add('hoist',dx,4.486,-9.73,1,1,1,0,0,0,0xffffff,(p,t,progress,g)=>{
   if(!g?.reduced)p.position.x+=Math.sin(.6*t+s)*.58
   p.position.x+=home(g)*(s===2?2.4:-.61)
  })
  bracket(7.22,6.93,-12.82,1.32)
 }else if(m===2){
  // Difusores embutidos bajo el conducto, orientados al pasillo.
  for(let j=0;j<2;j++){
   const z=-5.22-.35*s-j*4.68
   add('vent',0,4.057,z,1.06,1.42,.78,0,half)
  }
  // Las ménsulas siguen los montantes reales de las ventanillas.
  // El equipaje queda sobre el asiento y detrás del pasamanos.
  const cases=[0x854131,0x145361,0xb88846,0x324a67,0x484349]
  for(const a of two){
   for(let i=0;i<2;i++)add('vent',a*4.919,3.535,-5.895-4.68*i,.86,.57,.56,-a*half)
   for(let j=4;j<=8;j++){
    const z=4.4-j*2.34
    box(a*4.596,2.325,z,.67,.085,.075,steel)
    pipe([a*4.846,2.935,z],[a*4.283,2.34,z],.035,steel)
    pipe([a*4.683,1.573,z],[a*4.683,2.295,z],.038,0xe3a033)
    pipe([a*4.686,1.574,z],[a*4.872,1.574,z],.043,steel)
    if(j===8)continue
    for(let h=0;h<4;h++){
     const x=a*(4.295+h*.136)
     pipe([x,2.345,z],[x,2.345,z-2.34],.026,h?steel:iron)
    }
    pipe([a*4.282,2.451,z],[a*4.282,2.451,z-2.34],.027,steel)
    box(a*4.282,2.393,z,.052,.157,.047,iron)
    for(let h=0;h<3;h++){
     const i=(j*7+h*3+s*4+(a<0?1:0))
     if(i%4===1||i%7===2)continue
     const b=z-.398-h*.712,hgt=.241+.045*(i%3),y=2.369+hgt*.5
     box(a*4.588,y,b,.424,hgt,.61,cases[i%5])
     for(const r of two){
      box(a*4.588,y,b+r*.202,.438,hgt+.008,.038,dark)
      box(a*4.363,y,b+r*.202,.018,.068,.049,steel)
      box(a*4.353,y,b+r*.074,.045,.032,.032,iron)
     }
     box(a*4.33,y,b,.029,.036,.17,dark)
    }
   }
  }
 }else if(m===3){
  for(const a of two)for(let j=0;j<3;j++){
   const z=-5.95-2.34*j
   add('doglock',a*4.742,2.17,z,.86,.86,.3,-a*half,0,j*Math.PI/6)
  }
  for(const a of two)if(a<0||s===2)add('doglock',a*3.81,2.13,-15.382,1.12)
  add('vent',0,5.102,-7.74,1.06,1.44,.77,0,half)
 }else if(street){
  if(m===4&&s===0){
   for(let j=3;j<=5;j++)bracket(5.319,4.329,3-j*2.313+.163,.94)
  }
  if(m===4&&s<2){
   for(const a of two)for(let j=0;j<3;j++){
    if(s===1&&a<0)continue
    const z=-5.29-4.092*j
    add('awning',a*5.992,3.153,z,1.18,.92,1,-a*half,0,0,a===1?0xffdfca:0xcfe8ff)
   }
  }else{
   box(0,7.195,-15.902,1.887,2.248,.394,iron)
   add('crest',0,7.195,-15.71,1.18)
   for(const a of two)add('crest',a*6.02,3.62,-8.797,.94,.94,.96,-a*half)
  }
 }else if(m===5){
  for(const a of two){
   const z=-7.995-s*.174
   box(6.148*a,3.85,z,.173,1.822,1.72,iron)
   add('crest',6.067*a,3.84,z,1,1,1,-a*half)
  }
  for(const a of s===2?two:[1]){
   box(a*4.011,2.948,-15.25,1.374,1.345,.088,dark)
   add('fiber',a*4.011,2.948,-15.208,.87)
  }
 }else if(m===6){
  if(!roof){
   // Pórtico en el extremo de la vía de carga. Los largueros apoyan
   // en tierra, por fuera de la baranda y del paso de los policías.
   const lift=s===1?1.31:0
   for(const a of two){
    box(5.86*a,3.48,-15.96,.38,6.96,.43,iron)
    box(5.86*a,5.36+lift,-14.3,.307,.381,3.42,iron)
    pipe([a*5.86,3.83,-15.96],[a*5.86,5.36+lift,-12.71],.155,steel,0,true)
   }
   box(0,5.36+lift,-12.89,12,.378,.395,iron)
   if(!s){
    box(0,6.905,-15.789,12,.37,.545,iron)
    box(0,6.694,-15.789,12,.067,.685,steel)
    k.motion(0,0,0,(p,t,dt,progress)=>{
     p.position.x=-4.85*T.MathUtils.smoothstep(progress,.075,.91)
    },()=>{
     box(0,6.573,-15.789,2.624,.217,.628,dark)
     for(const a of two)box(a*.865,6.169,-15.802,.172,.813,.323,steel)
    })
    // El tambor y los cables comparten desplazamiento con la carga.
    add('winch',0,5.51,-15.66,1,1,.86,0,0,0,0xffffff,(p,t,progress)=>{
     p.position.x=-4.85*T.MathUtils.smoothstep(progress,.075,.91)
     p.position.y+=.42*progress
    })
   }
   const x=s===0?3.84:s===1?-3.75:1.18
   box(x,5.311+lift,-12.7,2.21,1.21,.269,iron)
   add('winch',x,5.31+lift,-12.57,.91)
  }
  if(roof||s===2){
   const x=roof?-3.189:3.221,y=s===2?6.207:s===1?6.65:4.35
   add('array',x,y,roof&&s===1?-15.73:-13.61,1.13,1.13,1.13,0,0,0,0xffffff,(p,t,progress,g)=>{
    const done=home(g)
    p.rotation.y=(.26+(g?.reduced?0:Math.sin(t*.67)*.85))*(1-done)
    p.rotation.x=-.26+1.18*done
   })
   if(roof&&s!==2){
    const a=s?3.34:4.13
    box(a,3.81,-16.04,.236,3.915,.27,iron)
    add('array',a,5.332,-15.927,.85,.85,.85,-.51,-.33)
   }
  }
 }else{
  for(const a of two)for(let j=2;j<=5;j++){
   const z=1-j*2.879
   if(m===7){
    if((j===3&&a===(s===1?-1:1))||(j===5&&s===2))continue
    // Los collares rodean el depósito. El intercambiador cruza las dos
    // bandas superiores, dejando libre la zona de paso de los técnicos.
    add('pump',a*4.703,3.33,z,.86,.85,.76,-a*half)
   }else if(m===8){
    add('fiber',a*4.754,j%2===s%2?2.84:2.19,z,1.07,1.08,.46,-a*half)
   }else{
    if((j+s)%2)continue
    add('coil',a*4.756,2.875,z,1.07,1.03,.31,-a*half)
   }
  }
  if(m===7&&s===1)add('hoist',0,4.846,-8.64,.95)
  if(m===9){
   // Los disipadores de las líneas radiales son solidarios al
   // bastidor estático. Las paletas del rotor giran en el hueco interior.
   for(let j=0;j<12;j++){
    if(j>=8&&j<=10)continue // bancada inferior contra el piso
    const a=j*Math.PI/6,x=3.326*Math.cos(a),y=3.138+3.326*Math.sin(a)
    k.motion(0,0,0,(p,t,dt,r,c,g)=>{p.position.y=4.36*(g?.access?.open||0)},
     ()=>box(x,y,-14.82,.325,.63,.317,iron,[0,0,a-half]))
    add('coil',x,y,-14.665,.46,.409,.45,0,0,a-half,0xffffff,
     (p,t,r,g)=>{p.position.y+=4.36*(g?.access?.open||0)})
   }
  }
 }
 // Drenajes enrasados en el exterior, guías de emergencia en el interior.
 // No cubrir vías, rodadas, bases de escotilla ni la junta de la puerta.
 const drain=m<=1||street||m===6
 for(const a of two)for(let i=0;i<(quality?4:2);i++){
  const z=-3.18-s*.24-i*2.17
  if(drain)add('drain',a*(roof?3.04:m===1?2.59:3.53),-.013,z,1,.84,.62,half,-half)
  else add('runner',a*(m===2?3.29:m===3?3.75:m===5?3.31:3.92),-.031,z,1.01,.49,.53,half,-half)
 }
 if(!bake)animate.push(assemble().update)
}
