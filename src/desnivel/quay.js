import {center,half,elevation} from './race.mjs'

export const bridges=[988,1146,1299]
export const bridgeStart=s=>center(s)+half(s)+.5
export const bridgeHeight=s=>s===988?7.9:s===1146?6.55:5.2
export function viaduct(g,s){
  const x=bridgeStart(s),z=-s
  const crown=bridgeHeight(s)
  const top=crown+1.2
  const stone=0xb59679
  for(let i=0;i<8;i++){
    const a=x+i*13
    g.box(a,(top-2)/2,z,2.6,top+2,5.93,stone,'stone')
    g.box(a,0,z,3.25,3.96,7.2,0x776b5a,'stone')
    for(const h of [1.97,top-.44,top+.24])g.box(a,h,z,3.2,.31,6.7,0xe8c497)
    const point=(j,edge,d)=>[a+6.5+5.36*Math.cos(Math.PI*j/16),edge===2?top:
      1.37+(crown-1.37)*Math.sin(Math.PI*j/16)-edge*.54,z+d]
    for(let j=0;j<16;j++){
      g.quad('stone',point(j,0,2.6),point(j+1,0,2.6),point(j+1,2,2.6),point(j,2,2.6),stone,[j/6,0,(j+1)/6,1])
      g.quad('stone',point(j,1,2.67),point(j+1,1,2.67),point(j+1,0,2.67),point(j,0,2.67),j%2?0xfcc78e:0xffe2b9,[.1,0,.39,.17])
      g.quad('stone',point(j,1,2.67),point(j+1,1,2.67),point(j+1,1,-2.66),point(j,1,-2.66),0x786552)
    }
    g.box(a+6.5,top+.19,z,13,.4,5.65,0xc4ac90)
    g.box(a+6.5,top+.71,z+2.6,13,.74,.35,0xb09774,'stone')
    g.box(a+6.5,top+1.1,z+2.6,13,.13,.49,0xf2dfc0)
    g.box(a,top+1.12,z+2.6,1.04,2.02,1,0x8b7354,'stone')
    g.box(a,top+2.78,z+2.6,.12,1.39,.12,0x263533)
    g.box(a,top+3.61,z+2.6,.45,.51,.45,0xffdf86,'lantern')
    g.box(a,top+3.94,z+2.6,.6,.14,.6,0x263533)
  }
}

// A continuous barrel vault follows the grade. The right wall is pierced
// by a row of segmental arches, with a stone reveal around each opening.
export function arcade(g,s){
  const shell=(d,i)=>{
    const theta=i*Math.PI/20,r=half(d)+.67
    return [center(d)+Math.cos(theta)*r,elevation(d)+3.65+Math.sin(theta)*r,-d]
  }
  for(let i=0;i<20;i++){
    g.quad('stone',shell(s,i),shell(s+1,i),shell(s+1,i+1),shell(s,i+1),
      0xac8664,[s/5,i/6,(s+1)/5,(i+1)/6])
  }
  for(let i=0;i<4;i++){
    const a=s+i/4,b=a+.25
    const point=(d,h,dx=0)=>[center(d)+half(d)+.5+dx,elevation(d)+h,-d]
    const edge=t=>3.58+2.3*Math.sqrt(Math.max(0,1-((t%8-4)/3.51)**2))
    const A=edge(a),B=edge(b)
    g.quad('stone',point(a,A),point(b,B),point(b,7),point(a,7),0xb99c76,[a/4,A/4,b/4,1.75])
    g.quad('stone',point(a,A),point(b,B),point(b,B,.98),point(a,A,.98),0xe2c099,[a/4,0,b/4,.24])
    g.quad('stone',point(a,A,-.036),point(b,B,-.036),point(b,B+.28,-.036),point(a,A+.28,-.036),
      i%2?0xd9be96:0xffdda6,[0,.17,.11,.34])
  }
}
