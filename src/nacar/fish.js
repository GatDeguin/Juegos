import * as T from 'three'
import {Sculpt,TAU,tint,mul} from './geometry.js'

const {sin,cos,sqrt,PI}=Math
const ink='#141424',ivory='#fff9e7'
const colors=[
  ['#cc320b','#ff6107','#ff8110','#ffc070'],
  ['#0f285e','#195cff','#267afa','#99f1ff'],
  ['#f3bd30','#fff9df','#fff9ed','#fff8cb'],
  ['#1b4c79','#499dbc','#afdbe5','#e5f4e6']
]

// Paint each flank in model coordinates. Mipmaps keep curved stripes intact as the fish recede.
function markings(kind){
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=576
  const ctx=canvas.getContext('2d')
  ctx.setTransform(600,0,0,-600,384,288)
  const base=ctx.createLinearGradient(0,.31,0,-.29)
  colors[kind].forEach((c,i)=>base.addColorStop(i/3,c))
  ctx.fillStyle=base
  ctx.fillRect(-.64,-.48,1.28,.96)
  function paint(d,fill,outline,width){
    const path=new Path2D(d)
    if(fill){ctx.fillStyle=fill;ctx.fill(path)}
    if(outline){ctx.lineWidth=width;ctx.strokeStyle=outline;ctx.stroke(path)}
  }
  if(kind===0){
    paint('M-.51 .23 Q-.47 .02 -.52 -.2 L-.43 -.2 Q-.375 .01 -.43 .23Z',ivory,ink,.016)
    paint('M-.16 .34 C-.16 .17 -.12 .08 -.145 -.31 L.006 -.31 C-.057 -.09 .112 -.054 .085 .025 C.048 .105 -.01 .11 .004 .34Z',ivory,ink,.021)
    paint('M.148 .33 C.24 .15 .227 -.14 .127 -.31 L.282 -.31 Q.368 .04 .25 .33Z',ivory,ink,.018)
  }else if(kind===1){
    paint('M-.59 .035 Q-.39 .26 .18 .26 Q.358 .226 .472 .041 C.25 .138 .15 -.184 -.074 -.073 Q-.38 .055 -.59 .035Z',ink)
    paint('M-.28 .147 C.156 .242 .136 -.045 -.028 .027 Q-.14 .12 -.28 .147','#297fff')
    paint('M-.63 .13 L-.386 .012 L-.63 -.12Z','#ffcf1f',ink,.018)
  }else if(kind===2){
    paint('M-.65 .48 L-.27 .48 Q-.27 .04 -.41 -.4 H-.65Z','#ffc328')
    paint('M-.32 .46 Q-.22 .24 -.373 -.42 L-.12 -.42 C.032 -.22 -.008 .16 -.09 .46Z',ink)
    paint('M.05 .46 Q.20 .14 .112 -.46 H.32 Q.461 .06 .24 .46Z',ink)
    paint('M.30 .218 Q.456 .094 .54 -.062 Q.419 -.006 .32 -.068Z','#fff1c2')
  }
  // Operculum, lower lip and short arcs of reflected light on the scales.
  paint('M.321 .119 Q.247 -.037 .33 -.136',null,'#542b304d',.01)
  paint('M.308 .102 Q.252 -.008 .31 -.106',null,'#fff8bf94',.006)
  paint('M.208 .002 Q.059 -.144 -.112 -.083 Q.037 -.173 .208 .002Z','#36183954')
  paint('M.607 -.039 Q.53 -.063 .477 -.038',null,'#39192b',.011)
  paint('M.598 -.05 Q.534 -.073 .484 -.047',null,'#ffefc2',.006)
  ctx.lineWidth=.004
  for(let j=-9;j<=9;j++){
    ctx.beginPath()
    for(let i=0;i<22;i++){
      const x=-.426+.033*i+(j%2)*.016,y=.024*j
      ctx.moveTo(x+.017*cos(2.42),y+.017*sin(2.42))
      ctx.arc(x,y,.017,2.42,3.93)
    }
    ctx.strokeStyle='rgba(255,249,210,'+(.16+.095*cos(j*.42))+')'
    ctx.stroke()
  }
  const map=new T.CanvasTexture(canvas)
  map.anisotropy=4
  return map
}

