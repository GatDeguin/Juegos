import * as T from 'three'

// Las matas reaparecen periódicamente alrededor de la cámara. Agrupar las
// semillas por celdas permite sacar del dibujo los bloques que están detrás
// o debajo del encuadre sin cambiar el patrón, la densidad ni el viento.
function sortCells(seeds,count){
 const cells=new Map(),n=16
 for(let i=0;i<count;i++){
  const j=i*3,x=Math.floor(seeds[j]*n),y=Math.floor(seeds[j+1]*n)
  const side=seeds[j+2]<.57?3.82:seeds[j+2]<.873?8.6:20
  const key=side*1000+y*n+x
  let cell=cells.get(key)
  if(!cell){
   const size=side/n
   cell={side,x:(x+.5)*size,z:(y+.5)*size,r:size*.5,points:[]}
   cells.set(key,cell)
  }
  cell.points.push(seeds[j],seeds[j+1],seeds[j+2])
 }
 for(const c of cells.values())c.points=new Float32Array(c.points)
 return Array.from(cells.values())
}
// Misma posición de corte y zonas de tránsito en el tapiz y en las hojas.
// Los pies ya proyectan sombra. En la fibra sólo se suma la oclusión corta
// de los tallos comprimidos y se libera al despegar la suela.
const pitchWear=`
 vec2 reelAt(vec2 p){
  // Alternancia de ida y vuelta. La primera pasada atraviesa el ancho
  // de la cancha y la segunda queda marcada en el sentido del arco.
  return sin(vec2((p.y+.043*cos(.58*p.x)+.063*cos(.21*p.x))*.5984,
                  (p.x+.072*sin(.32*p.y)+.042*cos(.67*p.y))*.462));
 }
 float wearAt(vec2 p){
  vec2 goal=vec2(p.x,min(abs(p.y-1.4),abs(p.y-103.6)));
  vec2 spot=vec2(p.x,min(abs(p.y-11.),abs(p.y-94.)));
  return max(1.-smoothstep(.32,1.85,length(goal*vec2(.51,1.))),
             1.-smoothstep(.08,1.27,length(spot)));
 }
`
function pitchSurface(grass,base,feet){
 const ground=base.onBeforeCompile,leaves=grass.onBeforeCompile
 base.onBeforeCompile=(s,r)=>{
  ground.call(base,s,r)
  s.uniforms.strikeToe=feet.boot
  s.uniforms.plantSole=feet.plant
  const replace=(a,b)=>{
   const edited=s.fragmentShader.replace(a,()=>b)
   if(edited===s.fragmentShader)throw Error('Cambió el material de la cancha en '+a)
   s.fragmentShader=edited
  }
  s.fragmentShader='uniform vec3 strikeToe,plantSole;\n'+pitchWear+s.fragmentShader
  replace(/float band=smoothstep[^\n]+/, `
   vec3 Vd=normalize(cameraPosition-vWp);
   float pass=vn(P*vec2(.115,.566))-.5;
   vec2 reel=reelAt(P);
   vec2 mowerWidth=vec2(.069,.105)+.55*fwidth(reel);
   vec2 comb=2.*smoothstep(-mowerWidth,mowerWidth,reel)-1.;
   float tilt=reel.x;
   float band=comb.x;
   float transverse=(.031+.113*clamp(Vd.x*1.81,-1.,1.))*comb.y;
   float flip=1.+((.074+.189*clamp(Vd.z*1.7,-1.,1.))*band+transverse)*(inP?1.:0.)*(1.+.36*pass);`)
  replace('float tilt=sin(P.y*.92+.19*vn(P*.61));','// El brillo sigue la misma pasada de la segadora.')
  replace('float pm=inP?paintMask(P):0.;',`
   float thread=(.29*clippings+.32*tracks+.39*cuts-.45);
   vec2 goalDistance=vec2(P.x,min(abs(P.y),abs(P.y-105.)));
   // Las atajadas desplazan césped lateralmente y los tapones arrancan
   // tierra en los dos apoyos frecuentes del arquero.
   float postRun=1.-smoothstep(2.6,4.32,abs(P.x));
   float keeperLane=abs(goalDistance.y-.85-.57*tracks-.31*abs(P.x));
   float footfall=(1.-smoothstep(.12,1.06,keeperLane))*postRun;
   float friction=clamp(.63*brushed+.23*cuts+.23*tracks+.37*churn,.0,1.);
   float slideWear=footfall*smoothstep(.38,.81,friction);
   float useMark=max(wearAt(P)*(.22+.72*brushed),slideWear);
   float furrow=(tracks-.5)*(.15+.11*stubble)+.22*thread;
   float edgeFold=1.-smoothstep(.018,.094+fwidth(tilt),abs(tilt));
   diffuseColor.rgb*=vec3(.99,1.,1.07)*(1.+(furrow-.063*edgeFold)*(1.-.57*useMark));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.072,.068,.037),useMark*.39);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.082,.047,.019)*(.77+.69*brushed),.64*slideWear);
   // El pigmento se deposita en las puntas y deja entrever zonas pisadas.
   // Filtrar la fibra en cuanto ocupa menos de un píxel.
   float pigment=mix(.91,.69+.31*smoothstep(.14,.68,coverage),proximity);
   float pm=inP?paintMask(P)*pigment*(1.-.16*useMark-.34*min(div,1.)):0.;`)
  replace('float contactShade=1.-.65',`
   float sole=(1.-smoothstep(.03,.122,length(P-plantSole.xz)))*(1.-smoothstep(.056,.17,plantSole.y));
   float toe=(1.-smoothstep(.022,.093,length(P-strikeToe.xz)))*(1.-smoothstep(.04,.16,strikeToe.y));
   float contactShade=1.-.65`)
  replace('roughnessFactor=mix(roughnessFactor,.191',`
   contactShade*=1.-.18*max(sole,toe);
   roughnessFactor=clamp(roughnessFactor+.068*thread-.094*useMark+.043*comb.y,.35,1.);
   roughnessFactor=mix(roughnessFactor,.191`)
 }
 grass.onBeforeCompile=(s,r)=>{
  leaves.call(grass,s,r)
  s.vertexShader=pitchWear+s.vertexShader.replace('float cluster=vn(cell*14.);',`
   float cluster=vn(cell*14.);
   vec2 reel=reelAt(cell);
   vec2 comb=2.*smoothstep(vec2(-.085),vec2(.085),reel)-1.;
   float wear=wearAt(cell)*(.26+.68*cluster);`)
   .replace('size*=1.+fringe',`size*=1.-.4*wear;
    size*=1.+fringe`)
   .replace('grassHue=mix(grassHue,vec3(6.8,2.91,8.),pigment);',`
    grassHue*=mix(vec3(1.),vec3(1.17,.81,.65),wear);
    grassHue*=1.+.077*comb.x+.043*comb.y;
    grassHue=mix(grassHue,vec3(6.8,2.91,8.),pigment*(1.-.16*wear));`)
   .replace('*(1.-smoothstep(.11,.24,leather.y));',`*(1.-smoothstep(.11,.24,leather.y));
    contactShade*=1.-.145*bend*(1.-.64*t);`)
 }
}

