import * as T from 'three'
import {v,group,add,box,rod,disk,ring,batch,surface,metal,lit,silver,ivory,steel,dark,black,orange,gold} from './hardware.js'
import {clamp,smooth,mix,sites} from './game.js'
import {noiseGLSL} from './ocean.js'
const pi=Math.PI
const range=(f,a,b)=>smooth(clamp((f-a)/(b-a)))
const lamp=lit(0xc6ebff),warning=lit(0xff4408),go=lit(0x42efbc)
const wrap=metal(0xe1dfcf,.04,.76,{side:T.DoubleSide})
const rubber=metal(0x1f2b38,.22,.58,{side:T.DoubleSide})
function label(g,x,y,z,w,h,text,color='#e1edf3'){
 const map=surface(512,96,c=>{
  c.fillStyle='#121f29';c.fillRect(0,0,512,96)
  c.font='bold 62px Consolas,monospace';c.textAlign='center'
  c.fillStyle=color;c.fillText(text,256,69,476)
 })
 add(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z)
}
function bore(g,r,z,h,m=wrap){
 add(g,new T.CylinderGeometry(r,r,h,64,1,true),m,0,0,z).rotation.x=pi/2
}
function flange(g,r,out,z,m=wrap){
 add(g,new T.RingGeometry(r,out,64),m,0,0,z)
 for(const [rad,d,s] of [[r,.06,steel],[r+.08,.036,silver],[r+.14,.022,black],[out,.04,silver]])ring(g,s,0,0,z,rad,d)
 for(let j=0;j<32;j++){
  const a=j*pi/16
  disk(g,j%4?steel:gold,(r+.206)*Math.cos(a),(r+.206)*Math.sin(a),z,.023,.069,6)
 }
}
function hatch(g,z,sign){
 const hinge=group(g,-.91,0,z),door=group(hinge,.91,0,0)
 for(const [r,d,m] of [[.854,.12,steel],[.783,.16,ivory],[.655,.188,dark],[.617,.203,silver],[.54,.21,ivory],[.186,.27,black],[.158,.31,steel]])
  disk(door,m,0,0,0,r,d,64)
 for(let j=0;j<12;j++){
  const rib=group(door);rib.rotation.z=j*pi/6
  box(rib,steel,0,.719,0,.087,.213,.191,.014)
  disk(rib,dark,0,.694,.097,.021,.024,6)
  box(rib,silver,0,.35,0,.028,.36,.24)
 }
 for(const y of [-.43,.43]){
  rod(door,steel,[-.91,y-.135,0],[-.91,y+.135,0],.076)
  box(door,dark,-.786,y,0,.24,.16,.23,.02)
 }
 label(door,0,.535,.13,.66,.096,sign)
 label(door,0,-.502,.132,.47,.068,'UNLOCK  >','#ffaa38')
 batch(door)
 const wheel=group(door,0,0,.212)
 ring(wheel,orange,0,0,0,.323,.035)
 for(let j=0;j<6;j++){
  const spoke=group(wheel);spoke.rotation.z=j*pi/3
  box(spoke,steel,0,.163,0,.042,.32,.036)
  disk(spoke,black,0,.316,.026,.027,.04)
  disk(spoke,silver,0,.316,.049,.016,.009,6)
 }
 disk(wheel,steel,0,0,0,.106,.14)
 disk(wheel,gold,0,0,.08,.061,.038,6)
 batch(wheel)
 return (turn,open)=>{hinge.rotation.y=-1.83*open;wheel.rotation.z=-pi*1.55*turn}
}
function airlock(scene){
 const root=group(scene,0,6,34),hull=group(root)
 bore(hull,1.64,-2.1,4.2)
 bore(hull,1.48,-15.55,4.3,rubber)
 for(let j=0;j<6;j++)ring(hull,steel,0,0,-13.6-.67*j,1.442,.057)
 for(const z of [0,-4.2,-13.4]){
  flange(hull,.858,1.69,z);ring(hull,dark,0,0,z,.87,.052)
  for(const sign of [-1,1]){
   const x=sign*1.23
   for(const y of [-.47,.47])disk(hull,silver,x,y,z,.064,.26)
   rod(hull,orange,[x,-.47,z+.11],[x,.47,z+.11],.037)
   box(hull,dark,0,sign*1.186,z,.89,.208,.095,.018)
   box(hull,lamp,0,sign*1.186,z,.74,.088,.116)
  }
 }
 for(let j=0;j<12;j++){
  const g=group(hull);g.rotation.z=j*pi/6
  box(g,rubber,0,1.51,-2.1,.79,.135,4)
  for(let k=0;k<5;k++)box(g,j%3?ivory:steel,0,1.42,-.51-k*.795,.702,.082,.731,.037)
  rod(g,j%3?silver:orange,[.313,1.286,-.22],[.313,1.286,-3.98],.024)
  if(j%3===0)box(g,lamp,0,1.34,-2.1,.153,.049,3.3)
 }
 // Eight equipment bays around a continuous, open passage.
 bore(hull,1.64,-8.8,9.2)
 for(let j=0;j<8;j++){
  const wall=group(hull);wall.rotation.z=j*pi/4
  box(wall,dark,0,1.47,-8.8,1.22,.13,9.17)
  for(let k=0;k<6;k++){
   const z=-5.005-1.516*k
   if(j%2){
    box(wall,ivory,0,1.366,z,1.09,.129,1.48,.034)
    box(wall,dark,0,1.271,z,.23,.09,1.33)
    box(wall,lamp,0,1.22,z,.156,.023,1.23)
    for(const x of [-.39,.39])rod(wall,silver,[x,1.19,z-.75],[x,1.19,z+.75],.045)
   }else{
    for(const sign of [-1,1]){
     const x=sign*.26
     box(wall,ivory,x,1.32,z,.503,.16,1.44,.028)
     box(wall,(j+k)%3?steel:dark,x,1.23,z-.24,.409,.05,.746)
     for(let n=0;n<6;n++)box(wall,black,x,1.201,z-.52+n*.044,.318,.016,.019)
     box(wall,go,x-.145,1.197,z+.042,.052,.024,.034)
     box(wall,warning,x-.055,1.197,z+.042,.052,.024,.034)
     rod(wall,dark,[x-.124,1.17,z+.5],[x+.124,1.17,z+.5],.023)
     for(const dx of [-.124,.124])rod(wall,silver,[x+dx,1.17,z+.5],[x+dx,1.26,z+.5],.019)
    }
    rod(wall,orange,[.538,1.1,z-.69],[.538,1.1,z+.69],.029)
    box(wall,steel,.538,1.2,z+.655,.066,.25,.064)
   }
  }
 }
 const control=group(hull,1.057,-.16,-.108);control.rotation.y=pi
 box(control,dark,0,0,0,.342,.382,.096,.018)
 disk(control,silver,0,0,.077,.108,.048)
 disk(control,warning,0,0,.108,.078,.051)
 label(control,0,-.139,.06,.253,.042,'CLOSE')
 batch(hull)
 const indicator=group(root,0,1.157,-.07)
 const bars=Array.from({length:14},(_,i)=>box(indicator,warning,(i-6.5)*.055,0,0,.043,.055,.021))
 const outer=hatch(root,0,'QUEST   /   EVA'),inner=hatch(root,-4.2,'ISS   /   NODE 1'),dock=hatch(root,-13.4,'APOGEO   /   01')
 const keys=['return','hatch','enter','seal','pressure','station','board','cross']
 return {root,pose(cam,q){
  const n=keys.indexOf(q.segment),f=q.progress,u=q.u
  const open=n===2?range(f,0,.25):n===3?1:n===4?1-range(f,0,.22):0
  outer(n===1?u:n>=2&&n<=4?1-range(n===4?f:0,.22,.38):0,open)
  inner(1,n===5?range(f,0,.19):+(n>5))
  dock(n===6?u:+(n>6),n===7?range(f,0,.33):0)
  const pressure=n===4?range(f,.23,.72):+(n>4)
  bars.forEach((bar,i)=>bar.material=i+1<=14*pressure?go:warning)
  if(!n)return
  let z=2.48,yaw=0
  if(n===2){z=mix(z,-2.41,range(f,.18,.81));yaw=pi*range(f,.62,1)}
  if(n===3||n===4){z=-2.41;yaw=pi*(n===4?1-range(f,.71,1):1)}
  if(n>=5)z=n===5?mix(-2.41,-11,range(f,.15,1)):n===6?-11:-11-5*range(f,.26,1)
  cam.position.set(0,n===7?-.1*range(f,.29,1):0,z).add(root.position)
  cam.rotation.set(0,yaw,0,'YXZ')
  if(n===3)return v(1.057,-.16,-.216).add(root.position)
  if(n===1||n===6)return v(0,0,n===1?.32:-13.08).add(root.position)
 }}
}
export const starts=[[-34,21,88],[-30,11,34],[0,10,42],[30,14,34]]
export function transit(cam,q,side){
 const home=q.segment==='return',i=home?3:q.index-1,s=sites[i],u=q.u
 const from=v(.102*side,.135,1.36).applyAxisAngle(v(0,1,0),s.yaw).add(v(...s.pos))
 const to=home?v(0,6,36.48):v(...starts[q.index])
 const a=v(...s.pos);a.y+=.126
 const b=home?v(0,6,34):v(...sites[q.index].pos).lerp(v(0,2,5),[.68,.23,.22,.26][q.index])
 const arc=Math.sin(pi*u)
 cam.position.copy(from).lerp(to,u).add(v(0,12*arc,(home?21:11)*arc))
 cam.lookAt(a.lerp(b,u));cam.rotateZ((home?0:-.176*u)-.09*arc)
}
export function stationReturn(scene){
 const air=airlock(scene)
 return {root:air.root,pose(cam,q,side){
  const point=air.pose(cam,q)
  if(q.segment==='return')transit(cam,q,side)
  return point
 }}
}

