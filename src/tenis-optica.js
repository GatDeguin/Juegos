// Se reutiliza la profundidad del pase de oclusión. Sólo hay una vista en
// este recorrido. En pantalla dividida no se comparten cámaras ni profundidades.
export function atmosphere(T,ShaderPass,gt,spots){
  const pass=new ShaderPass({
    uniforms:{
      tDiffuse:{value:null},zMap:{value:null},invP:{value:new T.Matrix4()},eye:{value:new T.Matrix4()},
      lightPos:{value:spots.map(()=>new T.Vector3())},beam:{value:spots.map(()=>new T.Vector4())},
      tint:{value:spots.map(()=>new T.Color())},sunRay:{value:new T.Vector3()},
      air:{value:new T.Color()},night:{value:0},dusk:{value:0},focus:{value:0},
      ballUV:{value:new T.Vector3()},aspect:{value:1}
    },
    vertexShader:`varying vec2 tc;
      void main(){tc=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 tc;
      uniform sampler2D zMap,tDiffuse;
      uniform mat4 eye,invP;
      uniform vec3 air,sunRay,lightPos[4],tint[4],ballUV;
      uniform vec4 beam[4];
      uniform float night,dusk,focus,aspect;
      // Distancia de mínima separación entre rayo y eje del reflector.
      // La integral transversal gaussiana termina en la primera superficie.
      float shaft(vec3 org, vec3 ray, float dist, vec3 axis){
        float k=dot(ray,axis),a=dot(org,axis);
        float inv=1./max(.012,1.-k*k);
        float t=clamp((a*k-dot(org,ray))*inv,0.,dist);
        float h=a+k*t;
        vec3 gap=org+t*ray-axis*h;
        float radius=1.56+.204*max(0.,h);
        float lateral=exp(-2.3*dot(gap,gap)/(radius*radius));
        float path=min(18.,radius*sqrt(inv));
        float lengthInAir=min(t,path)+min(dist-t,path);
        float falloff=1./(1.+.011*h*h);
        return lateral*lengthInAir*falloff*smoothstep(-1.,2.,h)*(1.-smoothstep(24.,38.,h));
      }
      void main(){
        float z=texture2D(zMap,tc).r;
        vec4 p=invP*vec4(tc*2.-1.,z*2.-1.,1.);
        vec3 segment=mat3(eye)*p.xyz/p.w;
        float d=length(segment);
        vec3 ray=segment/max(.001,d);
        vec3 origin=eye[3].xyz;
        vec3 point=origin+segment;
        vec3 c=texture2D(tDiffuse,tc).rgb;
        // Reservar el campo y un margen alrededor del diámetro proyectado.
        float radius=length((tc-ballUV.xy)*vec2(aspect,1.));
        float outside=smoothstep(ballUV.z,ballUV.z+.008,radius);
        float farField=max(smoothstep(9.,14.,abs(point.x)),smoothstep(17.,25.,abs(point.z)));
        float coc=focus*outside*farField*smoothstep(6.,24.,d);
        if(coc>.08){
          vec2 pixel=1./vec2(textureSize(tDiffuse,0));
          vec2 r=coc*pixel;
          vec3 sum=vec3(0.);
          for(int i=0;i<6;i++){
            float a=float(i)*1.0472;
            vec2 uv=tc+r*vec2(cos(a),sin(a));
            // Evitar el sangrado de un objeto que está bastante más cerca.
            float dz=texture2D(zMap,uv).r-z;
            sum+=mix(c,texture2D(tDiffuse,uv).rgb,smoothstep(-.002,-.0004,dz));
          }
          c=mix(c,sum/6.,.79*smoothstep(0.,.95,coc));
        }
        // Densidad exponencial en altura, integrada en el tramo visible.
        float travel=min(d,75.);
        float delta=travel*ray.y*.064;
        float density=exp(-.064*max(0.,origin.y))*(abs(delta)<.001?1.:(1.-exp(-max(-2.,delta)))/delta);
        float tau=max(0.,travel-4.)*density*(.0024+.0029*dusk+.0008*night);
        float sunPhase=pow(max(0.,dot(sunRay,ray)),8.);
        vec3 fogLight=air*(1.+sunPhase*(.36+1.87*dusk));
        // Sólo el desenfoque necesita una reserva de pantalla. Para la
        // bruma manda la distancia real, incluso al borde de la pelota.
        c=mix(c,fogLight,(1.-exp(-tau))*(z>.99999?.09:1.));
        if(night>.001){
          vec3 scatter=vec3(0.);
          for(int i=0;i<4;i++){
            float stepLight=shaft(origin-lightPos[i],ray,travel,beam[i].xyz);
            float forward=pow(max(0.,-dot(ray,beam[i].xyz)),4.);
            scatter+=stepLight*tint[i]*beam[i].w*(.012+.045*forward);
          }
          c+=scatter;
        }
        gl_FragColor=vec4(c,1.);
      }`
  })
  const u=pass.uniforms
  u.zMap.value=gt.depthTexture
  // Los vidrios, redes y sombras alfa no son paredes opacas para la lente.
  const visibility=gt.overrideVisibility.bind(gt)
  gt.overrideVisibility=()=>{
    visibility()
    gt.scene.traverseVisible(o=>{
      if(o.isMesh&&(o.material.transparent||o.material.alphaTest>0))o.visible=false
    })
  }
  // La segunda pasada de geometría sólo necesita normales. Conservar los
  // mapas calculados al dibujar la escena, en particular los cuatro de noche.
  const normals=gt.renderOverride.bind(gt)
  gt.renderOverride=(renderer,...args)=>{
    const old=renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate=false
    try{return normals(renderer,...args)}finally{renderer.shadowMap.autoUpdate=old}
  }
  const sunset=new T.Color(0xffb87c),blue=new T.Color(0x648ac7),axis=new T.Vector3()
  pass.prepare=(cam,sun,params,state,ball,diameter)=>{
    cam.updateMatrixWorld()
    u.invP.value.copy(cam.projectionMatrixInverse);u.eye.value.copy(cam.matrixWorld)
    const dusk=Math.max(0,1-Math.abs(params.el-7)/15)*(1-params.flood)
    u.dusk.value=dusk;u.night.value=params.flood
    u.air.value.set(0xaaccf1).lerp(sunset,dusk).lerp(blue,params.flood).multiplyScalar(.54-.36*params.flood)
    u.sunRay.value.copy(sun)
    const cine=state.phase==='replay'||state.phase==='celebrate'||state.menu
    u.focus.value=(cine?1.62:1.02)*(state.gfx==='alto'?1:.76)
    u.aspect.value=cam.aspect
    const b=u.ballUV.value.copy(ball.position).applyMatrix4(cam.matrixWorldInverse)
    if(!ball.visible||b.z>=0)b.set(-4,-4,0)
    else{
      const r=Math.max(diameter*.66,-.022*cam.projectionMatrix.elements[5]/b.z)
      b.applyMatrix4(cam.projectionMatrix)
      b.set(.5+.5*b.x,.5+.5*b.y,r)
    }
    spots.forEach((s,i)=>{
      u.lightPos.value[i].copy(s.position)
      axis.subVectors(s.target.position,s.position).normalize()
      u.beam.value[i].set(axis.x,axis.y,axis.z,s.intensity/2050)
      u.tint.value[i].copy(s.color)
    })
  }
  return pass
}
