import * as T from 'three'
import {harbor} from './puerto/harbor.js'
import {halo} from './atmosphere.js'
import {ringWorld} from './vision/ring.mjs'

// Local coordinates are shared with the physical bag. The room stays loaded
// across drills, with one draw per material/primitive for the repeated kit.
const tau=Math.PI*2
const steel=0x22303c, rubber=0x151a24, brass=0xba7937, chrome=0xa4a9a5, wood=0xb56731
const unitY=new T.Vector3(0,1,0)
function surface(width,height,draw){
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  const c=canvas.getContext('2d',{willReadFrequently:true})
  let seed=73
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  draw(c,rand)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}

function weather(c,rand,strength){
  const w=c.canvas.width,h=c.canvas.height
  const data=c.getImageData(0,0,w,h),pixels=data.data
  for(let i=0;i<pixels.length;i+=4){
    const d=(rand()-.5)*strength
    pixels[i]+=d;pixels[i+1]+=d;pixels[i+2]+=d
  }
  c.putImageData(data,0,0)
}

function bricks(c,rand){
  c.fillStyle='#785f54';c.fillRect(0,0,1536,512)
  for(let j=0;j<32;j++)for(let i=-1;i<24;i++){
    const x=i*64+(j%2)*32,y=j*16
    c.fillStyle=['#974b38','#9b533b','#ad6348','#87473a','#a3583e','#85402d'][Math.floor(rand()*6)]
    c.fillRect(x,y,62,14)
    c.fillStyle='#ffc08b47';c.fillRect(x,y,62,1)
    c.fillStyle='#391c2170';c.fillRect(x,y+13,62,2)
    c.fillStyle='#ffffff0c'
    for(let s=0;s<8;s++)c.fillRect(x+rand()*44,y+rand()*11,rand()*17,rand()*3)
  }
  c.fillStyle='#1c4248f5';c.fillRect(0,340,1536,172)
  for(const [y,h,col] of [[330,8,'#e7b458'],[343,2,'#debf80'],[351,1,'#83a49d'],[497,15,'#131f28']]){
    c.fillStyle=col;c.fillRect(0,y,1536,h)
  }
  for(let i=0;i<470;i++){
    c.fillStyle=rand()<.5?'#100f1622':'#fabf841a'
    c.fillRect(rand()*1536,rand()*512,1+rand()*7,rand()*52)
  }
  const shade=c.createLinearGradient(0,0,0,512)
  shade.addColorStop(0,'#0c101ce0');shade.addColorStop(.27,'#1d152518')
  shade.addColorStop(.74,'#10151814');shade.addColorStop(1,'#090d18d6')
  c.fillStyle=shade;c.fillRect(0,0,1536,512)
  for(let i=0;i<3300;i++){
    const x=rand()*1536,y=rand()*512,r=rand()*54+3
    const stain=c.createRadialGradient(x,y,0,x,y,r)
    stain.addColorStop(0,i%4?'#120f122a':'#d7ba9a32');stain.addColorStop(1,'#150d0500')
    c.fillStyle=stain;c.fillRect(x-r,y-r,2*r,2*r)
  }
  for(const x of [20,172,759,1408,1520]){
    const g=c.createLinearGradient(x-128,0,x+128,0)
    g.addColorStop(0,'#12101a00');g.addColorStop(.5,'#080810b5');g.addColorStop(1,'#12101a00')
    c.fillStyle=g;c.fillRect(x-128,0,256,512)
  }
  weather(c,rand,40)
}