// Nose, cheek, back, belly and caudal peduncle are cross-sections of one continuous body.
const sections=[
  [-.575,.018,.01,.012],[-.551,.055,.027,.012],[-.485,.069,.038,.012],
  [-.40,.095,.055,.01],[-.31,.143,.082,.009],[-.20,.195,.11,.006],
  [-.09,.232,.131,.004],[.035,.25,.145,0],[.145,.25,.148,-.002],
  [.23,.238,.143,-.004],[.31,.219,.131,-.006],[.385,.181,.114,-.011],
  [.445,.137,.092,-.02],[.50,.092,.069,-.032],[.54,.058,.047,-.043],
  [.564,.034,.031,-.043],[.577,.014,.017,-.039],[.58,.001,.001,-.039]
]
export function reefFish(kind){
  const g=new Sculpt(),clown=kind===0,banner=kind===2,slender=kind===3
  const h=[1,1.06,1.35,.56][kind],w=[1,.9,.78,.69][kind]
  const black=tint(0x151625),gold=tint(0xffc225),orange=tint(0xff6a0b)
  const wing=clown?orange:slender?tint(0x71b7d4):gold
  g.patch(slender?10:22,sections.length-1,(s,t,i,j)=>{
    const [x,r,b,y]=sections[j]
    const cheek=clown?1+.42*Math.exp(-(((x-.507)/.081)**2)):1
    return [x,y+h*r*cheek*sin(s*TAU),w*b*cheek*cos(s*TAU),[1,1,1]]
  })
  const bodyCount=g.pos.length/3,pectoral=[]

  // Fan curved membranes out from narrow roots. The shared radial segments are the fin rays.
  function fin(rays,point,color,edged=true){
    const radii=slender?[0,.62,1]:[0,.35,.68,.86,.90,.98,1]
    g.patch(slender?8:rays*2,radii.length-1,(u,v,i,j)=>{
      const t=radii[j]
      const edge=edged&&t>=.90&&t<1
      const c=edge?black:t===1&&edged?tint(0xffeac1):color
      return [...point(u,t),mul(c,(i%2?.92:1.07)*(.77+.31*sin(t*2.4)))]
    },false)
  }
  fin(15,(u,t)=>{
    const k=2*u-1,round=sqrt(1-k*k)
    const length=clown?.19+.137*round:.366-.114*round
    return [-.49-length*t,.012+k*(.045+.142*t),.028*t*round]
  },wing,clown)
  for(const side of [-1,1]){
    const dorsal=side===1
    const root=dorsal?.286:clown?-.054:.106
    fin(dorsal?21:12,(u,t)=>{
      const x=root-(root+.39)*u
      const base=.222-.72*(x-.078)**2
      const peak=banner&&dorsal?.275*Math.exp(-(((u-.36)*5)**2)):0
      const arch=(.126+.028*sin(11*u))*sin(PI*u)**.65
      return [x-t*(.04+.078*u+peak),side*h*(base+t*(arch+peak)),.026*t*sin(4*u)]
    },kind===1?black:wing,clown)
    const begin=g.pos.length/3
    fin(10,(u,t)=>{
      const a=PI*(u-.5),reach=slender?.72*t:t
      return [.199-reach*(.14+.157*cos(a)),.014+h*(-.086*t+sin(a)*(.022+.071*t)),
        side*(w*.125+.076*reach+.042*sin(t*PI))]
    },wing,clown)
    // Signed attachment depth gives the shader both the pivot and the side.
    pectoral.push([begin,g.pos.length/3,side*w*.125])
    const x=.385,y=.052*h,z=side*.103*w,r=slender?.034:.053
    g.oval(x,y,z,r,r,.028,black,14,8)
    g.oval(x,y,z+side*.012,r*.84,r*.84,.021,gold,14,8)
    g.oval(x+.005,y+.002,z+side*.018,r*.665,r*.665,.021,tint(0x061024),14,8)
    g.oval(x+.014,y+.016,z+side*.037,.011,.011,.006,tint(0xffffff),8,5)
  }
  const shape=g.build()
  const mask=new Float32Array(shape.attributes.position.count)
  mask.fill(1,0,bodyCount)
  shape.setAttribute('flank',new T.BufferAttribute(mask,1))
  const fan=new Float32Array(mask.length)
  for(const [start,end,pivot] of pectoral)fan.fill(pivot,start,end)
  shape.setAttribute('fan',new T.BufferAttribute(fan,1))
  return {shape,skin:markings(kind)}
}
