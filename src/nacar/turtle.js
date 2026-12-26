import * as T from 'three'
import {Sculpt,TAU,tint,mul} from './geometry.js'
const {sin,cos,abs,sqrt,pow,PI}=Math

// Painted in rest space. The plastron has paired broad plates, the upper
// carapace has staggered shields and a continuous pale marginal ridge.
export function turtle(){
  const g=new Sculpt(),flippers=[]
  const dark=tint(0x423221),cream=tint(0xf8e1b8),ochre=tint(0xb48445),ivory=tint(0xffe8c1)
  g.oval(0,0,0,1,1,1,ochre,128,56,(a,b,d,s)=>{
    const scallop=.012*cos(s*TAU*21)*pow(1-abs(b),4)
    const x=a*.777*(1+.145*d+scallop),z=d*1.065*(1+scallop)
    if(b<0){
      const lobe=abs(x),arc=z*2.73+.46*lobe*lobe+.031*sin(lobe*14)
      const joint=Math.min(abs(arc-Math.round(arc)),abs(x+.008*cos(11*z))*2.4)
      const light=.79+.19*abs(b)+.043*sin(14*z+.1*sin(19*x))
      const border=b>-.21
      return [x,.021-.206*pow(-b,.8)-.034*d*d+(joint<.043?.003:0),z,
        mul(border?ochre:cream,light*(joint<.043?.73:1))]
    }
    const flank=abs(x)+.11*d*d
    const line=2.52*z+.46*abs(x)+.42*(flank>.29?1:0)
    const shield=abs(flank-.324+.051*cos(line*TAU))
    const groove=shield<.014||abs(line-Math.round(line))<.048
    const amber=.84+.14*cos(line*TAU)+.08*sin(33*x+11*z)+.055*sin(42*z)
    return [x,.023+.439*b-.032*d*d-(groove?.012:0),z,
      b<.093?cream:groove?dark:mul(tint(0x92622f),amber)]
  })
  const scales=(u,v,b)=>{
    const k=v+.19*sin(u*3.7),x=u+.54*(Math.floor(k)%2)
    const dx=x-Math.floor(x)-.5,dy=k-Math.floor(k)-.5
    const rim=dx*dx+dy*dy
    return b<-.36?mul(cream,1+.057*sin(5*x)):
      rim>.177?mul(ivory,.92):mul(tint(0x73522e),.77+.17*cos(3*u+5*v)+.26*rim)
  }
  // Neck folds and a blunt, slightly hooked beak.
  g.oval(0,0,0,1,1,1,cream,28,22,(a,b,d)=>{
    const r=.175+.022*sin(24*d)
    return [r*a,-.009+b*r+.048*d,.997+d*.42,b<.07?cream:ochre]
  })
  g.oval(0,0,0,1,1,1,cream,64,38,(a,b,d,s,t)=>{
    const jaw=1-.19*Math.max(d,0)
    const chin=b<-.36
    const c=d>.78?(chin?cream:ochre):scales(s*16,t*9,b)
    return [.251*a*jaw,.074+.223*b-.049*d*d,1.317+d*(chin?.307:.338),c]
  })
  g.tube(Array.from({length:19},(_,i)=>{
    const a=(i/18-.5)*2.36
    return [.195*sin(a),-.059+.036*sin(a)**2,1.34+.274*cos(a),.009]
  }),dark,6,[0,1,0])
  for(const e of [-1,1]){
    g.oval(e*.197,.126,1.456,.058,.069,.076,ochre,20,12)
    g.oval(e*.22,.126,1.466,.046,.055,.059,tint(0x221912),22,14)
    g.oval(e*.239,.13,1.487,.032,.042,.041,tint(0x091520))
    g.oval(e*.261,.153,1.506,.009,.011,.013,tint(0xf1ffff))
    g.oval(e*.063,.078,1.627,.009,.012,.017,dark)
    for(const rear of [false,true]){
      const offset=g.pos.length/3
      g.patch(28,38,(s,t)=>{
        const u=s*TAU,k=rear?.575:1.32
        const span=t*k
        const width=pow(Math.max(.00002,1-t*t),.57)*(.169+.103*sin(PI*t))
        const sweep=rear?.56*t:.62*t*t-.071*sin(PI*t)
        const z=(rear?-.497:.574)-sweep+cos(u)*width*(rear?.74:1)
        const y=-.076+(sin(u)*width*(.58-.39*t))-.075*t-.037*t*t
        const x=e*((rear?.365:.451)+span)
        const c=scales(s*10,t*(rear?5:11),sin(u)+.41*cos(u))
        return [x,y,z,c]
      })
      flippers.push([offset,g.pos.length/3,rear?2:1])
    }
  }
  const geo=g.build(),joint=new Float32Array(geo.attributes.position.count)
  for(const [from,to,kind] of flippers)joint.fill(kind,from,to)
  geo.setAttribute('joint',new T.BufferAttribute(joint,1))
  return geo
}
