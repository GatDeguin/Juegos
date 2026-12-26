import * as T from 'three'
import {sky} from './sky.js'
import {sea,sampleSea} from './sea.js'

// One batch per lighting model. The mirror sees only distant, self-lit geometry.
function blocks(group,far){
  const items=[],object=new T.Object3D()
  const box=(x,y,z,sx,sy,sz,color,a=0)=>{
    object.position.set(x,y,z);object.scale.set(sx,sy,sz)
    object.rotation.z=a;object.updateMatrix()
    items.push([object.matrix.clone(),new T.Color(color)])
  }
  function beam(x,y,u,v,z,w,color){
    box((x+u)/2,(y+v)/2,z,Math.hypot(x-u,y-v),w,w,color,Math.atan2(v-y,u-x))
  }
  function build(){
    const material=far?new T.MeshBasicMaterial({fog:false}):new T.MeshStandardMaterial({metalness:.22,roughness:.66})
    const m=new T.InstancedMesh(new T.BoxGeometry(),material,items.length)
    items.forEach(([matrix,color],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,color)})
    if(far)m.layers.enable(4)
    else m.receiveShadow=true
    group.add(m)
  }
  return {box,beam,build}
}

function docks(group,random){
  const {box,beam,build}=blocks(group,true)
  const steel=0x4a4045,rope=0x645056,oxide=0x764337,bulb=new T.Color(4.7,1.4,.32)
  // Aerial extinction is stronger down by the waterline.
  const haze=(color,d,y)=>new T.Color(color).lerp(new T.Color(0xe0a082),1-Math.exp(-.021*d*Math.exp(-.18*y)))
  for(let layer=0;layer<2;layer++){
    const d=39-6*layer
    for(let x=0;x<35;){
      const width=.4+random()*1.27
      const h=.94+random()**3*3.6*(.85+.36*Math.sin(x*.63))*(1-layer*.6)
      const y=h*.5-.51
      box(x,y,-d,width,h,.64,haze(random()<.4?0x593b43:0x1b2236,d,y))
      if(random()<.49)box(x,h-.39,-d,width*.52,.29,.51,haze(0x3b3143,d,y))
      if(random()<.24)box(x,h-.11,-d,.036,1,.07,haze(steel,d,h))
      for(let j=0;j<8;j++)if(random()<.51)box(x+width*(random()-.5)*.78,.12+random()*(h-.71),-d+.35,.087,.057,.053,0xffbe70)
      x+=width+random()*.39
    }
  }
  // Lattice cranes with a suspended hook and aircraft warning lights.
  function crane(X,Z,k){
    const part=(x,y,u,v,w,c=steel)=>beam(X+x*k,y*k,X+u*k,v*k,Z,w*k,c)
    for(const s of [-1,1]){
      part(.86*s,-.46,.31*s,3.8,.2,oxide)
      part(.41*s,3.89,0,6.41,.13)
      part(0,6.41,s<0?-4:1.6,s<0?4.62:4.25,.041,rope)
    }
    for(let j=0;j<6;j++)part((.7-j*.053)*(j%2?1:-1),j*.59,(.65-j*.053)*(j%2?-1:1),j*.59+.59,.061)
    part(-4.18,4.6,1.88,4.03,.154,oxide);part(-4.18,4.87,1.84,4.34,.093)
    for(let i=0;i<16;i++)part(-4.18+i*.36,4.61-.034*i,-3.87+i*.36,4.84-.034*i,.042)
    part(-3.39,4.56,-3.39,2.16,.037)
    box(X-3.39*k,2.1*k,Z,.16,.19,.15,steel)
    box(X+1.38*k,3.97*k,Z,1.15*k,.63*k,.83*k,steel)
    box(X-.51*k,4.02*k,Z,.61*k,.65*k,.69*k,oxide)
    box(X-.53*k,4.09*k,Z+.38*k,.49*k,.19*k,.09*k,bulb)
    box(X,6.48*k,Z,.1,.14,.1,bulb)
  }
  crane(17.45,-24,1.04);crane(6.84,-25,.66)
  for(const x of [5.41,17.04]){
    box(x,-.28,-24,5.57,.94,2.38,steel)
    for(let i=0;i<6;i++)box(x-2.2+i*.89,.43,-22.8,.84,.53,.74,i%2?oxide:0x323848)
  }
  // Ferry crossing the line of piers.
  box(9.15,-.294,-16,2.99,.36,.76,0x252534)
  box(9.51,.045,-16,1.1,.44,.54,0xc3a78d)
  box(9.5,.087,-15.71,.96,.17,.054,steel)
  box(9.49,.41,-16,.045,.69,.045,rope)
  box(9.49,.75,-16,.065,.085,.065,bulb)
  for(const x of [2.47,2.9,6.32,6.76,7.24,7.7,8.11]){
    const height=random()*.42+.78
    box(x,-.08,-9,.18,height+.65,.22,0x2f2830)
    box(x,height*.5+.17,-9,.196,.082,.24,0xc68951)
  }
  build()
}

