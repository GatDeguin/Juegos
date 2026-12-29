import {bay,village} from './bay.js'
import * as T from 'three'
import { LENGTH, WIDTH, gates, cones, track, grade, clamp } from './route.js'
import { rider } from './rider.js'
import { fallPose } from './fall.js'
import { rayScene } from './rays.js'
import { atmosphere, sunDir } from './atmosphere.js'
import { film } from './film.js'
import { ocean } from './ocean.js'
import { surfaces, meadow, randomSource } from './surfaces.js'
import { fabric, pennant, particles, gravel } from './dynamics.js'
import { headland, islands, rockUV, stacks } from './headland.js'
import { coastalTrunk } from './trunk.js'
import { roadsideShrubs } from './shrubs.js'

const V=(x,y,z)=>new T.Vector3(x,y,z)
const pt=(s,x,y=0)=>{const p=track(s,x,y);return V(p.x,p.y,p.z)}
const plus=(p,x,y,z)=>V(p.x+x,p.y+y,p.z+z)
const shade=(c,f)=>new T.Color(c).multiplyScalar(f)
const TAU=2*Math.PI
// Una malla por material y tramo para mantener el número de llamadas acotado.
class Batch {
  pos=[];rgb=[];uv=[]
  tri(a,b,c,col,facets=false){
    const color=new T.Color(col)
    if(facets)color.multiplyScalar(.9)
    for(const p of [a,b,c]){
      this.pos.push(p.x,p.y,p.z);this.rgb.push(color.r,color.g,color.b)
    }
  }
  quad(a,b,c,d,col,facet=false){this.tri(a,b,c,col,facet);this.tri(c,d,a,col,facet)}
  strip(s,t,x,w,y,c){
    this.quad(pt(s,x-w/2,y),pt(s,x+w/2,y),pt(t,x+w/2,y),pt(t,x-w/2,y),c)
  }
  // Troncos, ramas y postes entre dos puntos arbitrarios
  rod(a,b,r,t,c,n=5){
    const axis=b.clone().sub(a).normalize()
    const right=V(0,0,1).cross(axis).normalize(),up=axis.clone().cross(right)
    const dir=i=>right.clone().multiplyScalar(Math.cos(i*TAU/n)).addScaledVector(up,Math.sin(i*TAU/n))
    for(let i=0;i<n;i++){
      const d=dir(i),e=dir(i+1)
      this.quad(a.clone().addScaledVector(d,r),a.clone().addScaledVector(e,r),
        b.clone().addScaledVector(e,t),b.clone().addScaledVector(d,t),c,true)
    }
  }
  lump(p,rx,ry,rz,col,rng,n=8){
    const top=plus(p,0,ry,0),bottom=plus(p,0,-ry,0), ring=[]
    for(let i=0;i<n;i++){
      const t=i*TAU/n, k=.75+.45*rng()
      ring.push(plus(p,Math.cos(t)*rx*k,(rng()-.45)*.75*ry,Math.sin(t)*rz*k))
    }
    for(let i=0;i<n;i++){
      const a=ring[i],b=ring[(i+1)%n]
      this.tri(b,a,top,col,true);this.tri(a,b,bottom,col,true)
    }
  }
  mesh(group,options={},cast=true){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    if(this.uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    geo.computeVertexNormals()
    const mat=options.isMaterial?options:new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,...options})
    const obj=new T.Mesh(geo,mat)
    obj.castShadow=cast&&!mat.transparent
    obj.receiveShadow=!!mat.isMeshStandardMaterial
    group.add(obj)
    return obj
  }
}
function tree(b,s,x,h,rng,plants,detailGroup){
  b.rays.tree(s,x,h)
  const leaves=randomSource(99291+s*83+Math.round(x*207))
  const rotation=leaves()*Math.PI*2,width=.74+leaves()*.49,tilt=(leaves()-.5)*.11
  const tint=[0x95ad79,0x91be97,0x7f9f83,0xb4bf80][Math.floor(leaves()*4)]
  const tuft=(o,w,h)=>{
    for(let j=0;j<5;j++){
      const a=rotation+j*2.4+leaves()*.23,dx=Math.cos(a)*w,dz=Math.sin(a)*w
      const u0=(Math.floor(leaves()*3)+.01)/3
      const center=plus(o,dx*.54,-h*.58,dz*.54)
      plants.push(plus(center,dz,0,-dx),plus(center,-dz,0,dx),h*(1.47+.36*leaves()),tint,[u0,.506,.98/3,.488])
    }
  }
  const p=pt(s,x,-.45), crown=plus(p,-h*.08,h*.73,h*.05)
  const bark=0x473536
  if(!detailGroup)b.rod(p,crown,.038*h,.012*h,bark,6)
  if(s>600&&s<1200&&rng()<.72){
    for(let j=0;j<5;j++){
      const q=(1-j*.16)*h*.19*width*(.91+leaves()*.18)
      const limb=plus(p,tilt*h*j*.21,(.44+j*.13+leaves()*.026)*h,.026*h*Math.sin(rotation+j*.72))
      tuft(limb,q*1.16,h*.234)
      tuft(plus(limb,q*.07,h*.053,-q*.09),q*.95,h*.24)
      b.lump(limb,q*.65,h*.19,q*.65,j<3?0x164545:0x37644b,rng)
    }
  }else{
    const limbs=detailGroup?[]:null
    for(let i=0;i<9;i++){
      const a=rotation+i*2.39,k=width*h*(.05+.27*rng())
      const arm=plus(crown,k*Math.cos(a),h*(.2-k/h*.62+rng()*.08),k*Math.sin(a))
      const branch=plus(crown,0,-h*(.08+rng()*.18),0)
      if(limbs)limbs.push({start:branch,end:arm})
      else b.rod(branch,arm,.018*h,.008*h,bark)
      const w=h*(.13+rng()*.12)
      tuft(arm,w,.15*h)
      b.lump(arm,w,h*.109,w*.89,i%3?0x1d4940:0x365c3e,rng,9)
      b.lump(plus(arm,0,.064*h,0),w*.87,h*.067,w*.77,i%2?0x637634:0x345c3e,rng)
    }
    if(limbs)coastalTrunk(detailGroup,p,crown,h,limbs)
  }
}
const galleryAt=s=>s>=443&&s<490||s>=1138&&s<1190
function gallery(env,lamps,start,plants){
  const ivy=randomSource(start+719)
  // Enredaderas que atraviesan los huecos de la galería.
  function vine(s,x){
    const len=.45+ivy()*1.31,side=Math.sign(x)
    for(let i=0;i<7;i++){
      const u=s+(ivy()-.5)*.72,a=x-side*ivy()*.41
      const h=len*(.52+.43*ivy())
      const w=.2+ivy()*.35,y=4.87-h
      const uv=[(Math.floor(ivy()*3)+.01)/3,.994,.98/3,-.488]
      plants.push(pt(u-w,a,y),pt(u+w,a-.17,y),h,0xbdda91,uv)
      plants.push(pt(u,a-w,y),pt(u+.18,a+w,y),h,0x94b77e,uv)
    }
  }
  for(let s=start;s<start+100;s+=2){
    if(!galleryAt(s))continue
    if(s%6===0){vine(s,-4.57);vine(s,4.64)}
    for(const h of [5.2,5.6])env.strip(s,s+2,-1.6,14,h,h>5.2?0xc19055:0x363340)
    for(const x of [-5.04,5.08]){
      env.quad(pt(s,x,4.34),pt(s+2,x,4.34),pt(s+2,x,5.3),pt(s,x,5.3),0x51424b)
      if(s%6===0){
        env.rod(pt(s,x,-.12),pt(s,x,5.44),.39,.44,0x8d7769,10)
        for(const [h,k,r,c] of [[0,.4,.49,0x655b59],[.4,.47,.44,0x524d4f],[4.04,4.23,.46,0x615c61],[4.23,4.51,.54,0x897460]]){
          env.rod(pt(s,x,h),pt(s,x,k),r,r,c,10)
        }
        const side=Math.sign(x)
        env.rod(pt(s,x-side*.22,3.53),pt(s,x-side*1.26,4.69),.115,.135,0x6f7174,6)
        env.rod(pt(s-.27,x-side*.27,3.54),pt(s-.39,x-side*.27,3.54),.065,.065,0xb59f83,6)
        for(let i=0;i<5;i++)env.rod(pt(s,x,.7+.22*i),pt(s,x,.92+.22*i),.418,.42,i%2?0x242533:0xffb22e,10)
      }
    }
    if(s%6===0){
      env.quad(pt(s,-7,4.55),pt(s,5.48,4.55),pt(s,5.48,5.6),pt(s,-7,5.6),0x74524d)
      env.quad(pt(s,-7,4.55),pt(s,5.48,4.55),pt(s+.48,5.48,4.55),pt(s+.48,-7,4.55),0x342c3a)
      for(const x of [-3,3]){
        env.strip(s-.04,s+.46,x,1.36,4.49,0x171f23)
        env.quad(pt(s-.04,x-.68,4.48),pt(s-.04,x+.68,4.48),pt(s-.04,x+.68,4.58),pt(s-.04,x-.68,4.58),0x484749)
        for(const d of [-.27,.27])lamps.strip(s+.017,s+.38,x+d,.49,4.475,new T.Color(5,3.1,1.25))
      }
      for(const h of [4.78,5.])env.rod(pt(s,-4.54,h),pt(s+6,-4.54,h),.062,.062,0x996444,6)
    }
  }
}
function lighthouse(scene,mats){
  const b=new Batch(),rng=randomSource(128)
  const p=pt(1662,29,-3)
  b.lump(plus(p,2,-18,0),19,21,24,0xae6047,rng,14)
  b.lump(plus(p,1,-1.2,0),10,2.3,10,0x938745,rng,12)
  for(let i=0;i<5;i++){
    b.rod(plus(p,0,4*i,0),plus(p,0,4*i+4,0),3.6-i*.34,3.26-i*.34,i%2?0xd94122:0xffefd0,14)
  }
  for(const [lo,hi,r,t,c] of [[20,20.64,2.8,2.8,0x202633],[20.64,23,1.58,1.58,0xfffa9a],[23,24.6,2.46,.19,0xd23920],[24.6,26,.13,.07,0x182d3c]]){
    b.rod(plus(p,0,lo,0),plus(p,0,hi,0),r,t,c,16)
  }
  for(let i=0;i<8;i++){
    const x=1.6*Math.sin(i*TAU/8),z=1.6*Math.cos(i*TAU/8)
    b.rod(plus(p,x,20.5,z),plus(p,x,23,z),.079,.079,0x18222a,5)
  }
  b.mesh(scene,mats.ground).layers.enable(1)
}
// Seis siluetas de follaje compartidas por toda la ruta. Las hojas y los
// tallos finos se dibujan una vez y conservan detalle sin sumar miles de caras.
function foliageMap(){
  const canvas=document.createElement('canvas'),rng=randomSource(35197)
  const size=384
  canvas.width=size*3;canvas.height=size*2
  const ctx=canvas.getContext('2d')
  function leaf(x,y,a,w,h,color){
    ctx.fillStyle=color
    ctx.beginPath()
    ctx.ellipse(x,y,w,h,a,0,TAU)
    ctx.fill()
  }
  for(let i=0;i<6;i++){
    ctx.save()
    ctx.translate((i%3+.5)*size,(Math.floor(i/3)+1)*size-8)
    ctx.lineCap='round'
    if(i<3){
      // Matas costeras. La base está en sombra y los brotes se recortan al sol.
      const palette=['#172f27','#263d29','#385031','#586937','#839044','#c2ad52','#f6c965']
      for(let j=0;j<54;j++){
        const a=(rng()-.5)*2.62,h=(.53+.42*rng())*(j>34?.66:1)
        const x=Math.sin(a)*177*h,y=-Math.cos(a)*323*h
        ctx.strokeStyle='#473c24';ctx.lineWidth=3+rng()*3
        ctx.beginPath();ctx.moveTo(x*.2,0);ctx.lineTo(x,y);ctx.stroke()
        for(let k=0;k<39;k++){
          const t=.23+.77*rng(),angle=a+(rng()-.5)*2.8
          const u=x*t+Math.sin(angle)*rng()*25,v=y*t-Math.cos(angle)*rng()*27
          const level=clamp(Math.floor(-v/73+u/190+rng()*2-.85),0,5)
          const w=5+7*rng(),l=w*(1.5+.8*rng())
          leaf(u,v,angle,w,l,palette[level])
          if(rng()<.32)leaf(u+Math.sin(angle)*l*.7,v-Math.cos(angle)*l*.7,angle,w*.52,l*.5,palette[level+1])
        }
      }
    }else{
      for(let j=0;j<64;j++){
        const x=(rng()-.5)*78,dx=(rng()-.5)*285
        const h=(100+245*rng())*(1-Math.abs(dx)*.0029)
        const tip=x+dx,bend=dx*.19
        ctx.fillStyle=['#6f4524','#9d692b','#c08b36','#ebb64a','#ffdb76'][Math.floor(rng()*5)]
        ctx.beginPath();ctx.moveTo(x-5,1)
        ctx.quadraticCurveTo(x+bend-3,-h*.72,tip,-h)
        ctx.quadraticCurveTo(x+bend+4,-h*.68,x+5,1)
        ctx.fill()
        if(h>207&&rng()<.48)leaf(tip,-h,Math.atan2(dx-bend,h*.3),4,17,'#ffda80')
      }
    }
    if(i===5){
      // Espigas y amapolas mezcladas con el pasto de la banquina.
      for(let j=0;j<14;j++){
        const x=(rng()-.5)*285,y=-191-rng()*127
        ctx.strokeStyle='#69702f';ctx.lineWidth=4
        ctx.beginPath();ctx.moveTo(x*.38,0);ctx.quadraticCurveTo(x*.91,y*.5,x,y);ctx.stroke()
        for(let k=0;k<5;k++){
          const a=k*2.513
          leaf(x+Math.sin(a)*8,y+Math.cos(a)*6,a,9,8,j%3?k%2?'#f45320':'#fb7024':'#ffe084')
        }
        leaf(x,y,0,4,3,'#712b13')
      }
    }
    ctx.restore()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return map
}
function scrub(plants,shadow,shrubs,s,rng){
  // La forma de cada mata usa su propia semilla. Se conservan las ocho
  // posiciones y los trece manojos que ya sorteaba el generador de la ruta.
  const detail=randomSource(7937+Math.imul(s,19349663))
  const row=s
  s+=detail()*1.74-.87
  const x=-5.31-rng()*.44, height=(.59+rng()*.79)*(.74+.46*detail())
  const green=rng()<.5?0xe0e2df:0xfff1ce
  function patch(l,u,r,w){
    const p=pt(l,u,-.002)
    const edge=i=>pt(l+r*Math.sin(i*TAU/8),u+w*Math.cos(i*TAU/8),-.002)
    for(let i=0;i<8;i++)shadow.tri(p,edge(i),edge(i+1),0x271524)
  }
  function grass(l,u,a,w,h,col){
    const dx=w*Math.cos(a),dz=w*Math.sin(a)
    const left=pt(l-dz,u-dx,-.047),right=pt(l+dz,u+dx,-.047)
    const u0=(Math.floor(detail()*3)+.01)/3
    plants.push(left,right,h,col,[u0,.006,.98/3,.488])
  }
  patch(s,x,1.46,.83)
  for(let i=0;i<8;i++){
    const a=i*2.4,radius=Math.sqrt(i/8)*(.64+rng()*.36)
    const h=height*(1.2-.54*radius*radius)*(.86+rng()*.3)
    const l=s+Math.sin(a)*radius*1.23,u=x+Math.cos(a)*radius*.45
    const angle=a+detail(),w=.48+detail()*.25
    const tint=shade(green,.68+.42*detail())
    // Reutilizar los dos sorteos del atlas para no desplazar las flores.
    const width=w*(1.4+.34*detail()),depth=w*(1.34+.36*detail())
    const tilt=.09+.34*radius
    const matrix=new T.Matrix4().makeRotationFromEuler(new T.Euler(tilt,angle,0,'YXZ')).scale(V(width,h,depth))
    shrubs.push({row,matrix:matrix.setPosition(pt(l,u,-.05)),tint})
  }
  for(let i=0;i<13;i++){
    const l=s+rng()*3,u=-4.4-rng()*1.36,h=.18+rng()*.55
    patch(l,u,h*.46,h*.31)
    const a=detail()*Math.PI,w=h*(.49+detail()*.26)
    grass(l,u,a,w,h,0xffdea6)
    grass(l,u,a+Math.PI/2,w,h*.89,0xffefc7)
  }
}
function pebbles(group,mat,start){
  const rng=randomSource(71994+start)
  const geometry=new T.DodecahedronGeometry(1)
  const pos=geometry.attributes.position
  const tint=new T.BufferAttribute(new Float32Array(pos.count*3),3)
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const k=1+.13*Math.cos(5*x+7*z+1.8*y)+.054*Math.sin(6*z-3*y+x)
    pos.setXYZ(i,(x+.21*y)*k,y*k*.81,(z+.13*x)*k)
    const occlusion=.69+.34*y+.16*(k-1)
    tint.setXYZ(i,occlusion,occlusion*(.96+.08*z),occlusion*(.95+.11*x))
  }
  geometry.setAttribute('color',tint)
  geometry.computeVertexNormals()
  const v=V(),n=V(),normals=geometry.attributes.normal
  for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i).normalize()
    n.fromBufferAttribute(normals,i).lerp(v,.67).normalize()
    normals.setXYZ(i,n.x,n.y,n.z)
  }
  const stones=new T.InstancedMesh(geometry,mat,400),pivot=new T.Object3D()
  stones.castShadow=stones.receiveShadow=true
  group.add(stones)
  return (i,p,w,h,d,c)=>{
    pivot.position.copy(p);pivot.position.y+=h*.11
    pivot.rotation.set(.46*rng(),TAU*rng(),rng()*.29,'YXZ')
    pivot.scale.set(w*.75,h*.66,d*.79)
    pivot.updateMatrix()
    stones.setMatrixAt(i,pivot.matrix)
    stones.setColorAt(i,shade(c,.64+rng()*.58))
  }
}
// Perfil de doble onda, pliegue superior, bulones y ojos de gato.
const folds=[[.38,.022],[.407,-.007],[.437,-.089],[.487,-.092],[.55,-.013],
  [.57,-.013],[.635,-.092],[.682,-.092],[.714,-.008],[.75,.025],[.748,.065]]
