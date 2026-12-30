import * as T from 'three'
export function fittingRoom(scene,engine,pilot){
 const room=new T.Scene(),cam=new T.PerspectiveCamera(38,1,.08,18)
 room.background=new T.Color(0x101f30)
 const key=new T.DirectionalLight(0xffe2b7,3.35)
 key.position.set(-3,6,-4)
 const rim=new T.DirectionalLight(0xbadfff,3.15)
 rim.position.set(3,5,4)
 const fill=new T.HemisphereLight(0xdae9ff,0x9fc8fa,2.06)
 room.add(key,rim,fill)
 const rig=scene.getObjectByName('RS-Piloto')
 return (pose,angle,tilt,layout='panel',time=0)=>{
  const {width,height}=engine.domElement,wide=width/height>=1.08
  const portrait=layout==='panel'&&!wide
  const factor=layout==='panel'?(wide?.595:.96):1
  const heightFraction=portrait?.44:1
  const aspect=width*factor/(height*heightFraction)
  const range=3.73*Math.max(1,1/aspect)
  const x=Math.cos(tilt)*Math.sin(angle),z=-Math.cos(tilt)*Math.cos(angle)
  cam.position.set(x,Math.sin(tilt),z).multiplyScalar(range)
  cam.lookAt(0,0,.045)
  cam.setViewOffset(width*factor,height*heightFraction,layout==='panel'&&wide?-width*(1-factor):0,0,width,height)
  pilot({x:0,y:0,s:0,t:3+time,speed:56,pass:1,roll:[0,.74,.08,-.28][pose],yaw:0,pitch:-.065,tuck:[0,.06,.95,.21][pose]},'display')
  room.add(rig)
  const draw=engine.autoClear
  try{engine.autoClear=true;engine.render(room,cam)}
  finally{scene.add(rig);engine.autoClear=draw}
  return cam
 }
}
export function rimMask(engine,flat){
 const scene=new T.Scene()
 const frame=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  transparent:true,depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 coord;
   void main(){coord=position.xy;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 coord;
   void main(){
    vec2 q=abs(coord);
    float edge=q.y+.163*pow(q.x,3.7)+.042*step(.0,coord.y);
    float mask=smoothstep(1.012,1.026,edge);
    float bevel=smoothstep(1.015,1.029,edge)*(1.-smoothstep(1.029,1.046,edge));
    float v=.12*smoothstep(.923,1.018,edge);
    gl_FragColor=vec4(vec3(.013,.027,.045)+vec3(.064,.095,.131)*bevel,mask+v);
   }`
 }))
 scene.add(frame)
 return ()=>{
  const clear=engine.autoClear
  engine.autoClear=false;engine.render(scene,flat);engine.autoClear=clear
 }
}