function grasses(group,u,random){
  const canvas=document.createElement('canvas');canvas.width=64;canvas.height=128
  const ctx=canvas.getContext('2d')
  for(let i=0;i<15;i++){
    const x=32+(random()-.5)*25,a=32+(random()-.5)*64,h=random()*68
    ctx.fillStyle=i%4?'#ada667':'#877640'
    ctx.beginPath();ctx.moveTo(x,128);ctx.quadraticCurveTo(x,78,a,h)
    ctx.quadraticCurveTo(x+5,83,x+3,128);ctx.fill()
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
  const mat=new T.MeshStandardMaterial({map,side:T.DoubleSide,alphaTest:.42,roughness:.94})
  mat.onBeforeCompile=s=>{
    s.uniforms.seaTime=u.seconds
    s.vertexShader='uniform float seaTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed.x+=uv.y*uv.y*(.14+.096*sin(2.6*seaTime+instanceMatrix[3].x*4.+position.y));
    `)
  }
  const m=new T.InstancedMesh(new T.PlaneGeometry(.46,1,1,4).translate(0,.5,0),mat,149)
  const o=new T.Object3D()
  for(let i=0;i<m.count;i++){
    o.position.set((i%2?1.41:6.55)+(random()-.5)*1.84,-.04,-6.3+random()*.51)
    o.rotation.y=random()*3.14
    o.scale.set(.66+random()*.7,.12+random()**2*.58,.84)
    o.updateMatrix();m.setMatrixAt(i,o.matrix)
    m.setColorAt(i,new T.Color().setScalar(.54+random()*.68))
  }
  m.name='Coirón del borde del muelle';group.add(m)
}

export function harbor(w,room){
  let seed=7351
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const group=new T.Group();group.name='Puerto Sur · dársena oeste';room.add(group)
  const air=sky(group,random),water=sea(w,group,air.u)
  docks(group,random);grasses(group,air.u,random)
  const near=blocks(group,false),{box}=near
  const steel=0x394452
  box(3.41,-.22,-6.06,7.5,.426,2.21,0x735f52)
  for(const x of [.92,5.83]){
    box(x,2.23,-4.96,.186,4.52,.29,steel)
    for(let i=0;i<5;i++)box(x,.21+.31*i,-4.795,.189,.116,.037,0xe19943,.34)
    box(x,2.36,-4.81,.044,4.23,.07,0x9a8c76)
  }
  for(let i=0;i<9;i++)box(3.35,4.43-i*.068,-4.94,4.87,.064,.194,i%2?0x635653:steel)
  box(3.35,.051,-4.92,4.79,.098,.204,steel)
  box(3.35,.11,-4.81,4.85,.031,.134,0xffb535)
  near.build()
  const buoy=new T.Group();group.add(buoy)
  const mooring=blocks(buoy,true)
  mooring.box(0,.094,0,.41,.27,.38,0xde4a1c)
  mooring.box(0,.27,0,.28,.102,.26,0xf6ddab)
  mooring.box(0,.44,0,.097,.33,.103,0x57312a)
  mooring.box(0,.61,0,.14,.083,.14,new T.Color(3.8,.54,.04));mooring.build()
  const swell=new T.Vector3()
  let vy=0,reset=true
  return (open,bag,level,reduced,dt,flash)=>{
    group.visible=!!open
    if(!open){reset=true;water(0);return}
    air.update(level,reduced,dt,flash)
    water(level)
    sampleSea(5.36,-10.15,air.u.seconds.value,swell)
    if(reset||reduced){buoy.position.copy(swell);vy=0;reset=false}
    const h=Math.min(.05,dt)
    vy+=((swell.y-buoy.position.y)*69-vy*10)*h
    buoy.position.set(swell.x,buoy.position.y+vy*h,swell.z)
    buoy.rotation.set(-swell.dz*.82,0,swell.dx*.82)
  }
}
