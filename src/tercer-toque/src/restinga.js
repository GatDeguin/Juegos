import * as THREE from 'three'
import {Huellas} from './huellas.js'

// Las cuatro lonas también están horneadas en la panorámica de Blender,
// sin mástil ni paralaje. Sólo se dibujan las que tienen soporte 3D.
export const horizonte=/*glsl*/`
vec3 panorama(vec2 uv){
  return texture2D(t,vec2(uv.x,1.-min(uv.y/cr,.998))).rgb;
}
vec3 costa(vec2 uv){
  vec3 color=panorama(uv);
  vec2 p=uv*vec2(4096.,2048.);
  if(p.y>977.&&p.y<1019.){
    float x=min(min(abs(p.x-1630.),abs(p.x-2494.)),min(abs(p.x-2904.),abs(p.x-3410.)));
    if(x<79.){
      float w=(1.-smoothstep(70.,79.,x))*smoothstep(977.,982.,p.y)*(1.-smoothstep(1015.,1019.,p.y));
      vec3 fondo=mix(panorama(vec2(uv.x,977./2048.)),panorama(vec2(uv.x,1019./2048.)),smoothstep(977.,1019.,p.y));
      if(p.x<1800.)fondo=panorama(uv-vec2(.034,0.));
      color=mix(color,fondo,w);
    }
  }
  return color;
}`

export function arena(b,m,S,ruido,w){
  const [lo,hi,n,a0,a1]=m.h
  const g=new THREE.PlaneGeometry(a1-a0,a1-a0,n-1,n-1),p=g.attributes.position
  const z=(i,j)=>lo+b.h[i*n+j]/65535*(hi-lo)
  w.alt=(x,y)=>{
    const k=(n-1)/(a1-a0)
    const u=THREE.MathUtils.clamp((x-a0)*k,0,n-1),v=THREE.MathUtils.clamp((y-a0)*k,0,n-1)
    const i=Math.min(n-2,u|0),j=Math.min(n-2,v|0)
    const base=(1-u+i)*((1-v+j)*z(i,j)+(v-j)*z(i,j+1))+(u-i)*((1-v+j)*z(i+1,j)+(v-j)*z(i+1,j+1))
    // Relieve eólico fuera de las líneas. El apoyo se consulta sobre
    // la misma función que desplaza la geometría.
    const fuera=THREE.MathUtils.smoothstep(Math.max(Math.abs(x)-S.w,Math.abs(y)-S.l),.35,2)
    return base+.014*fuera*Math.sin(8*x+2.8*y+1.4*Math.sin(2.3*y+.61*x))
  }
  for(let i=0;i<p.count;i++)p.setZ(i,w.alt(p.getX(i),p.getY(i)))
  g.computeVertexNormals()
  const mat=new THREE.MeshStandardMaterial({roughness:.92})
  w.surcos=new Huellas(w.g)
  const u=mat.userData.contactos={
    tHuella:{value:w.surcos.mapa},tDet:ruido,uCan:{value:new THREE.Vector2(S.w,S.l)},
    uCont:{value:Array.from({length:10},()=>new THREE.Vector4())},
    uSuela:{value:Array.from({length:10},()=>new THREE.Vector4())}
  }
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,u)
    s.vertexShader='varying vec3 vW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvW=position;')
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`
      #include <common>
      varying vec3 vW;
      uniform sampler2D tDet,tHuella;
      uniform vec2 uCan;
      uniform vec4 uCont[10],uSuela[10];
    `).replace('#include <color_fragment>',`
      vec2 p=vW.xy;
      vec4 a=texture2D(tDet,p*.083),b=texture2D(tDet,p*.56),c=texture2D(tDet,p*3.4);
      float duna=smoothstep(.0,.47,vW.z);
      float onda=31.*p.x+9.*p.y+7.*a.r+3.*b.g;
      float ola=sin(onda)*(1.-smoothstep(.5,2.8,fwidth(onda)));
      vec3 al=mix(vec3(.33,.23,.155),vec3(.68,.49,.30),smoothstep(.18,.78,a.r*.7+b.g*.3));
      al*=.88+.19*c.a+.08*ola*duna;
      vec2 q=abs(p),aa=max(fwidth(p)*.7,vec2(.001));
      vec2 bordes=1.-smoothstep(vec2(.03)-aa,vec2(.03)+aa,abs(q-uCan));
      float linea=max(bordes.x*step(q.y,uCan.y+.03),bordes.y*step(q.x,uCan.x+.03));
      vec2 marcaUV=p/vec2(12.,21.6)+.5;
      vec2 pasoUV=.84/vec2(textureSize(tHuella,0));
      float relieve=texture2D(tHuella,marcaUV).r-128./255.;
      // Gradiente en metros, interpolado entre muestras del mapa. Derivar
      // tras el filtrado bilineal marcaba el borde cuadrado de cada texel.
      vec2 pendiente=vec2(
        texture2D(tHuella,marcaUV+pasoUV.xy*vec2(1.,0.)).r-texture2D(tHuella,marcaUV-pasoUV.xy*vec2(1.,0.)).r,
        texture2D(tHuella,marcaUV+pasoUV.xy*vec2(0.,1.)).r-texture2D(tHuella,marcaUV-pasoUV.xy*vec2(0.,1.)).r);
      pendiente*=.86*(.91+.21*c.g);
      al*=1.+relieve*(.76+.32*c.r);
      diffuseColor.rgb=mix(al,vec3(.018,.108,.185),linea*(.96-.16*c.r));
      float z=(.0018+.001*ola)*duna+.008*(b.r-.5)+.0012*(c.g-.5);
    `).replace('#include <normal_fragment_maps>',`
      vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
      vec3 rx=cross(sy,normal),ry=cross(normal,sx);
      float det=dot(sx,rx);
      vec3 grad=sign(det)*(dFdx(z)*rx+dFdy(z)*ry)/max(abs(det),.0000001);
      vec3 surco=mat3(viewMatrix)*vec3(pendiente,0.);
      normal=normalize(normal-grad/(1.+6.*length(grad))-surco+normal*dot(surco,normal));
    `).replace('#include <aomap_fragment>',`
      float sombra=1.;
      for(int i=0;i<10;i++){
        vec4 h=uCont[i],e=uSuela[i];
        vec2 v=p-h.xy;
        if(h.w>.01&&dot(v,v)<.88){
          v-=e.xy*clamp(dot(v,e.xy),-e.z,e.z);
          float d=dot(v,v)/max(.0001,h.z*h.z);
          sombra*=1.-h.w*(i==0?.79*exp(-d*1.32)+.155*exp(-.22*d):.59*exp(-d)+.29*exp(-.19*d));
        }
      }
      reflectedLight.indirectDiffuse*=sombra*vec3(.83,.92,1.09);
      reflectedLight.directDiffuse*=sombra;
    `)
  }
  const suelo=new THREE.Mesh(g,mat)
  suelo.receiveShadow=true
  w.g.add(suelo)
  return suelo
}

