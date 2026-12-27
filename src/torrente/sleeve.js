import * as T from 'three'
import {clamp,smooth} from './course.mjs'

// Dimensions in metres along the IK chain, starting inside the wrist seal.
const wrist=.076, elbow=.343, end=.721, rings=120, around=64, tau=2*Math.PI
const gauss=x=>Math.exp(-x*x)
const {sin,cos}=Math

// A single drysuit shell spans both bones. The UV origin is the outer
// elbow, so seams follow the same material points as the arm flexes.
export function sleeveMaterial(cloth){
 const map=document.createElement('canvas')
 map.width=768;map.height=1024
 const pen=map.getContext('2d')
 pen.scale(map.width,map.height/(end-wrist))
 pen.translate(0,-wrist)
 pen.fillStyle='#ed551b';pen.fillRect(0,wrist,1,end-wrist)
 function seam(path){
  pen.lineJoin='round'
  pen.strokeStyle='#581e12';pen.lineWidth=.006;pen.stroke(path)
  pen.strokeStyle='#f68047';pen.lineWidth=.002;pen.stroke(path)
  pen.strokeStyle='#ffc089';pen.lineWidth=.00095;pen.setLineDash([.0024,.0021])
  pen.stroke(path);pen.setLineDash([])
 }
 for(const side of [-1,1]){
  pen.save()
  if(side===1){pen.translate(1,0);pen.scale(-1,1)}
  // Flexible abrasion panel over the point of the elbow.
  const panel=new Path2D()
  panel.moveTo(-.03,.198)
  panel.bezierCurveTo(.064,.204,.102,.245,.135,.32)
  panel.bezierCurveTo(.182,.426,.093,.484,-.03,.49)
  pen.fillStyle='#373c3c';pen.fill(panel);seam(panel)
  const stitch=new Path2D()
  stitch.moveTo(.392,.076)
  stitch.bezierCurveTo(.419,.176,.376,.223,.364,.273)
  stitch.bezierCurveTo(.336,.384,.416,.439,.331,.725)
  const insert=new Path2D(stitch)
  insert.lineTo(.224,.725)
  insert.bezierCurveTo(.308,.438,.228,.364,.274,.262)
  insert.bezierCurveTo(.309,.18,.348,.149,.314,.076)
  pen.fillStyle='#b83a13';pen.fill(insert)
  seam(stitch)
  // Bonded edge and interrupted reflective piping on the lower forearm.
  const trim=new Path2D()
  trim.moveTo(.341,.077)
  trim.bezierCurveTo(.362,.15,.318,.203,.29,.27)
  trim.bezierCurveTo(.283,.288,.28,.308,.278,.328)
  pen.lineWidth=.018;pen.strokeStyle='#302d27';pen.stroke(trim)
  pen.lineWidth=.006;pen.strokeStyle='#cfcdc1';pen.setLineDash([.041,.007]);pen.stroke(trim)
  pen.setLineDash([])
  pen.restore()
 }
 // Narrow welded hem disappearing underneath the existing wrist gasket.
 pen.fillStyle='#a13214';pen.fillRect(0,.076,1,.023)
 pen.fillStyle='#f69155';pen.fillRect(0,.097,1,.001)
 // Pinpoint highlights and dark lower edges of water beads on the weave.
 pen.setTransform(1,0,0,1,0,0)
 let seed=4259
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 for(let i=0;i<2250;i++){
  const x=rand()*map.width,y=rand()*map.height,r=.48+2.75*rand()**5
  pen.fillStyle='rgba(49,14,4,.33)'
  pen.beginPath();pen.ellipse(x,y,r,r*1.27,0,0,tau);pen.fill()
  pen.fillStyle='rgba(255,241,214,.79)'
  pen.beginPath();pen.arc(x-.24*r,y-.4*r,.51*r,0,tau);pen.fill()
 }
 const color=new T.CanvasTexture(map)
 color.flipY=false;color.wrapS=T.RepeatWrapping;color.anisotropy=4
 color.colorSpace=T.SRGBColorSpace
 return new T.MeshStandardMaterial({...cloth,map:color,roughness:.57,vertexColors:true,
  normalScale:new T.Vector2(.24,.24)})
}