function barrier(rail,s,t){
  const q=(u,y,d)=>pt(u,WIDTH+.49+d,y)
  const steel=s%16<8?0xbbc3c4:0xa7b5b8
  for(let i=1;i<folds.length;i++){
    const [a,b]=folds[i-1],[c,d]=folds[i]
    rail.quad(q(s,a,b),q(t,a,b),q(t,c,d),q(s,c,d),i===1||i===5?0x70787b:steel)
  }
  rail.rod(q(s,-.12,.096),q(s,.72,.096),.082,.082,0x706969,6)
  rail.rod(q(s,.56,.11),q(s,.56,-.055),.042,.042,0x5c6369,6)
  if(s%8===0){
    for(const y of [.46,.657])for(const a of [.08,.18])
      rail.rod(q(s+a,y,-.087),q(s+a,y,-.112),.023,.021,0xd7d9d4,6)
    for(const [w,y,z,c] of [[.114,.089,-.14,0x35393c],[.083,.052,-.15,0xff4214]]){
      rail.quad(q(s-w,.68-y,z),q(s+w,.68-y,z),q(s+w,.68+y,z),q(s-w,.68+y,z),c)
    }
  }
}
function chunk(group,start,mats,foliage,rng,time,rays,shrubs){
  const plants=meadow(),roots=new Batch()
  const scatter=pebbles(group,mats.shingle,start),seed=randomSource(1347+start)
  let pebble=0
  const road=new Batch(),env=new Batch(),paint=new Batch(),rail=new Batch(),rock=new Batch(),lamps=new Batch()
  env.rays=rays
  // La pintura comparte los mismos bordes que el asfalto. Así no atraviesa
  // los triángulos de la calzada cuando cambia el peralte.
  const seams=[-WIDTH,-3.9,-3.78,-.152,-.056,.056,.152,3.78,3.9,WIDTH]
  for(let s=start;s<start+100;s+=2){
    const t=s+2
    for(let i=0;i<seams.length-1;i++){
      const l=seams[i],r=seams[i+1],x=(l+r)*.5
      const u=.5+l/(2*WIDTH),v=.5+r/(2*WIDTH)
      const b=i%2?paint:road
      b.strip(s,t,x,r-l,0,i%2?(Math.abs(x)<1?0xffbf35:0xfff4e5):0x706e71)
      b.uv.push(u*2,s/4,v*2,s/4,v*2,t/4,v*2,t/4,u*2,t/4,u*2,s/4)
    }
    for(const side of [-1,1]){
      const curb=side*(WIDTH+.06)
      env.strip(s,t,side*(WIDTH+1.1),2.28,-.015,side<0?0xb08556:0x957359)
      env.strip(s,t,curb,.32,.032,s%4?0xd6572a:0xffdaa0)
      // Repliegue vertical en el borde de la calzada
      env.quad(pt(s,curb-side*.16),pt(t,curb-side*.16),pt(t,curb-side*.16,.032),pt(s,curb-side*.16,.032),0x654747)
      for(let i=0;i<4;i++){
        const l=s+rng()*2,x=side*(WIDTH-.06+rng()*1.5)
        scatter(pebble++,pt(l,x),.08+rng()*.22,rng()*.28,.08+rng()*.23,i%2?0x95624a:0xe2af69)
        for(let j=0;j<10;j++)rng()
      }
      if(side>0){
        const l=s+seed()*1.8,x=4.88+seed()*.92,h=.15+seed()**2*.37
        for(const a of [seed()*2,seed()*2+1.5]){
          const dx=h*.6*Math.cos(a),dz=h*.6*Math.sin(a)
          plants.push(pt(l-dz,x-dx,-.043),pt(l+dz,x+dx,-.043),h,0xffdfb4,
            [(Math.floor(seed()*3)+.01)/3,.006,.98/3,.488])
        }
      }
    }
    barrier(rail,s,t)
    if(s%10===0){
      const p=pt(s,-4.56)
      env.rod(p,plus(p,0,.91,0),.082,.065,0xffe4ad)
      env.rod(plus(p,0,.58,0),plus(p,0,.84,0),.09,.08,0x322d35)
    }
    if(s%4===0)scrub(plants,roots,shrubs,s,rng)
    if((s+1000)%12===0&&!galleryAt(s)){
      tree(env,s,-6.3-rng()*2,6+rng()*8,rng,plants)
      if(s>600&&s<1200 || rng()<.23){
        const firstGatePine=s===gates[0].s+2
        tree(env,s,5.85,5+rng()*5,rng,plants,firstGatePine?group:null)
        // Conservar la secuencia de distribución de los árboles.
        for(let j=0;j<20;j++)rng()
      }
    }
  }
  headland(rock,start,group,mats.sandstone)
  for(let s=start;s<start+100;s+=4){
    for(let i=0;i<5;i++)rng()
    if(s%12===0){
      // Conservar la semilla de la costa y de los árboles al quitar las
      // antiguas pirámides de la pared izquierda (altura y siete vértices).
      for(let j=0;j<15;j++)rng()
      rock.lump(pt(s,6.9,-8.7),2.8,9.2,8,0xb15f34,rng)
    }
  }
  for(let s=start+10;s<start+100;s+=20){
    const curve=track(s+5).curve
    if(Math.abs(curve)<.009)continue
    const d=Math.sign(curve),x=-d*4.7
    env.rod(pt(s+.08,x),pt(s+.08,x,1.89),.05,.05,0x41343a)
    const q=(a,b,z=0)=>pt(s-z,x+d*a,1.46+b)
    for(const [k,col,z] of [[.53,0x29232a,0],[.478,0xffab19,.014]]){
      env.quad(q(-k,-k,z),q(k,-k,z),q(k,k,z),q(-k,k,z),col)
    }
    for(const j of [-1,1])env.quad(q(-.29,j*.39,.028),q(.01,j*.39,.028),q(.35,0,.028),q(.04,0,.028),0x211e24)
  }
  gallery(env,lamps,start,plants)
  mats.pavement.push(road.mesh(group,mats.road,false),paint.mesh(group,mats.paint,false))
  env.mesh(group,mats.ground)
  rail.mesh(group,mats.steel)
  if(lamps.pos.length)lamps.mesh(group,mats.lamp,false)
  rockUV(rock)
  rock.mesh(group,mats.cliff).layers.enable(1)
  plants.build(group,foliage,time)
  roots.mesh(group,{transparent:true,opacity:.32,depthWrite:false,forceSinglePass:true})
}
function gate(group,g,cloth,flags){
  const b=new Batch(), {x,s,half:w}=g
  const accent=new T.Color(.041,1.27,1.06)
  for(const d of [-1,1]){
    const a=x+d*w
    const p=(l,h,z=0)=>pt(s-z,a+d*l,h)
    for(const [lo,hi,r,col] of [[0,.061,.159,0x142327],[.061,.24,.084,0x20363e],[.24,.3,.076,accent],
      [.3,.45,.069,0x182932],[.45,2.38,.046,accent],[2.38,2.45,.063,0x173439],[2.45,2.5,.062,0xffd498]]){
      b.rod(p(.058,lo),p(.058,hi),r,r,col,10)
    }
    // Narrow steel retaining bands, rivets and a flexible collar.
    for(const y of [.104,.195,.457,2.35]){
      const radius=y<.23?.09:.051
      b.rod(p(.058,y),p(.058,y+.013),radius,radius,0x526061,14)
      b.rod(p(.058,y+.013),p(.058,y+.018),radius,radius,0xb9bdae,14)
    }
    for(let i=0;i<5;i++)b.rod(p(.058,.32+i*.023),p(.058,.33+i*.023),.074,.071,0x304148,12)
    flags.push(pennant(group,p,d,cloth,s))
    for(let i=0;i<4;i++)b.strip(s-.22-i*.34,s-.04-i*.34,a-d*.12,.135,.018,accent)
  }
  for(let i=-6;i<=6;i++)b.strip(s-.075,s+.03,x+i*w/7,w/10,.021,accent)
  return b.mesh(group)
}
function cone(mat){
  const b=new Batch()
  for(const [lo,hi,c] of [[0,.09,0x2c2930],[.09,.29,0xff4408],[.29,.42,0xfff6cd],[.42,.56,0xff4408],[.56,.67,0xfff6cd],[.67,.82,0xff4306]]){
    const r=y=>lo===0?.344:.272-.282*y
    b.rod(V(0,lo,0),V(0,hi,0),r(lo),r(hi),c,lo===0?4:10)
  }
  // Tapas del pie y la punta, visibles cuando el cono vuelca.
  for(const [y,r,n,c] of [[0,.344,4,0x24252b],[.82,.041,10,0xe34916]]){
    const p=i=>V(-r*Math.sin(TAU*i/n),y,r*Math.cos(TAU*i/n))
    for(let i=0;i<n;i++)b.tri(V(0,y,0),p(i),p(i+1),c)
  }
  const g=new T.Group()
  b.mesh(g,mat)
  return g
}
// Bandadas que planean en las térmicas del acantilado, en un lote dinámico.
function gulls(scene){
  const geo=new T.BufferGeometry(),xyz=new T.BufferAttribute(new Float32Array(8*2*3*3*3),3)
  geo.setAttribute('position',xyz)
  const flock=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x373339,side:T.DoubleSide}))
  flock.frustumCulled=false;scene.add(flock)
  const coves=[80,335,555,798,1012,1282,1482,1694,1825]
  return r=>{
    const s=coves.find(s=>s>r.s-22&&s<r.s+175)
    flock.visible=!!s
    if(!s)return
    const p=pt(s,17,12),t=r.t
    let k=0
    for(let j=0;j<8;j++){
      const a=s*1.13+t*.39+j*.081
      const x=p.x+12*Math.cos(a)+j*1.6,y=p.y+3*Math.sin(a+j*4.6)+j*.86,z=p.z+19*Math.sin(a)-j*2.32
      const beat=.23+.24*Math.sin(t*8+j*.75)*clamp(Math.cos(t*1.3+j*3.4))
      for(const d of [-1,1]){
        const point=(h,v,b)=>xyz.setXYZ(k++,x+d*h,y+v+d*h*.18*Math.sin(a),z+b)
        point(0,0,-.21);point(.39,beat*.7,.02);point(.002,-.055,.22)
        point(0,0,-.21);point(.42,beat*.7,-.12);point(.39,beat*.7,.02)
        point(.39,beat*.7,.02);point(.42,beat*.7,-.12);point(.94,beat-.12,.19)
      }
    }
    xyz.needsUpdate=true
  }
}
function finish(group){
  const b=new Batch()
  const s=LENGTH
  for(const x of [-4.31,4.31])b.rod(pt(s,x),pt(s,x,4),.115,.115,0x232932,8)
  for(let j=0;j<3;j++)for(let i=-10;i<10;i++){
    const x=i*.42
    b.strip(s-.42*j-.42,s-.42*j,x+.21,.42,.028,(i+j)%2?0xfff5dc:0x242134)
  }
  b.mesh(group)
  const c=document.createElement('canvas')
  c.width=1024;c.height=160
  const ctx=c.getContext('2d')
  ctx.fillStyle='#fcb42f';ctx.fillRect(0,0,c.width,c.height)
  ctx.fillStyle='#112735';ctx.font='italic 900 130px sans-serif';ctx.textAlign='center';ctx.fillText('META',512,128)
  for(let j=0;j<4;j++)for(let i=0;i<5;i++)if((i+j)%2)for(const x of [0,824])ctx.fillRect(x+i*40,j*40,40,40)
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
  const banner=new T.Mesh(new T.PlaneGeometry(8.75,1.38),new T.MeshBasicMaterial({map}))
  banner.position.copy(pt(s,0,3.72));banner.rotation.y=-track(s).h
  group.add(banner)
}
export function world(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  renderer.autoClear=false
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.02
  renderer.shadowMap.enabled=true
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(74,1,.12,5900)
  const type=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
  const time={value:0},calm=matchMedia('(prefers-reduced-motion: reduce)').matches
  const sun=new T.DirectionalLight(0xffd48a,4.25)
  sun.castShadow=true;sun.shadow.mapSize.set(1536,1536)
  Object.assign(sun.shadow.camera,{left:-32,right:32,bottom:-28,top:28,near:1,far:170})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.00026;sun.shadow.normalBias=.035
  scene.add(sun,sun.target,new T.HemisphereLight(0xc6e4ff,0xf49a61,1.05))
  scene.fog=new T.FogExp2(0xf2b281,.0054)
  const air=atmosphere(scene,renderer,time,type,calm)
  const sea=ocean(scene,time,type)
  const post=film(renderer,type,air.noise,time,sun)
  const rng=randomSource(),mats=surfaces(),foliage=foliageMap()
  mats.pavement=[]
  const rays=rayScene(sunDir,galleryAt)
  rays.bind(mats.road);rays.bind(mats.paint)
  const chips=gravel(scene),dust=particles(scene,time,calm)
  const rocks=new Batch()
  islands(scene,mats.sandstone.map,(geo,seed)=>village(scene,Batch,geo,seed))
  stacks(rocks);rockUV(rocks)
  const stacksMaterial=mats.cliff.clone()
  stacksMaterial.fog=false
  rocks.mesh(scene,stacksMaterial,false).layers.enable(1)
  const chunks=[],flags=[],shrubs=[],cloth=fabric()
  // Switch only the marker finish. Width, position, flags and scoring stay identical.
  const posts=[],reflective=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.68,color:0xa4b6ae})
  for(let s=-100;s<LENGTH+100;s+=100){
    const g=new T.Group()
    chunks.push(g);scene.add(g)
    chunk(g,s,mats,foliage,rng,time,rays,shrubs)
    for(const item of gates)if(item.s>=s&&item.s<s+100){const mesh=gate(g,item,cloth,flags);posts.push([mesh,mesh.material])}
  }
  const updateShrubs=roadsideShrubs(scene,shrubs,time)
  rays.build()
  finish(scene)
  lighthouse(scene,mats)
  const glide=gulls(scene),paragliders=bay(scene,Batch)
  const template=cone(mats.cones)
  const markers=cones.map(({s,x})=>{
    const obj=template.clone()
    obj.position.copy(pt(s,x));scene.add(obj);return obj
  })
  const body=rider(scene.environment,sun,scene,mats.pavement)
  let scale=1,slow=0,good=0,shadowAt=-1,profile='auto',stable=calm
  let tracing='auto'
  function configure({quality,stability,tracing:rt='auto',guidance}){
    for(const [post,bright] of posts){
      post.material=guidance==='road'?reflective:bright
      post.receiveShadow=guidance==='road'
    }
    tracing=rt
    if(profile!==quality){
      profile=quality;scale=quality==='eco'?.67:1;good=slow=0
    }
    stable=calm||stability==='calm'
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    const px=Math.min(devicePixelRatio,1.5,Math.sqrt(1860000/(w*h)))*scale
    renderer.setPixelRatio(px);renderer.setSize(w,h,false)
    camera.aspect=w/h
    post.resize(canvas.width,canvas.height,scale===1?2:0)
    sea.resize(canvas.width,canvas.height)
    shadowAt=-1
  }
  function budget(ms){
    if(profile!=='auto')return
    if(ms<=0||ms>300)return
    if(ms>30){slow++;good=0}
    else if(ms<20){good++;slow=Math.max(0,slow-1)}
    else{good=0;slow=Math.max(0,slow-1)}
    if(slow>=24&&scale>.61){scale=scale>.9?.8:.6;resize();slow=0}
    if(good>240&&scale<1){scale=scale<.7?.8:1;resize();good=0}
  }
  let prepared=false
  canvas.addEventListener('webglcontextrestored',()=>{prepared=false;air.generate();resize()})
  function draw(r,offscreen=false){
    // Preparar los programas de la tabla suelta, los guantes y el traje en
    // el mismo destino HDR de la carrera. Se descartan ambos pases antes de
    // presentar el primer cuadro. Ninguno entra al historial o al audio.
    if(!prepared){
      prepared=true
      const fall={kind:'edge',side:1,t:0,x:0,speed:18,tuck:0}
      const preview={...r,t:.52,fall}
      draw(preview,true)
      draw({...preview,exterior:true},true)
      lastShadow=-1
    }
    time.value=r.t
    const portrait=camera.aspect<1
    const p=track(r.s,r.x), motion=stable?0:1
    const fall=fallPose(r,stable)
    body.flying(r,fall)
    const jolt=motion*(r.shake*Math.sin(r.t*53)*.052+Math.sin(r.s*2.14)*.003)
    const lean=r.steer*.112+r.vx*.009
    const aim=track(r.s+7+r.v*.23).h+Math.atan2(r.vx,r.v+4)*.37
    const pitch=-Math.atan(grade(r.s))-(portrait?.224:.165)+jolt*.31
    camera.position.set(p.x+Math.cos(p.h)*lean*motion,p.y+1.34-r.tuck*(stable?.12:.41)+jolt,p.z+Math.sin(p.h)*lean*motion)
    camera.rotation.set(pitch,-aim,(-lean*.68-p.bank*.58+jolt)*motion,'YXZ')
    if(fall){
      const eye=stable?.50:.3
      camera.position.y+=(p.y+eye-camera.position.y)*fall.drop
      camera.rotation.z+=fall.bank
      camera.rotation.x+=fall.pitch
      camera.rotation.y+=fall.side*fall.drop*(stable?.015:.052+.083*clamp((fall.t-.54)*1.81))
      if(stable)camera.rotation.x-=.235*fall.brace
    }
    camera.fov=(portrait?88:69)+motion*(r.v*.26+r.tuck*3)
    if(fall&&portrait)camera.fov+=12*fall.brace*clamp((1-camera.aspect)*2)
    body.crash(r,fall,camera,p,stable)
    camera.updateProjectionMatrix()
    const firstChunk=Math.floor((r.s-14)/100)
    for(let i=0;i<chunks.length;i++)chunks[i].visible=(i-1)*100<r.s+335&&i-1>=firstChunk
    updateShrubs(r.s,firstChunk*100)
    markers.forEach((obj,i)=>{
      const distance=r.s-cones[i].s,hit=r.impacts.get(i)
      obj.visible=distance<(hit?14:3)&&distance>-210
      if(!obj.visible)return
      if(hit){
        const a=r.t-hit.t,drag=1-Math.exp(-3.7*a)
        const travel=hit.speed*(.21+.13*hit.power)*drag
        const p=track(cones[i].s+travel,cones[i].x+hit.side*drag*(.55+hit.power))
        const spin=clamp(a*4.2)
        obj.position.set(p.x,p.y+.32*spin+.68*hit.power*Math.abs(Math.sin(11*a))*Math.exp(-3.2*a),p.z)
        obj.rotation.set(-1.42*spin,-p.h-hit.side*drag*1.42,hit.side*.19*drag,'YXZ')
      }else if(obj.userData.hit){
        obj.position.copy(pt(cones[i].s,cones[i].x));obj.rotation.set(0,0,0)
      }
      obj.userData.hit=!!hit
    })
    for(const flag of flags)flag(r)
    air.advance(camera);glide(r);paragliders(r);chips(r);dust(r,renderer.getPixelRatio())
    sea.reflect(renderer,camera,r,scale<.9)
    const anchor=Math.floor(r.s/8)*8
    if(shadowAt!==anchor){
      shadowAt=anchor
      sun.target.position.copy(pt(anchor+23,0,1))
      sun.position.copy(sun.target.position).addScaledVector(sunDir,81)
    }
    // En Eco se conserva la sombra entre cuadros cercanos. La tela sigue
    // animándose y los impactos invalidan la caché inmediatamente.
    renderer.shadowMap.needsUpdate=profile!=='eco'||r.shake>0||lastShadow<0||
      Math.abs(r.t-lastShadow)>.048||shadowAnchor!==anchor
    if(renderer.shadowMap.needsUpdate){lastShadow=r.t;shadowAnchor=anchor}
    const mode=tracing==='off'?0:tracing==='on'?2:profile==='eco'||scale<.7?0:profile==='high'?2:1
    rays.update(mode,markers,body.flying.pivot)
    post.draw(scene,camera,offscreen)
    if(offscreen)return
    renderer.clearDepth()
    body.draw(renderer,r,camera.aspect,motion,jolt,p,fall)
  }
  let lastShadow=-1,shadowAnchor=-1
  resize()
  return {draw,resize,budget,configure}
}
