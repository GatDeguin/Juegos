import * as T from 'three'
import {deck,ramps} from './race.mjs'
import {grit,puddles} from './surfaces.js'

// Cada partícula calcula el punto de emisión sobre la tangente de la
// rueda trasera. El tiempo de carrera también funciona al retroceder.
export function tyreSpray(scene){
  const seed=new Float32Array(3*170)
  for(let i=0;i<seed.length;i++)seed[i]=((i+1)*.618033989*(i+37))%1
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(seed,3))
  const u={grit:{value:grit},time:{value:0},speed:{value:0},slip:{value:0},
    start:{value:new T.Vector3()},travel:{value:new T.Vector3()},screen:{value:new T.Vector2()}}
  const drops=new T.Points(geo,new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float time,speed,slip;
      uniform vec3 start,travel;
      uniform vec2 screen;
      uniform sampler2D grit;
      varying float opacity;
      ${puddles}
      void main(){
        float phase=fract(time*6.75+position.x);
        float age=phase*.148;
        vec3 at=start+travel*age;
        vec2 uv=at.xz+at.y*vec2(.72,.49);
        float rain=poolAt(texture2D(grit,at.xz*vec2(.144,.104)),texture2D(grit,uv*.081),texture2D(grit,uv*.245).g);
        float side=position.z*2.-1.;
        vec3 flight=travel*age*(.56+.29*position.y);
        flight.x+=side*(.021+age*1.96)-age*slip*.35;
        flight.y+=.02+age*(.73+2.51*position.y-4.905*age);
        vec4 eye=modelViewMatrix*vec4(start+flight,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((.004+.011*position.x)*screen.y*projectionMatrix[1][1]/max(.2,-eye.z),1.,10.);
        opacity=rain*speed*(1.-phase*phase)*(.25+.48*position.y);
      }`,
    fragmentShader:`
      varying float opacity;
      void main(){
        vec2 q=2.*gl_PointCoord-1.;
        float a=(1.-smoothstep(.08,1.,dot(q,q)))*opacity;
        gl_FragColor=vec4(.72,.86,1.,a);
        #include <colorspace_fragment>
      }`
  }))
  drops.frustumCulled=false
  drops.onBeforeRender=renderer=>renderer.getDrawingBufferSize(u.screen.value)
  scene.add(drops)
  return (r,fit,show)=>{
    drops.visible=show&&!!fit&&r.v>7&&!deck(r.s)&&!ramps.some(s=>r.s>s-5&&r.s<s)
      &&!(r.s>=1050&&r.s<1158&&r.x< -1)
    if(!drops.visible)return
    u.time.value=r.t
    u.speed.value=Math.min(1,(r.v-7)*.09)
    u.slip.value=r.vx
    u.start.value.copy(fit.rear)
    u.travel.value.subVectors(fit.rear,fit.front).normalize().multiplyScalar(r.v)
  }
}