// Shape in the relaxed pose. Folds taper off across the arm. The inside
// of a bent elbow gathers extra cloth while the outside pulls taut.
function pattern(g,side){
 const shade=[],uv=[],index=[],cut=[]
 const folds=[
  // position, width, height, slant, azimuth, spread
  [.112,.006,.004,.009,3.1,1.5],[.137,.009,.005,.013,4.3,1.21],
  [.156,.01,.0055,-.025,2.11,1.06],[.195,.009,.005,.054,3.18,.95],
  [.236,.011,.006,-.047,3.85,1.12],[.274,.012,.004,.023,2.19,.92],
  [.308,.009,.004,.018,3.03,1.23],[.337,.012,.005,-.013,3.65,1.17],
  [.379,.013,.0055,.029,2.83,1.2],[.423,.018,.005,-.045,4.2,1.14],
  [.509,.019,.004,.031,2.6,1.3]
 ]
 for(let i=0;i<=rings;i++){
  const t=i/rings,z=wrist+t*(end-wrist)
  const r=.055+.008*smooth(.081,.116,z)+.011*smooth(.15,.285,z)
      -.004*gauss((z-.34)/.042)+.014*smooth(.365,.515,z)
  for(let j=0;j<=around;j++){
   const u=j/around,a=tau*u,x=cos(a),y=sin(a)
   const inner=Math.max(0,-x)
   let dr=0,shadow=0
   for(const [at,width,height,lean,dir,spread] of folds){
    const q=a-dir+side*.14*sin(at*65)
    const k=(z-at-lean*sin(q)-.004*sin(3*q+at*59))/width
    const weight=Math.exp((cos(q)-1)*2.15/(spread*spread))
    const crease=gauss((k-.89)*1.42)
    dr+=height*(gauss(k)-.76*crease)*weight
    shadow+=weight*crease
   }
   const hem=smooth(.083,.11,z)
   dr+=hem*(.0015*sin(6*a+z*14)+.0012*sin(9*a-z*26+.8*side)+.0022*cos(3*a+12*z))
   const flex=gauss((z-elbow)/.107)
   const wrinkle=dr*flex*inner
   const radius=r+dr
   cut.push(x*(radius-.003*hem),y*radius,x*wrinkle,y*wrinkle)
   const ao=clamp(.97-.25*shadow-.19*gauss((z-.094)/.005),.51,1)
   shade.push(ao,ao,ao)
   uv.push(side>0?u:1-u,t)
   if(i<rings&&j<around){
    const v=i*(around+1)+j,w=v+around+1
    index.push(v,v+1,w,w,v+1,w+1)
   }
  }
 }
 g.setIndex(index)
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('color',new T.Float32BufferAttribute(shade,3))
 const p=new T.BufferAttribute(new Float32Array(shade.length),3)
 g.setAttribute('position',p.setUsage(T.DynamicDrawUsage))
 return new Float32Array(cut)
}

export function drysuitSleeve(root,material,side){
 const g=new T.BufferGeometry(),cut=pattern(g,side)
 const mesh=new T.Mesh(g,material)
 mesh.frustumCulled=false
 root.add(mesh)
 const fore=new T.Vector3(),upper=new T.Vector3(),out=new T.Vector3(),across=new T.Vector3()
 const basis=new T.Matrix4(),pos=g.attributes.position
 const back=new T.Vector3(),seam=new T.Vector3()
 return (w,e,s)=>{
  fore.subVectors(e,w).normalize()
  upper.subVectors(s,e).normalize()
  across.crossVectors(upper,fore).normalize()
  out.crossVectors(across,fore)
  mesh.position.copy(w)
  mesh.quaternion.setFromRotationMatrix(basis.makeBasis(out,across,fore))
  // Continuar la tela detrás del hombro en el espacio del torso. Evita
  // mostrar la boca de la manga al mirar hacia abajo sobre la cascada.
  back.set(.031*side,-.065,Math.max(.19,.18-s.z))
  seam.set(back.dot(out),back.dot(across),back.dot(fore))
  const angle=Math.acos(clamp(fore.dot(upper),-1,1))
  const slope=Math.tan(.5*angle)
  const span=Math.min(.204,.125*slope)
  const radius=span/Math.max(.0001,slope)
  // Join the straight sections with a tangent circular arc. The shell
  // does not detach at the elbow when the wrists reach for the line.
  for(let i=0;i<=rings;i++){
   const l=wrist+i/rings*(end-wrist),delta=l-elbow
   const turn=angle*clamp(.5+delta/Math.max(.0001,2*span))
   const c=cos(turn),b=sin(turn)
   const tail=Math.max(0,delta-span),wrap=smooth(end-.105,end,l)
   const z=delta < -span?l:elbow-span+radius*b+tail*c
   const x=radius*(c-1)-tail*b
   for(let j=0;j<=around;j++){
    const n=i*(around+1)+j,k=n*4
    const dx=cut[k]+cut[k+2]*angle*.96,dy=cut[k+1]+cut[k+3]*angle*.96
    pos.setXYZ(n,x+dx*c+wrap*seam.x,dy+wrap*seam.y,z+dx*b+wrap*seam.z)
   }
  }
  pos.needsUpdate=true
  g.computeVertexNormals()
  // The two edges of the UV chart share a single lighting normal.
  const normal=g.attributes.normal
  for(let i=0;i<=rings;i++){
   const a=i*(around+1),b=a+around
   out.fromBufferAttribute(normal,a).add(across.fromBufferAttribute(normal,b)).normalize()
   normal.setXYZ(a,out.x,out.y,out.z);normal.setXYZ(b,out.x,out.y,out.z)
  }
 }
}