export function sombrilla(w,x,y,color){
  const p=[],c=[],idx=[],z=w.alt(x,y),n=96
  for(let j=0;j<=9;j++)for(let i=0;i<=n;i++){
    const a=i*2*Math.PI/n,t=Math.min(1,j/8),f=Math.sin(8*a)**2
    const r=1.35*t-.045*f*t*t
    const h=2.63-.51*t+.088*Math.sin(t*Math.PI)-.04*t*t*f-(j===9?.08+.045*f:0)
    p.push(x+r*Math.cos(a),y+r*Math.sin(a),z+h)
    c.push(...((Math.floor(i/6)%2)?color:[.76,.66,.49]))
    const q=j*(n+1)+i
    if(i<n&&j<9)idx.push(q,q+n+1,q+1,q+n+1,q+n+2,q+1)
  }
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
  g.setAttribute('color',new THREE.Float32BufferAttribute(c,3))
  g.setIndex(idx)
  g.computeVertexNormals()
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.89})
  mat.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*vec3(.43,.24,.11)*max(0.,-dot(normal,directionalLights[0].direction));
      #include <opaque_fragment>
    `)
  }
  const m=new THREE.Mesh(g,mat)
  m.castShadow=true
  const asta=new THREE.Mesh(new THREE.CylinderGeometry(.026,.031,2.76,10),new THREE.MeshStandardMaterial({color:0x92795b}))
  asta.rotation.x=Math.PI/2
  asta.position.set(x,y,z+1.28)
  w.g.add(m,asta)
}
