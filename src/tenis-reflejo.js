// Reflexión sobre el plano y=0. Dibujar la imagen especular de las fuentes
// estáticas, con sus mapas vivos, evita otra pasada de personajes y sombras.
export function floorLight(T,scene,renderer,court,surround,stadiumLayer){
  const stage=new T.Scene(),bank=new T.Group()
  stage.background=new T.Color(0)
  bank.scale.y=-1;stage.add(bank)
  const lights=new Map(),gain={value:0},image={value:null}
  const sphere={value:new T.Vector4(0,100,0,.0335)}
  let target,venue
  const skip=new T.MeshBasicMaterial({visible:false})
  function source(m){
    if(!m.emissive?.getHex())return skip
    if(!lights.has(m))lights.set(m,new T.MeshBasicMaterial({map:m.emissiveMap,side:T.DoubleSide}))
    return lights.get(m)
  }
  function collect(){
    scene.updateMatrixWorld()
    bank.clear()
    scene.traverseVisible(o=>{
      if(!o.isMesh||!o.layers.isEnabled(stadiumLayer)||o.isInstancedMesh||o.isSkinnedMesh)return
      const mat=Array.isArray(o.material)?o.material.map(source):source(o.material)
      if(mat===skip)return
      const mirror=new T.Mesh(o.geometry,mat)
      mirror.matrixAutoUpdate=false
      mirror.matrix.copy(o.matrixWorld)
      bank.add(mirror)
    })
  }
  for(const m of [court,surround]){
    const base=m.onBeforeCompile,key=m.customProgramCacheKey()
    m.customProgramCacheKey=()=>key+'.acrilico'
    m.onBeforeCompile=sh=>{
      base(sh)
      Object.assign(sh.uniforms,{uMirror:image,uPolish:gain,uFelt:sphere})
      sh.vertexShader='varying vec4 floorClip;\n'+sh.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n floorClip=gl_Position;')
      sh.fragmentShader='varying vec4 floorClip;uniform sampler2D uMirror;uniform float uPolish;uniform vec4 uFelt;\n'+sh.fragmentShader
        .replace('#include <opaque_fragment>',`
          vec2 edgeDist=vec2(10.0,18.47)-abs(vArena.xz);
          float wall=max(0.,min(edgeDist.x,edgeDist.y));
          float post=length(vec2(abs(vArena.x)-6.4,vArena.z));
          float chair=length((vArena.xz+vec2(6.94,0.))*vec2(1.,.86));
          // Oclusión persistente en la base de postes, silla y zócalo.
          float contact=.47*exp(-post*8.)+.49*exp(-2.3*chair*chair)+.51*exp(-3.1*wall);
          outgoingLight*=1.-min(.69,contact);
          float pool=exp(-.83*wall)*smoothstep(.02,.64,wall);
          outgoingLight+=vec3(.106,.148,.196)*pool*isNight;
          // La huella de luz sigue el centro y la compresión de la pelota
          // incluso donde el relieve de la arcilla supera un plano de sombra.
          vec2 delta=uFelt.xz-vArena.xz;
          float height=max(.0,uFelt.y-uFelt.w);
          if(height<.97 && dot(delta,delta)<.25){
            float spread=1.1*uFelt.w+.22*height;
            float shadeBall=exp(-dot(delta,delta)/(spread*spread));
            outgoingLight*=1.-.84*shadeBall*(1.-smoothstep(.55,.97,height))/(1.+7.*height);
          }
          if(uPolish>0.){
            vec2 uv=floorClip.xy/floorClip.w*.5+.5;
            vec3 nFloor=inverseTransformDirection(normal,viewMatrix);
            float viewCos=clamp(dot(normalize(cameraPosition-vArena),nFloor),0.,1.);
            float gloss=pow(1.-viewCos,4.);
            vec2 smear=vec2(.0,.009+.024*roughnessFactor);
            uv+=.032*nFloor.xz;
            float lod=1.4+roughnessFactor*1.85;
            vec3 glow=textureLod(uMirror,uv,lod).rgb*.42;
            glow+=.29*(textureLod(uMirror,uv+smear,lod).rgb+textureLod(uMirror,uv-smear,lod).rgb);
            float lacquer=clamp(1.21-roughnessFactor,.1,.94);
            outgoingLight+=glow*uPolish*(.044+.58*gloss)*lacquer;
            // Intersección del rayo reflejado con la esfera de fieltro.
            // Ensanchar el lóbulo con la distancia evita otro pase del estadio.
            if(height<1.3){
              vec3 ray=reflect(normalize(vArena-cameraPosition),normalize(mix(vec3(0.,1.,0.),nFloor,.19)));
              vec3 toBall=uFelt.xyz-vArena;
              float along=max(.0,dot(ray,toBall));
              vec3 gap=toBall-ray*along;
              float blur=uFelt.w+along*.26*roughnessFactor;
              float area=uFelt.w*uFelt.w/(blur*blur);
              float imageBall=exp(-dot(gap,gap)/(blur*blur))*area;
              outgoingLight+=vec3(.98,1.,.11)*imageBall*lacquer*(.19+gloss)*smoothstep(.0,.033,along);
            }
          }
          #include <opaque_fragment>
        `)
    }
  }
  return {
    reset(){gain.value=0},
    draw(camera,state,ball,radius){
      gain.value=0
      const p=ball.position
      sphere.value.set(p.x,ball.visible?p.y:100,p.z,radius*ball.scale.x)
      if(state.gfx==='bajo'||state.surface!=='duro')return
      if(venue!==state.venue){collect();venue=state.venue}
      target??=new T.WebGLRenderTarget(384,216,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
      for(const [m,mirror] of lights)mirror.color.copy(m.emissive).multiplyScalar(m.emissiveIntensity)
      const old=renderer.getRenderTarget()
      try{
        renderer.setRenderTarget(target)
        renderer.render(stage,camera)
        image.value=target.texture
        gain.value=1
      }finally{renderer.setRenderTarget(old)}
    }
  }
}

// El cristal laminado muestrea la sonda del recinto. La escena detrás
// queda visible por mezcla alfa, con más reflejo en incidencia rasante.
export function laminatedGlass(mat){
  const base=mat.onBeforeCompile,key=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>key+'.laminado'
  mat.onBeforeCompile=sh=>{
    base(sh)
    sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 incident=normalize(vArena-cameraPosition);
      vec3 glassN=inverseTransformDirection(normal,viewMatrix);
      float grazing=pow(1.-abs(dot(incident,glassN)),4.);
      vec3 bend=refract(incident,glassN,1./1.52);
      vec3 transmitted=textureCube(arenaMap,bend,1.5).rgb*vec3(.74,.92,.94);
      outgoingLight=mix(outgoingLight,transmitted,.43*arenaReady);
      diffuseColor.a=.092+.31*grazing;
      #include <opaque_fragment>
    `)
  }
}
