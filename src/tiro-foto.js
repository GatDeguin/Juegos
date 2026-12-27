// Muestreo de lente delgada sobre la escena real. Acumulación HDR lineal antes de AgX.
import * as T from 'three'

const V=(...a)=>new T.Vector3(...a)
const mix=(a,b,t)=>a+(b-a)*t
const radical=(n,b)=>{
 let x=0,f=1
 while(n>0){f/=b;x+=f*(n%b);n=Math.floor(n/b)}
 return x
}
// Plano de falta con cabezal fijo. Los cuatro vértices del arco y el balón
// definen los límites angulares. Durante la carrera también entra el pateador.
export function freeKickFrame(aspect,shot,pelvis,ball,goalkeeper,post,age,review=false){
 const B=shot.B,fade=T.MathUtils.smoothstep(age,.02,.56)
 const wide=Math.abs(B.x)>16
 const position=review?(wide?V(Math.sign(B.x)*37.5,12.4,B.z+22):V(shot.sign*25,12.4,B.z+6.4)):
  B.clone().addScaledVector(shot.f,-10.8).addScaledVector(shot.lane,11.25).setY(9.2)
 const target=B.clone().multiplyScalar(.6-.48*fade).setY(1.12)
 const anchors=[ball,goalkeeper]
 for(const sign of [-1,1])anchors.push(V(sign*(post+.22),-.18,0),V(sign*(post+.22),2.75,0))
 if(fade<1)for(const y of [-.25,2.18])anchors.push(pelvis.clone().setY(y).lerp(ball,fade))
 const ray=V(),forward=V(),right=V(),up=V(),vertical=V(0,1,0)
 let slope=0
 for(let i=0;i<3;i++){
  forward.subVectors(target,position)
  const length=forward.length()
  forward.normalize();right.crossVectors(forward,vertical).normalize();up.crossVectors(right,forward)
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
  for(const p of anchors){
   ray.subVectors(p,position)
   const z=Math.max(.1,ray.dot(forward)),x=ray.dot(right)/z,y=ray.dot(up)/z
   x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
  }
  slope=Math.max(-x0/aspect,x1/aspect,-y0,y1)
  if(i<2)target.addScaledVector(right,.5*length*(x0+x1)).addScaledVector(up,.5*length*(y0+y1))
 }
 const room=review?1.23:1.32
 return {position,target,fov:2*T.MathUtils.radToDeg(Math.atan(Math.max(slope*room,review?.125:.134)))}
}
// El eje de transmisión queda anclado sobre la banda. La distancia al arco
// y al ejecutante determina el zoom, incluida la pantalla vertical.
export function broadcastFrame(aspect,base,runner,ball,follow,sign=1){
 const flank=Math.abs(base.x)>20
 const position=flank?V(29*Math.sign(base.x),17.2,base.z+25):V(36*sign,15.5,41.7-Math.max(0,sign*base.x)*.84)
 const target=base.clone().multiplyScalar(.49).setY(.68)
 target.lerp(ball,.26*follow)
 const forward=target.clone().sub(position).normalize(),right=forward.clone().cross(V(0,1,0)).normalize()
 const up=right.clone().cross(forward)
 let slope=.097
 const test=(p)=>{
  const d=p.clone().sub(position)
  slope=Math.max(slope,Math.max(Math.abs(d.dot(right))/aspect,Math.abs(d.dot(up)))/Math.max(d.dot(forward),1))
 }
 for(const x of [-4.25,4.25]){test(V(x,2.78,0));test(V(x,0,-2.25))}
 test(base.clone().lerp(ball,follow));test(ball)
 if(runner&&follow<1)for(const y of [-.55,2.35])test(runner.clone().setY(y).lerp(ball,follow))
 return {position,target,fov:Math.min(87,2*T.MathUtils.radToDeg(Math.atan(slope*(aspect<.84?1.15:1.18))))}
}
// Dos posiciones de partido. El encuadre se calcula en el espacio de la
// cámara para incluir al ejecutante, el vuelo y los cuatro extremos del arco.
export function matchFrame(type,aspect,shot,runner,ball,post){
 const behind=type==='cabecera',base=shot.B
 // Desde un córner el ejecutante queda a más de 30 m del arco.
 // Ubicar la lente dentro de la valla y cambiar de plano al llegar el centro.
 const span=T.MathUtils.clamp((aspect-.56)/1.22,0,1)
 const side=Math.sign(base.x)||1
 const wide=Math.abs(base.x)>13
 const nearBox=wide&&ball.distanceTo(base)>5&&Math.abs(ball.x)<12
 const sideView=wide&&!nearBox
 const position=behind
  ? V(sideView?-side*mix(23,10,span):.23,sideView?9.8:4.85,sideView?-5.8:-7.18)
  : wide?V(side*(nearBox?10:Math.min(33,Math.abs(base.x)+5)),nearBox?2.5:9.1,nearBox?28:base.z+30)
  : base.clone().addScaledVector(shot.f,-28).addScaledVector(shot.lane||shot.r,8.6).setY(1.24)
 const target=sideView?base.clone().multiplyScalar(.4).setY(1.3):behind?V(0,1.64,0):nearBox?ball.clone().multiplyScalar(.54).setY(1.34):base.clone().multiplyScalar(.48).setY(1.22)
 const anchors=nearBox?[ball]:[ball,base,runner,runner.clone().setY(-.21),runner.clone().setY(2.18)]
 for(const s of [-1,1]){
  anchors.push(V(s*(post+.12),-.015,0),V(s*(post+.12),2.59,0))
  if(behind)anchors.push(V(s*(post+.13),-.04,-2.16))
 }
 // Dejar aire sobre el arco opuesto y debajo de los trípodes, incluso con franjas de repetición.
 if(behind&&!sideView)anchors.push(V(0,6.5,105),V(0,0,-3.02))
 // Centrar el rectángulo proyectado sin perder plomo en los postes.
 let slope=0
 for(let i=0;i<3;i++){
  const forward=target.clone().sub(position),d=forward.length()
  forward.normalize()
  const right=forward.clone().cross(V(0,1,0)).normalize(),up=right.clone().cross(forward)
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
  for(const anchor of anchors){
   const p=anchor.clone().sub(position),z=p.dot(forward)
   if(z<=.05)continue
   const x=p.dot(right)/z,y=p.dot(up)/z
   x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
  }
  slope=Math.max(Math.abs(x0)/aspect,x1/aspect,Math.abs(y0),Math.abs(y1),behind?.247:.057)
  if(i<2)target.addScaledVector(right,(x0+x1)*.5*d).addScaledVector(up,(y0+y1)*.5*d)
 }
 return {position,target,fov:2*T.MathUtils.radToDeg(Math.atan(slope*(sideView?1.13:behind?1.073:1.135+.105*span)))}
}
export function opticalCamera(type,source,focus,ball,shot,avatar,post){
 const camera=source.clone(),b=ball.position.clone(),r=shot.lane||shot.r,f=shot.f
 const target=focus.clone(),dir=source.getWorldDirection(V())
 const away=Math.sign(shot.B.x)||1
 const inside=()=>Math.abs(camera.position.x)<37&&camera.position.z>=-4.6
 let radius=.017
 if(type==='cabecera'||type==='frontal'){
  const frame=matchFrame(type,camera.aspect,shot,avatar.J.pel,b,post)
  camera.position.copy(frame.position);target.copy(frame.target);camera.fov=frame.fov
  radius=type==='cabecera'?.008:.048
 }else if(type==='senal'){
  const frame=broadcastFrame(camera.aspect,shot.B,avatar.J.pel,b,0,shot.sign)
  camera.position.copy(frame.position);target.copy(frame.target);camera.fov=frame.fov;radius=.032
 }else if(type==='ras'){
  // Cámara de césped apoyada sobre la línea de la pelota.
  camera.position.copy(b).addScaledVector(r,1.08).addScaledVector(f,-.54)
  camera.position.y=.128+Math.max(0,b.y-.11)*.61
  target.copy(b).y+=.011;camera.fov=26;radius=.006
 }else if(type==='detalle'){
  camera.position.copy(b).addScaledVector(r,-.36).addScaledVector(f,-.75)
  camera.position.y=.182+Math.max(0,b.y-.11)*.68
  target.copy(b).y-=.012;camera.fov=23;radius=.0041
 }else if(type==='vuelo'){
  // Teleobjetivo con seguimiento. El encuadre se anticipa al viaje hacia el arco.
  const progress=T.MathUtils.clamp(1-b.z/Math.max(shot.B.z,1),0,1)
  camera.position.copy(shot.B).addScaledVector(r,22.6).addScaledVector(f,shot.B.z*.43)
  // La pelota baja se recorta contra la hierba y la alta contra la grada.
  if(!inside())camera.position.set(T.MathUtils.clamp(b.x-5.5*away,-32,32),0,b.z+21.95)
  camera.position.y=4.48-3.3*T.MathUtils.smoothstep(b.y,1.41,2.69)
  target.copy(b).addScaledVector(f,.063+.158*Math.cos(4.51*progress))
  target.y+=.034-.079*Math.sin(7.13*progress)
  camera.fov=2.75-.27*progress;radius=.018+.019*T.MathUtils.smoothstep(b.y,1.4,2.1)
 }else if(type==='palo'){
  const sign=Math.sign(shot.B.x)||1
  camera.position.set(sign*(post+.38),1.39,-3.55)
  target.copy(b).lerp(V(0,1.2,.55),.36);target.y=Math.max(.85,target.y)
  camera.fov=2*T.MathUtils.radToDeg(Math.atan2(2.64,Math.max(3.4,target.distanceTo(camera.position))))
  radius=.029
 }else if(type==='banda'){
  camera.position.copy(shot.B).addScaledVector(r,9.5).addScaledVector(f,-5.8).setY(.87)
  if(!inside())camera.position.set(away*35.75,1.32,shot.B.z+11.45)
  target.copy(avatar.J.pel).lerp(b,.44);target.y=Math.max(.88,target.y)
  const dist=camera.position.distanceTo(target)
  const half=Math.max(1.52,Math.max(target.distanceTo(b),target.distanceTo(avatar.J.pel)+1.1)/Math.min(1.65,camera.aspect)*1.07)
  camera.fov=2*T.MathUtils.radToDeg(Math.atan2(half,dist))
  radius=.036
 }else if(type==='altura'){
  camera.position.copy(shot.B).addScaledVector(r,-9.8).addScaledVector(f,-16.4).setY(11.53)
  if(!inside())camera.position.set(away*32,14.56,shot.B.z+20)
  target.copy(b).lerp(V(0,1.3,.5),.39)
  const half=Math.max(4.3+.19*shot.B.z,target.distanceTo(b)*1.13)
  camera.fov=2*T.MathUtils.radToDeg(Math.atan2(half,target.distanceTo(camera.position)));radius=.024
 }else if(type==='area'){
  camera.position.set(.34,1.75,.48);target.copy(b).addScaledVector(f,-.13);target.y=Math.max(.84,target.y)
  // Buscar hueco en la barrera dentro de los límites de la línea de gol.
  radius=.018;camera.fov=25
 }else target.copy(source.position).addScaledVector(dir,Math.max(.18,dir.dot(focus.clone().sub(source.position))))
 if(type!=='optica'){
  camera.near=.026
  if(camera.aspect<1&&!['senal','cabecera','frontal'].includes(type))camera.fov=Math.min(86,camera.fov/Math.sqrt(camera.aspect))
  if(type==='banda'||type==='altura'||type==='vuelo'){
   // Ajustar en perspectiva para que el balón y los apoyos no se pierdan en vertical.
   const points=type==='banda'?[b,avatar.J.pel.clone().setY(0),avatar.J.pel.clone().setY(2.04)]:
    type==='altura'?[b,V(0,1.3,.5)]:[b]
   const half=Math.tan(T.MathUtils.degToRad(camera.fov)*.5)
   for(let i=0;i<5;i++){
    const forward=target.clone().sub(camera.position),d=forward.length()
    forward.normalize()
    const right=V().crossVectors(forward,camera.up).normalize(),up=V().crossVectors(right,forward)
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
    for(const point of points){
     const p=point.clone().sub(camera.position),z=Math.max(.05,p.dot(forward))
     const pad=point===b?.127:.08,x=p.dot(right),y=p.dot(up)
     x0=Math.min(x0,(x-pad)/z);x1=Math.max(x1,(x+pad)/z)
     y0=Math.min(y0,(y-pad)/z);y1=Math.max(y1,(y+pad)/z)
    }
    const need=Math.max(-x0/camera.aspect,x1/camera.aspect,-y0,y1)*1.075
    if(need<=half)break
    if(i===4)camera.fov=2*T.MathUtils.radToDeg(Math.atan(need))
    else target.addScaledVector(right,(x0+x1)*.5*d).addScaledVector(up,(y0+y1)*.5*d)
   }
  }
  camera.lookAt(target)
 }
 camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
 return {camera,target,radius}
}
export function expose(renderer,scene,settings,step){
 const {camera,radius,target}=settings
 const size=renderer.getDrawingBufferSize(new T.Vector2())
 const w=size.x,h=size.y,n=settings.samples
 const ref=camera.position.clone(),orientation=camera.quaternion.clone(),x=V(1,0,0).applyQuaternion(camera.quaternion),y=V(0,1,0).applyQuaternion(camera.quaternion)
 const distance=Math.max(.12,ref.distanceTo(target))
 const hdr=renderer.extensions.has('EXT_color_buffer_float')
 if(!hdr)throw new Error('La captura óptica requiere una superficie HDR')
 const depth=new T.DepthTexture(w,h)
 const targetA=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthTexture:depth})
 const total=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false})
 const prev=renderer.getRenderTarget(),auto=renderer.autoClear,shadows=renderer.shadowMap.autoUpdate
 const vertexShader='varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}'
 const blend=new T.ShaderMaterial({
  vertexShader,toneMapped:false,transparent:true,blending:T.AdditiveBlending,depthTest:false,depthWrite:false,
  uniforms:{source:{value:targetA.texture},weight:{value:1/n}},
  fragmentShader:'varying vec2 coord;uniform sampler2D source;uniform float weight;void main(){gl_FragColor=vec4(clamp(texture2D(source,coord).rgb,0.,80.)*weight,1.);}'
 })
 const finish=new T.ShaderMaterial({
  vertexShader,depthTest:false,depthWrite:false,
  uniforms:{source:{value:total.texture},zmap:{value:depth},cam:{value:new T.Vector4(camera.near,camera.far,distance,h*radius/(1.62*Math.tan(camera.fov*Math.PI/360)*Math.sqrt(n)))},texel:{value:new T.Vector2(1/w,1/h)}},
  fragmentShader:`varying vec2 coord;uniform sampler2D source;uniform vec2 texel;uniform sampler2D zmap;uniform vec4 cam;
   float noise(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
   void main(){
    vec2 d=coord-.5;float dist=dot(d,d);vec2 uv=coord+d*(dist-.25)*.006;
    vec2 o=texel*d*(.17+.45*dist);
    // Filtrar los huecos entre rayos en las zonas desenfocadas según la profundidad.
    float z=texture2D(zmap,uv).r,inv=mix(1./cam.x,1./cam.y,z);
    float spread=clamp(cam.w*abs(inv-1./cam.z),0.,8.);
    vec3 c=texture2D(source,uv).rgb;
    c.r=texture2D(source,uv+o).r;c.b=texture2D(source,uv-o).b;
    if(spread>.24){
     float bound=spread*1.67;
     // Limitar la huella al plano de la muestra. La pupila ya integra las oclusiones.
     for(int i=0;i<8;i++){
      float a=float(i)*.7853982;
      for(int j=0;j<3;j++){
       float r=bound*(1.+float(j))/3.;
       float other=mix(1./cam.x,1./cam.y,texture2D(zmap,uv+texel*vec2(cos(a),sin(a))*r).r);
       // Una transición continua evita un segundo contorno en el limbo del balón.
       float mismatch=1.-smoothstep(.21,1.02,cam.w*abs(other-1./cam.z));
       bound=min(bound,mix(bound,max(0.,r-2.85),mismatch));
      }
     }
     spread=bound*.55;
     // Rotar la reconstrucción por píxel para evitar líneas paralelas en el fondo.
      float t=6.283185*noise(gl_FragCoord.xy+vec2(37.,73.));
     vec2 ray=vec2(cos(t),sin(t));
     mat2 spin=mat2(-.737369,.67549,-.67549,-.737369);
     float samples=1.;
     for(int i=0;i<32;i++){
      ray=spin*ray;
      vec2 q=uv+spread*texel*ray*sqrt((float(i)+.5)*.095);
      float z2=mix(1./cam.x,1./cam.y,texture2D(zmap,q).r);
      // Evitar que el color de un objeto enfocado se duplique fuera de su silueta.
      float coverage=smoothstep(.26,.82,cam.w*abs(z2-1./cam.z))*(1.-smoothstep(.42,1.6,cam.w*abs(z2-inv)/max(spread,1.)));
      c+=texture2D(source,q).rgb*coverage;samples+=coverage;
     }
     c/=samples;
    }
    // Dispersión interna de altas luces. Las luces cruzan el diafragma
    // antes de la curva tonal. La señal de baja intensidad queda intacta.
    vec3 flare=vec3(0.);
    for(int i=0;i<12;i++){
     float a=2.39996323*float(i),r=(1.+float(i))*.79;
     vec3 pixel=texture2D(source,uv+texel*r*vec2(cos(a),sin(a))).rgb;
     flare+=min(vec3(4.),max(vec3(0.),pixel-1.75))/(r+2.);
    }
    c+=flare*vec3(.0052,.0043,.0036);
    // Contacto en el espacio de cámara. El radio cambia con la distancia.
    // Un vecino muy próximo a la lente (arco o red) no oscurece la acción.
    float ambient=0.;
    float z0=1./max(.00001,inv);
    float reach=clamp(96./z0,1.,10.);
    for(int i=0;i<8;i++){
     float a=2.39996323*float(i),r=reach*(.42+.071*float(i));
     vec2 q=uv+texel*r*vec2(cos(a),sin(a));
     float depthSample=texture2D(zmap,q).x;
     float dz=z0-1./max(.00001,mix(1./cam.x,1./cam.y,depthSample));
     ambient+=smoothstep(.012,.071,dz)*(1.-smoothstep(.15,.46,dz));
    }
    c*=1.-.028*ambient*(1.-smoothstep(.27,.84,spread));
    // Respuesta de un píxel con filtro óptico de paso bajo.
    vec2 px=texel*1.07;
    vec3 adjacent=texture2D(source,uv+vec2(px.x,0.)).rgb+texture2D(source,uv-vec2(px.x,0.)).rgb
     +texture2D(source,uv+vec2(0.,px.y)).rgb+texture2D(source,uv-vec2(0.,px.y)).rgb;
    // Suavizar el escalonado de los perfiles de alto contraste en el plano focal.
    vec3 residual=abs(c-adjacent*.25);
    float edge=smoothstep(.021,.15,max(max(residual.r,residual.g),residual.b));
    c=mix(c,adjacent*.25,(.197+.217*edge)*(1.-smoothstep(.3,1.55,spread)));
    c*=1.-.42*dist;gl_FragColor=vec4(max(c,vec3(.00001)),1.);
    #include <tonemapping_fragment>
    gl_FragColor.rgb=max(vec3(0.),gl_FragColor.rgb);
    #include <colorspace_fragment>
    vec3 rgb=gl_FragColor.rgb;
    rgb*=vec3(1.013,1.,.987);
    rgb=clamp(rgb,0.,1.);
    float l=dot(rgb,vec3(.2126,.7152,.0722));
    rgb=mix(vec3(l),rgb,.95);
    rgb=mix(rgb,smoothstep(vec3(0.),vec3(1.),rgb),.237);
    float grain=(noise(gl_FragCoord.xy)+noise(gl_FragCoord.yx*1.31)-1.);
    gl_FragColor.rgb=clamp(rgb+grain*(.018+.007*sqrt(l)-.018*l),0.,1.);
   }`
 })
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),blend),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2)
 quad.frustumCulled=false
 const bg=new T.Color();renderer.getClearColor(bg);const alpha=renderer.getClearAlpha()
 try{
  renderer.setRenderTarget(total);renderer.setClearColor(0,0);renderer.clear();renderer.setClearColor(bg,alpha)
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
  for(let i=0;i<n;i++){
   const theta=i*2.39996322973,r=radius*Math.sqrt(((i+1)%n)/(n-.5))
   const dx=r*Math.cos(theta),dy=r*Math.sin(theta)
   camera.position.copy(ref).addScaledVector(x,dx).addScaledVector(y,dy)
   camera.updateProjectionMatrix()
   const a=camera.projectionMatrix.elements
   a[8]=-a[0]*dx/distance+2*(i===n-1?0:radical(i+1,2)-.5)/w
   a[9]=-a[5]*dy/distance+2*(i===n-1?0:radical(i+1,3)-.5)/h
   camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
   // El último rayo conserva centro, tiempo y profundidad de referencia.
   const dt=(i===n-1?0:((i*(n/2))%(n-1)+.5)/(n-1)-.5)*settings.shutter
   // Barrido angular alrededor del centro óptico. Las líneas del fondo se
   // desplazan aun cuando el sujeto queda casi quieto sobre el sensor.
   camera.quaternion.copy(orientation)
   if(settings.tracking&&dt){
    const pan=Math.atan2(settings.tracking.dot(x)*dt,distance)
    const tilt=Math.atan2(settings.tracking.dot(y)*dt,distance)
    camera.rotateY(-pan);camera.rotateX(tilt)
   }
   step(dt)
   renderer.autoClear=true;renderer.setRenderTarget(targetA);renderer.render(scene,camera)
   renderer.autoClear=false;renderer.setRenderTarget(total);renderer.render(quad,ortho)
  }
  renderer.autoClear=true;renderer.setRenderTarget(null);quad.material=finish;renderer.render(quad,ortho)
 }finally{
  step(0);camera.position.copy(ref);camera.quaternion.copy(orientation);camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
  renderer.setRenderTarget(prev);renderer.autoClear=auto;renderer.shadowMap.autoUpdate=shadows;renderer.shadowMap.needsUpdate=true
  targetA.dispose();total.dispose();quad.geometry.dispose();blend.dispose();finish.dispose()
 }
}
