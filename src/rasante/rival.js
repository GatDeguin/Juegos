import * as T from 'three'
import {blend} from './flight.mjs'
import {makePilot} from './pilot.js'

// A second articulated rig shares the suit geometry code but never the player's
// transforms or collision model. Fade it out before it overlaps the live pilot.
export function makeRival(scene){
 const layer=new T.Group()
 layer.visible=false
 scene.add(layer)
 const opacity={value:0}
 const material=new T.ShaderMaterial({
  side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:true,
  uniforms:{opacity},
  vertexShader:`
   varying float edge;
   varying float light;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    vec3 n=normalize(normalMatrix*normal);
    edge=pow(1.-abs(dot(n,normalize(-p.xyz))),2.);
    light=.45+.55*abs(n.y);
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   varying float edge;
   varying float light;
   uniform float opacity;
   void main(){
    vec3 cyan=mix(vec3(.015,.66,.94)*light,vec3(.85,1.,1.),edge);
    gl_FragColor=vec4(cyan,opacity*(.56+.42*edge));
   }`
 })
 let suit
 return (f,target)=>{
  layer.visible=false
  if(!target||f.reset)return
  const d=target.s-f.s
  const separation=Math.hypot(target.x-f.x,target.y-f.y,d)
  if(d<-.7||d>105||separation<1.35)return
  if(!suit){
   suit=makePilot(layer,null,null)
   layer.traverse(obj=>{if(obj.isMesh)obj.material=material})
  }
  opacity.value=blend(separation,1.35,3.4)*(1-blend(d,64,105))
  layer.visible=true
  suit(target,'chase')
 }
}
