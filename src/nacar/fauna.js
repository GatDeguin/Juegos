import * as T from 'three'
import {Sculpt,tint,mul,TAU} from './geometry.js'
import {bed} from './reef.js'

const {sin,cos,abs,pow,PI}=Math
const {lerp,smoothstep}=T.MathUtils
const blend=(a,b,k)=>a.map((v,i)=>lerp(v,b[i],k))
const ink=tint(0x131922),silver=tint(0xb0c4c9),pearl=tint(0xe9e6d3)

// A longitudinal loft follows the peduncle, trunk, jaws and rostrum. +X is forward.
// Each station holds the centre height and two radii in metres.
export function blacktip(){
  const g=new Sculpt()
  const frame=[
    [-1.26,.085,.018,.012],[-1.16,.028,.084,.047],[-1.03,.008,.092,.052],[-.98,.003,.083,.054],
    [-.86,0,.1,.071],[-.67,-.01,.124,.098],[-.42,-.013,.173,.132],[-.16,-.009,.221,.172],
    [.08,.001,.25,.201],[.31,.017,.265,.214],[.52,.023,.251,.216],[.69,.018,.22,.208],
    [.85,.008,.182,.181],[.99,-.011,.141,.155],[1.11,-.015,.106,.131],[1.185,-.007,.073,.096],
    [1.275,.004,.04,.051],[1.32,.008,.013,.016],[1.327,.011,.001,.001]
  ]
  const flank=(x,rad)=>{
    let i=1
    while(i<frame.length-1&&frame[i][0]<x)i++
    const a=frame[i-1],b=frame[i],k=(x-a[0])/(b[0]-a[0])
    return [x,lerp(a[1],b[1],k)+cos(rad)*lerp(a[2],b[2],k),sin(rad)*lerp(a[3],b[3],k)]
  }
  g.patch(44,(frame.length-1)*3,(s,t,i,j)=>{
    const p=Math.min(frame.length-2,Math.floor(j/3))
    const x=lerp(frame[p][0],frame[p+1][0],j/3-p)
    const a=s*TAU,h=cos(a)
    const back=blend(tint(0x36485a),tint(0x879ca9),1-smoothstep(h,-.16,1))
    const stripe=.38*smoothstep(x,-.85,-.29)*(1-smoothstep(x,-.29,.73))
    const edge=smoothstep(h+.37+stripe,-.045,.045)
    const c=blend(pearl,back,edge)
    return [...flank(x,a),mul(c,1+.029*sin(44*x+5*h)+.018*cos(70*h))]
  })
  function blade(x,y,z,h,reach,sweep,width,tip,col,trim=true){
    const len=Math.hypot(h,reach)
    g.patch(16,22,(s,t)=>{
      const a=s*TAU,k=1-t
      const chord=width*(pow(k,.74)+.18*Math.exp(-22*t))+.002
      const thick=width*.14*(.21+.79*k)*sin(a)*Math.sqrt(k)
      const edge=cos(a)*.5*chord
      const c=trim?blend(col,ink,smoothstep(t+.09*cos(a),tip,tip+.12)):col
      return [x-sweep*(.65*t+.35*t*t)-.21*width*Math.exp(-17*t)+edge,
        y+h*t+reach*thick/len,z+reach*t-h*thick/len,mul(c,.85+.16*cos(a))]
    })
  }
  const fin=tint(0x617786)
  blade(.175,.222,0,.386,0,.253,.385,.66,fin)
  blade(-.79,.078,0,.117,0,.073,.135,.8,fin)
  blade(-.83,-.087,0,-.104,0,.061,.098,.8,pearl,false)
  blade(-1.095,.003,0,.49,0,.48,.25,.785,fin)
  blade(-1.099,.022,0,-.307,0,.24,.203,.69,silver)
  for(const k of [-1,1]){
    blade(.418,-.109,k*.141,-.228,.47*k,.342,.324,.64,fin)
    blade(-.37,-.126,k*.065,-.135,.108*k,.142,.172,.87,silver,false)
    // Follow the cheek itself so the contour does not float over the skin.
    const arc=(n,fn,c)=>g.tube(Array.from({length:n+1},(_,j)=>{
      const [x,h,r]=fn(j/n)
      return [...flank(x,k*h),r]
    }),c,6)
    for(let l=0;l<5;l++){
      const x=.744-.052*l
      arc(10,t=>[x-.021*sin(PI*t),1.26+.86*t,.0023+.0057*sin(t*PI)],ink)
      arc(10,t=>[x-.011*sin(PI*t),1.26+.86*t,.001+.004*sin(t*PI)],silver)
    }
    arc(19,t=>[.919+.23*t,2.16+.98*t+.12*sin(t*PI),.002+.008*sin(PI*t*.73)],ink)
    arc(6,t=>[1.162+.034*t,1.992+.146*t,.003+.008*sin(t*PI)],ink)
    const [x,y,z]=flank(.995,k*1.255)
    g.oval(x,y,z,.05,.038,.019,silver,18,10)
    g.oval(x+.007,y,z+.009*k,.036,.031,.018,ink,18,12)
    g.oval(x+.016,y+.012,z+.026*k,.008,.006,.003,pearl)
  }
  return g.build()
}

