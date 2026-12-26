import * as T from 'three'
import {Sculpt,random,tint,mul,TAU} from './geometry.js'

const {cos,sin,abs,PI,sqrt}=Math
const ink=tint(0x101928),slate=tint(0x24394b),ivory=tint(0xfffcee)
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const smooth=T.MathUtils.smoothstep

// The ventral print stays fixed to the resting disc as the wings bend.
function markings(){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=512
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#fff'
  ctx.fillRect(0,0,1024,512)
  ctx.setTransform(1024/4.4,0,0,-512/2.4,512,256)
  const rng=random(167)
  function spot(x,z,r){
    ctx.beginPath()
    ctx.ellipse(x,z,r,r*(.64+.82*rng()),rng()*PI,0,TAU)
    ctx.fillStyle=rng()>.25?'#16222d':'#405164'
    ctx.fill()
  }
  for(const side of [-1,1]){
    ctx.save()
    ctx.scale(side,1)
    // Five curved gill slits, with a pale lip on the leading edge of each fold.
    for(let i=0;i<5;i++){
      const z=.545-.127*i,x=.143-.01*i,w=.32-.022*i
      ctx.save()
      ctx.translate(x,z)
      ctx.scale(w,1)
      ctx.fillStyle='#b0bec0'
      ctx.beginPath()
      ctx.moveTo(0,0)
      ctx.bezierCurveTo(.22,.07,.7,.098,1,.19)
      ctx.bezierCurveTo(.68,.034,.29,.012,0,0)
      ctx.fill()
      ctx.fillStyle='#13202d'
      ctx.beginPath()
      ctx.moveTo(0,0)
      ctx.bezierCurveTo(.21,.055,.66,.061,1,.19)
      ctx.bezierCurveTo(.59,.005,.21,-.012,0,0)
      ctx.fill()
      ctx.restore()
    }
    for(let i=0;i<17;i++){
      const x=.055+rng()**1.4*.51,z=-rng()*.63+.23*x
      spot(x,z,.009+rng()**2*.039)
    }
    for(let i=0;i<15;i++){
      const x=.47+.94*rng()
      spot(x,-.46+x*.098+.26*rng(),.009+rng()*.022)
    }
    ctx.restore()
  }
  const map=new T.CanvasTexture(canvas)
  map.anisotropy=4
  return map
}

// Half-span stations: lateral distance, leading and trailing edges, thickness and camber.
const stations=[
  [0,.96,-1.07,.298,0],[.18,.956,-1.04,.287,0],[.32,.927,-.98,.244,.008],
  [.43,.836,-.89,.196,.007],[.55,.694,-.765,.139,.001],[.77,.547,-.61,.101,-.015],
  [1.05,.419,-.535,.077,-.023],[1.38,.259,-.497,.053,-.012],
  [1.68,.095,-.47,.036,.017],[1.92,-.08,-.44,.022,.067],
  [2.08,-.233,-.411,.012,.13],[2.15,-.362,-.368,.002,.182]
]
function section(x){
  let i=0
  while(i<stations.length-2&&x>stations[i+1][0])i++
  const a=stations[Math.max(0,i-1)],b=stations[i],c=stations[i+1],d=stations[Math.min(stations.length-1,i+2)]
  const span=c[0]-b[0],u=(x-b[0])/span
  return b.map((v,k)=>{
    const left=i?span*(c[k]-a[k])/(c[0]-a[0]):0,right=span*(d[k]-v)/(d[0]-b[0])
    return v+(c[k]-v)*u*u*(3-2*u)+u*(1-u)*(left*(1-u)-right*u)
  })
}

export function manta(make){
  const g=new Sculpt(),mask=[]
  const sections=Array.from({length:129},(_,j)=>section(abs(j-64)*2.15/64))
  g.patch(80,128,(s,t,i,j)=>{
    const [r,front,back,thick,camber]=sections[j]
    const f=.5+.5*cos(TAU*s),v=sin(TAU*s)
    const x=(j<64?-r:r),z=back+(front-back)*f
    const y=camber+thick*v*(.62+.66*f)+thick*.23*(f-.5)
    const tip=smooth(r+.07*sin(9*z+2*x),1.49,2.11)
    const margin=1-smooth(f+.018*sin(x*13),.06,.18)
    const edge=smooth(f,.928,.995)
    const mantle=mix(slate,tint(0x526f80),.45+.25*sin(7*z+r*4))
    const ventral=mix(ivory,ink,Math.max(tip,margin*.92,edge*.86))
    const c=mix(ventral,mantle,smooth(v,-.09,.085))
    mask.push(smooth(-v,.02,.24))
    return [x,y,z,mul(c,.95+.055*cos(4*r+z)+.027*sin(x*24+z*5))]
  })

  // The mouth is a recessed oval between a pair of rolled cephalic fins.
  g.patch(64,5,(s,t,i,j)=>{
    const u=cos(s*TAU),v=sin(s*TAU),r=[1,.9,.82,.67,.38,.001][j]
    const lip=v<0?ivory:slate
    const c=j<2?lip:j===2?ink:tint(0x050912)
    return [.326*u*r,-.051+.088*v*r+.027*u*u*r,
      .953+.038*v*r-.05*u*u*r+[0,.046,.043,.019,.012,.01][j],c]
  })
  for(const side of [-1,1]){
    g.patch(24,24,(u,t)=>{
      const angle=u*TAU,r=.138*(1-.36*t)*sqrt(1-t**11)
      const x=.327+.112*sin(t*2.94)-.061*t*t
      const y=.005-.112*sin(t*PI)+.062*t*t
      const v=sin(angle+1.6*t)
      const c=mix(ink,ivory,smooth(-v,-.14,.16))
      return [side*(x+r*cos(angle)),y+r*((.85-.4*t)*sin(angle)+t*.53*cos(angle)),.675+.608*t-.046*t*v,c]
    })
    g.oval(.397*side,.024,.775,.114,.101,.152,slate,20,12)
    g.oval(.473*side,.018,.837,.061,.064,.065,ink,16,10)
    g.oval(.511*side,.018,.857,.027,.043,.044,tint(0x8f9479))
    g.oval(.526*side,.018,.861,.021,.031,.035,tint(0x020913))
    g.oval(.542*side,.035,.876,.008,.009,.01,ivory)
  }

  g.patch(20,12,(s,t)=>{
    const r=(1-t)**1.65
    return [.064*r*cos(s*TAU),.077+.34*t,-.79-.31*t+.271*r*sin(s*TAU),slate]
  })
  const tail=Array.from({length:34},(_,i)=>{
    const t=i/33
    return [0,.095*t+.05*sin(5*t),-.75-2.74*t,.019+.072*(1-t)**8-.015*t*t]
  })
  g.tube(tail,slate,10)
  const shape=g.build(),weights=new Float32Array(shape.attributes.position.count)
  weights.set(mask)
  shape.setAttribute('flank',new T.BufferAttribute(weights,1))
  const mat=make('RAY')
  mat.uniforms.skin={value:markings()}
  return new T.Mesh(shape,mat)
}