function tiles(c,rand,open=false){
  // 12 x 10 metres, with the origin at the centre of the practice patch.
  for(let i=0;i<12;i++)for(let j=0;j<10;j++){
    const x=i*128,y=j*128,v=28+Math.round(rand()*12)
    c.fillStyle='#131a23';c.fillRect(x,y,128,128)
    c.fillStyle='rgb('+v+','+(v+10)+','+(v+17)+')';c.fillRect(x+1,y+1,126,126)
    c.fillStyle='#b4caca30';c.fillRect(x+1,y+1,126,1)
    for(let n=0;n<270;n++){
      c.fillStyle=rand()<.93?'#99b5b930':'#ddbb7d80'
      c.fillRect(x+rand()*126,y+rand()*126,1+rand(),1+rand())
    }
  }
  // Painted agility ladder and two worn footwork marks alongside the bag.
  c.fillStyle='#df9b38'
  for(let i=0;i<10;i++)c.fillRect(1057,201+i*69,108,4)
  for(let x of [1057,1161])c.fillRect(x,201,4,625)
  c.fillStyle='#efc676'
  for(let x of [711,800])c.fillRect(x,802,25,4)
  for(let i=0;i<1050;i++){
    c.fillStyle=rand()<.75?'#090e1b38':'#def5ff25'
    c.fillRect(rand()*1536,rand()*1280,rand()*15,rand()*1.7)
  }
  for(let i=0;i<760;i++){
    c.save()
    c.translate(rand()*1536,rand()*1280);c.rotate(rand()*tau)
    c.strokeStyle=i%3?'#0e141c47':'#b3a29425';c.lineWidth=rand()*1.8
    for(let j=0;j<4;j++){
      c.beginPath();c.arc(0,0,21+2*j,0,rand()*1.8);c.stroke()
    }
    c.restore()
  }
  // Soft contact darkening below the benches, posts and storage racks.
  for(const [x,z,w,d] of [[-3.86,-1.65,.94,.6],[-2.76,-3.91,2.16,.72],[3.2,-3.89,2.84,.82],
    [-.68,-3.98,.89,.49],[5.26,.18,.72,1.97],[5.28,-2.61,.98,2.3],[-5.24,-1.76,.95,2.4],[0,-4.87,8.4,.62],[5.98,0,.52,6]]){
    c.save();c.translate((x+6)*128,(z+5)*128);c.scale(w,d)
    const g=c.createRadialGradient(0,0,2,0,0,128)
    g.addColorStop(0,'#060812ee');g.addColorStop(.65,'#060812a1');g.addColorStop(1,'#06081200')
    c.fillStyle=g;c.fillRect(-129,-129,258,258);c.restore()
  }
  // Late light through the two rear sash windows, broken by their mullions.
  c.save()
  c.transform(1,0,-.63,1.18,80,-73)
  if(open){
    const shaft=c.createLinearGradient(0,37,0,905)
    shaft.addColorStop(0,'#ffda8eb3');shaft.addColorStop(.59,'#ffa64164');shaft.addColorStop(1,'#ffab5300')
    c.fillStyle=shaft;c.fillRect(822,49,639,867)
  }else for(const start of [890,1225])for(let col=0;col<4;col++)for(let row=0;row<3;row++){
    const x=start+col*68,y=218+row*114
    c.shadowColor='#ffd08f91';c.shadowBlur=21;c.fillStyle='#ffaf5580'
    c.fillRect(x,y,62,105)
  }
  c.restore()
  // Ground the bench and its pads even on the quality profile without shadows.
  for(const x of [1.51,4.33]){
    c.save();c.translate((x+6)*128,1.14*128);c.scale(.52,1)
    const contact=c.createRadialGradient(0,0,10,0,0,88)
    contact.addColorStop(0,'#0f0e15d9');contact.addColorStop(1,'#100d1600')
    c.fillStyle=contact;c.fillRect(-90,-90,180,180);c.restore()
  }
  // Project the fixed kit onto the same mat as the athlete. Occlusion at
  // a support stays sharp. The penumbra broadens away from the feet.
  c.save();c.translate(768,640);c.scale(128,128)
  function contact(x,z,w,d,opacity=.78,edge=.14){
    c.save();c.translate(x,z)
    for(let i=0;i<5;i++){
      const b=edge*(i/4)**1.6
      c.fillStyle='rgba(6,10,17,'+(1-Math.pow(1-opacity,.2))+')'
      c.beginPath();c.roundRect(-w*.5-b,-d*.5-b,w+b*2,d+b*2,Math.min(w*.25,.035)+b);c.fill()
    }
    c.restore()
  }
  function projected(x,z,w,d,h,alpha){
    for(let i=0;i<6;i++){
      const f=h*(.68+.063*i)
      c.fillStyle='rgba(8,13,25,'+(alpha/6)+')'
      c.beginPath();c.moveTo(x-w/2,z-d/2);c.lineTo(x+w/2,z-d/2)
      c.lineTo(x+w/2,z+d/2);c.lineTo(x+w/2-.76*f,z+d/2+.96*f)
      c.lineTo(x-w/2-.76*f,z+d/2+.96*f);c.lineTo(x-w/2-.76*f,z-d/2+.96*f);c.fill()
    }
  }
  for(const x of [-4.05,-1.38])contact(x,-3.94,.154,.94)
  for(const x of [-.96,-.44])contact(x,-4.08,.104,.69)
  for(const x of [1.51,4.33])contact(x,-3.86,.27,.65,.81,.18)
  for(const s of [-1,1])for(const z of [-4.65,-1.65,.1565,3.58])contact(5.82*s,z,.22,.27)
  for(let j=0;j<4;j++)contact(5.18,-.37+.49*j,.58,.47,.8,.105)
  contact(5.44,-2.89,.77,2.32,.86,.25);contact(-5.44,-1.79,.77,2.90,.86,.25)
  projected(5.36,-2.87,.53,2.28,1.57,.38)
  projected(5.17,.365,.5,1.92,.43,.42)
  projected(-2.715,-3.92,2.93,.47,1.12,.45)
  projected(-.70,-4,.79,.36,1.05,.47)
  projected(2.92,-3.89,3.42,.56,.565,.63)
  for(const x of [1.83,2.2,3.15,3.71])projected(x,-3.89,x===3.15?.14:x<3?.32:.62,.32,.83,.38)
  c.restore()
  const falloff=c.createRadialGradient(810,545,130,810,545,784)
  falloff.addColorStop(0,'#191d2600');falloff.addColorStop(1,'#080d19db')
  c.fillStyle=falloff;c.fillRect(0,0,1536,1280)
  weather(c,rand,24)
}

