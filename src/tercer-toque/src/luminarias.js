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
      vec2 uv=abs(n.z)>.7?w.xy:(abs(n.y)>.7?w.xz:w.yz);
      vec4 veta=texture2D(tPolvo,uv*vec2(.165,.095));
      vec3 frente=-normalize(vViewPosition)*mat3(viewMatrix);
      // Cada paño está ligeramente vencido. Las divisiones siguen la
      // herrería de sedes.py, no una rejilla pegada a la cámara.
      bool lado=abs(n.x)>.9;
      float hueco=abs(w.y)<5.4?2.75:(abs(w.y)<10.9?8.2:13.6);
      vec2 hoja=lado?vec2((abs(w.y)-hueco+1.35)/.54,(w.z-1.75)/.55):uv*.78;
      vec2 cel=floor(hoja);
      vec2 filo=min(fract(hoja),1.-fract(hoja));
      float mugre=lado?1.-smoothstep(.01,.09,min(filo.x,filo.y)):0.;
      float tinte=fract(52.982*fract(dot(cel,vec2(.06711,.00584))+hueco*.83));
      float escurrido=texture2D(tPolvo,uv*vec2(2.73,.18)).g;
      vec3 vidrioN=normalize(n+.022*(veta.rgb-.5)+vec3(.0,.012,-.007)*(tinte-.5));
      vec3 dentro=refract(frente,vidrioN,1./1.51);
      vec3 fuera=refract(dentro,n,1.51);
      if(dot(fuera,fuera)<.5)fuera=reflect(dentro,n);
      float F=.04+.96*pow(1.-saturate(-dot(n,frente)),5.);
      vec3 fondo=w+fuera*16.+dentro*.016;
      float nubes=texture2D(tPolvo,fondo.xy*.011+fondo.z*.018).g;
      float borde=texture2D(tPolvo,fondo.xy*.045).r;
      // Dos masas difusas de follaje con paralaje, bajo el cielo de tarde.
      float follaje=texture2D(tPolvo,fondo.xy*.161+fondo.z*.09).r;
      float horizonte=smoothstep(-1.32,1.32,fondo.z-1.6-4.95*borde-1.22*follaje);
      vec3 cielo=mix(vec3(1.54,1.61,1.72),vec3(.34,.73,1.27),smoothstep(.04,.57,fuera.z));
      vec3 lejos=mix(vec3(.063,.135,.112),vec3(.49,.56,.37),.63*borde+.37*follaje);
      float impureza=clamp(.17+.46*(veta.g-.5)+.13*veta.b+.23*mugre,.06,.72);
      float sol=pow(saturate(dot(fuera,vec3(-.872,.185,.454))),13.);
      vec3 exterior=mix(lejos,cielo,horizonte)*(.42+.95*nubes);
      exterior+=vec3(4.,2.65,1.16)*sol;
      float paso=lado?mix(.34,.72,tinte):.61;
      paso*=1.-.47*mugre+.16*(escurrido-.5);
      totalEmissiveRadiance=mix(exterior,vec3(.72,.65,.52),impureza)*paso*(1.-.82*F);
      roughnessFactor=clamp(.21+.47*impureza+.07*escurrido,.18,.76);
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
