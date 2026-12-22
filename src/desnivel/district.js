import {bank,center,half,elevation} from './race.mjs'

// Detalles del circuito fuera de la línea de carrera. El patrón local
// depende del lugar para conservar las mismas plantas al repetir una toma.
export function botanical(c,w,h){
  let seed=17
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const ellipse=(x,y,a,b,theta,color)=>{
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,theta,0,Math.PI*2);c.fill()
  }
  for(let i=0;i<1150;i++){
    const x=rnd()*w,y=h*(.96-.59*rnd()-.18*Math.cos(x*.016)**2)
    const d=9+rnd()*17
    const tone=(1-y/h)*36+rnd()*19
    ellipse(x,y,d,d*.64,rnd()*6,'hsl('+(73+rnd()*46)+' 55% '+(7+tone*.71)+'%)')
    ellipse(x-3,y-3,2,d*.42,rnd()*5,'rgba(230,236,157,.32)')
  }
  for(let i=0;i<58;i++){
    const x=rnd()*w,y=h*(.6-.39*rnd())
    const size=16+rnd()*18
    const pink=i%6===0
    for(let j=0;j<48;j++){
      const q=j*2.4,r=Math.sqrt(j)*size/7
      const px=x+r*Math.sin(q),py=y+r*Math.cos(q)
      ellipse(px,py,6+rnd()*4,4+rnd()*3,q,'hsl('+(pink?346:4)+' 82% '+(26+42*rnd())+'%)')
      if(j%4===0)ellipse(px,py,2,2,q,'#ffd88a')
    }
  }
}

export function wrought(g,s,x,X,y,Y,side){
  // Un aro con alma y dos collares de bronce por módulo de forja.
  const p=(angle,r)=>{const u=.5+r*Math.cos(angle)
    return [x+(X-x)*u-side*.015,y+(Y-y)*u+.68+r*Math.sin(angle),-s-u]}
  for(let j=0;j<14;j++){
    const a=j*Math.PI/7,b=(j+1)*Math.PI/7
    g.quad('plain',p(a,.169),p(b,.169),p(b,.143),p(a,.143),0x4a4a3e)
  }
  if(s%2===0){
    for(const [height,w,d,tint] of [[.24,.154,.14,0x252d2d],[.35,.123,.042,0x9c7349],
      [.94,.13,.066,0x253330],[1.108,.142,.045,0x937b59],[1.161,.093,.056,0x233330]]){
      g.box(x,y+height,-s,w,d,w,tint)
    }
  }
}

export function scattered(g,s,x,X,y,Y,side,steps){
  for(let i=0;i<5;i++){
    const t=.5+.477*Math.sin(s*84.2+i*2.3)
    const d=.18+.77*Math.cos(s*55.3+i*1.3)**6
    const cx=x+(X-x)*t-side*d,cz=-s-t
    const cy=y+(Y-y)*(steps?Math.floor(t*2)/2:t)+.017
    const width=.019+.025*Math.sin(s*43+i)**2
    const tone=[0xbf7f32,0x6e4723,0xe8ad45,0x93752d,0x67652f][i]
    g.quad('plain',[cx-width,cy,cz-.016],[cx+.015,cy+.017,cz-.066],
      [cx+width,cy+.003,cz+.01],[cx-.02,cy+.018,cz+.064],tone)
  }
}