function club(c,rand){
  c.fillStyle='#102430';c.fillRect(0,0,1024,448)
  c.strokeStyle='#d7983b';c.lineWidth=8;c.strokeRect(14,14,996,420)
  c.textAlign='center';c.fillStyle='#ffd277'
  c.font='bold 49px Arial';c.fillText('C L U B    D E    B O X E O',512,96)
  c.font='italic 1000 225px Arial';c.fillStyle='#f5dfb5';c.fillText('PULSO',500,307,880)
  c.font='bold 42px Arial';c.fillStyle='#ffb841'
  c.fillText('★     P U E R T O    S U R     ★',512,391)
  for(let i=0;i<5500;i++){
    c.fillStyle='#0814236a';c.fillRect(rand()*1024,rand()*448,rand()*6,rand()*3)
  }
  weather(c,rand,17)
}

// Haze, rooftops, fire escapes, antennae and condensation on the glass.
function daylight(c,rand,right,early=false){
  if(right)for(let n=0;n<37;n++)rand()
  const sky=c.createLinearGradient(0,0,0,512)
  sky.addColorStop(0,early?'#0d162c':'#405971')
  sky.addColorStop(.58,early?right?'#4a6481':'#62839e':right?'#e6a56e':'#ffd29d')
  sky.addColorStop(1,early?'#ad7164':'#b0775a')
  c.fillStyle=sky;c.fillRect(0,0,512,512)
  for(let i=0;i<290;i++){
    c.fillStyle=rand()<.5?'#ffd8b315':'#46587812'
    c.fillRect(rand()*512,rand()*300,32+rand()*147,1+rand()*5)
  }
  for(let row=0;row<3;row++){
    for(let x=-20;x<512;){
      const h=267+row*62+rand()*112,w=20+rand()*(35+32*row)
      const paint=early?['#38465d','#293344','#151a27'][row]:['#ab7563','#77575a','#393b45'][row]
      c.fillStyle=paint
      c.fillRect(x,h,w,270);c.fillRect(x-2,h-3,w+4,5)
      c.fillRect(x+6,h-15,12,19)
      if(rand()<.57){
        c.fillRect(x+13,h-66,1,64)
        for(let j=0;j<3;j++)c.fillRect(x+6,h-56+j*6,15,1)
      }
      c.fillStyle='#1c233945';c.fillRect(x,h+2,w*.26,250)
      for(let j=h+9;j<512;j+=15)for(let i=x+5;i<x+w-7;i+=10){
        c.fillStyle=rand()<.09?early?'#ffce7f':'#ffd38e80':'#171d2d55'
        c.fillRect(i,j,6,9)
      }
      x+=w+rand()*7
    }
  }
  for(let i=0;i<1800;i++){
    c.fillStyle=i%3?'#4c2b2021':'#f3bd6f26'
    c.fillRect(rand()*512,rand()*512,rand()*2,rand()*49)
  }
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    const x=i*128,y=j*171
    const g=c.createRadialGradient(x+64,y+85,10,x+64,y+85,104)
    g.addColorStop(0,'#3f312200');g.addColorStop(1,'#23161399')
    c.fillStyle=g;c.fillRect(x,y,128,171)
  }
  if(!right&&!early){
    const sun=c.createRadialGradient(335,238,12,335,238,225)
    sun.addColorStop(0,'#fffef2');sun.addColorStop(.13,'#ffefbfca');sun.addColorStop(1,'#ff9b4300')
    c.fillStyle=sun;c.fillRect(0,0,512,512)
  }
  weather(c,rand,18)
}

