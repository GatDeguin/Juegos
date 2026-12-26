import * as T from 'three'
import {TAU,Sculpt,random,tint,mul} from './geometry.js'
import {sponge,plates,antlers,arch,gorgonian} from './colonies.js'
const {sin,cos,abs}=Math
const span=14
export function bed(x,z){
  const u=z*TAU/(8*span)
  const ripple=.046*cos(196*u+2*sin(x*1.63)+sin(9*u))
  return -4.48+Math.max(0,abs(x)-3)*.16+sin(u*16+x*.78)*.14+sin(u*7-x*.58)*.32+ripple
}
export function garden(id){
  const g=new Sculpt(true),rand=random(9602+id*9127)
  const regions=[]
  function mark(tag){
    while(regions.length<g.pos.length/3)regions.push(tag)
  }
  const pick=a=>a[Math.floor(rand()*a.length)]
  const flora=random(2001+id*149)
  const fans=random(id*3229+489)
  function rock(x,y,z,w,h,b,c,detail=9){
    const a=rand()*30
    const high=w>1.32&&detail>6
    const rows=high?14:detail===6?4:8,cols=high?21:detail
    const color=c.map((v,i)=>v*.45+[.34,.32,.27][i])
    g.oval(x,y,z,w,h,b,c,cols,rows,(u,v,d,s,t)=>{
      const ridge=sin(13*v+2.1*u+d*2.6+a)
      const seam=abs(sin(7*v+u*2+d*2.11+a))**.4
      const k=.94+.124*sin(7*u+4*v+a)*cos(4*d-v)+.104*sin(5*d-4*v)+.126*(seam-.6)+.05*ridge
      return [x+w*u*k,y+h*(Math.sign(v)*Math.pow(abs(v),.83)+.075*u)*k,z+b*d*k,
        mul(color,.41+.54*t+.085*ridge+.24*seam)]
    })
    mark(1)
  }
  function leaves(x,y,z,size){
    const c=tint(pick([0x20c689,0x32bb91,0x8bc643,0x18b8a5,0x379686]))
    for(let i=0;i<12;i++){
      const a=i*2.4,h=(.24+rand())*size,w=(.024+rand()*.064)*size
      g.patch(2,7,(s,t)=>{
        const width=(s*2-1)*w*sin(.14+t*2.99),r=size*.43*t*t+.09*size+.073*t*sin(8*t+i)
        return [x+cos(a)*r+sin(a)*width,y+t*h-abs(width)*.43-.21*size*t*t*t,z+sin(a)*r-cos(a)*width,mul(c,.32+.73*t+s*.18)]
      },false)
    }
    mark(3)
  }
  function plant(kind,x,y,z,size,palette,tag){
    kind(g,x,y,z,size,tint(pick(palette)),flora)
    mark(tag)
  }
  g.patch(104,88,(s,t)=>{
    const x=(.5-s)*30,z=-t*span,w=z-id*span
    const edge=Math.max(0,abs(x)-3)*.16
    const ripple=.038*cos(11*w+2*sin(x*1.63)+sin(w*.53))
    const y=bed(x,w)
    return [x,y,z,tint(0xffedb6,Math.max(.38,.95-edge*.48)+ripple*1.6)]
  },false)
  mark(0)
  for(const side of [-1,1]){
    for(let i=0;i<8;i++){
      const z=-rand()*span,w=2+rand()*4.3
      const h=1+rand()**2*13
      const x=side*(9+rand()*5+w*.76)
      for(let j=0;j<3;j++)rock(x+rand(),-4+j*h*.46,z,w*(1-.17*j),h*.55+1,w*.82,
        tint(pick([0x235070,0x386485,0x185066,0x45647d])))
    }
    for(let i=0;i<24;i++){
      const z=-rand()*span
      const off=rand()**1.6*5.5,x=side*(5.26+off)
      const h=.32+off*.85+rand()*1.25
      const w=.6+rand()*1.23
      const y=-4.28+h
      rock(x,-4.35,z,w,h,w*.87,tint(pick([0x3c7980,0x395470,0x487587,0x585575,0x227478])))
      const size=(.72+rand()*.93)*Math.min(1,h)
      const k=rand()
      if(k<.23)plant(antlers,x,y-.38,z,size,[0xff694b,0xff9663,0xff9758,0xf75a88],2)
      else if(k<.44)plant(sponge,x,y-.39,z,size,[0xff9f26,0xff6431,0xe15c99,0xa367de],4)
      else if(k<.77)plant(plates,x,y-.32,z,size,[0xffaa51,0x52dcaa,0xf8799f,0xff765d],5)
      else leaves(x,y-.34,z,size*1.17)
      if(i%2===0){
        const ra=.53+.26*flora(),rz=z+.36*flora()
        const near=side*(3.86+1.23*flora()+.38*sin(z))
        const base=bed(near,rz-id*span)
        rock(near,base-.07,rz,ra,.48*ra,ra*.81,tint(0x887553))
        plant(i%4===0?sponge:plates,near,base+ra*.19,rz,ra,[0xe6c795,0xc37260,0xaf9171,0x80ad86],i%4===0?4:5)
      }
    }
    for(let i=0;i<5;i++){
      const z=-(i+.18+.64*fans())*span/5
      const x=side*(5.28+fans()*.45)
      const h=1.45+2.38*fans()
      const size=Math.min(h*.82,1.89)
      rock(x,-4.49,z,1.1,h,.97,tint(0x817065))
      gorgonian(g,x-.28*side,h-4.86,z+.19,size,fans)
      mark(6)
    }
    for(let i=0;i<21;i++){
      const x=side*(2.45+rand()*3.1),z=-rand()*span
      const y=bed(x,z-id*span)
      if(i%3===0)leaves(x,y-.17,z,.51+rand()*.86)
      else rock(x,y-.083,z,.35+rand()*.64,.24+rand()*.65,.63,tint(pick([0x548995,0x5e7283,0xae9d88])))
    }
  }
  if(id===2||id===4||id===7)arch(g,id,mark)
  for(let i=0;i<148;i++){
    const x=(rand()-.5)*10,z=-rand()*span,r=.028+rand()**3*(.089+abs(x)*.037)
    rock(x,bed(x,z-id*span)-r*rand()*.26,z,r,r*.72,r*.74,tint(pick([0x8c8a87,0x46726a,0xffecd3])),6)
  }
  const geometry=g.build()
  geometry.setAttribute('region',new T.Float32BufferAttribute(regions,1))
  return geometry
}