const red=tint(0xae3824),ember=tint(0xe57837),cream=tint(0xffc596)
function freckle(x,y,z){
  const v=sin(22*x+cos(z*14))*cos(18*y-8*z)+.31*sin(72*z+50*y)*sin(48*x)
  return blend(mul(red,.6),blend(ember,cream,smoothstep(v,.68,1.21)),.5+.38*v)
}
export function octopus(){
  const g=new Sculpt()
  const bulb=(x,y,z,rx,ry,rz,lean=0)=>{
    g.oval(x,y,z,rx,ry,rz,red,36,23,(a,b,d)=>{
      const r=1+.021*sin(13*a+4*b)*cos(15*d-9*b)+.02*sin(5*a+9*b+5*d)
      const pt=[x+a*rx*r,y+b*ry*r,z+d*rz*r-lean*b]
      return [...pt,freckle(...pt)]
    })
  }
  bulb(0,.55,-.18,.303,.371,.354,.125)
  bulb(0,.367,.092,.314,.252,.245)
  bulb(0,.263,.036,.366,.184,.34)
  for(const k of [-1,1]){
    bulb(k*.227,.541,.175,.126,.16,.139)
    g.oval(k*.237,.535,.259,.079,.074,.068,tint(0xe7a947),24,14)
    g.oval(k*.242,.53,.292,.072,.024,.041,ink,24,12)
    g.oval(k*.255,.556,.319,.014,.009,.008,pearl)
    g.tube(Array.from({length:18},(_,i)=>{
      const a=PI*i/17
      return [k*(.238+.089*cos(a)),.535+.079*sin(a),.277-.021*cos(a)**2,.012+.018*sin(a)]
    }),red,10)
  }
  // Each arm winds around a different point of support. The two rows of suckers
  // stay on its underside even when the distal part lifts and curls back up.
  for(let i=0;i<8;i++){
    const a=(i+.5)*TAU/8,side=i%2?1:-1,span=.72+.126*cos(i*2.71)
    const line=Array.from({length:48},(_,j)=>{
      const t=j/47,u=smoothstep(t,.65,1)*3.36
      const h=.176+span*t+.09*sin(u)
      const b=a+side*(.19*sin(4.7*t)+.12*t+.136*(1-cos(u)))
      const y=.359-.252*smoothstep(t,0,.49)-.15*t*t+(.098+.065*cos(i*2))*(1-cos(u))
      return [h*cos(b),y,h*sin(b)+.05,.012+.132*(1-t)**1.23]
    })
    g.tube(line,(t,s,j)=>blend(freckle(...line[j].slice(0,3)),cream,smoothstep(sin(s*TAU),.33,.87)),14,[0,1,0])
    for(let j=12;j<45;j+=3){
      const [x,y,z,r]=line[j]
      const tang=new T.Vector3(...line[j+1]).sub(new T.Vector3(...line[j-1])).normalize()
      const axis=new T.Vector3(0,1,0).cross(tang).normalize()
      const underside=axis.clone().cross(tang)
      for(const offset of [-.425,.425]){
        const n=underside.clone().addScaledVector(axis,offset).normalize()
        const p=new T.Vector3(x,y,z)
        g.tube([.87,1.126,1.15,1.03].map((v,j)=>[...p.clone().addScaledVector(n,r*v).toArray(),r*[.34,.297,.18,.11][j]]),
          t=>blend(cream,red,smoothstep(t,.64,.96)),8)
      }
    }
  }
  return g.build()
}

function ledge(){
  const g=new Sculpt()
  for(const [x,y,z,w,h,d] of [[0,-1.18,0,1.48,1.23,1.43],[-.8,-1.1,.41,.812,.81,.7],[.86,-1.22,.22,.836,.785,.838]]){
    g.oval(x,y,z,w,h,d,ink,36,21,(a,b,c)=>{
      const v=sin(9*a+5*b)*sin(9*c-7*b)+.51*cos(23*b+6*a-3*c)
      const k=1+.112*v
      const top=smoothstep(b,.46,.92)
      const rock=blend(tint(0x605445),tint(0xd5bc87),.48+.32*v)
      return [x+w*a*k,y+h*(b*k*(1-top)+top*(.89+.1*b+.016*v)),z+c*d*k,mul(rock,.85+.22*b-.49*top*(1-smoothstep(Math.hypot(a,c),.21,.73)))]
    })
  }
  return g.build()
}

export function visitors(scene,make){
  const shark=new T.Mesh(blacktip(),make('TIBURON'))
  const oct=new T.Mesh(octopus(),make('PULPO'))
  const rock=new T.Mesh(ledge(),make('CALIZA'))
  scene.add(shark,oct,rock)
  return (t,d,cam,wreck)=>{
    // Keep the tail moving with elapsed time. The pass is keyed to the stretch of clear water.
    const lap=Math.floor((d+15)/56),side=lap%2?-1:1,phase=d-lap*56-10.5
    shark.visible=abs(phase)<19
    if(shark.visible){
      const vx=side*.72,vz=.34
      shark.position.set(phase*vx,1.5+.26*sin(.88*t)+.088*sin(.288*phase),-6.2+vz*phase)
      shark.rotation.set(.092*sin(.9*t),Math.atan2(-vz,vx),.063*cos(.88*t),'YZX')
    }
    const base=Math.round((d-37)/56)*56+37
    const x=base%112<56?-1.24:1.49,z=d-base
    rock.visible=oct.visible=z>-28&&z<2.4&&!(wreck?.w>0&&abs(z-wreck.z)<3.6)
    if(oct.visible){
      rock.position.set(x,bed(x,-base)+1.24,z)
      oct.position.copy(rock.position)
      oct.rotation.y=base%112<56?.37:-.39
      // Retreat toward the far side of the rock when a low diver approaches.
      const range=cam.distanceTo(oct.position)
      const hide=1-smoothstep(range,.85,2.95)
      oct.position.z-=hide*.28
      oct.scale.setScalar(1.04-.46*hide)
    }
  }
}
