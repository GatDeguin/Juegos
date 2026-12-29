import * as T from 'three'
import {hide,leatherNormal,leatherAO} from '../hide.js'

const {sin,cos,PI,sqrt,abs,exp}=Math
const TAU=PI*2
const gold=0xf7bb50,light=0xffe398,antique=0x98632b,bronze=0x713716,ink=0x0d2241
const mix=(a,b,t)=>a+(b-a)*t

// Millimetres in the workshop, metres in the scene. A single indexed
// batch per finish keeps the number of draws independent of the stitch count.
function batch(root,name,material){
  const pos=[],uv=[],rgb=[],indices=[],caps=[],tone=new T.Color()
  function point([x,y,z],color,gain=1,u=x/83,v=y/83){
    pos.push(x*.001,y*.001,z*.001)
    uv.push(u,v)
    tone.setHex(color)
    rgb.push(tone.r*gain,tone.g*gain,tone.b*gain)
  }
  function grid(nx,ny,fn,ring=false,pole=false){
    const base=pos.length/3,stride=ring?nx:nx+1
    for(let j=0;j<=ny;j++)for(let i=0;i<stride;i++){
      if(pole&&j===ny&&i)break
      point(...fn(i/nx,j/ny,i,j))
    }
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const start=base+stride*j,a=start+i,b=start+(i+1)%stride
      if(pole&&j===ny-1)indices.push(a,b,start+stride)
      else indices.push(a,b,a+stride,b,b+stride,a+stride)
    }
  }
  function lettering(g,cast){
    const attr=g.attributes.position,start=pos.length/3
    for(let i=0;i<attr.count;i++){
      const cap=g.attributes.normal.getZ(i)>.999
      const [p,color,h]=cast(attr.getX(i),attr.getY(i),attr.getZ(i),cap)
      point(p,color)
      // An extruded polygon has independent triangles. Match the normals of
      // their crowns to the curved stamping die while keeping the bevel crisp.
      if(cap){
        const [x,y,z]=p,r=270+h
        caps.push([start+i,x*z/(r*r-x*x),.0004*y*sqrt(1-(x/r)**2)])
      }
      indices.push(start+i)
    }
    g.dispose()
  }
  function finish(){
    const g=new T.BufferGeometry()
    for(const [id,data,n] of [['position',pos,3],['color',rgb,3],['uv',uv,2]])
      g.setAttribute(id,new T.Float32BufferAttribute(data,n))
    g.setIndex(indices)
    g.computeVertexNormals()
    for(const [i,x,y] of caps){
      const scale=1/Math.hypot(x,y,1)
      g.attributes.normal.setXYZ(i,x*scale,y*scale,scale)
    }
    const m=new T.Mesh(g,material)
    m.name=name
    m.castShadow=m.receiveShadow=true
    root.add(m)
  }
  return {grid,lettering,finish}
}

// Radial polish, scattered pits and fine curved drag marks. The same scratch
// breaks the specular lobe (G) and lowers the surface (R), never the pigment.
function wear(){
  const n=256,data=new Uint8Array(n*n*4)
  let seed=8479
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k+=4){
    const p=rand(),d=rand()<.008?50:0
    data[k]=116+p*25-d
    data[k+1]=139+p*54+d+19*sin(8*TAU*i/n+sin(j*TAU/n))
    data[k+2]=data[k+3]=255
  }
  for(let s=0;s<330;s++){
    const x=n*rand(),y=n*rand(),r=rand()*TAU,L=2+rand()**4*53
    const depth=14+rand()**2*68,bend=.012*(rand()-.5)
    for(let i=0;i<L;i++){
      const a=r+i*bend,k=4*((Math.floor(x+i*cos(a))&255)+n*(Math.floor(y+i*sin(a))&255))
      const cut=depth*sin(PI*i/L)
      data[k]=Math.max(0,data[k]-cut)
      data[k+1]=Math.min(255,data[k+1]+cut)
    }
  }
  const t=new T.DataTexture(data,n,n)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.generateMipmaps=true
  t.minFilter=T.LinearMipmapLinearFilter
  t.magFilter=T.LinearFilter
  t.anisotropy=4
  t.needsUpdate=true
  return t
}

