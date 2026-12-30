import * as T from 'three'

// Se traza en metros, sobre el plano receptor del andén. Cada instancia
// delimita en planta el haz que puede atravesar su volumen hacia una luz.
// No hace falta recorrer la lista de actores por píxel ni leer el z-buffer.
const vert=`
attribute vec4 rtA, rtB, rtQ;
uniform vec4 sources[3];
varying vec3 origin;
varying vec4 lightPos,A,B,Q;
varying vec3 channel;
vec3 rotateRay(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){
 int n=gl_InstanceID%3;
 lightPos=sources[n];
 channel=vec3(n==0?1.:0.,n==1?1.:0.,n==2?1.:0.);
 A=rtA;B=rtB;Q=vec4(-rtQ.xyz,rtQ.w);
 vec3 lo,hi;
 if(A.w>0.){
   lo=min(A.xyz,B.xyz)-A.w;
   hi=max(A.xyz,B.xyz)+A.w;
 }else{
   vec3 r=abs(rotateRay(rtQ,vec3(B.x,0.,0.)))+
          abs(rotateRay(rtQ,vec3(0.,B.y,0.)))+
          abs(rotateRay(rtQ,vec3(0.,0.,B.z)));
   lo=A.xyz-r;hi=A.xyz+r;
 }
 // Proyección conservadora de los extremos y penumbra de la fuente.
 float ratio=lightPos.y/max(.035,lightPos.y-max(.0,hi.y));
 vec2 a=lo.xz-lightPos.xz-lightPos.w;
 vec2 b=hi.xz-lightPos.xz+lightPos.w;
 vec2 lower=min(lo.xz,lightPos.xz+a*ratio)-.21;
 vec2 upper=max(hi.xz,lightPos.xz+b*ratio)+.21;
 vec2 p=mix(max(lower,vec2(-6.,-21.)),min(upper,vec2(6.,3.)),uv);
 origin=vec3(p.x,.011,p.y);
 gl_Position=vec4(p/vec2(6.,12.)+vec2(0.,.75),0.,1.);
 if(lightPos.w<=0.||hi.y<.001)gl_Position=vec4(2.,2.,2.,1.);
}`
const frag=`
varying vec3 origin,channel;
varying vec4 lightPos,A,B,Q;
vec3 local(vec3 v){return v+2.*cross(Q.xyz,cross(Q.xyz,v)+Q.w*v);}
// Intervalos de entrada y salida en la caja local de la hoja, incluyendo
// su inclinación al ceder. El segmento termina en la lámpara.
float panelHit(vec3 o,vec3 d){
 vec3 inv=mix(vec3(-1.),vec3(1.),step(vec3(0.),d))/max(abs(d),vec3(.00001));
 vec3 t0=(-B.xyz-o)*inv,t1=(B.xyz-o)*inv;
 vec3 a=min(t0,t1),b=max(t0,t1);
 float enter=max(max(a.x,a.y),max(.0001,a.z));
 float leave=min(min(b.x,b.y),min(.9999,b.z));
 return step(enter,leave);
}
// Distancia mínima del segmento de luz al eje de la cápsula. Con
// extremos acotados incluye las dos tapas y el caso de una esfera.
float limbVisibility(vec3 o,vec3 d,vec3 axis){
 float a=dot(d,d)+1e-7,b=dot(d,axis),c=dot(axis,axis)+1e-7;
 float e=dot(o,d),f=dot(o,axis);
 float u=clamp((a*f-b*e)/max(1e-7,a*c-b*b),0.,1.);
 float t=clamp((b*u-e)/a,0.,1.);
 u=clamp((f+t*b)/c,0.,1.);
 float dist=length(o+d*t-axis*u);
 float w=.019+t*lightPos.w;
 return (1.-smoothstep(A.w-w,A.w+w,dist))*(1.-smoothstep(.94,1.,t));
}
void main(){
 vec3 d=lightPos.xyz-origin,o=origin-A.xyz;
 float blocked,contact=0.;
 if(A.w>0.){
   vec3 ab=B.xyz-A.xyz;
   blocked=limbVisibility(o,d,ab);
   if(channel.r>.5){
    float u=clamp(dot(o,ab)/max(dot(ab,ab),1e-6),0.,1.);
    contact=1.-smoothstep(.0,.23,length(o-u*ab)-A.w);
   }
 }else{
   o=local(o);d=local(d);
   blocked=panelHit(o,d);
   vec3 dx=local(vec3(lightPos.w*.68,0.,0.)),dz=local(vec3(0.,0.,lightPos.w*.68));
   blocked=.24*blocked+.19*(panelHit(o,d+dx)+panelHit(o,d-dx)+panelHit(o,d+dz)+panelHit(o,d-dz));
   if(channel.r>.5){
    float gap=length(max(abs(o)-B.xyz,vec3(0.)));
    contact=1.-.60*smoothstep(.005,.056,gap)-.40*smoothstep(.0,.165,gap);
   }
 }
 gl_FragColor=vec4(channel.xy*blocked,contact,channel.z*blocked);
}`

