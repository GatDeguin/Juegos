import * as T from 'three'
import {TAU,tint} from './geometry.js'

const {sin,cos,abs,exp,PI}=Math
const smooth=T.MathUtils.smoothstep
const mix=(a,b,u)=>a+(b-a)*u
const ridge=x=>exp(-x*x)
const curved=x=>Math.sign(x)*abs(x)**.84
const N=12,M=4*N
const edge=[-.048,-.026,-.001,.025,.05]
const web=[-.09,-.101,-.108,-.11,-.098]
const lengths=[.066,.081,.09,.083,.067]
const spread=[-.28,-.111,.033,.185,.35]

// Each palm row has four half-circles on the back and four on the underside.
// The last row divides into four closed rings. A side opening feeds the thumb.
export function sewGlove(g){
  const start=g.pos.length/3,attrs=[],bones=[]
  const base=tint(0x183f52)
  function vertex(x,y,z,id,u,up,across){
    attrs.push(id,u,up,across)
    return g.point(x,y,z,base)
  }
  function join(a,b,slot=false){
    for(let i=0;i<a.length;i++){
      if(slot&&i>=M-3&&i<M+3)continue
      const k=(i+1)%a.length
      g.idx.push(a[i],a[k],b[i],a[k],b[k],b[i])
    }
  }
  const rows=[]
  const stations=[.032,.016,-.005,-.016,-.026,-.036,-.046,-.056,-.066,
    -.076,-.081,-.086,-.091,-.095,-.099,-.102,-.105]
  for(const [j,z] of stations.entries()){
    const knuckle=smooth(j,8,14),split=smooth(j,12,16)
    const wrist=smooth(j,0,4)
    const width=.049-.004*wrist+.007*smooth(j,3,9)-.002*smooth(j,10,16)
    const ring=[]
    for(let i=0;i<2*M;i++){
      const index=Math.min(i,2*M-i),side=i<=M?1:-1
      const f=Math.min(3,Math.floor(index/N)),s=index/N-f
      const q=index/M*2-1
      const local=-curved(cos(PI*s)),dome=curved(sin(PI*s))
      const across=mix(q,(f+(1+local)*.5)/2-1,split)
      const x=mix(width*across,mix(edge[f],edge[f+1],.5+.5*local),knuckle)
      const depth=z+(mix(web[f],web[f+1],.5+.5*local)+.105)*smooth(j,8,16)
      const arc=Math.sqrt(Math.max(0,1-abs(across)**(2.25+1.1*wrist)))
      let h=(.0425-.0105*wrist-.011*smooth(j,2,14))*arc
      const mound=ridge((j-12.4)/2.25)
      h+=.0041*dome*dome*mound+.0014*ridge((j-9)/3.5)*dome
      const heel=.006*ridge((q-.52)/.37)*ridge((j-6)/4.6)
      const center=(.0023-.004*q*q)*wrist-.003*ridge((q+.91)/.28)*knuckle
      const y=mix(center+side*h-(side<0?heel:0),.002+side*.0142*dome,split)
      ring.push(vertex(x,y,depth,6,-depth,side*arc,across))
    }
    if(j)join(rows[j-1],ring,j>3&&j<=9)
    rows.push(ring)
  }
  function digit(f,previous,x,y,z,r){
    const l=lengths[f],thumb=f===4
    bones.push(new T.Vector4(x,y,z,l))
    for(let j=1;j<=36;j++){
      const u=j/36
      const mid=thumb?.49:.44,end=thumb?1.4:.745
      const fold=ridge((u-mid)/.07)+.72*ridge((u-end)/.06)
      const crease=ridge((u-mid+.073)/.026)+ridge((u-end+.062)/.024)
      const taper=1-.195*u+.071*fold-.033*crease+.07*ridge((u-.842)/.089)
      const cap=Math.sqrt(1-(Math.max(0,u-.86)/.14)**2)
      const w=r*taper*cap,h=(r+.001)*taper*cap
      const a=thumb?.36:0
      const t=u*l
      const row=Array.from({length:N*2},(_,i)=>{
        const v=i*TAU/(2*N),q=-curved(cos(v)),up=curved(sin(v))
        const offset=w*q+(thumb?.002:0)*sin(PI*u)
        const skew=thumb?0:(web[f+1]-web[f])*.5*q*(1-smooth(u,0,.29))
        return vertex(x+offset*cos(a)+t*sin(a),y+up*h+.0015*fold-.002*u*u,
          z-t*cos(a)+offset*sin(a)+skew,f+1,u,up,q)
      })
      join(previous,row)
      previous=row
    }
  }

  const last=rows.at(-1)
  for(let i=0;i<4;i++){
    const root=Array.from({length:2*N},(_,k)=>last[k<=N?i*N+k:2*M-(i+2)*N+k])
    digit(i,root,(edge[i]+edge[i+1])*.5,.002,(web[i]+web[i+1])*.5,(edge[i+1]-edge[i])*.477)
  }
  const opening=[]
  for(let i=0;i<3;i++)opening.push(rows[9][M-i])
  for(let j=9;j>3;j--)opening.push(rows[j][M-3])
  for(let i=-3;i<3;i++)opening.push(rows[3][M+i])
  for(let j=3;j<9;j++)opening.push(rows[j][M+3])
  for(let i=3;i>0;i--)opening.push(rows[9][M+i])
  let seam=opening
  for(const [x,y,z,a,w,h] of [
    [.052,-.006,-.05,1.29,.027,.018],[.058,-.009,-.058,.92,.022,.018],
    [.063,-.011,-.068,.64,.018,.017],[.067,-.012,-.077,.36,.016,.016]
  ]){
    const ring=Array.from({length:2*N},(_,i)=>{
      const v=i*TAU/(2*N),q=-curved(cos(v)),up=curved(sin(v))
      return vertex(x+w*q*cos(a),y+h*up,z+w*q*sin(a),6,-z,up,1)
    })
    join(seam,ring)
    seam=ring
  }
  digit(4,seam,.067,-.012,-.077,.0156)

  const joints=bones.map(()=>new T.Vector4())
  function pose(pull,reach,t,fingers=null,weight=0){
    bones.forEach(({w:l},i)=>{
      const thumb=i===4
      let curl=thumb?.16+.13*pull+.52*reach:
        .115+.155*pull+.046*(3-i)+.038*sin(t-i*.51)+reach*(.73-.047*i)
      if(fingers)curl=mix(curl,.09+(thumb?.62:.78)*fingers[i],weight)
      // Solve a two-link chain to a target, sharing the bend with the distal joint.
      const a=.46*l,b=l-a,forward=l*(1-.57*curl*curl),down=l*curl*.84
      const bend=Math.acos(T.MathUtils.clamp((forward*forward+down*down-a*a-b*b)/(2*a*b),-1,1))
      const base=Math.atan2(down,forward)-Math.atan2(b*sin(bend),a+b*cos(bend))
      const fan=spread[i]*(1.15-.39*pull-.52*reach)+.018*sin(t+i)
      joints[i].set(base,thumb?bend:bend*.82,thumb?0:bend*.46,thumb?fan-.36:fan)
    })
  }
  function bind(geo){
    const data=new Float32Array(geo.attributes.position.count*4)
    data.set(attrs,start*4)
    geo.setAttribute('panel',new T.BufferAttribute(data,4))
  }
  return {bones,joints,pose,bind}
}
