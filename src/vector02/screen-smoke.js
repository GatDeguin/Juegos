import * as T from 'three'

// Cortes verticales de una misma nube en coordenadas del escenario. Se
// dibujan del fondo hacia Vector y cada corte respeta la profundidad de los
// guardias, las coberturas y la mano. El suelo puede reflejar el conjunto.
const vertexShader=`
 uniform float layers,spread,rise,drift;
 varying vec3 cell;
 varying vec2 meters;
 void main(){
   float z=(float(gl_InstanceID)+.5)*2./layers-1.;
   float radius=sqrt(1.-z*z);
   cell=vec3(position.x,position.y*.5+.5,z);
   meters=vec2(position.x*spread*radius,cell.y*rise*(.77+.23*radius));
   meters.x+=drift*cell.y;
   vec3 local=vec3(meters,z*spread*.51);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(local,1.);
 }
`

const fragmentShader=`
 uniform sampler2D cells;
 uniform float layers,flow,fade,settle,offset;
 uniform vec3 tint;
 varying vec3 cell;
 varying vec2 meters;
 // El desplazamiento de una escala alimenta a la siguiente. Los canales
 // independientes desplazan la mezcla en dos ejes sin rotar todo el humo.
 vec2 field(vec2 p){
   vec2 f=fract(p);
   return texture2D(cells,(floor(p)+f*f*(3.-2.*f)+.5)/64.).rg-.5;
 }
 void main(){
   float u=cell.x,h=cell.y;
   float boundary=(1.-smoothstep(.72,1.,abs(u)))*(1.-smoothstep(.77,1.,h));
   if(boundary<.002)discard;
   vec2 pos=meters+vec2(.28,-.16)*cell.z;
   vec2 air=pos-vec2(.07,.38)*flow;
   vec2 eddy=field(air*1.43+vec2(offset,flow*.14));
   vec2 curl=field(air*3.26+vec2(eddy.y,-eddy.x)*1.81+cell.z*1.36);
   float grain=field(air*8.52+curl*1.96+eddy+flow*.32).x;
   float turbulence=eddy.x*.58+curl.y*.32+grain*.17;
   // Suavizar la unión de cada corte con el suelo para no dejar líneas
   // horizontales al mirar la granada desde arriba.
   boundary*=smoothstep(0.,.34+.41*turbulence,meters.y);
   // Primero se expande por el piso. El núcleo sube con el gas caliente y
   // el borde se deshace antes que el centro al agotarse la granada.
   float vertical=(h-.36+.15*settle)*1.47;
   float bulk=1.-u*u-vertical*vertical-.18*cell.z*cell.z;
   float floorGas=settle*(1.-smoothstep(.025,.32,h))*(1.-u*u);
   float density=smoothstep(.01,.81,bulk+floorGas*.4+turbulence-.32*(1.-fade));
   density*=boundary*(.88+.45*turbulence)*(.92+.08*floorGas);
   // Integrar la opacidad por espesor: subir la calidad no vuelve opaco
   // el centro. Quedan visibles visores y marcadores de amenaza.
   float alpha=1.-exp2(-1.63*density*fade/layers);
   float light=.69*h+.25*curl.x+.28*eddy.y+.16*grain+.16*(1.-density);
   vec3 rgb=tint*clamp(.41+light,.32,1.39);
   gl_FragColor=vec4(rgb,alpha);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }
`

export function smokeScreen(scene){
 const geo=new T.InstancedBufferGeometry()
 const quad=new T.PlaneGeometry(2,2)
 geo.setIndex(quad.index)
 geo.setAttribute('position',quad.attributes.position)
 let seed=33193
 const pixels=Uint8Array.from({length:64*64*2},()=>((seed=Math.imul(seed,1664525)+1013904223)>>>24))
 const noise=new T.DataTexture(pixels,64,64,T.RGFormat)
 noise.minFilter=noise.magFilter=T.LinearFilter
 noise.wrapS=noise.wrapT=T.RepeatWrapping
 noise.needsUpdate=true
 const tint=new T.Color(.38,.427,.455)
 if(scene.fog)tint.lerp(scene.fog.color,.24)
 const u={cells:{value:noise},tint:{value:tint}}
 for(const key of ['layers','spread','rise','drift','flow','fade','settle','offset'])u[key]={value:0}
 const mat=new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader,transparent:true,depthWrite:false})
 const cloud=new T.Mesh(geo,mat)
 cloud.name='Cortina de humo'
 cloud.visible=false
 cloud.frustumCulled=false
 cloud.renderOrder=5
 scene.add(cloud)
 const smooth=T.MathUtils.smoothstep
 function update(g){
  const p=g.smoke
  cloud.visible=!!p&&p.age>=0&&p.age<p.duration
  if(!cloud.visible)return
  const t=p.age,life=t/p.duration,reduced=g.reduced
  geo.instanceCount=u.layers.value=2+(g.prefs.quality??1)
  cloud.position.set(p.x,Math.max(.003,p.y-.16),p.z)
  u.offset.value=p.x*4.37+p.z*2.63
  u.fade.value=smooth(t,0,reduced ? .45 : .19)*(1-smooth(life,.57,1))
  u.flow.value=reduced?0:t
  u.settle.value=1-smooth(life,.33,.92)
  u.drift.value=reduced?0:.17*t+.073*Math.sin(1.93*t)
  u.spread.value=reduced?2.32:.22+1.86*(1-Math.exp(-3.8*t))+.73*life
  u.rise.value=reduced?2.51:p.y+.29+1.91*(1-Math.exp(-2.1*t))+.88*life
 }
 return {update,dispose(){
  cloud.removeFromParent()
  geo.dispose();mat.dispose();noise.dispose()
 }}
}
