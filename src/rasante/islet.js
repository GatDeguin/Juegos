import * as T from 'three'
import {noise} from './range.js'
import {blend,clamp,lerp,rng} from './flight.mjs'
import {target} from './landing.mjs'

// Refine only the island nearest the canopy camera. Keep the original relief
// as the broad uplift and the same candidate trees as the other headlands.
export function nearIslet(source,level,rock,basin,trees,first){
 const {widthSegments:w,heightSegments:h}=source.parameters
 const base=source.attributes.position
 const west=base.getX(0),south=base.getZ(0),width=base.getX(w)-west,depth=south-base.getZ(base.count-1)
 const centerX=west+width*.5,centerZ=south-depth*.5
 const geo=new T.PlaneGeometry(1,1,w*3,h*3)
 const {position:p,uv}=geo.attributes
 const colors=new T.BufferAttribute(new Float32Array(p.count*3),3)
 const stride=w*3+1
 const rand=rng(4210)
 function coarse(u,v){
  const i=Math.min(w-1,Math.floor(u*w)),j=Math.min(h-1,Math.floor(v*h)),a=u*w-i
  const k=j*(w+1)+i
  return lerp(lerp(base.getY(k),base.getY(k+1),a),lerp(base.getY(k+w+1),base.getY(k+w+2),a),v*h-j)-level
 }
 // Long granite ribs cut by shorter cross joints. The seaward ends form
 // rock shelves and narrow inlets instead of one continuous cliff.
 for(let i=0;i<p.count;i++){
  const u=uv.getX(i),v=uv.getY(i),x=width*(u-.5),s=depth*(v-.5)
  const a=x+9*(noise(x*.053,s*.042)-.5)+2.4*(noise(x*.18,s*.1)-.5)
  const b=s+12*(noise(x*.047,s*.068+15)-.5)+3*(noise(x*.16,s*.19)-.5)
  const rib=(cx,cs,r,l,high,dip)=>high*(1-((a-cx-dip*(b-cs))/r)**2-((b-cs)/l)**2)
  const ridge=Math.max(rib(-7,10,23,33,11,.16),rib(7,25,17,20,12,.31),rib(-18,-16,19,24,6,-.25),
   rib(0,-24,12,15,5.6,-.48),rib(19,6,13,17,6.8,.08),rib(31,17,8,13,2.1,.32),
   rib(-31,-20,9,13,3,.2),rib(12,-36,8,6,2.1,-.3),rib(33,-1,6,7,1.84,-.24),
   rib(35,-10,4,4,1.36,-.36),rib(27,-19,6,3,1.7,.11),rib(-16,-36,13,7,3.2,-.53))
  const fault=noise((a-.29*b)*.31,b*.062)
  const flake=noise(a*.75,b*.69)
  const cove=9*Math.exp(-(((a-11-.4*(b+14))/8)**2+((b+14)/13)**2))
  const raw=coarse(u,v)
  const seam=blend(fault,.37,.58)
  const shelf=.21*raw+.79*Math.max(-23,ridge)+2.1*(fault-.5)+1.23*(flake-.5)+1.55*(seam-.5)-cove
  const y=lerp(raw,shelf,blend(Math.min(u,1-u,v,1-v),0,.074)*blend(Math.max(raw,shelf),-9,-1))
  p.setXYZ(i,centerX+x,level+y,centerZ-s)
  uv.setXY(i,(x+.61*y)/19,(s+.32*y)/16)
 }
 geo.computeVertexNormals()
 const n=geo.attributes.normal
 const stone=new T.Color(),soil=new T.Color(.067,.034,.028),shade=new T.Color()
 const boulders=[],pivot=new T.Object3D()
 for(let i=0;i<p.count;i++){
  const y=p.getY(i)-level,x=p.getX(i),s=-p.getZ(i)
  const up=n.getY(i),sun=clamp(-.72*n.getX(i)+.61*up-.34*n.getZ(i))
  const cut=noise(x*.29,s*.11),grit=noise(x*.93,s*.51)
  const growth=blend(y,1,6)*blend(up,.45,.81)*blend(noise(.08*x,.07*s)+.35*cut,.29,.84)
  const wet=blend(y,-.32,1.09)
  const face=.58+.58*cut+.53*grit
  stone.setRGB(.26,.24,.218).multiplyScalar(face).lerp(soil,growth)
  shade.setRGB(.23+.24*up+.91*sun,.31+.22*up+.54*sun,.49+.21*up+.24*sun)
  // Darken hollows on the exposed side, using the neighbouring shelves
  // rather than darkening all rock at the same altitude.
  const edge=i%stride
  const occlusion=(edge<5||edge>=stride-5||i<5*stride||i>=p.count-5*stride)?0:
   clamp(.14*(p.getY(i-5)+p.getY(i+5)+p.getY(i-5*stride)+p.getY(i+5*stride)-4*p.getY(i)))
  stone.multiply(shade).multiplyScalar((.32+.68*wet)*(1-.67*occlusion))
  colors.setXYZ(i,stone.r,stone.g,stone.b)
  if(y< -1.65||y>4||rand()>.046+.083*cut)continue
  const r=.22+1.39*rand()**3
  pivot.position.set(x,level+y-.24*r,-s)
  pivot.rotation.set(rand()*.57,.25+rand()*.39,rand()*.61-.33)
  pivot.scale.set(r*(.48+.47*rand()),r*(.35+.64*rand()),r*(1.12+.87*rand()))
  pivot.updateMatrix()
  boulders.push([pivot.matrix.clone(),stone.clone().multiplyScalar(.72+.67*rand())])
 }
 geo.setAttribute('color',colors)
 // The fine mesh contains every original grid point. Re-root the crowns on
 // that exact vertex and thin them out over shallow or steep granite.
 for(let k=first;k<trees.length;k++){
  const tree=trees[k],[x,,z,size]=tree
  const i=3*Math.round((x-west)*w/width)+stride*3*Math.round((z-south+depth)*h/depth)
  const y=p.getY(i)
  const grove=noise(x*.081,-z*.109)
  const weight=blend(y-level,1,4.6)*blend(n.getY(i),.32,.77)*blend(grove+.57*rand(),.28,.73)
  tree[1]=y-.22
  tree[3]=size*(.97+.81*grove)*weight
  tree[4]=grove
 }
 const mat=new T.MeshBasicMaterial({map:rock,vertexColors:true,fog:false,transparent:true})
 mat.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   vec3 slab=texture2D(map,vMapUv).rgb;
   vec3 grit=texture2D(map,4.9*vMapUv).rgb;
   diffuseColor.rgb*=.52+1.73*slab+.46*grit;
   float range=1./gl_FragCoord.w;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.245,.34),.49*smoothstep(140.,630.,range));
   diffuseColor.a=1.-smoothstep(525.,1130.,range);
  `)
 }
 const chip=new T.IcosahedronGeometry(1,0),normals=chip.attributes.normal
 const facets=new T.BufferAttribute(new Float32Array(normals.count*3),3)
 for(let i=0;i<normals.count;i++){
  const key=clamp(-.79*normals.getX(i)+.56*normals.getY(i)-.24*normals.getZ(i))
  facets.setXYZ(i,.56+1.43*key,.62+1.06*key,.74+.59*key)
 }
 chip.setAttribute('color',facets)
 const rocks=new T.InstancedMesh(chip,mat,boulders.length)
 for(let i=0;i<boulders.length;i++){
  const [matrix,color]=boulders[i]
  rocks.setMatrixAt(i,matrix)
  rocks.setColorAt(i,color)
 }
 rocks.renderOrder=-3;basin.add(rocks)
 const island=new T.Mesh(geo,mat)
 island.name='RS-Isla'
 const baseY=Array.from({length:p.count},(_,i)=>p.getY(i))
 const pad=new T.Group()
 for(const [a,b,color] of [[0,1.1,0xffc221],[1.1,1.38,0x121c29],[1.38,5.55,0xf1f0d9],[5.55,6.67,0xe65423],[6.67,target.radius,0xfffbd9]]){
  const m=new T.Mesh(new T.RingGeometry(a,b,72),new T.MeshBasicMaterial({color,side:T.DoubleSide}))
  m.rotation.x=-Math.PI/2;pad.add(m)
 }
 pad.position.set(target.x,level+target.height+.022,-target.s)
 basin.add(pad);pad.visible=false
 island.userData.prepare=active=>{
  if(active===pad.visible)return
  for(let i=0;i<p.count;i++){
   const d=Math.hypot(p.getX(i)-target.x,p.getZ(i)+target.s)
   if(d<23)p.setY(i,active?lerp(level+target.height,baseY[i],blend(d,11,23)):baseY[i])
  }
  p.needsUpdate=true;pad.visible=active
 }
 // Same diagonal as PlaneGeometry, even when a landing misses the target.
 island.userData.ground=(x,s)=>{
  const col=(x-west)*w*3/width,row=(-s-south+depth)*h*3/depth
  const i=Math.floor(col),j=Math.floor(row),u=col-i,v=row-j
  if(i<0||j<0||i>=w*3||j>=h*3)return level
  const k=i+j*stride,a=p.getY(k),b=p.getY(k+1),c=p.getY(k+stride),d=p.getY(k+stride+1)
  return Math.max(level,u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v))
 }
 return island
}
