import * as T from 'three'
import {rider} from './rider.js'
import {makeLandscape} from './trail.js'
import {surfaces} from './shading.js'
import {powder} from './powder.js'
import {clamp,mix,slideAmount} from './mountain.js'
export function createView(canvas,assets){
 const r=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true})
 r.shadowMap.type=T.PCFSoftShadowMap
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(61,16/9,.035,355)
 const sun=new T.DirectionalLight(0xffe1bc,2.6),ambient=new T.HemisphereLight(0xd8edff,0xc2d5ff,1.6)
 const rim=new T.DirectionalLight(0xffdfbc,1.5)
 rim.position.set(-4,3,-5)
 scene.add(sun,sun.target,ambient,rim,camera)
 sun.castShadow=true;sun.shadow.mapSize.set(1536,1536)
 Object.assign(sun.shadow.camera,{near:.5,far:94,left:-21,right:21,top:21,bottom:-21})
 sun.shadow.normalBias=.018;sun.shadow.bias=-.00027;sun.shadow.camera.updateProjectionMatrix()
 const fog=new T.FogExp2(0xc1d4e6,.011);scene.fog=fog
 const tex={},loader=new T.TextureLoader()
 const loaded=Promise.all(['alba','noche','material','lenga','tela','meta','pliegues','rama'].map(n=>new Promise((resolve,reject)=>{
  tex[n]=loader.load(assets[n],resolve,undefined,reject)
  tex[n].colorSpace=T.SRGBColorSpace
 })))
 const env=tex.alba.clone();env.mapping=T.EquirectangularReflectionMapping
 tex.tela.colorSpace=T.NoColorSpace
 tex.pliegues.colorSpace=T.NoColorSpace;tex.pliegues.anisotropy=4
 const a=rider(scene,env,tex.tela,tex.pliegues),m=surfaces(scene,tex),trail=makeLandscape(scene,m,tex),fx=powder(scene)
 // Upload distant scenery while the equipment screen loads, before the first descent.
 // Otherwise entering the forest or the last 200 m can trigger a large texture transfer.
 const ready=loaded.then(()=>{
  env.image=tex.alba.image;env.needsUpdate=true
  for(const map of [tex.lenga,tex.rama,tex.meta,trail.finishMap])r.initTexture(map)
 })
 // A condor crossing the sun casts a moving silhouette near the cave exit.
 const bird=new T.Group(),wings=[]
 scene.add(bird)
 const feathers=new T.MeshStandardMaterial({color:0x191a21,side:T.DoubleSide})
 for(const k of [-1,1]){
  const shape=new T.Shape()
  shape.moveTo(0,-.19);shape.lineTo(.61,-.25);shape.lineTo(1.22,-.19)
  for(let i=0;i<7;i++){
   shape.lineTo(1.59-Math.pow(i-2,2)*.018,-.18+.09*i)
   shape.lineTo(1.26-.03*i,-.132+.09*i)
  }
  shape.lineTo(.67,.218);shape.lineTo(0,.124);shape.closePath()
  const wing=new T.Mesh(new T.ShapeGeometry(shape).rotateX(Math.PI/2),feathers)
  wing.scale.x=k;wings.push(wing);wing.castShadow=true;bird.add(wing)
 }
 const trunk=new T.Mesh(new T.SphereGeometry(1,12,9),feathers)
 trunk.scale.set(.118,.118,.49);trunk.castShadow=true;bird.add(trunk)
 const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:'varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 p;void main(){gl_FragColor=vec4(.002,.004,.009,.86*exp(-dot(p,p)*17.));}'
 }))
 shadow.rotation.x=-Math.PI/2;shadow.scale.set(1.41,.91,1);shadow.position.set(-.09,.028,0)
 a.root.add(shadow)
 const kit=new T.Group();camera.add(kit)
 const nose=a.deck.clone();kit.add(nose)
 const mitts=a.arms.map(({hand,fore})=>{
  const g=new T.Group(),glove=hand.clone(),sleeve=fore.clone()
  sleeve.scale.y=.54
  glove.position.y=.546;glove.scale.setScalar(1.17)
  glove.rotation.x=.13
  g.add(glove,sleeve);kit.add(g);return g
 })
 const dark=new T.Color(0x26385c),light=new T.Color(0xcfd9ed)
 let last=null,ratio=1
 function resize(o){
  const w=innerWidth,h=innerHeight
  ratio=Math.min(devicePixelRatio,Math.sqrt(({eco:870000,alta:2180000,ultra:5760000})[o.quality]/(w*h)))
  r.setPixelRatio(ratio);r.setSize(w,h,false);camera.aspect=w/h
  r.shadowMap.enabled=o.quality!=='eco'
 }
 function lens(f){camera.fov=f;camera.updateProjectionMatrix()}
 function shop(o,t,turn){
  if(last!=='shop'){trail.clear();a.dress(o);last='shop'}
  m.sky.visible=fx.snow.visible=fx.trail.visible=kit.visible=bird.visible=false
  shadow.visible=true
  a.root.visible=true;a.root.position.set(0,0,0);a.root.rotation.set(0,turn,0)
  a.deck.position.set(-.57,.83,.15);a.deck.rotation.set(Math.PI/2,0,.05)
  a.dress(o);a.pose({t,tuck:0,lean:0,brake:0,grip:0,ang:0,land:0},1,true)
  camera.position.set(0,1.05,3.66);camera.lookAt(0,.88,0);lens(camera.aspect<1?48:34)
  camera.setViewOffset(innerWidth,innerHeight,-innerWidth*(camera.aspect<1?.204:.185),0,innerWidth,innerHeight)
  sun.position.set(4,4,2);sun.target.position.set(0,0,0);sun.intensity=2.05;rim.intensity=2.5
  ambient.intensity=1.82;ambient.color.set(0xf6fcff)
  fog.density=0;r.render(scene,camera)
 }
 const iceLight=new T.Color(0x68c3ff),iceFog=new T.Color(0x4192bc)
 let programShadows
 function draw(c,s,o,mode,history,at,orbit=0){
  const low=o.quality==='eco',u=m.data
  if(last!==c){
   camera.clearViewOffset();a.dress(o);a.deck.position.set(0,0,0);a.deck.rotation.set(0,0,0)
   last=c
  }
  const {d,x,t,air,lean}=s,side=o.stance==='regular'?1:-1,w=c.climate(d)
  const pos=c.center(d)+x,z=-d,y=c.y(d,x)+(s.rail?.42:0)
  const slope=Math.atan((c.y(d+.4,x)-c.y(d-.4,x))/.8)
  const turn=Math.atan(c.tangent(d))
  const eyes=mode===1,top=mode===2
  a.root.visible=!eyes;m.sky.visible=fx.snow.visible=fx.trail.visible=true
  a.root.position.set(pos,y+air,z)
  a.root.rotation.set(air?clamp(-s.rise*.071,-.65,.39):slope,-turn-s.ang+s.spin,air?-s.lean*.22:Math.atan(c.y(d,x+.5)-c.y(d,x-.5)),'YXZ')
  a.pose({...s,slide:slideAmount(c,s),finish:c.length-2},side)
  trail.update(c,s,low)
  if(programShadows!==r.shadowMap.enabled){
   programShadows=r.shadowMap.enabled
   r.compileAsync(trail.programs,camera,scene)
   r.compileAsync(trail.spectators,camera,scene)
  }
  shadow.visible=false
  const glide=w.z===3?d-c.limits[3]-134:d-66
  bird.visible=(w.z===0&&!c.school||w.z===3)&&Math.abs(glide)<55
  if(bird.visible){
   bird.position.set(pos+8+glide*.76,y+7+.025*glide,z-6+.195*glide)
   bird.rotation.set(.06,-.75,.25*Math.cos(t*.91))
   wings[0].rotation.z=-(wings[1].rotation.z=.14+.066*Math.sin(t*2.17))
  }
  const shake=o.stable?0:(s.bump*.05+s.land*.023+s.v*.00024)*Math.sin(t*32)
  let heading=turn*.69+s.ang*.29,roll=0
  kit.visible=eyes
  if(eyes){
   lens((camera.aspect<1?93:76)+Math.min(5,s.v*.23))
   const crouch=clamp(s.tuck+.4*Math.abs(lean)+.35*s.land)
   camera.position.set(pos+lean*.36,y+air+1.56-.57*crouch+shake,z-.14)
   roll=o.stable?0:-lean*.117
   camera.rotation.set(-.265+.28*slope-.016*s.rise,-heading,roll,'YXZ')
   nose.position.set(.037*side-lean*.15,-.657+.085*crouch-.023*s.land,-.242)
   nose.rotation.set(-.14+.156*clamp(air)+.127*s.grip,s.ang*.245-side*.036-.32*s.brake*side,-lean*.39+.26*s.grip*side)
   for(let i=0;i<2;i++){
    const k=i*2-1,g=mitts[i]
    const f=clamp(.23+lean*k*.84+(k===side?s.grip*.62:.15)+.26*s.tuck+.09*s.land)
    const factor=Math.min(1,camera.aspect)
    const wave=o.stable?0:.022*Math.sin(t*4.65+k)+.015*s.land
    g.position.set(k*(1.16-.24*f)*factor,-.55-.086*(1-f)+wave,-.354-.115*f)
    g.rotation.set(-1.61+.125*f,k*(.52-.12*f)*factor,k*.29,'YXZ')
    g.rotateY(k*(-.46+.13*f))
   }
  }else if(top){
   camera.position.set(pos,y+27,z+5);camera.lookAt(pos,y,z+4.86)
   lens(48)
  }else if(mode===3){
   const az=orbit+1.1
   camera.position.set(pos+Math.sin(az)*3.14,y+air+1.19,z+Math.cos(az)*3.14)
   camera.lookAt(pos,y+air+.77,z);lens(51)
  }else{
   lens((camera.aspect<1?68:53)+s.v*.18)
   const swing=o.stable?0:side*clamp(s.airTime*1.8)*s.grip*clamp(s.air*.49)
   const focus=Math.abs(swing)
   const back=(camera.aspect<1?4.65:3.27)+s.v*.014+air*.16-(1.19+air*.15)*focus
   const cx=pos-back*Math.sin(heading-.97*swing)+.47*side
   const cz=z+back*Math.cos(heading-.97*swing)
   const cy=Math.max(y+air*.82+2.37+shake-2.38*focus,c.y(-cz,cx-c.center(-cz))+1.28)
   camera.position.set(cx,cy,cz)
   const alt=clamp((slope+.19)*.13,-.074,.115)
   camera.rotation.set(-.35+alt+.245*Math.abs(swing),-heading+.043*side+.98*swing,o.stable?0:-.044*lean,'YXZ')
   if(focus){
    const rest=camera.quaternion.clone()
    camera.lookAt(pos,y+air+.48,z)
    camera.quaternion.slerp(rest,1-focus)
   }
  }
  const blend=w.ice+.54*w.storm
  sun.position.set(pos+21,y+21,z-24);sun.target.position.set(pos,y,z)
  sun.intensity=(2.47-1.56*blend)*(1-w.night*.85);rim.intensity=1.55-w.night
  ambient.intensity=1.68-.54*w.night-.31*blend
  ambient.color.set(0xddeaff).lerp(iceLight,w.ice)
  fog.density=(low?.014:.008)+w.storm*.027+.015*w.forest+.012*w.ice
  fog.color.copy(light).lerp(dark,w.night).lerp(iceFog,w.ice*.62)
  u.clock.value=t;u.climate.value.set(w.night,w.storm,w.ice,w.forest)
  u.focus.value.set(pos,d,c.school?1:w.park,1-clamp(air))
  u.view.value.set(Math.min(2.03,camera.aspect),heading*.215+(mode===3?-.17*Math.sin(orbit):0),roll,-.132+.073*w.night)
  fx.update(c,s,history,at,w,innerHeight*ratio,low)
  r.render(scene,camera)
 }
 return {r,resize,shop,draw,ready}
}
