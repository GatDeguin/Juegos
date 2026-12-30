import * as T from 'three'
import {path,rng} from './flight.mjs'

// The time to fall a given distance scales with the square root of the drop.
// Both the curtain and the windblown droplets follow that same clock.
export function waterfalls(scene,tex,time){
 const random=rng(4245),falls=[]
 const feed={value:tex}
 function fall(x,s,top,height,width,spread,lateral,count){
  const root=new T.Group()
  root.position.set(x,path(s)+top,-s)
  const duration=Math.sqrt(2*height/9.81)
  const extent={value:new T.Vector4(width,height,spread,lateral)}
  const uniforms={time,tex:feed,extent,duration:{value:duration}}
  const sheet=new T.Mesh(new T.PlaneGeometry(1,1,48,76),new T.ShaderMaterial({
   uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
   vertexShader:`
    varying vec2 tc;
    varying float depth;
    uniform vec4 extent;
    uniform float time,duration;
    void main(){
     float u=uv.x-.5,t=1.-uv.y;
     tc=vec2(uv.x,t);
     float phase=duration*t-time;
     float chop=.13*sin(phase*6.+u*37.)+.18*sin(phase*3.8+u*11.);
     float roll=sin(u*23.+t*3.)+.72*cos(u*53.-t*6.);
     vec3 p=vec3(extent.x*(u*(1.+t*.31)+.09*t*chop)+extent.w*(1.-exp(-4.*t)),
                 -extent.y*t*t+.15*roll,-extent.z*t*(1.+.044*roll)-.78*u*extent.w+chop*.89);
     vec4 eye=modelViewMatrix*vec4(p,1.);
     depth=-eye.z;
     gl_Position=projectionMatrix*eye;
    }`,
   fragmentShader:`
    uniform sampler2D tex;
    uniform float duration,time;
    varying vec2 tc;
    varying float depth;
    void main(){
     float t=tc.y,clock=t*duration-time;
     float fold=texture2D(tex,vec2(tc.x*2.1,t*1.8-.071*time)).g;
     float u=tc.x+.046*fold+.013*sin(tc.x*9.+4.*t);
     float run=texture2D(tex,vec2(1.28*u,.41*clock)).g;
     float froth=texture2D(tex,vec2(3.82*u+.065*run,.82*clock)).b;
     float streak=texture2D(tex,vec2(7.1*u,.19*clock)).g;
     float spray=texture2D(tex,vec2(2.4*u+.24*run,.94*clock)).r;
     float filaments=.31*run+.45*froth+.41*streak+.42*spray;
     float ribbon=.55+.23*sin(62.*u+4.*fold)+.22*cos(37.*u-6.*t+2.*streak);
     float edge=1.-smoothstep(.11,.49,abs(tc.x-.5)+.24*fold-.17*run+.072*ribbon);
     float fade=edge*smoothstep(.0,.093,t)*(1.-smoothstep(.59,.995,t));
     float strands=smoothstep(.15,.8,filaments*(.57+.43*ribbon)+.14*edge);
     vec3 cold=mix(vec3(.24,.49,.55),vec3(.83,.92,.99),smoothstep(.04,.49,filaments));
     float back=smoothstep(.08,.8,tc.x+.23*run);
     vec3 tint=mix(cold,vec3(1.,.87,.69),.42*back*strands)*(.37+.63*strands);
     // The continuous sheet breaks into spray in the last few metres.
     // Let the particles take over before the camera intersects the plane.
     fade*=smoothstep(.15,10.5,depth);
     gl_FragColor=vec4(tint,fade*(.10+.69*strands)*(1.-smoothstep(126.,282.,depth)));
    }`
  }))
  sheet.frustumCulled=false;sheet.renderOrder=2;root.add(sheet)
  const mist=new T.BufferGeometry(),seeds=new Float32Array(count*3)
  for(let i=0;i<seeds.length;i++)seeds[i]=random()
  mist.setAttribute('position',new T.BufferAttribute(seeds,3))
  const particles=new T.Points(mist,new T.ShaderMaterial({
   uniforms,depthWrite:false,transparent:true,
   vertexShader:`
    uniform vec4 extent;
    uniform float time,duration;
    varying float opacity,warm,cloud;
    void main(){
     float t=fract(position.y+time/duration),f=position.x-.5;
     float r=fract(23.19*position.z);
     float side=fract(25.29*position.x)-.5;
     cloud=step(.78,r);
     float wind=t*(1.+2.*t)*(.2+position.z);
     vec3 p=vec3(f*extent.x+extent.w*(1.-exp(-4.*t))+(wind*extent.x*.48)*side,
      -extent.y*t*t*(.71+.34*position.z),
      -extent.z*t*(.68+.57*position.z)-f*extent.w*.78);
     p.x+=wind*.63*sin(43.*position.y+time*1.29);
     vec4 eye=modelViewMatrix*vec4(p,1.);
     float z=-eye.z;
     float radius=mix(.021+.082*r,.48+2.32*wind,cloud);
     float size=760.*radius/max(1.,z);
     opacity=smoothstep(.01,.19,t)*(1.-smoothstep(.61,.97,t))*smoothstep(1.,7.,z)*(1.-smoothstep(98.,253.,z));
     opacity*=mix(.86*min(1.,size),.091,cloud);
     warm=clamp(position.x*.85+.2*sin(position.y*51.),0.,1.);
     gl_PointSize=clamp(size,1.,130.);
     gl_Position=projectionMatrix*eye;
    }`,
   fragmentShader:`
    varying float opacity,warm,cloud;
    void main(){
     float d=length(gl_PointCoord-.5);
     vec3 tint=mix(vec3(.62,.79,.93),vec3(1.,.89,.74),warm);
     gl_FragColor=vec4(tint,opacity*(1.-smoothstep(.03,.5,d)));
    }`
  }))
  particles.frustumCulled=false;particles.renderOrder=3;root.add(particles)
  scene.add(root);falls.push({s,root})
 }
 fall(-6.9,1675,18,104,7.9,4,-1.7,2650)
 fall(-14,2050,-1,169,25,36,0,3680)
 fall(-46,2175,38,221,27,22,32,9200)
 fall(-40,2171,32,201,12,18,27,3400)
 return f=>{
  for(const {s,root} of falls)root.visible=f.id!=='pass'&&Math.abs(f.s-s)<295
 }
}
