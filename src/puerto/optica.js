import * as T from 'three'

// Thin-lens circle of confusion on the animated silhouettes. It is measured
// in reciprocal depth, not distance from the centre of the picture. Using
// one R8 attachment lets the main pass keep its native MSAA and colour space.
export function pullFocus(){
  const mask=new T.Scene(),lens=new T.Vector2()
  mask.background=new T.Color(0xffffff)
  mask.matrixWorldAutoUpdate=false
  const depth=mask.overrideMaterial=new T.MeshDepthMaterial()
  depth.onBeforeCompile=shader=>{
    shader.uniforms.rack={value:lens}
    shader.fragmentShader=`
      uniform vec2 rack;
      void main(){
        float blur=abs(1.-rack.x*gl_FragCoord.w);
        float coc=clamp((blur-.095)*rack.y,0.,1.);
        gl_FragColor=vec4(coc,0.,0.,1.);
      }`
  }
  const rt=new T.WebGLRenderTarget(1,1,{format:T.RedFormat,depthBuffer:true,
    minFilter:T.LinearFilter,magFilter:T.LinearFilter})
  rt.texture.name='Pulso · distancia al plano enfocado'
  // Filter colour premultiplied by defocus. When the background blurs
  // behind a sharp cheek, its kernel cannot borrow skin and draw a fringe.
  const soft=new T.WebGLRenderTarget(1,1,{depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter})
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const low={picture:{value:null},coverage:{value:rt.texture},stepSize:{value:new T.Vector2()}}
  const material=new T.ShaderMaterial({uniforms:low,depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 q;
      void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 q;
      uniform sampler2D picture,coverage;
      uniform vec2 stepSize;
      void main(){
        vec4 total=vec4(0.);
        for(int y=0;y<2;y++)for(int x=0;x<2;x++){
          vec2 coord=q+stepSize*(vec2(float(x),float(y))-.5);
          float c=texture2D(coverage,coord).r;
          vec3 rgb=texture2D(picture,coord).rgb;
          total+=vec4(rgb*rgb,1.)*smoothstep(.04,.56,c);
        }
        gl_FragColor=vec4(sqrt(total.rgb*.25),total.a*.25);
      }`})
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
  const writes=m=>m?.depthWrite&&m.visible
  const current=new T.Color()
  const draw=(w,u,prepare=false)=>{
    const r=w.renderer,c=w.camera
    const {width,height}=r.domElement
    const factor=Math.min(.66,760/height,1344/width)
    const x=prepare?2:Math.max(2,Math.round(width*factor))
    const y=prepare?2:Math.max(2,Math.round(height*factor))
    rt.setSize(x,y)
    soft.setSize(x>>1,y>>1)
    low.picture.value=u.frame.value
    low.stepSize.value.set(1/x,1/y)
    lens.set(prepare?1:c.userData.focusDistance,c.userData.aperture||2.31)
    const active=r.getRenderTarget(),shadow=r.shadowMap.autoUpdate,clear=r.autoClear
    const alpha=r.getClearAlpha()
    r.getClearColor(current)
    // Read the already posed objects. Don't clone a skeleton, change a
    // parent, repeat an impact pass or submit the audience a second time.
    for(const actor of w.scene.children){
      if(!actor.userData.portrait)continue
      if(!actor.visible){
        // Vega and the opponent have different facial morph counts. The
        // latter needs its own depth program even when the rival is off
        // stage. Borrow only that mesh, never reveal the parent in scene.
        if(prepare)actor.traverse(node=>{
          if(node.isSkinnedMesh&&node.geometry.morphAttributes.position?.length)
            mask.children.push(node)
        })
        continue
      }
      actor.traverseVisible(node=>{
        if(node.isMesh&&(Array.isArray(node.material)?node.material.some(writes):writes(node.material)))
          mask.children.push(node)
      })
    }
    try{
      r.shadowMap.autoUpdate=false
      r.autoClear=true
      r.setRenderTarget(rt)
      r.render(mask,c)
      r.setRenderTarget(soft)
      r.render(scene,cam)
      if(!prepare){
        u.circle.value=rt.texture
        u.diffuseFrame.value=soft.texture
      }
      if(mask.children.length)draw.prepared=true
      return mask.children.length>0
    }finally{
      mask.children.length=0
      r.setRenderTarget(active)
      r.setClearColor(current,alpha)
      r.shadowMap.autoUpdate=shadow
      r.autoClear=clear
    }
  }
  draw.prime=(w,link)=>{
    // Renderer.compile ignores scene.overrideMaterial. Stand-ins keep
    // the real skinning and morph flags, without touching the actors.
    const batch=new T.Group()
    batch.traverse=visit=>{
      for(const actor of w.scene.children)if(actor.userData.portrait){
        actor.traverse(node=>{
          if(node.isMesh)visit(Object.assign(Object.create(node),{material:depth}))
        })
      }
    }
    link(batch,w.camera,mask,rt)
    link(scene,cam,scene,soft)
  }
  return draw
}
