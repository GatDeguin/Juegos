// Polvo suspendido visible solo dentro de la luz de los ventanales. El
// trazado de los rayos respeta el eje del sol que produce las sombras.
export function ambiente(T,scene,light){
 const wind={value:0},sun=light.sun.position.clone().normalize()
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 let state=892
 const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
 const points=[],phase=[]
 const g=new T.BufferGeometry()
 for(let bay of [-13.5,-8.1,-2.7,2.7]){
  const geom=new T.BufferGeometry(),coords=[]
  for(const t of [0,1])for(const y of [2,6.2]){
   const span=8.9*t/sun.x
   coords.push(8.88-sun.x*span,y-sun.y*span,bay-sun.z*span)
  }
  geom.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  geom.setAttribute('uv',new T.Float32BufferAttribute([0,0,0,1,1,0,1,1],2))
  geom.setIndex([0,2,1,2,3,1])
  const mat=new T.ShaderMaterial({
   transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`varying vec2 coord; void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 coord;void main(){
    float dist=coord.x;
    float shadow=abs(fract(coord.y*4.)-.5);
    float windowMask=smoothstep(.0,.095+dist*.07,min(coord.y,1.-coord.y));
    float crossbar=1.-.48*smoothstep(.385-.21*dist,.48,shadow);
    float beam=(1.-smoothstep(.03,1.,dist))*crossbar*windowMask;
    gl_FragColor=vec4(1.,.818,.562,beam*.076);
   }`
  })
  const shaft=new T.Mesh(geom,mat);shaft.name='Luz alta';shaft.renderOrder=5
  scene.add(shaft)
  for(let j=0;j<245;j++){
   const h=2+rand()*4.2,span=rand()*h/sun.y
   points.push(8.86-sun.x*span,h-sun.y*span,bay+(rand()-.5)*2.5-sun.z*span)
   phase.push(rand()*6.28,rand())
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('phase',new T.Float32BufferAttribute(phase,2))
 const motes=new T.Points(g,new T.ShaderMaterial({
  uniforms:{time:wind},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`attribute vec2 phase;uniform float time;varying float energy;
    void main(){
     float t=phase.x+time*(.19+.26*phase.y);
     vec3 p=position+vec3(.095*sin(t),.143*cos(t),.075*sin(t*.73));
     vec4 eye=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*eye;
     energy=(.23+.65*phase.y)*(.32+.68*pow(.5+.5*cos(2.7*t),4.))*smoothstep(.01,.44,p.y);
     gl_PointSize=clamp((11.+16.*phase.y)/max(1.,-eye.z),.92,4.);
    }`,
  fragmentShader:`varying float energy;void main(){
    float mask=1.-smoothstep(.03,.5,length(gl_PointCoord-.5));
    gl_FragColor=vec4(1.,.83,.51,energy*mask*.43);
  }`
 }))
 motes.name='Polvo en suspensión';motes.renderOrder=6;scene.add(motes)
 return dt=>{if(!reduced)wind.value+=Math.min(.05,dt)}
}