// Buhardillas construidas sobre la pendiente real de cada azotea.
export function dormers(g,x,z,top,w,d,side){
  const x0=x+side*w*.16
  const front=x0-side*.08,back=x0+side*w*.19
  for(const f of [.27,.74]){
    const c=z-f*d
    for(const j of [-1,1]){
      const a=c+.87*j,b=c+.68*j
      g.quad('plain',[front,top+.91,a],[back,top+2.05,a],[back,top+2.28,a],[front,top+2.28,a],0xc2a581)
      g.quad('tiles',[front-.2*side,top+2.27,a],[back+.48*side,top+2.27,a],
        [back+.48*side,top+2.81,c],[front-.2*side,top+2.81,c],0xbca797,[0,0,.72,.256])
      g.box(x0+side*w*.09,top+2.245,a,.19*w+.66,.099,.105,0x594e42)
      g.box(front,top+1.57,b,.16,1.41,.16,0xe9cba1)
    }
    g.quad('plain',[front,top+2.23,c-.89],[front,top+2.23,c+.89],[front,top+2.8,c],[front,top+2.8,c],0xc6a080)
    g.box(x0,top+1.58,c,.089,1.38,1.36,0x24353c)
    g.box(front-side*.043,top+.93,c,.31,.12,1.73,0x937863)
    g.box(front-side*.05,top+2.25,c,.21,.086,1.97,0x715240)
    g.box(front,top+1.58,c,.1,1.38,.057,0xa28d76)
    for(const h of [.98,1.71,2.22])g.box(front,top+h,c,.17,.07,1.51,0xe3c9aa)
  }
  g.box(x+w*.5*side,top+3,z-d/2,.21,.18,d+.12,0x833e2e)
  const stack=x+w*.5*side+1.5*side
  for(const j of [-1,1]){
    const k=stack+j*.225
    g.box(k,top+4.29,z-d*.7,.27,.5,.29,0x743e2c)
    g.box(k,top+4.56,z-d*.7,.32,.106,.34,0x482d23)
  }
}

// Cuelgan desde la arista del muro. El volumen se separa de la piedra
// a medida que las guías se alargan sin cruzar el borde de la pista.
export function vine(g,z,sign,length){
  const t=.5+.5*Math.sin(z*.8)
  for(let j=0;j<4;j++){
    const w=1+j*.36,h=length*(.42+.18*j)*(.7+t*.39)
    const k=z+1.51*Math.sin(j*7.68+z)
    const point=(u,v)=>{
      const s=-(k+u*w),edge=sign*half(s)
      const x=center(s)+edge+sign*(.38-.048*j-.075-.084*v)
      return [x,elevation(s)+bank(s,edge)+6.14-v*h,-s]
    }
    g.quad('ivy',point(-1,0),point(1,0),point(.87,1),point(-.9,1),
      [0xc2bc95,0xd9c892,0xe8dcaf,0xffffff][j],j%2?[0,1,1,0]:[1,1,0,0])
  }
}

export function gable(g,x,z,top,w,side){
  const mid=x+side*w*.5
  // Bordes de zinc, óculo con jambas y lamas de ventilación.
  for(const sign of [-1,1]){
    const e=mid+sign*w*.5
    g.quad('plain',[e,top,z+.027],[mid,top+3,z+.027],[mid,top+2.82,z+.027],[e,top-.19,z+.027],0xd8c2a8)
    g.quad('plain',[e,top,z+.028],[mid,top+3,z+.028],[mid,top+3.072,z+.028],[e,top+.072,z+.028],0x5a4233)
  }
  const pt=(i,r,offset)=>[mid+r*Math.sin(i*Math.PI/10),top+1.34+r*Math.cos(i*Math.PI/10),z+offset]
  for(let j=0;j<20;j++){
    g.quad('plain',pt(j,.61,.046),pt(j+1,.61,.046),pt(j+1,.47,.1),pt(j,.47,.1),0xf2dabc)
    g.quad('plain',pt(j,.47,.036),pt(j+1,.47,.036),pt(j+1,0,.036),pt(j,0,.036),0x271f1a)
  }
  for(let j=-3;j<=3;j++){
    const h=j*.12,l=Math.sqrt(.205-h*h)
    g.quad('plain',[mid-l,top+1.34+h,z+.059],[mid+l,top+1.34+h,z+.059],
      [mid+l,top+1.4+h,z+.059],[mid-l,top+1.4+h,z+.059],0x796450)
  }
}