function atmosphere(){
 return new T.ShaderMaterial({
  uniforms:{time:{value:0},descent:{value:0}},
  vertexShader:`varying vec2 st;
   void main(){st=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:noiseGLSL+`
   uniform float time,descent;
   varying vec2 st;
   void main(){
    float d=descent;
    vec2 p=st*2.6;
    p.y+=.075*p.x+.08*p.x*p.x*(1.-d);
    float h=p.y+.12;
    float low=smoothstep(.45,.94,d);
    vec3 air=mix(vec3(.002,.007,.026),vec3(.055,.31,.67),low);
    air+=vec3(.42,.26,.13)*pow(max(0.,1.-max(h,0.)),4.)*low;
    vec2 path=vec2(p.x,-1.)/max(.07,abs(h));
    float c=fbm(.85*path+vec2(0.,time*.34));
    vec3 ground=mix(vec3(.018,.114,.245),vec3(1.1,1.,.92),smoothstep(.39,.74,c)*(1.-.8*low));
    vec3 col=mix(ground,air,smoothstep(-.018,.018,h));
    col+=vec3(.36,.68,1.)*exp(-abs(h)*(28.-15.*low));
    // Shear the incandescent flow past the side window.
    vec2 wind=mat2(.906,-.423,.423,.906)*p;
    float r=length(p);
    vec2 stream=vec2(wind.x*3.1+.78*wind.y*wind.y,wind.y*1.53-time*1.77);
    stream.x+=.63*fbm(stream*1.45+time*.51)+.197*sin(3.*wind.y+time);
    float burn=smoothstep(.10,.36,d)*(1.-smoothstep(.57,.8,d));
    float eddy=fbm(stream+fbm(stream*1.77+time*.42)*1.48);
    float trails=pow(noise2(stream*vec2(9.,1.)+eddy),5.);
    float flame=burn*max(0.,r*.72+eddy*1.85+trails*.56-.68-.21*p.y);
    col*=1.-.87*burn;
    col+=vec3(2.85,.224,.012)*flame+vec3(2.8,1.68,.45)*pow(flame,4.);
    float cloud=smoothstep(.68,.8,d)*(1.-smoothstep(.81,.96,d));
    col=mix(col,vec3(1.2,1.18,1.14),cloud*smoothstep(.18,.64,fbm(p*3.+time*.72)));
    gl_FragColor=vec4(col,1.);
   }`
 })
}
// The same porthole, switch guards and emergency handle survive splashdown.
export function cockpit(scene,afloat=false){
 const root=group(scene),frame=group(root)
 const hinge=group(root,-.62,.078,0),door=group(hinge,.62,0,0)
 frame.position.y=.078
 flange(frame,.627,2.78,0,rubber)
 flange(door,.51,.625,0,wrap)
 flange(frame,.691,1.02,-.041,rubber)
 ring(door,silver,0,0,.017,.494,.016)
 ring(door,black,0,0,.014,.475,.012)
 for(let j=0;j<20;j++){
  const g=group(frame);g.rotation.z=j*pi/10
  if(j%5===0)box(g,steel,0,1.419,.022,.18,1.51,.147)
  box(g,dark,0,.799,.041,.211,.254,.083,.016)
  for(let n=0;n<5;n++)box(g,black,0,.728+n*.034,.086,.148,.017,.016)
  box(g,j%5===0?lamp:silver,0,.955,.078,.136,.032,.031)
 }
 for(const sign of [-1,1]){
  const bank=group(frame,.992*sign,-.063,.18)
  bank.rotation.y=-sign*.46
  box(bank,black,0,0,0,.384,1.22,.17,.044)
  for(let j=0;j<4;j++){
   const y=-.43+j*.298
   box(bank,steel,0,y,.085,.341,.254,.014)
   for(let i=-1;i<=1;i++){
    box(bank,i===0&&j===1?warning:go,.09*i,y+.076,.098,.046,.015,.024)
    disk(bank,black,.09*i,y-.033,.116,.036,.05,18)
    rod(bank,silver,[.09*i,y-.033,.127],[.09*i,y-.01,.179],.011)
   }
  }
  rod(frame,gold,[sign*.71,-.33,.086],[sign*.71,.318,.086],.019)
  for(const y of [-.33,.318])disk(frame,steel,sign*.71,y,.055,.036,.116)
 }
 box(door,black,0,-.617,.096,1.145,.288,.136,.04)
 box(door,steel,0,-.617,.162,1.091,.239,.032,.018)
 const controls=[]
 for(const [i,name] of (afloat?['PRES','SALIDA','BALSA']:['SEP','RETRO','CHUTE']).entries()){
  const x=(i-1)*.299,y=-.618
  label(door,x,y-.071,.184,.22,.041,name)
  disk(door,dark,x,y+.023,.19,.069,.025)
  const button=disk(hinge,warning,x+.62,y+.023,.222,.048,.049)
  controls.push(button)
  for(const s of [-1,1])box(door,orange,x+s*.084,y+.022,.22,.015,.122,.076)
 }
 batch(door);batch(frame)
 const plasma=afloat?null:atmosphere()
 const shield=afloat?null:add(root,new T.PlaneGeometry(2.2,2.2),plasma,0,0,-.11)
 const heat=new T.PointLight(0xff3706,0,3.9)
 heat.position.set(.15,.1,.56);root.add(heat)
 if(shield)shield.castShadow=false
 return {root,pose(cam,q,t,calm){
  const k=q.segment,f=q.progress
  const entry=k==='entry',depart=k==='depart',exit=k==='out'
  const active=k==='undock'?0:k==='burn'?1:k==='chute'?2:k==='escape'?1:-1
  const open=exit?range(f,0,.235):0
  hinge.rotation.y=1.82*open
  const away=k==='undock'?0:depart?q.u:1
  const burn=entry?range(f,.1,.36)*(1-range(f,.57,.8)):0
  const wobble=calm?0:burn*.012
  if(shield){
   shield.visible=entry||k==='chute'
   plasma.uniforms.time.value=t;plasma.uniforms.descent.value=entry?f:1
   heat.intensity=burn*(2.3+.46*Math.sin(19*t))
   root.position.set(0,6+away*22,66+away*139)
   root.rotation.set(-.07-.045*away,.018+.068*away,-.08+.192*away,'YXZ')
   if(k==='cross'){root.position.set(0,6,16.35);root.rotation.set(0,0,0)}
  }
  for(const [i,b] of controls.entries()){
   b.position.z=.222-(active===i?.032*q.u:0)
   b.material=active===i?warning:i<active?go:dark
  }
  root.updateMatrixWorld(true)
  cam.position.set(wobble*Math.sin(43*t),-.1+wobble*Math.sin(57*t),1.65-(exit?range(f,.195,.62)*3.14:0))
  root.localToWorld(cam.position)
  cam.quaternion.copy(root.quaternion)
  if(entry)cam.rotateZ(wobble*1.52*Math.cos(38*t))
  if(active>=0)return controls[active].getWorldPosition(v())
 }}
}
