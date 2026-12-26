import * as T from 'three'
import {random} from './geometry.js'

// A seamless texture packs refracted light, surface height noise and fine grit.
function texture(data){
  const tex=new T.DataTexture(data,512,512)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true
  return tex
}
export function patterns(maps){
  if(maps)return {wave:texture(maps[0]),detail:texture(maps[1]),stone:texture(maps[2])}
  const rand=random(552),N=512,buf=new Uint8Array(N*N*4)
  const cells=Array.from({length:1024},()=>[rand(),rand()])
  const fade=x=>x*x*(3-2*x)
  function noise(u,v,n){
    u*=n;v*=n
    const x=Math.floor(u),y=Math.floor(v),s=fade(u-x),t=fade(v-y)
    const at=(a,b)=>cells[((x+a+n)%n)+((y+b+n)%n)*n][0]
    return ((1-s)*at(0,0)+s*at(1,0))*(1-t)+((1-s)*at(0,1)+s*at(1,1))*t
  }
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const u=x/N,v=y/N,i=(y*N+x)*4
    let a=9*u+.68*noise(u,v,8)+.25*noise(u,v,16),b=9*v+.85*noise(1-v,u,8)
    const ix=Math.floor(a),iy=Math.floor(b)
    let first=10,second=10
    for(let j=iy-1;j<=iy+1;j++)for(let k=ix-1;k<=ix+1;k++){
      const p=cells[((j+9)%9)*9+((k+9)%9)]
      const d=(k+p[0]-a)**2+(j+p[1]-b)**2
      if(d<first){second=first;first=d}
      else if(d<second)second=d
    }
    buf[i]=255*Math.exp(-12*(second-first))
    buf[i+1]=255*(.51*noise(u,v,4)+.26*noise(u,v,8)+.15*noise(u,v,16)+.08*noise(u,v,32))
    buf[i+2]=rand()*255
    buf[i+3]=255
  }
  const map=texture(buf)
  // Build a second periodic normal / height / roughness map from the fBm field.
  const relief=new Uint8Array(N*N*4)
  const index=(x,y)=>4*(((x+N)%N)+N*((y+N)%N))
  function h(x,y){
    const c=index(x,y)
    return .72*buf[c+1]+.18*buf[index(x*3,y*3)+1]+.07*buf[index(x*8,y*8)+1]+.03*buf[c+2]
  }
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=index(x,y),dx=(h(x-1,y)-h(x+1,y))*.12,dy=(h(x,y-1)-h(x,y+1))*.12
    const f=127/Math.sqrt(1+dx*dx+dy*dy)
    relief[i]=128+dx*f
    relief[i+1]=128+dy*f
    relief[i+2]=h(x,y)
    relief[i+3]=Math.min(255,70+.54*buf[i+1]+.2*buf[i+2])
  }
  const detail=texture(relief)
  return {wave:map,detail,stone:limestone()}
}

// A periodic relief map with a coarser mineral field in alpha. The pitted
// grain is sampled again at polyp scale on the living part of the reef.
function limestone(){
  const rand=random(10204),n=512,size=n*n
  const base=new Float32Array(128*128),h=new Float32Array(size)
  const rgba=new Uint8Array(4*size)
  for(let i=0;i<base.length;i++)base[i]=rand()-.5
  function sample(x,y,scale){
    const m=scale-1
    const ix=Math.floor(x*scale),iy=Math.floor(y*scale)
    const a=(iy&m)*128,b=((iy+1)&m)*128
    const k=ix&m,l=(ix+1)&m
    let u=x*scale-ix,v=y*scale-iy
    u*=u*(3-2*u);v*=v*(3-2*v)
    return (base[a+k]*(1-u)+base[a+l]*u)*(1-v)+(base[b+k]*(1-u)+base[b+l]*u)*v
  }
  for(let i=0;i<size;i++){
    const x=(i%n)/n,y=Math.floor(i/n)/n
    const warp=sample(x,y,8)*.081+sample(x,y,32)*.011
    const a=x+.81*warp,b=y+warp
    const mineral=.81*sample(a,b,4)+.53*sample(a,b,8)+.36*sample(a,b,16)
    const grit=.45*sample(a,b,32)+.3*sample(a,b,64)+.22*sample(x,y,128)
    const crack=Math.max(0,1-18*Math.abs(mineral+.25*grit))
    const pits=Math.max(0,-.11-grit)*1.05
    h[i]=.53+.36*mineral+.55*grit-.22*crack-pits+.057*(rand()-.5)
    rgba[i*4+3]=Math.min(255,Math.max(0,128+mineral*207+grit*137))
  }
  for(let i=0;i<size;i++){
    const x=i%n,y=i-x
    const u=(h[y+((x-1)&511)]-h[y+((x+1)&511)])*5
    const v=(h[(i-n)&(size-1)]-h[(i+n)&(size-1)])*5
    const scale=127/Math.sqrt(1+u*u+v*v)
    rgba[i*4]=128+u*scale
    rgba[i*4+1]=128+v*scale
    rgba[i*4+2]=Math.max(0,Math.min(255,h[i]*255))
  }
  return texture(rgba)
}