const ellipse=(a,y,h)=>[(270+h)*sin(a),y,(237+h)*cos(a)]
const front=(x,y,h)=>[x,y,(237+h-.00020*y*y)*sqrt(1-(x/(270+h))**2)]
const mount=a=>(x,y,h)=>ellipse(a+x/260,y,h)
const circle=t=>[cos(t*TAU),sin(t*TAU)]

// Each row follows a cross-section through the hide and rolled piping.
// The liner remains a precise 270 x 237 mm ellipse, including at the clasp.
function strap(leather,thread,metal){
  const half=a=>47+63*exp(-((abs(a)/.73)**3.6))+14*exp(-((a/.31)**2))
    +18*exp(-(((abs(a)-.98)/.47)**2))
  const seam=[[-1,3,.4],[-1,6,.8],[-.994,8,1.4],[-.976,9,1],[-.955,8,.4],
    [-.92,9,1],[-.86,10,1.15],[-.61,11,1],[-.24,11.7,1],[0,12,1]]
  const rows=[[-.94,0,.46],[-.99,.8,.46],...seam,
    ...seam.slice(0,-1).reverse().map(([v,h,k])=>[-v,h,k]),[.99,.8,.46],[.94,0,.46],[-.94,0,.46]]
  leather.grid(168,rows.length-1,(u,v,i,j)=>{
    const a=(u-.5)*TAU,[r,h,k]=rows[j],y=half(a)*r
    const crease=.42*sin(34*a+y*.037)*sin(9*a+.061*y)
    return [ellipse(a,y,h+(h>4?crease:0)),h<4?0x29170e:0x152d4e,k,u*23,y/68]
  })
  for(const side of [-1,1]){
    // Punched ends, arched middle. Thread pitch stays constant on the rear.
    const n=248
    for(let i=0;i<n;i++){
      const a=TAU*((i+.06)/n-.5),b=a+TAU*.81/n
      thread.grid(2,2,(u,v)=>{
        const angle=mix(a,b,u),y=side*(half(angle)-6)+.97*(v-.5)
        const base=9.6-.75*(half(angle)-47)/77
        return [ellipse(angle,y,base+sin(u*PI)*(.7+.48*sin(v*PI))),0xc69a59,.63+.42*sin(u*PI)]
      })
    }
    for(const a of [.695,1.27,1.47,1.68,1.91,2.13,2.36,2.59,2.82,3.04]){
      const project=mount(side*a)
      for(const y of [-1,1])stud(metal,project,0,y*(half(a)-20),a<1.3?4.1:6.5,10.4)
    }
  }
  const closure=mount(PI)
  leather.grid(12,6,(u,v)=>{
    const x=(u-.5)*43,y=(v-.5)*90
    return [closure(x,y,9.8+5*sin(PI*u)),0x203858,.7+.3*sin(PI*u),x/68,y/68]
  })
  for(const y of [-23,23])stud(metal,closure,0,y,6.2,14.5)
}

function plate(batch,project,path,n,rows,fill=false){
  const outline=Array.from({length:n},(_,i)=>path(i/n))
  batch.grid(n,rows.length-1,(u,v,i,j)=>{
    const [x,y]=outline[i%n],[r,z,color,gain]=rows[j]
    return [project(x*r,y*r,z),color,gain]
  },true,rows.at(-1)[0]===0)
  if(fill){
    const [size,h,tone,gain]=rows.at(-1)
    batch.grid(n,8,(u,v,i)=>{
      const [x,y]=outline[i%n],r=size*(1-v)
      return [project(x*r,y*r,h),tone,gain]
    },true,true)
  }
}
function stud(metal,project,x,y,r,h){
  const path=t=>circle(t).map(a=>r*a)
  plate(metal,(u,v,z)=>project(x+u,y+v,z),path,r>5?12:8,[
    [1,h,bronze],[.98,h+r*.28,light],[.76,h+r*.48,gold],[.58,h+r*.37,antique],[0,h+r*.48,gold]
  ])
}

// Embossed strips, cropped and swept against the plate curvature.
function wire(batch,project,spine,n,r,h,color=light){
  batch.grid(n,r<1.8?2:4,(u,v)=>{
    const [x,y]=spine(u),[l,d]=spine(u-.001),[b,t]=spine(u+.001)
    const m=(v-.5)*r/Math.hypot(b-l,t-d)
    return [project(x-(t-d)*m,y+(b-l)*m,h+r*.38*sin(PI*v)),color,.5+.58*sin(PI*v)]
  })
}
function outline(points){
  const curve=new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x,y,0)),true)
  return t=>{const p=curve.getPointAt(t);return [p.x,p.y]}
}