// La oclusión de las dos lámparas es independiente. Mantener luz difusa
// del cielo y reflejo plano. Una sombra sobre un charco no borra el cielo.
export function bindShadow(shader,u){
 Object.assign(shader.uniforms,u)
 shader.fragmentShader='uniform sampler2D rtMask;uniform float rtSwitch;uniform vec4 rtSources[3];uniform vec3 rtStrength;\n'+shader.fragmentShader.replace(
  'outgoingLight=mix(min(outgoingLight,vec3(2.1))',`
  if(rtSwitch>.5){
    vec2 cell=(ws.xz+vec2(6.,21.))/vec2(12.,24.);
    float fade=smoothstep(.0,.044,min(min(cell.x,cell.y),min(1.-cell.x,1.-cell.y)));
    vec4 mask=texture2D(rtMask,cell)*fade;
    vec3 blocked=mask.rga;
    vec3 visibility=vec3(0.);
    for(int j=0;j<3;j++){
      vec3 v=rtSources[j].xyz-ws;
      visibility[j]=rtStrength[j]*blocked[j]/(1.+dot(v,v)*.027);
    }
    float shade=min(.76,dot(visibility,vec3(.57,.57,.46)));
    outgoingLight*=1.-shade;
    outgoingLight*=1.-.44*mask.b;
    gloss*=1.-.27*mask.b;
  }
  outgoingLight=mix(min(outgoingLight,vec3(2.1))`)
}

