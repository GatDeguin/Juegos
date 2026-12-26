import * as T from 'three'

// La segunda cámara mantiene la tabla dentro del encuadre del casco.
// Convertimos sus vértices a la pista para consultar el mapa de sombras
// que se acaba de dibujar, incluso al entrar en una galería o en Eco.
export function riderLight(scene,sun,scale){
  const shadow={value:null},project={value:new T.Matrix4()}
  const toRoad=new T.Matrix4(),size={value:1/sun.shadow.mapSize.x}
  const seen=new Set()
  scene.traverse(obj=>{
    if(!obj.isMesh||!obj.material.isMeshStandardMaterial||seen.has(obj.material))return
    const m=obj.material,compile=m.onBeforeCompile,key=m.customProgramCacheKey()
    seen.add(m)
    m.customProgramCacheKey=()=>key+'-sunlight'
    m.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer)
      Object.assign(shader.uniforms,{toRoadShadow:project,roadMap:shadow,texel:size})
      shader.vertexShader='uniform mat4 toRoadShadow; varying vec3 roadShadow;\n'+shader.vertexShader.replace(
        '#include <project_vertex>',`#include <project_vertex>
        roadShadow=(toRoadShadow*modelMatrix*vec4(transformed,1.)).xyz;`)
      shader.fragmentShader=`
        #include <packing>
        varying vec3 roadShadow;
        uniform sampler2D roadMap;
        uniform float texel;
        float lit(vec2 at){
          return smoothstep(-.0007,.0007,unpackRGBAToDepth(texture2D(roadMap,at))-roadShadow.z+.00045);
        }
        float canopy(){
          vec2 xy=roadShadow.xy/texel-.5;
          vec2 q=(floor(xy)+.5)*texel,f=fract(xy);
          return mix(mix(lit(q),lit(q+vec2(texel,0)),f.x),
            mix(lit(q+vec2(0,texel)),lit(q+vec2(texel)),f.x),f.y);
        }
        `+shader.fragmentShader.replace('#include <packing>','').replace('#include <lights_fragment_end>',`
          #include <lights_fragment_end>
          float skyView=canopy();
          reflectedLight.directDiffuse*=skyView;
          reflectedLight.directSpecular*=skyView;
          reflectedLight.indirectDiffuse*=mix(vec3(.72,.80,.92),vec3(1.),skyView);
          reflectedLight.indirectSpecular*=mix(.45,1.,skyView);
        `)
    }
  })
  return (point,slope)=>{
    const c=Math.cos(point.h),s=Math.sin(point.h),u=1/scale
    toRoad.set(
      c*u,0,-s*u,point.x-.49*s,
      point.bank*u,u,slope*u,point.y+.096-.086*u+.49*slope,
      s*u,0,c*u,point.z+.49*c,
      0,0,0,1)
    project.value.multiplyMatrices(sun.shadow.matrix,toRoad)
    shadow.value=sun.shadow.map.texture
  }
}