function bill(c,rand){
  c.fillStyle='#c49b68';c.fillRect(0,0,384,512)
  c.fillStyle='#1e2021';c.fillRect(9,9,366,494)
  c.textAlign='center';c.fillStyle='#dda363'
  c.font='900 35px Arial';c.fillText('VIERNES 21 H',192,63)
  c.font='italic 1000 104px Arial';c.fillStyle='#f4deac'
  c.fillText('VELADA',184,161,332)
  c.fillStyle='#9c3e29';c.fillRect(24,178,336,188)
  c.fillStyle='#16181a';c.font='900 86px Arial';c.fillText('12',192,304)
  for(const side of [-1,1]){
    c.save();c.translate(192,0);c.scale(side,1);c.fillStyle='#1f2020'
    c.beginPath();c.ellipse(115,244,38,53,.35,0,tau);c.fill()
    c.beginPath();c.ellipse(141,341,72,57,.14,0,tau);c.fill()
    c.beginPath();c.ellipse(84,313,26,36,-.21,0,tau);c.fill()
    c.restore()
  }
  c.font='900 46px Arial';c.fillStyle='#efdaa4';c.fillText('PESO WÉLTER',192,426,339)
  c.font='bold 26px Arial';c.fillText('★   PUERTO SUR   ★',192,477)
  weather(c,rand,65)
}

