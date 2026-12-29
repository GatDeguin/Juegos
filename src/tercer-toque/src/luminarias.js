import * as THREE from 'three'

// El entorno de reflexión es la sonda HDR del propio club. Al otro lado
// del vidrio se evalúa un exterior difuso, sin otra cámara ni pase de copia.
export function vidrio(g,ruido){
  g.computeVertexNormals()
  const m=new THREE.MeshStandardMaterial({color:0x080c0e,roughness:.27,side:THREE.DoubleSide})
  m.onBeforeCompile=s=>{
    s.uniforms.tPolvo=ruido
    s.fragmentShader='uniform sampler2D tPolvo;\n'+s.fragmentShader
    s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`
      vec3 w=cameraPosition-vViewPosition*mat3(viewMatrix);
      vec3 n=normal*mat3(viewMatrix);
      vec2 uv=abs(n.z)>.7?w.xy:w.yz;
      vec4 veta=texture2D(tPolvo,uv*vec2(.165,.095));
      vec3 frente=-normalize(vViewPosition)*mat3(viewMatrix);
      vec3 vidrioN=normalize(n+.058*(veta.rgb-.5));
      vec3 dentro=refract(frente,vidrioN,1./1.51);
      vec3 fuera=refract(dentro,n,1.51);
      float F=.04+.96*pow(1.-saturate(-dot(n,frente)),5.);
      vec3 fondo=w+fuera*16.+dentro*.016;
      float nubes=texture2D(tPolvo,fondo.xy*.011+fondo.z*.018).g;
      float borde=texture2D(tPolvo,fondo.xy*.045).r;
      float horizonte=smoothstep(-1.,3.2,fondo.z-5.*borde);
      vec3 cielo=mix(vec3(1.96,2.07,2.32),vec3(.51,1.08,2.13),smoothstep(.0,.82,fuera.z));
      vec3 lejos=mix(vec3(.21,.31,.32),vec3(.69,.77,.73),borde);
      float impureza=clamp(.2+.72*(veta.g-.5)+.15*veta.b,.04,.7);
      float sol=pow(saturate(dot(fuera,vec3(-.872,.185,.454))),13.);
      vec3 exterior=mix(lejos,cielo,horizonte)*(.42+.95*nubes);
      exterior+=vec3(4.,2.65,1.16)*sol;
      totalEmissiveRadiance=mix(exterior,vec3(1.67,1.52,1.31),impureza)*(1.-.83*F);
    `)
  }
  return m
}

export function emisor(t,potencia,led){
  const m=new THREE.MeshStandardMaterial({emissiveMap:t,emissive:0xffffff,emissiveIntensity:potencia,
    color:0x111219,side:THREE.DoubleSide,roughness:.39,transparent:!led,map:led?null:t})
  // La rejilla de diodos se desvanece al llegar al límite de muestreo.
  if(led)m.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      vec2 diodo=vEmissiveMapUv*vec2(640.,40.);
      float detalle=1.-smoothstep(.23,.82,length(fwidth(diodo)));
      float punto=1.-smoothstep(.33,.49,length(fract(diodo)-.5));
      totalEmissiveRadiance*=mix(1.,.39+1.14*punto,detalle);
    `)
  }
  return m
}
