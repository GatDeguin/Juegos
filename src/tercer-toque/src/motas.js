import * as THREE from 'three'
import {azar} from './logica.js'

// Semilla independiente. La trayectoria de una mota no consume azar del partido.
// Se iluminan sólo al atravesar el volumen de luz del galpón.
export function motas(){
  const g=new THREE.BufferGeometry(),r=azar(1142)
  const p=new Float32Array(3*1800)
  for(let i=0;i<p.length;i+=3){
    p[i]=r()*19-10
    p[i+1]=r()*28-14
    p[i+2]=r()*5.9
  }
  g.setAttribute('position',new THREE.BufferAttribute(p,3))
  const m=new THREE.ShaderMaterial({
    uniforms:{t:{value:0},alto:{value:720},mapa:{value:null},luz:{value:new THREE.Matrix4()}},
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`
      uniform float t,alto;
      uniform mat4 luz;
      varying float brillo;
      varying vec3 sol;
      void main(){
        float f=position.x*16.+position.y*48.;
        vec3 q=position+.27*vec3(sin(f+t*.51),cos(.39*t+f),sin(t*.34-f));
        sol=(luz*vec4(q,1.)).xyz;
        vec4 v=modelViewMatrix*vec4(q,1.);
        gl_Position=projectionMatrix*v;
        float escala=.5+.5*sin(77.*f);
        gl_PointSize=clamp((.006+.008*escala)*alto/max(.2,-v.z),1.,4.);
        brillo=smoothstep(.6,1.8,-v.z)*(1.-smoothstep(5.,13.,-v.z))*(.06+.44*escala);
      }`,
    fragmentShader:`
      #include <packing>
      uniform sampler2D mapa;
      varying float brillo;
      varying vec3 sol;
      void main(){
        if(brillo<.005||sol.z>unpackRGBAToDepth(texture2D(mapa,sol.xy)))discard;
        vec2 p=gl_PointCoord*2.-1.;
        float punto=max(0.,1.-dot(p,p));
        gl_FragColor=vec4(1.,.79,.48,brillo*punto*punto);
      }`
  })
  const o=new THREE.Points(g,m)
  o.renderOrder=4
  o.frustumCulled=false
  return o
}

export function actualizarMotas(o,sol,img,t,efectos){
  o.visible=!!(efectos&&img.q.ref&&sol.shadow.map)
  if(!o.visible)return
  const u=o.material.uniforms
  u.t.value=t
  u.alto.value=img.A.height*(efectos===2?1:.78)
  u.luz.value=sol.shadow.matrix
  u.mapa.value=sol.shadow.map.texture
}