export function createTrainingRoom(w,model,tracer){
  const room=new T.Group()
  room.name='Club Pulso · Sala de entrenamiento'
  w.scene.add(room)
  const permanent=new Map(),shutter=new Map()
  let instances=permanent
  const solids={
    box:new T.BoxGeometry(),bar:new T.CylinderGeometry(1,1,1,14),
    ball:new T.SphereGeometry(1,16,12),rim:new T.TorusGeometry(1,.084,7,26)
  }
  const solid=(type,color,x,y,z,sx,sy,sz,rot)=>{
    const matrix=new T.Matrix4().compose(new T.Vector3(x,y,z),rot||new T.Quaternion(),new T.Vector3(sx,sy,sz))
    if(!instances.has(type))instances.set(type,[])
    instances.get(type).push({matrix,color})
  }
  const box=(x,y,z,width,height,depth,col,angle=0)=>solid('box',col,x,y,z,width,height,depth,
    new T.Quaternion().setFromAxisAngle(unitY,angle))
  const bar=(from,to,r,col)=>{
    const a=new T.Vector3(...from),v=new T.Vector3(...to).sub(a)
    a.addScaledVector(v,.5)
    solid('bar',col,a.x,a.y,a.z,r,v.length(),r,new T.Quaternion().setFromUnitVectors(unitY,v.normalize()))
  }
  const ball=(x,y,z,r,col,sy=r,sz=r)=>solid('ball',col,x,y,z,r,sy,sz)
  const rim=(x,y,z,r,col,rot=0)=>solid('rim',col,x,y,z,r,r,r,new T.Quaternion().setFromAxisAngle(unitY,rot))
  const panel=(x,y,z,width,height,mat,angle=0)=>{
    const m=new T.Mesh(new T.PlaneGeometry(width,height),mat)
    m.position.set(x,y,z);m.rotation.y=angle;room.add(m);return m
  }
  const lit=(map,k=1)=>new T.MeshBasicMaterial({map,color:new T.Color().setScalar(k)})
  const wall=new T.MeshStandardMaterial({map:surface(1536,512,bricks),roughness:.94})
  wall.bumpMap=wall.map;wall.bumpScale=.014
  const indoor=[panel(0,2.25,-5,12,4.5,wall)]
  const left=panel(-2.55,2.25,-5,6.9,4.5,wall)
  const uv=left.geometry.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*6.9/12)
  for(const s of [-1,1])panel(s*6,2.25,0,10,4.5,wall,-s*Math.PI/2)
  panel(0,2.25,5,12,4.5,wall,Math.PI)
  // Both rooms use this mesh, but each bakes its own window light. Keep
  // one texture per visited lighting setup and share it with the bump map.
  const floors=[]
  const floor=panel(0,0,0,12,10,new T.MeshStandardMaterial({bumpScale:.001,roughness:.81}))
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true
  tracer.receive(floor.material,false,true)
  box(0,4.48,0,12,.12,10,0x202a34)
  // The first drill can be a floor-mounted trainer. Its pivot must never
  // determine the ceiling fixture in this shared room.
  const anchor=ringWorld(model.hanger??model.anchor)
  for(const z of [-4.65,-1.65,anchor[2],3.58]){
    const y=z===anchor[2]?3.68:4.07
    for(const h of [-.127,.127])box(0,y+h,z,12,.033,.23,steel)
    box(0,y,z,12,.25,.064,steel)
    for(const x of [-5.82,5.82]){
      box(x,y/2,z,.16,y,.2,steel);box(x,.46,z,.21,.92,.25,0xb77734)
    }
  }
  for(let x=-5;x<6;x+=2)box(x,4.33,0,.12,.16,10,steel)
  for(let x of [-4.3,-1.55,1.55,4.3]){
    box(x,4.03,-3.03,1.79,.081,.25,steel)
    box(x,3.98,-3.03,1.65,.021,.22,0xffefd8)
  }
  // The hanger is fixed to the beam. Only the chain below its pin swings.
  box(0,3.504,anchor[2],.34,.06,.29,brass)
  bar(anchor,[0,3.51,anchor[2]],.037,chrome);rim(0,anchor[1],anchor[2],.071,brass)
  for(const x of [-.13,.13])for(const z of [-.10,.10])ball(x,3.475,anchor[2]+z,.023,steel)
  instances=shutter
  const panes=[]
  for(const x of [1.79,4.41]){
    const windows=lit(surface(512,512,(c,r)=>daylight(c,r,x>3)),1.22)
    indoor.push(panel(x,2.694,-4.922,2.24,2.48,windows))
    for(let i=-2;i<=2;i++)box(x+i*.56,2.694,-4.86,Math.abs(i)===2?.102:.042,2.56,.09,steel)
    for(let j=0;j<=3;j++)box(x,1.45+j*.827,-4.861,2.35,j%3===0?.089:.04,.09,steel)
    box(x,1.41,-4.82,2.49,.112,.31,0x6f645f)
    const sun=halo(room,0xffcd90,4.6)
    indoor.push(sun)
    sun.position.set(x+.35,2.8,-4.61);sun.material.opacity=x<3?.66:.15
    panes.push({windows,sun,day:windows.map,right:x>3})
  }
  instances=permanent
  const logo=new T.MeshStandardMaterial({map:surface(1024,448,club),roughness:.72})
  // Exposed conduit, isolation valves and an old print on the pillar.
  for(const x of [-5.52,-4.71,-.95,.37,5.7]){
    bar([x,0,-4.77],[x,4.31,-4.77],.043,steel)
    for(const y of [.1,1.36,3.35,3.97])bar([x,y,-4.77],[x,y+.052,-4.77],.058,brass)
  }
  for(const y of [1.25,3.57,3.73])bar([-5.99,y,-4.72],[.36,y,-4.72],.037,steel)
  instances=shutter
  for(const y of [1.25,1.12])bar([.36,y,-4.71],[5.99,y,-4.71],.037,0x865239)
  const poster=new T.MeshStandardMaterial({map:surface(384,512,bill)})
  panel(-.28,2.44,-4.89,1,1.34,poster).rotation.z=-.041
  panel(5.92,2.1,1.07,1.14,1.55,poster,-Math.PI/2)
  for(let j=0;j<7;j++)box(-4.55+j*.53,1.55,-4.92,.37,.07,.085,0x4c3624)
  const fan=new T.Group()
  fan.position.set(4.4,2.727,-4.68);room.add(fan)
  for(const r of [.59,.46,.31,.16])rim(4.4,2.727,-4.596,r,steel)
  for(let i=0;i<12;i++){
    const a=i*tau/12
    bar([4.4,2.727,-4.59],[4.4+.59*Math.cos(a),2.727+.59*Math.sin(a),-4.59],.009,steel)
  }
  ball(4.4,2.727,-4.6,.12,steel)
  const blade=new T.SphereGeometry(1,12,8),paint=new T.MeshStandardMaterial({color:0x293237,metalness:.35})
  for(let i=0;i<5;i++){
    const a=i*tau/5,b=new T.Mesh(blade,paint)
    b.scale.set(.275,.105,.015);b.rotation.set(.37,0,a+.29)
    b.position.set(.311*Math.cos(a),.311*Math.sin(a),0);fan.add(b)
  }
  // A feathered shaft fades before reaching the player.
  const rays=surface(512,256,(c,r)=>{
    for(let j=0;j<256;j++){
      const g=c.createLinearGradient(0,0,512,0)
      g.addColorStop(0,'#fcad4300');g.addColorStop(.82,'#ffba6899');g.addColorStop(1,'#ffdc9d00')
      c.globalAlpha=Math.sin(j*Math.PI/256)**2*(.43+r()*.16)
      c.fillStyle=g;c.fillRect(0,j,512,1)
    }
  })
  const light=panel(.87,2.07,-3.01,6.1,2.56,new T.MeshBasicMaterial({
    map:rays,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.58,side:T.DoubleSide
  }))
  light.rotation.order='YXZ';light.rotation.y=.76;light.rotation.z=.43
  indoor.push(fan,light)
  instances=permanent
  box(-2.82,2.51,-4.91,3.63,1.62,.129,steel)
  panel(-2.82,2.51,-4.83,3.53,1.54,logo)
  // The timer faces the training area from above the medicine balls.
  const clockMap=surface(512,192,()=>{})
  const clock=clockMap.image.getContext('2d')
  box(5.884,2.04,-.75,.16,.64,1.48,steel)
  panel(5.798,2.04,-.75,1.42,.56,lit(clockMap,1.24),-Math.PI/2)
  let displayed=-1
  function updateTimer(bag){
    const secs=bag.beforeSunrise||(bag.drill?Math.ceil((bag.limit-bag.elapsed)/60):Math.floor(bag.elapsed/60))
    if(secs===displayed)return
    displayed=secs
    clock.fillStyle='#100f16';clock.fillRect(0,0,512,192)
    clock.textAlign='center'
    clock.fillStyle='#ffcc77';clock.font='bold 26px Arial';clock.fillText('C L U B    P U L S O',256,39)
    clock.fillStyle='#ff5941';clock.font='bold 143px monospace'
    clock.shadowColor='#ff4629';clock.shadowBlur=16
    clock.fillText(String(Math.floor(secs/60)).padStart(2,'0')+':'+String(secs%60).padStart(2,'0'),256,164,460)
    clock.shadowBlur=0;clockMap.needsUpdate=true
  }

  // Graduated dumbbells, knurled handles and a two-tier steel rack.
  for(const x of [-4.05,-1.38]){
    bar([x,.05,-3.6],[x,1.17,-4.14],.049,steel)
    bar([x,.05,-4.27],[x,1.17,-4.14],.049,steel)
    box(x,.052,-3.94,.142,.104,.95,rubber)
  }
  for(const k of [0,1]){
    const y=.45+k*.49,z=-3.78-k*.234
    box(-2.715,y,z,2.93,.09,.42,steel)
    box(-2.715,y+.04,z+.19,2.96,.04,.043,chrome)
    for(let i=0;i<7;i++){
      const x=-3.97+.417*i,r=.135-.026*k-i*.004
      bar([x-.17,y+r+.04,z],[x+.17,y+r+.04,z],.027,chrome)
      for(const s of [-1,1]){
        bar([x+s*.08,y+r+.04,z],[x+s*.18,y+r+.04,z],r,rubber)
        bar([x+s*.112,y+r+.04,z],[x+s*.125,y+r+.04,z],r+.003,k?brass:steel)
      }
    }
  }
  // A speed ball under its wooden swivel board.
  for(const y of [2.5,2.64])bar([-5.01,y,-4.97],[-5.01,y,-4.01],.038,steel)
  bar([-5.01,2.44,-4.14],[-5.01,2.53,-4.14],.50,wood)
  bar([-5.01,2.22,-4.14],[-5.01,2.45,-4.14],.026,chrome)
  ball(-5.01,2.093,-4.14,.143,0x8e2427,.19);ball(-5.01,2.233,-4.14,.089,0x5c1d1a,.12)
  // Another station on the far left, out of the striking path.
  const bx=-3.86,bz=-1.65
  for(const s of [-1,1]){
    bar([bx,3.91,bz],[bx+s*.265,2.81,bz],.018,chrome)
    bar([bx,3.91,bz],[bx,2.81,bz+s*.265],.018,chrome)
  }
  bar([bx,.75,bz],[bx,2.85,bz],.303,0x172437)
  for(const y of [.77,.915,2.65,2.78])bar([bx,y,bz],[bx,y+.043,bz],.308,brass)
  bar([bx,1.62,bz],[bx,1.84,bz],.309,0x95422a)
  // Training bench, folded towel, a pair of gloves and a steel bottle.
  for(const x of [1.51,4.33]){
    box(x,.256,-3.86,.097,.505,.59,steel)
    box(x,.06,-3.86,.27,.12,.64,rubber)
  }
  for(let i=0;i<4;i++)box(2.92,.526,-4.127+i*.159,3.42,.078,.146,wood)
  for(let i=0;i<3;i++)box(3.71,.603+i*.069,-3.85,.638,.072,.41,i===1?0x305678:0xe9dcc8)
  bar([3.15,.56,-3.89],[3.15,.927,-3.89],.079,chrome)
  bar([3.15,.928,-3.89],[3.15,.976,-3.89],.061,steel)
  for(const s of [-1,1]){
    const x=2.02+s*.189
    ball(x,.72,-3.79,.17,0xa02524,.156,.216)
    ball(x-.119*s,.71,-3.73,.069,0xc23628,.086,.12)
    bar([x,.688,-4.06],[x,.71,-3.9],.125,rubber)
    bar([x,.698,-3.99],[x,.71,-3.97],.128,0xeed28c)
  }
  // Painted steel lockers and ventilation slots on the side walls.
  for(const s of [-1,1]){
    const lockers=s>0?4:5
    for(let j=0;j<lockers;j++){
      const z=s>0?-3.76+.58*j:-2.95+.58*j
      box(5.64*s,1.18,z,.64,2.36,.579,steel)
      const door=j===1?0x80371e:[0x2d494d,0x2c5153,0x284046][j%3]
      box(5.303*s,1.19,z,.055,2.27,.55,door)
      for(const side of [-1,1]){
        box(5.266*s,1.19,z+side*.247,.025,2.19,.014,steel)
        for(const y of [.27,1.13,2.06])box(5.252*s,y,z+side*.254,.044,.092,.027,chrome)
      }
      for(let k=0;k<3;k++)box(s*5.269,.27+.054*k,z,.023,.024,.33,rubber)
      box(s*5.26,1.211,z+.175,.049,.31,.077,steel)
      box(s*5.261,2.345,z,.083,.053,.574,steel)
      box(s*5.243,1.78,z,.039,.123,.199,rubber)
      rim(s*5.178,1.155,z+.163,.036,chrome,Math.PI/2)
      box(s*5.178,1.094,z+.163,.052,.081,.086,brass)
      for(let k=0;k<4;k++)box(s*5.269,2.11-.056*k,z,.023,.024,.33,rubber)
      box(s*5.244,1.235,z+.174,.062,.18,.045,chrome)
      box(s*5.213,1.779,z,.028,.092,.161,0xdecba4)
      box(s*5.223,.05,z,.224,.1,.575,rubber)
    }
  }
  // Medicine balls, bumper plates and their storage pegs.
  for(let j=0;j<4;j++){
    const z=-.37+j*.49,r=[.237,.222,.238,.211][j],y=.073+r
    ball(5.17,y,z,r,[0x244458,0xa44625,0x24343c,0x867342][j])
    rim(5.17,y,z,r*.948,rubber,.25+j*.56)
    for(const s of [-1,1])box(5.17+s*.189,.107,z,.058,.068,.49,rubber)
    bar([5.17,.078,z],[5.17,.086,z],r*.64,0x0c0e14)
    box(5.18,.039,z,.59,.078,.49,steel)
  }
  for(const x of [-.96,-.44]){
    bar([x,.045,-3.74],[x,.045,-4.42],.052,steel)
    bar([x,.03,-4.12],[x,1.34,-4.12],.045,chrome)
    for(const y of [.397,1.05]){
      bar([x,y,-4.18],[x,y,-3.63],.038,chrome)
      for(let i=0;i<4;i++){
        const z=-4.07+i*.091,r=y<.5?.254:.191
        bar([x,y,z],[x,y,z+.078],r,i===1?brass:rubber)
      }
      rim(x,y,-3.71,y<.5?.193:.142,steel)
    }
  }
  // Thin, curved skipping ropes on individual hooks.
  for(let i=0;i<3;i++){
    const x=.38+i*.174
    bar([x,2.26,-4.89],[x,2.26,-4.57],.016,chrome)
    const curve=new T.CatmullRomCurve3([[-.06,-1.46],[-.13,-.59],[-.059,-.061],[0,0],[.073,-.064],[.11,-.61],[.06,-1.56]].map(([dx,dy])=>new T.Vector3(x+dx,2.26+dy,-4.63+.025*i)))
    const cord=new T.Mesh(new T.TubeGeometry(curve,24,.012,6,false),new T.MeshStandardMaterial({color:[0xdc9d39,0xa73724,0x101823][i]}))
    room.add(cord)
    for(const s of [-1,1])bar([x+.06*s,.82,-4.63],[x+.054*s,.61,-4.63],.024,steel)
  }
  for(const batch of [permanent,shutter])for(const [type,items] of batch){
    const m=new T.InstancedMesh(solids[type],new T.MeshStandardMaterial({roughness:.61,metalness:.15}),items.length)
    items.forEach(({matrix,color},i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,new T.Color(color))})
    m.receiveShadow=true
    room.add(m)
    if(batch===shutter)indoor.push(m)
  }
  const lights=w.scene.children.filter(m=>m.isDirectionalLight)
  const normal=lights.map(m=>[m.position.clone(),m.color.clone(),m.intensity])
  const sunlight=[
    [new T.Vector3(3.9,2.86,-4.8),new T.Color(0xffce8f),4.7],
    [new T.Vector3(-4,2.1,1.7),new T.Color(0xaed4ff),1.06],
    [new T.Vector3(3,1.7,2),new T.Color(0xffd4ac),.71]
  ]
  room.visible=false
  const morning=[
    [new T.Vector3(3.9,2.86,-4.8),new T.Color(0x7298de),2.35],
    [new T.Vector3(-2.7,3.9,1.19),new T.Color(0xffd7a7),1.56],
    [new T.Vector3(3,1.7,2),new T.Color(0xcfe0ff),.41]
  ]
  let quay,last,dawn
  return (bag,reduced,quality,dt,flash)=>{
    if(bag&&!reduced)fan.rotation.z=-.021*bag.frame
    const visible=!!bag
    if(visible)updateTimer(bag)
    const open=visible&&w.harbor
    if(open&&!quay)quay=harbor(w,room)
    quay?.(open,bag,quality,reduced,dt,flash)
    const early=!!bag?.beforeSunrise
    if(room.visible===visible&&last===open&&dawn===early)return
    if(dawn!==early){
      dawn=early
      for(const pane of panes){
        const {windows,right,sun}=pane
        windows.map=early?(pane.dawn??=surface(512,512,(c,r)=>daylight(c,r,right,true))):pane.day
        sun.material.opacity=early?0:right?.15:.66
      }
      light.material.opacity=early?0:.58
      floor.material.color.set(early?0x596986:0xffffff)
    }
    last=open
    indoor.forEach(item=>item.visible=!open)
    left.visible=!!open
    if(visible){
      const index=Number(!!open)
      floors[index]??=surface(1536,1280,(c,r)=>tiles(c,r,!!open))
      floor.material.map=floor.material.bumpMap=floors[index]
    }
    room.visible=visible
    const rig=visible?early?morning:sunlight:normal
    lights.forEach((light,i)=>{
      const [p,c,intensity]=rig[i]||normal[i]
      light.position.copy(p);light.color.copy(c);light.intensity=intensity
    })
  }
}
