import * as T from 'three'

// Ruido de valor en espacio del objeto. El relieve sigue a la esfera al rotar.
const fields=`
float h3(vec3 p){
 p=fract(p*vec3(.1031,.103,.0973));p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float field(vec3 p){
 vec3 a=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 vec2 b=vec2(0.,1.);
 return mix(mix(mix(h3(a),h3(a+b.yxx),f.x),mix(h3(a+b.xyx),h3(a+b.yyx),f.x),f.y),
            mix(mix(h3(a+b.xxy),h3(a+b.yxy),f.x),mix(h3(a+b.xyy),h3(a+1.),f.x),f.y),f.z);
}
float turbulence(vec3 p){
 float v=0.,w=.5;
 for(int i=0;i<6;i++){
   v+=w*field(p);
   p=2.16*vec3(.8*p.x+.6*p.y,p.z,.8*p.y-.6*p.x)+12.37;
   w*=.53;
 }
 return v;
}
`
const lunar=`
 // Basaltos, laderas de polvo y pequeñas cuencas con labio claro.
 vec3 n=normalize(unit);
 float litho=turbulence(n*5.7+13.)+.24*turbulence(n*41.+1.);
 float rim=0.;
 for(int i=0;i<3;i++){
   vec3 q=n*(i==0?6.:i==1?14.:29.);
   vec3 r=floor(q);
   float rad=.08+.31*h3(r);
   float k=distance(fract(q),vec3(.5))/rad;
   rim+=.115*exp(-42.*(k-1.)*(k-1.))-.073*(1.-smoothstep(.77,1.,k));
 }
 float mare=smoothstep(.41,.76,litho+.41*rim);
 float sunlight=.41+.67*max(0.,dot(n,normalize(vec3(-.8,.28,.7))));
 vec3 color=mix(vec3(.057,.147,.3),vec3(.35,.578,.91),mare)*sunlight;
 color+=vec3(.26,.42,.73)*(.55+rim+.26*litho)*pow(1.-max(0.,n.z),2.);
 color+=vec3(.033,.087,.18);
 float alpha=1.;
`
const dome=`

 vec2 q=vec2(800.,450.)+projected*vec2(800.,-450.);
 vec2 v=q-vec2(1015.,165.);
 float r=length(v);
 float dist=length(v/vec2(646.,830.));
 float vapor=field(vec3(q*vec2(.006,.008),clock*.03));
 vec3 color=mix(vec3(.0017,.0052,.009),vec3(.012,.043,.113),exp(-dist*dist)*(.61+vapor));
 color+=vec3(.048,.139,.326)*exp(-.02*abs(r-185.));
 color+=vec3(.016,.034,.075)*exp(-.006*abs(r-185.));
 color+=vec3(.016,.043,.084)*smoothstep(300.,892.,q.y)*(.23+vapor);
 // Estratos de precipitación a distinta distancia tras las grúas.
 for(int i=0;i<3;i++){
   float layer=float(i);
   float lane=(q.x+q.y*(.194+.018*layer)+sin(q.y*.009+clock)*.167)*(.25+.12*layer);
   float id=floor(lane);
   float seed=h3(vec3(id,2.,layer));
   float offset=q.y-clock*(376.+127.*layer+101.*seed);
   float flight=fract(offset/(138.+104.*seed)+seed*925.);
   float streak=smoothstep(.49+.27*seed,1.,flight)*smoothstep(.49,.98,seed);
   float width=1.-smoothstep(.0,.49,abs(fract(lane)-.5));
   color+=vec3(.011,.035,.075)*width*streak*(1.-smoothstep(.89,1.,flight))*(.28+exp(-dist*dist));
 }
 color*=.61+.39*smoothstep(477.,827.,q.x);
 float alpha=1.;
`
const cloud=`
 vec3 n=normalize(unit);
 vec3 uv=vec3(unit.xy*vec2(3.7,1.72),.073*clock+phase);
 float w=turbulence(uv+vec3(.08*clock,0.,0.));
 float detail=field(uv*17.);
 float density=w-.34*dot(n.xy,n.xy)+.055*detail;
 float alpha=.91*smoothstep(.17,.581,density)*smoothstep(.04,.48,n.z);
 vec3 color=mix(vec3(.039,.092,.17),vec3(.004,.015,.042),smoothstep(.33,.68,w));
 color+=vec3(.076,.154,.294)*pow(max(n.y,0.),2.)*w;
`
export function coverSky(scene,camera){
 const scale=(camera.top-camera.bottom)/(900*camera.zoom),clock={value:0}
 const forward=camera.getWorldDirection(new T.Vector3())
 const pieces=[]
 function globe(name,source,x,y,z,rx,ry,rz,phase=0){
   const geo=new T.SphereGeometry(1,source===dome?40:84,source===dome?24:52)
   const mat=new T.ShaderMaterial({
     toneMapped:false,uniforms:{clock,phase:{value:phase}},
     side:source===dome?T.BackSide:T.FrontSide,
     transparent:source===cloud,depthWrite:source!==cloud,
     vertexShader:`
       varying vec3 unit;varying vec2 projected;
       void main(){
         unit=position;
         gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
         projected=gl_Position.xy;
       }`,
     fragmentShader:`
       varying vec3 unit;varying vec2 projected;
       uniform float clock,phase;
       ${fields}
       void main(){
         ${source}
         gl_FragColor=vec4(color,alpha);
         #include <colorspace_fragment>
       }`
   })
   const obj=new T.Mesh(geo,mat)
   obj.name=name;obj.quaternion.copy(camera.quaternion)
   obj.scale.set(rx*scale,ry*scale,rz*scale)
   const origin=new T.Vector3(x/800-1,1-y/450,0).unproject(camera)
   obj.position.copy(origin.addScaledVector(forward,(z-origin.z)/forward.z))
   scene.add(obj);pieces.push(obj)
   return obj
 }
 globe('Temporal · cielo',dome,800,450,0,4160,4160,4160)
 const moon=globe('Luna',lunar,1015,165,-1.86,186,186,186)
 const banks=[[798,245,169,56],[705,135,186,43],[633,582,165,85],[1200,440,290,92]]
   .map(([x,y,w,h],i)=>globe('Nubes · contraluz '+i,cloud,x,y,-1.68+i*.018,w,h,23,17.8*i))
 const moving=[moon,...banks].map(m=>[m,m.position.clone()])
 return {
   update(t,x,y){
     clock.value=t
     for(const [i,[m,base]] of moving.entries()){
       m.position.copy(base)
       m.translateX((i?7*Math.sin(.17*t+i)-x:.65*x)*scale)
       m.translateY((i?1.9*Math.sin(.38*t+i)+y:-.35*y)*scale)
     }
   },
   dispose(){
     for(const obj of pieces){obj.removeFromParent();obj.geometry.dispose();obj.material.dispose()}
   }
 }
}