// Custom block letters. Coordinates are cap-height units, not screen glyphs.
// The counters are open through the gold and reveal the enamel underneath.
const O=[1.7,0,0,1.7,0,8.3,1.7,10,6.3,10,8,8.3,8,1.7,6.3,0]
const glyphs={
  P:[[0,0,0,10,6.7,10,8,8.7,8,4.9,6.7,3.6,2.3,3.6,2.3,0],[2.3,5.6,5.7,5.6,5.7,8,2.3,8]],
  U:[[0,10,2.4,10,2.4,2.6,3,2,5,2,5.6,2.6,5.6,10,8,10,8,1.8,6.2,0,1.8,0,0,1.8]],
  L:[[0,10,2.35,10,2.35,2.05,7.5,2.05,7.5,0,0,0]],
  S:[[0,3,2.25,3,2.25,2,5.72,2,5.72,4,1.3,4,0,5.35,0,8.6,1.4,10,6.65,10,8,8.65,8,7,5.75,7,5.75,8,2.28,8,2.28,6,6.72,6,8,4.7,8,1.4,6.6,0,1.38,0,0,1.4]],
  O:[O,[2.35,2.55,2.9,2,5.1,2,5.65,2.55,5.65,7.45,5.1,8,2.9,8,2.35,7.45]],
  C:[[0,1.7,0,8.3,1.7,10,6.3,10,8,8.3,8,6.6,5.7,6.6,5.7,7.5,5.2,8,2.8,8,2.3,7.5,2.3,2.5,2.8,2,5.2,2,5.7,2.5,5.7,3.4,8,3.4,8,1.7,6.3,0,1.7,0]],
  A:[[0,0,2.75,10,5.25,10,8,0,5.7,0,5.28,1.8,2.72,1.8,2.3,0],[3.15,3.68,4.85,3.68,4,7.2]],
  M:[[0,0,0,10,2.24,10,4,5.46,5.76,10,8,10,8,0,5.9,0,5.9,5.8,4,1.49,2.1,5.8,2.1,0]],
  E:[[0,10,7.6,10,7.6,8,2.3,8,2.3,6,6.5,6,6.5,4,2.3,4,2.3,2,7.6,2,7.6,0,0,0]],
  N:[[0,0,0,10,2.2,10,5.8,4.17,5.8,10,8,10,8,0,5.8,0,2.2,5.96,2.2,0]],
  I:[[.9,0,.9,2,2.85,2,2.85,8,.9,8,.9,10,7.1,10,7.1,8,5.15,8,5.15,2,7.1,2,7.1,0]],
  G:[[0,1.7,0,8.3,1.7,10,6.3,10,8,8.3,8,6.82,5.7,6.82,5.7,7.5,5.2,8,2.8,8,2.3,7.5,2.3,2.5,2.8,2,5.2,2,5.7,2.5,5.7,4,4,4,4,5.8,8,5.8,8,1.7,6.3,0,1.7,0]]
}
function title(metal,text,h,y,arc,step,shear=0){
  const width=step*(text.length-1)
  for(let i=0;i<text.length;i++){
    const letter=text[i]
    if(letter===' ')continue
    const x=i*step-width/2,xn=x*2/width
    const theta=Math.atan(4*arc*xn/width)
    const path=a=>{
      const pts=[]
      for(let j=0;j<a.length;j+=2)pts.push(new T.Vector2((a[j]-4)*h/10,(a[j+1]-5)*h/10))
      return new T.Shape(pts)
    }
    const [outer,...holes]=glyphs[letter==='Ó'?'O':letter].map(path)
    outer.holes=holes
    const shapes=[outer]
    if(letter==='Ó')shapes.push(path([2.8,10.9,4.15,12.42,6.5,12.42,4.43,10.9]))
    const edge=h*.024
    const g=new T.ExtrudeGeometry(shapes,{depth:h*.087,bevelSegments:1,bevelThickness:edge,bevelSize:edge})
    metal.lettering(g,(a,b,z,cap)=>{
      a+=b*shear
      const px=x+cos(theta)*a-sin(theta)*b,py=y+arc*xn*xn+sin(theta)*a+cos(theta)*b
      return [front(px,py,20.25+z),cap?0xffd47c:z>h*.086?0xffefbd:z>0?gold:bronze,20.25+z]
    })
  }
}