const MAX=192
export function floorRays(level,spots,grid){
 const state={enabled:false,grid:false,shapes:0,target:null,draw,dispose}
 if(!level)return state
 const texels=level===2?384:224
 const vectors=[new T.Vector4(),new T.Vector4(),new T.Vector4()]
 const amplitude=new T.Vector3()
 const u=state.uniforms={rtMask:{value:null},rtSwitch:{value:0},rtSources:{value:vectors},rtStrength:{value:amplitude}}
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
 function attr(name){
  const a=new T.InstancedBufferAttribute(new Float32Array(MAX*4),4,false,3)
  a.setUsage(T.DynamicDrawUsage);geo.setAttribute(name,a)
  return a
 }
 const start=attr('rtA'),end=attr('rtB'),rotation=attr('rtQ')
 const material=new T.ShaderMaterial({
  uniforms:{sources:{value:vectors}},vertexShader:vert,fragmentShader:frag,
  transparent:true,depthTest:false,depthWrite:false,blending:T.CustomBlending,
  blendEquation:T.MaxEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor
 })
 const mesh=new T.Mesh(geo,material),scene=new T.Scene(),cam=new T.Camera()
 mesh.frustumCulled=false
 scene.add(mesh)
 let count=0
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),scale=new T.Vector3(),q=new T.Quaternion()
 const half=new T.Vector3(),clear=new T.Color()
 function capsule(v,w,r){
   if(count>=MAX||!Number.isFinite(v.x+v.y+v.z+w.x+w.y+w.z))return
   start.setXYZW(count,v.x,v.y,v.z,r)
   end.setXYZW(count,w.x,w.y,w.z,0)
   rotation.setXYZW(count++,0,0,0,1)
 }
 function collect(view,g){
   count=0
   for(const wall of view.walls){
     if(!wall?.body.visible)continue
     for(const {slab} of wall.slabs){
       if(!slab.visible||slab.scale.y<.001)continue
       slab.updateWorldMatrix(true,false)
       const bounds=slab.geometry.boundingBox
       slab.matrixWorld.decompose(c,q,scale)
       bounds.getCenter(a).applyMatrix4(slab.matrixWorld)
       bounds.getSize(half).multiply(scale).multiplyScalar(.5)
       if(count>=MAX)break
       start.setXYZW(count,a.x,a.y,a.z,0);end.setXYZW(count,half.x,half.y,half.z,0)
       rotation.setXYZW(count++,q.x,q.y,q.z,q.w)
     }
   }
   for(const unit of g.units){
     const rig=view.units[unit.id]
     if(!rig?.root.visible)continue
     const boss=unit.kind==='boss',dog=unit.kind==='hound',air=unit.kind==='drone'
     const body=rig.bones?.body,head=rig.bones?.head||rig.neck
     if(body)body.getWorldPosition(a)
     else a.copy(rig.root.position).y+=.89
     if(head)head.getWorldPosition(b)
     else b.copy(a).y+=air?.01:.54
     if(!body&&!air)a.lerp(b,.32)
     capsule(a,b,boss?.68:dog?.203:air?.195:.204)
     if(!air)for(const foot of rig.feet||[]){
       if(!foot.visible)continue
       foot.getWorldPosition(c)
       b.copy(a).lerp(c,dog?.11:.19)
       capsule(c,b,boss?.233:dog?.059:.095)
     }
     if(unit.kind==='guard')for(const limb of rig.bones.limbs){
       if(!limb.arm.visible)continue
       limb.arm.getWorldPosition(a)
       limb.fore.getWorldPosition(b)
       capsule(a,b,.083)
       if(limb.hand?.visible){
         limb.hand.getWorldPosition(c)
         capsule(b,c,.069)
       }
     }
     if(boss)for(const {tool,side} of rig.bones.tools){
       if(!tool.visible)continue
       tool.getWorldPosition(a)
       rig.muzzles[side<0?0:1].getWorldPosition(b)
       capsule(a,b,.184)
     }
     if(rig.castoffs)for(const {hub,radius,tip} of rig.castoffs){
       hub.updateWorldMatrix(true,false)
       a.copy(tip).applyMatrix4(hub.matrixWorld)
       b.copy(tip).negate().applyMatrix4(hub.matrixWorld)
       capsule(a,b,radius)
     }
   }
   for(const cop of view.squad?.agents||[]){
     if(!cop.suit.visible)continue
     a.set(0,.83,0).applyMatrix4(cop.suit.matrixWorld)
     b.set(0,1.551,0).applyMatrix4(cop.suit.matrixWorld)
     capsule(a,b,.215)
     for(const leg of cop.limbs)capsule(c.setFromMatrixPosition(leg.boot.matrixWorld),a,.103)
   }
   for(const p of view.crowd?.cast||[]){
     if(!p.shoulder||p.y>.2||p.z>0||Math.abs(p.x)>5.7||p.shoulder.y<.17)continue
     a.set(p.x,.205,p.z)
     capsule(a,p.shoulder,.151*p.width)
   }
   geo.instanceCount=count*3
   start.needsUpdate=end.needsUpdate=rotation.needsUpdate=true
 }
 function draw(view,g){
   if(!level)return
   state.enabled=g.prefs.ray!==false
   state.grid=state.enabled&&!!grid.texture
   u.rtSwitch.value=+state.enabled
   if(!state.enabled){state.shapes=0;return}
   if(!state.target){
     state.target=new T.WebGLRenderTarget(texels,texels*2,{depthBuffer:false,stencilBuffer:false})
     state.target.texture.name='Línea 07 · visibilidad de luces'
     u.rtMask.value=state.target.texture
   }
   collect(view,g)
   state.shapes=count
   for(let i=0;i<3;i++){
     const src=i===2?(view.fx.lamp.intensity>view.fire.intensity?view.fx.lamp:view.fire):spots[i]
     const intensity=src?.intensity||0
     if(intensity<.025||src.position.y<.08){vectors[i].set(0,1,0,0);amplitude.setComponent(i,0);continue}
     vectors[i].copy(src.position);vectors[i].w=i===2?.124:.33
     amplitude.setComponent(i,Math.min(1,intensity/(i===2?2.2:16)))
   }
   const gl=view.gl,old=gl.getRenderTarget(),alpha=gl.getClearAlpha(),auto=gl.autoClear
   gl.getClearColor(clear)
   try{
     gl.setRenderTarget(state.target)
     gl.setClearColor(0,0);gl.autoClear=false;gl.clear(true,false,false)
     if(count)gl.render(scene,cam)
   }finally{
     gl.autoClear=auto;gl.setClearColor(clear,alpha);gl.setRenderTarget(old)
   }
 }
 function dispose(){
   if(!level)return
   geo.dispose();material.dispose();state.target?.dispose()
   state.target=u.rtMask.value=null
 }
 return state
}