function unpack([index,position,normal,color,region,low]){
  const geometry=new T.BufferGeometry()
  geometry.userData.low=low
  geometry.setIndex(new T.BufferAttribute(index,1))
  geometry.setAttribute('position',new T.BufferAttribute(position,3))
  geometry.setAttribute('normal',new T.BufferAttribute(normal,3))
  geometry.setAttribute('color',new T.BufferAttribute(color,3))
  geometry.setAttribute('region',new T.BufferAttribute(region,1))
  return geometry
}

function eelgrass(make){
  // Seven blades with separate tips per alpha-tested card, animated from pinned roots.
  const canvas=document.createElement('canvas')
  canvas.width=256;canvas.height=512
  const ctx=canvas.getContext('2d')
  for(let i=-3;i<=3;i++){
    const x=128+i*9,top=25+41*abs(i)+27*sin(i*6.3)
    const gradient=ctx.createLinearGradient(x,512,x,top)
    gradient.addColorStop(0,'#21414f');gradient.addColorStop(.58,'#91dccc');gradient.addColorStop(1,'#fffee1')
    ctx.fillStyle=gradient
    ctx.beginPath()
    ctx.moveTo(x-6,512)
    ctx.bezierCurveTo(x-30,290,x+i*37,top+90,x+i*28,top)
    ctx.bezierCurveTo(x+i*40,top+64,x-8,290,x+6,512)
    ctx.fill()
  }
  const mat=make('FOLIAGE')
  mat.uniforms.frond={value:new T.CanvasTexture(canvas)}
  const plane=new T.PlaneGeometry(1,1,1,6).translate(0,.5,0)
  plane.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(plane.attributes.position.count*3).fill(1),3))
  const tmp=new T.Object3D(),color=new T.Color()
  return id=>{
    const rng=random(786*id+976),grass=new T.InstancedMesh(plane,mat,420)
    for(let i=0;i<grass.count;i++){
      const x=(i%2?1:-1)*(2.19+3.67*rng()),z=-span*rng()
      const h=(.42+1.25*rng())*(1-.58*sin(z*.95+x))*(abs(x)-1.45)*.36
      tmp.position.set(x,bed(x,z-id*span)-.053,z)
      tmp.scale.set(.27+h*.41,h,1)
      tmp.rotation.set(rng()*.27,TAU*rng(),.42*(rng()-.5))
      tmp.updateMatrix()
      grass.setMatrixAt(i,tmp.matrix)
      grass.setColorAt(i,color.setRGB(.17+rng()*.48,.62+rng()*.35,.24+rng()*.42))
    }
    return grass
  }
}
export function reef(scene,make,tiles=[]){
  const material=make('REEF'),grass=eelgrass(make)
  const parts=Array.from({length:8},(_,i)=>new T.Mesh(tiles[i]?unpack(tiles[i]):garden(i),material))
  parts.forEach((part,i)=>{
    const near=part.geometry,far=new T.BufferGeometry()
    for(const [key,attr] of Object.entries(near.attributes))far.setAttribute(key,attr)
    far.setIndex(new T.BufferAttribute(near.userData.low,1))
    near.computeBoundingSphere()
    far.boundingSphere=near.boundingSphere
    part.userData={near,far}
    part.add(grass(i))
  })
  scene.add(...parts)
  return distance=>{
    for(let i=0;i<parts.length;i++){
      const dz=distance-i*span
      parts[i].position.z=dz-Math.floor((dz-2*span)/(span*parts.length)+1)*span*parts.length
      const part=parts[i]
      part.visible=part.position.z>-50
      part.geometry=part.position.z< -24||part.position.z>16?part.userData.far:part.userData.near
    }
  }
}