function laurels(metal,s){
  const stem=t=>[s*(74+38*sin(PI*t*.91)),mix(-57,52,t)]
  wire(metal,front,t=>stem(t*.942),34,2.4,20.3,gold)
  for(let i=0;i<10;i++)for(const dir of i===9?[0]:[-1,1]){
    const t=.098*i+(dir<0?.040:0),[x,y]=stem(t)
    const [bx,by]=stem(t+.01),theta=Math.atan2(by-y,bx-x)+s*dir*.74
    const L=(13+5*sin(PI*t))*(dir<0?.86:1),W=L*.215
    metal.grid(7,4,(u,v)=>{
      const span=.035+.965*sin(PI*u)**.77
      const offset=(2*v-1)*W*span+dir*s*1.7*u*u
      const px=x+L*u*cos(theta)-offset*sin(theta),py=y+L*u*sin(theta)+offset*cos(theta)
      const rib=span*(1-abs(2*v-1))
      const z=20.28+2.7*rib+.92*span+.55*u
      return [front(px,py,z),v===.5?light:v<.5?gold:0xe69032,.79+.2*span]
    })
  }
}

function gloves(metal,enamel,s){
  const project=(x,y,h)=>front(s*(15.65-.225*y)+x,33+y,h)
  const mirror=path=>u=>{const [x,y]=path(s===1?u:1-u);return [s*x,y]}
  const path=outline([[12,4],[11,12],[6,16],[-4,16],[-11,13],[-13,7],[-12,1],[-9,-8],[6,-8]])
  plate(metal,project,mirror(path),28,[
    [1,20.1,bronze],[1,21,antique],[.91,23.4,gold],[.69,24.7,light],
    [.36,25.2,0xfbd27c],[0,25.4,gold]
  ])
  const thumb=(x,y,h)=>project(x+s*10,y,h)
  plate(metal,thumb,mirror(outline([[5,-2],[4,5],[0,8],[-3,4],[-5,-5],[-2,-7],[2,-5]])),18,[
    [1,20.1,antique],[.96,22.6,bronze],[.78,24.8,0xf9bd5b],[.49,25.6,light],[0,25.8,gold]
  ])
  const cuff=(x,y,h)=>project(x,-11.6+y,h)
  const wrist=outline([[10,2],[9,4.8],[-8,4.8],[-10,3],[-10,-3.5],[-8,-5],[9,-5],[10,-3]])
  plate(metal,cuff,wrist,24,[[1,20,bronze],[1,21.9,antique],[.88,23.7,light],[.7,23.9,gold],[0,24.25,gold]])
  const band=outline([[7,1.4],[6,2.4],[-6,2.4],[-7,1.4],[-7,-1.4],[-6,-2.4],[6,-2.4],[7,-1.4]])
  plate(enamel,cuff,band,18,[[1,23,ink],[.98,24.25,ink],[0,24.5,ink]])
  for(const shift of [-1,1])wire(metal,cuff,u=>[shift*2.1+u*.8,mix(-2.3,2.3,u)],3,.93,24.44)
  wire(metal,project,u=>[s*mix(-8.4,6,u),-6.3-.65*sin(PI*u)],12,.87,24.65,antique)
  for(let i=-1;i<=1;i++)wire(metal,project,u=>[s*(i*3+mix(-.5,.6,u)),mix(-5.5,-2.1,u)],4,.6,25.25)
}

function star(metal,project,x,y,r,h){
  const path=t=>{
    const a=t*TAU+PI*.5,d=(Math.round(10*t)%2?.46:1)*r
    return [cos(a)*d,sin(a)*d]
  }
  plate(metal,(u,v,z)=>project(x+u,y+v,z),path,10,[
    [1,h,antique],[.94,h+.65,gold],[.73,h+1.13,light],[0,h+r*.34,gold]
  ])
}