export function visibleGrass(mesh,base,feet){
 if(base&&feet)pitchSurface(mesh.material,base,feet)
 const source=mesh.geometry,seed=source.attributes.bladeSeed
 const old=new Map(),geo=new T.InstancedBufferGeometry()
 const points=new T.InstancedBufferAttribute(new Float32Array(59000*3),3).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('position',source.attributes.position)
 geo.setAttribute('bladeSeed',points)
 geo.setIndex(source.index)
 const frustum=new T.Frustum(),view=new T.Matrix4(),bounds=new T.Box3()
 const {min,max}=bounds
 function inFrame(x,z,r){
  // Margen para hojas altas, huellas, ráfagas y curvatura.
  min.set(x-r-.18,-.04,z-r-.18)
  max.set(x+r+.18,.18,z+r+.18)
  return frustum.intersectsBox(bounds)
 }
 return {
  begin(camera){
   const count=source.instanceCount
   if(count>59000||mesh.geometry!==source||!mesh.visible)return
   if(!old.has(count))old.set(count,sortCells(seed.array,count))
   const x=Math.floor(camera.position.x*4)*.25,z=Math.floor(camera.position.z*4)*.25
   frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   let cursor=0
   for(const cell of old.get(count)){
    const {side,r}=cell,half=side*.5
    const u=cell.x+side*Math.round((x-cell.x)/side)
    const v=cell.z+side*Math.round((z-cell.z)/side)
    // Conservar las dos mitades al cruzar la costura de una repetición.
    const dx=Math.abs(u-x)+r+.001>=half?(u>x?-side:side):0
    const dz=Math.abs(v-z)+r+.001>=half?(v>z?-side:side):0
    if(inFrame(u,v,r)||dx&&inFrame(u+dx,v,r)||dz&&inFrame(u,v+dz,r)||dx&&dz&&inFrame(u+dx,v+dz,r)){
     points.array.set(cell.points,cursor)
     cursor+=cell.points.length
    }
   }
   if(cursor){
    points.clearUpdateRanges()
    points.addUpdateRange(0,cursor)
    points.needsUpdate=true
   }
   geo.instanceCount=cursor/3
   mesh.geometry=geo
  },
  end(){if(mesh.geometry===geo)mesh.geometry=source}
 }
}

// La silueta de una pelota de 22 cm a media cancha mide pocos píxeles.
// La costura en relieve se conserva en las tres versiones y en los reflejos.
export function ballDetail(ball,trail,emboss,radius){
 const original=ball.geometry
 const sides=[original,emboss(new T.SphereGeometry(radius,104,66)),emboss(new T.SphereGeometry(radius,48,32))]
 const pos=new T.Vector3()
 return {
  begin(camera,height){
   const z=-ball.getWorldPosition(pos).applyMatrix4(camera.matrixWorldInverse).z
   const size=radius*height*camera.projectionMatrix.elements[5]/Math.max(z,.01)
   ball.geometry=sides[size>205?0:size>70?1:2]
   for(const child of trail.children)child.geometry=sides[size>190?1:2]
  },
  end(){
   ball.geometry=original
   for(const child of trail.children)child.geometry=original
  }
 }
}