function medallion(metal,enamel,a){
  const project=mount(a)
  const ring=t=>[cos(TAU*t)*52,sin(TAU*t)*56]
  plate(metal,project,ring,48,[
    [.98,10.3,bronze],[1,12,antique],[.97,15.2,light],[.9,15,gold],
    [.86,14.1,bronze],[.8,15.5,light],[.74,15,antique],[.74,13,bronze]
  ])
  plate(enamel,project,ring,48,[[.745,14.6,ink],[.68,14.9,0x143760]],true)
  // Interlaced millwork picks up a moving highlight around the side badges.
  for(const k of [-1,1])wire(metal,project,u=>{
    const t=TAU*u,r=31+k*3.4*sin(t*9)
    return [r*cos(t),r*1.08*sin(t)]
  },90,1.55,14.97,k>0?light:gold)
  star(metal,project,0,0,26,15)
  for(const y of [-1,1])stud(metal,project,0,49*y,2,15.2)
}

function crest(metal,enamel){
  const q=[[161,0],[160,30],[156,38],[146,43],[142,56],[136,61],
    [112,64],[101,73],[85,78],[70,91],[40,102],[0,109]]
  const half=[...q,...q.slice(0,-1).reverse().map(([x,y])=>[-x,y])]
  const path=outline([...half,...half.slice(1,-1).reverse().map(([x,y])=>[x,-y])])
  plate(metal,front,path,112,[
    [.99,10.2,bronze],[1,12,antique],[1,14.8,gold],[.987,16.8,light],[.966,16.9,gold],
    [.955,16,bronze],[.943,16.2,antique],[.933,17.7,gold],[.906,18.4,light],
    [.872,17.9,gold],[.861,17.4,bronze],[.854,19.5,light],[.833,19.5,gold],[.826,18,bronze]
  ])
  plate(enamel,front,path,112,[[.831,18.6,ink],[.814,19.8,0x0e284e],[.75,20,0x0b2143]],true)
  for(let j=0;j<100;j++){
    const [x,y]=path((j+.5)/100)
    if(abs(abs(y*.907)-21)<5&&abs(x)>140)continue
    stud(metal,front,.907*x,.907*y,1.63,18.14)
  }
  for(const s of [-1,1]){
    laurels(metal,s)
    gloves(metal,enamel,s)
    for(const y of [-1,1]){
      stud(metal,front,s*149,y*21,3.1,17.6)
      star(metal,front,s*(y>0?73:67),y>0?52:-46,5,20.2)
    }
  }
  for(const side of [-1,1]){
    wire(metal,front,u=>[mix(-72,72,u),side===1?11+1.55*sin(u*PI):-37-1.55*sin(u*PI)],36,1.9,20.3)
    for(let i=0;i<4;i++){
      const y=19.2+5.1*i
      wire(metal,front,u=>[side*mix(33,66-i*5,u),y+u*u*(2+i)],12,1.45-.14*i,20.2,gold)
    }
    for(let i=0;i<3;i++)wire(metal,front,u=>[side*mix(82,96-i*3.8,u),-6-6*i],6,2,20.25)
  }
  title(metal,'LIGA LOCAL',13,67,-14,13.2)
  title(metal,'PULSO',33,-12,0,31,.12)
  title(metal,'CAMPEÓN',17,-64,8,17.5)
  for(let j=-1;j<=1;j++)star(metal,front,14*j,-81+abs(j)*1.3,j?3.3:5,20)
}

export function cinturon(rays){
  const root=new T.Group()
  root.name='Cinturón de la Liga Local'
  const finish=wear()
  const material=props=>new T.MeshStandardMaterial({vertexColors:true,...props})
  const metalMat=material({metalness:.81,roughness:.48,roughnessMap:finish,bumpMap:finish,bumpScale:.00015})
  rays?.receive(metalMat,true)
  const metal=batch(root,'Placas de oro y grabado',metalMat)
  const enamel=batch(root,'Esmalte azul',material({metalness:.18,roughness:.29}))
  const leather=batch(root,'Cuero cosido',material({roughness:.78,roughnessMap:hide(),normalMap:leatherNormal(),
    normalScale:new T.Vector2(.38,.38),aoMap:leatherAO(),aoMapIntensity:.64}))
  const thread=batch(root,'Hilo encerado',material({roughness:.69}))
  strap(leather,thread,metal)
  crest(metal,enamel)
  for(const side of [-1,1])medallion(metal,enamel,.985*side)
  for(const part of [leather,thread,metal,enamel])part.finish()
  return root
}

