import {wood} from './lengas.js'
import {copse} from './variants.mjs'
import {precisionBelt} from './belt.mjs'
import {moonlight} from './luna.js'
import * as T from 'three'
import {bakeSun,lightField} from './sunlight.js'
import {skylight} from './skylight.mjs'
import {massif,cutFace} from './crag.js'
import rockStone from './face-stone.webp'
import rockSlopes from './face-detail.webp'
import {iceBridge,underside} from './icebridge.mjs'
import {crystal as iceOptics} from './crystal.js'
import {schist} from './schist.js'
import {fractureMap} from './fractures.js'
import {promontory} from './ledge.js'
import {noise as field} from './range.js'
import {rockFlank} from './flanks.js'
import {horizon} from './horizon.js'
import {stone,mirrorFinish} from './mineral.js'
import {atmosphere} from './air.js'
import {grass} from './grass.js'
import {Reflector} from 'three/examples/jsm/objects/Reflector.js'
import {path,grade,wall,rockZone,outletSlope,floor,valley,eye,needles,widthAt,rng,forest,blend,clamp,lerp,icyBed,mirrorStart,mirrorEnd} from './flight.mjs'
import {V} from './pilot.js'
import firnImg from './serac.webp'
import iceImg from './blueice.webp'
import cliffImg from './cliff.webp'
import summitImg from './fitz-roy.jpg'
import skyImg from './summit.webp'
import treeImg from './leaf.webp'
const {PI,sin,cos,abs}=Math
export async function textures(){
 const loader=new T.TextureLoader()
 return Promise.all([iceImg,cliffImg,skyImg,treeImg,rockStone,rockSlopes,summitImg,firnImg].map(async (src,index)=>{
  const map=await loader.loadAsync(src)
  if(src===firnImg){
   map.wrapS=map.wrapT=T.MirroredRepeatWrapping
   map.anisotropy=2
   return map
  }
  if(src===summitImg){
   map.colorSpace=T.SRGBColorSpace
   return map
  }
  if(index>=4){
   map.wrapS=map.wrapT=T.RepeatWrapping
   map.anisotropy=2
   return map
  }
  map.wrapS=map.wrapT=T.MirroredRepeatWrapping
  map.colorSpace=T.SRGBColorSpace
  // The ice shader already integrates projected gradients and two sublayers.
  // Reserve four-way anisotropy for cliff faces, foliage and the skyline.
  map.anisotropy=src===iceImg?1:4
  return map
 }))
}
function surface(nx,ny,vertex){
 const p=[],uv=[],rgb=[],ix=[]
 for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
  const [a,b,c,u,v,r=1,g=1,h=1]=vertex(x/nx,y/ny,x,y)
  p.push(a,b,c);uv.push(u,v);rgb.push(r,g,h)
  const k=y*(nx+1)+x
  if(x*y)ix.push(k-nx-2,k-nx-1,k,k-nx-2,k,k-1)
 }
 const geo=new T.BufferGeometry()
 for(const [k,arr,n] of [['position',p,3],['uv',uv,2],['color',rgb,3]])geo.setAttribute(k,new T.Float32BufferAttribute(arr,n))
 geo.setIndex(ix);geo.computeVertexNormals();return geo
}
function place(scene,geometry,material,x=0,y=0,z=0){
 const mesh=new T.Mesh(geometry,material)
 mesh.position.set(x,y,z);scene.add(mesh);return mesh
}
function canyon(scene,maps,flow,anchors,cracks){
 const [ice,cliff]=maps,rock=massif(maps[4],maps[5],flow.sun),glacier=stone(ice,true,flow,false,cracks),bed=stone(cliff,false,flow,true)
 const floorIce=stone(ice,true,flow,true,cracks)
 const random=rng()
 const pieces=[]
 const add=(start,end,geo,mat)=>{
  const m=place(scene,geo,mat);pieces.push({start,end,m});m.receiveShadow=true
  m.castShadow=true
  return m
 }
 const levels=[-355,-238,-180,-130,-94,-65,-44,-32,-23,-16,-12,-9,-6,-4,-2,0,2,4,6,9,12,16,21,27,35,46,58,76,110,161,233]
 // Use the same contour everywhere between the first buttress and the lake.
 // Extra midpoints let the skyline break up without opening seams between chunks.
 const strata=levels.flatMap((h,i)=>i&&h>=-65&&h<=161?[(levels[i-1]+h)*.5,h]:[h])
 const detailed=[-355,-250,-210,...Array.from({length:30},(_,i)=>-193+i*6),...levels.slice(9,20),...Array.from({length:56},(_,i)=>15+i*4)]
 for(let s0=-100;s0<4200;s0+=50){
  const s1=s0+50
  for(let j=0;j<2;j++){
   const blue=s0>=900&&s0<(j?1550:2050)||s0>=1750&&s0<2050
   const rows=s0<300?detailed:strata
   const columns=52
   const flanks=Array.from({length:columns+1},(_,k)=>rockFlank(s0+50*(k/columns),j))
   const geo=surface(columns,rows.length-1,(u,v,k,i)=>{
    const s=s0+50*u,b=valley(s),h=s0===250&&k===columns?strata.reduce((a,b)=>abs(a-rows[i])<abs(b-rows[i])?a:b):rows[i],d=j?1:-1
    const q=wave(s,j),iceTop=blue?1:0
    let top=24+q*23+32*sin(.013*s+j)+12*cos(.055*s)
    top+=70*(1-blend(s,630,780))
    top=lerp(top,25+q*21+18*sin(.023*s+j),blend(s,2050,2190))
    const cut=blend(s,1500,1610)*(1-blend(s,1730,1800))
    top=lerp(top,(j?44:34)+q*5,cut)
    top=lerp(top,-6+q*7,blend(s,1840,2090)*(1-blend(s,2370,2600)))
    if(!j)top=lerp(top,69,blend(s,2100,2152)*(1-blend(s,2200,2275)))
    top=lerp(top,-16+q*10,blend(s,3400,3680))
    const noise=(sin(s*9.32+h*1.5)+sin(s*1.18+h*4.5))*.25+.5
    const rough=clamp((abs(h)-6)/33)*(1.6+noise*4.8)
    const profile=Math.max(0,h-4)
    const crest=blend(h,7,233)
    const y=(h<=4?h:4+profile/(1+profile/Math.max(1,top-4))+rough*(noise-.5)+Math.min(0,top-4)*crest)-blend(s,3620,3910)*197
    // Above the exit the walls break into stepped granite buttresses.
    // Sample in metres so the upper faces never stretch the valley UVs.
    const exit=1-blend(s,138,296)
    let g
    if(exit>0){
     const a=s*1.01+43*j,bend=a+h*.147+3.3*sin(.11*h+.06*s)
     const crag=field(bend/21,h/47)-.5,grit=field(bend/4.6,h/9)-.5
     const face=blend(Math.abs(h),5,39)
     const ledge=blend(h,3,32),rim=blend(h,52,217)
     const peak=field(s/50,j*6+1),saddle=blend(s,-22,91)
     const height=h<4?h:4+profile/(1+profile/10)+ledge*(crag*41+grit*9-22+34*peak*saddle)+
       rim*(34*field(a*.02,h*.012)+10)-blend(h,10,86)*(j?19:29)
     const cutback=blend(h,2,21)*(16+25*field(.031*s,8*j))+.51*profile
     const erosion=face*(10+15*crag+4.6*grit+5*sin(.066*bend))+blend(-h,6,81)*(12+13*crag+7*grit)
     const niche=(1-blend(s,7,73))*(2+3.4*field(s*.083,h*.088))*blend(h,-26,3)
     const granite=wall(s,j,Math.min(4,h),b)+d*(cutback+erosion+niche)
     const base=path(Math.max(0,s))+Math.max(0,-s)*.14-29*(1-saddle)*blend(h,2,30)
     const r=clamp(.61+crag*.76+.48*grit+.003*height,.24,1.11)
     g=[granite,base+height+face*(crag*6+grit*3),-s,s*.04+.012*granite,(height+base)*.043+.029*granite,r,1.08*r,1.21*r]
     if(s>=0&&s<78&&h>=9&&h<=43&&abs(granite)>12)anchors.push(g.slice(0,3))
     if(!blue)g[0]=cutFace(g[0],g[1],s,h,d)
     if(exit===1)return g
    }
    // Open fractures in the high seracs and gullies in the scree. Relief
    // cuts away from the collision surface, leaving the flying line intact.
    const reach=blend(s,300,455)*(1-blend(s,3570,3760))
    const height=path(s)+y,axis=s+61*j+.26*height+1.9*sin(.077*height+.13*s)
    const crack=field(axis*.087,height*.027)
    const flake=field(axis*.39,height*.179)
    const slab=field(axis*.029,height*.047)
    const split=(1-Math.abs(crack*2-1))**6
    const incision=blend(Math.abs(y),2.1,17)*reach
    const plane=field(.063*axis+.012*h,.033*height)
    const joint=(1-abs(2*plane-1))**5
    const step=blend(plane,.44,.56)
    // Recess the irregular vertical joints behind the collision envelope.
    const gully=(.42+2.2*flake+8*split+3.8*slab+7*joint+5*step)*incision
      +(.09*flake+.23*joint+.15*split)*reach
    const rim=blend(h,16,84)*reach
    const horn=8*slab+5*crack+1.4*flake-7*split
    // Preserve the ice/rock perimeter on sector boundaries. Extend groups
    // of vertical slabs through the old continuous snow shelf.
    const zone=rockZone(s,j)
    const strength=zone*blend(abs(y),3.5,7)
    const rib=field(s*.029+.006*y,j*13+.0026*y)
    const bare=blend(rib,.44,.78)
    const talus=(rough+crest*117+Math.max(h-4,0)*.085+gully)
    const face=talus*(.025+.35*bare)+incision*(1.2*joint+1.54*split)
    // In wide valleys the old altitude contour repeated like scallops.
    // Break into dipping blocks outside the contact belt. Both sides of
    // every chunk use the same world-space cuts and the same border.
    const belt=wall(s,j,y,b)
    const dip=s+.33*y+43*j+4.8*field(s*.041+j,.018*y)
    const seam=field(dip*.056,.016*y+21*j)
    const shelf=field(dip*.024,.043*y)
    const band=field(.04*s+j,3.71*j)
    const outside=zone*blend(abs(b[j]),11,18)*blend(abs(y),3.5+6*band,10+12*band)
    const cleave=.23+3.3*blend(seam,.38,.53)+1.9*seam+1.2*shelf+1.18*flake+1.45*joint
    const block=b[j]+d*(cleave+Math.max(y-3,0)*(.035+.24*shelf)+Math.max(0,y)*outletSlope(s,j))
    const x=lerp(belt,block,outside)+d*lerp(talus,face,strength)
    const ridge=blend(h,5,22)*(1-crest)*(.35+.65*blend(s,2100,2280))*(2.8*q+noise*6-2)
    const shadow=clamp(.56-(.39*split+.29*joint)*incision-.17*joint*reach+.21*(slab-.5)*reach+y*.018+.18*sin(s*.064+j*7)+.19*cos(s*.09+y*.22)+.095+.068*sin(s*.61+y*.42)+.026*cos(s*1.19+y*.97),.27,1.24)
    const warp=.11*sin(.14*s+.13*h)+.053*cos(.34*s-.18*h)
    const t=blue?s*.031+sin(h*.064)*.24+warp*.53:s*.044+y*.009+warp
    const snow=iceTop*blend(y,11,25)
    const coords=[x,height+ridge+rim*(horn*2.73+13*step-6*joint),-s,t,(path(s)+y+ridge+crest*90)*.04+.084*sin(s*.2+y*.08),shadow+snow,shadow*1.08+snow,shadow*1.18+snow]
    if(blue){
     // Perpendicular tensile cracks split the upper lip into upright slabs.
     // Taper to the same border vertices as the rock, also on the far side.
     const span=blend(s,900,924)*(1-blend(s,2026,2050))*
       (j?1-blend(s,1526,1550)+blend(s,1850,1926):1)
     const high=blend(h,2,16),low=blend(-h,2,14)
     const station=s+37*j+.105*y+.64*sin(.09*s+.064*y)
     const joint=field(station*.118,13*j+.006*height)
     const plate=field(station*.054,.013*height+41*j)
     const facet=field(station*.29,.073*height)
     const slit=1-blend(abs(joint-.53),.018,.138)
     const tier=blend(plate,.41,.54)
     const back=(1.5*facet+6.5*slit+2.8*joint+3.4*tier)*blend(abs(h),2,23)
     const lip=blend(h,17,75)
     const open=span*(high+low)
     const cliff=wall(s,j,clamp(y,-4,4),b)+d*(back+.019*profile+lip*2.7+crest*18+.08*gully)
     coords[0]=lerp(x,cliff,span*blend(abs(h),2,6))
     const peak=6+14*plate+9*tier-12*slit+4*facet
     coords[1]=lerp(coords[1],path(s)+y+lip*peak+high*(facet-.5)*3,span*high)
     coords[3]=lerp(t,.035*s+.007*coords[1]+.005*coords[0],span)
     coords[4]=lerp(coords[4],.031*coords[1]+.013*coords[0]-.004*s,span)
     coords[5]*=1-open*(.41*slit+.17*tier)
    }
    if(zone>0){
     const column=blend(h,5,35)*(1-blend(h,90,192))*(1-bare)
     coords[1]+=zone*(column*(34+44*slab)+blend(h,9,45)*(crack-.5)*22)
     coords[0]=lerp(x,cutFace(x,coords[1],s,y,d),zone*(.18+.54*bare))
    }
    // Vary the spacing of the outcrops above the flight envelope. Leave
    // every transition to the glacier and the accessible belt untouched.
    if(zone>0&&Math.abs(y)>5){
     const weight=zone*blend(abs(y),5,29)
     const split=field((s+18*field(s*.035,h*.013))*.043,j*17+.009*height)
     const ledge=blend(split,.34,.43)*field(s*.081,.063*height)
     coords[0]+=d*weight*(2+11*split+6*ledge)
     coords[1]+=weight*blend(h,7,45)*(23*ledge+12*split-21)
    }
    flanks[k]?.(coords,h,b)
    return g?coords.map((c,i)=>lerp(c,g[i],exit)):coords
   })
   precisionBelt(geo,s0,j,rows,columns)
   add(s0,s1,geo,blue?glacier:rock).name='Ladera-'+j+'-'+s0
  }
  const geo=surface(20,32,(u,v)=>{
   const s=s0+50*v,b=valley(s),edge=23+37*(1-blend(s,160,320)),x=lerp(b[0]-edge,b[1]+edge,u)
   const d=Math.min(x-b[0],b[1]-x)
   const gorge=blend(b[2],76,153)*(1-blend(s,2600,2730))
   const apron=gorge*(1-blend(d,-9,Math.min(53,b[2]*.25)))
   const rock=field(x*.056,s*.04)+.46*field(x*.21,s*.13)
   const scree=apron*apron*(21+31*rock)+gorge*blend(abs(x),15,51)*(rock-.6)*8
   const l=(.19+random()*.25)*(1-.57*apron)
   // The alpine snow gathers at the foot of the cliffs, never on the playable centre line.
   const snow=blend(s,188,316)*(1-blend(s,818,850))
   const flank=1-blend(d,0,Math.min(16,.41*(b[1]-b[0])))
   const bank=snow*flank*flank*blend(b[2],7,38)*(3.9+6.1*rock)
   let light=lerp(l,.31*(1-flank*.78),snow)
   if(icyBed(s)){
    const edge=1-blend(d,0,Math.min(14,.36*(b[1]-b[0])))
    light=(.29+.044*rock)*(1-.91*edge*edge)
    for(const [z,cx,r] of needles)if(Math.abs(z-s)<75){
     const stone=Math.hypot(x-cx,z-s)/r
     const cast=Math.hypot(x-cx-1.93*r,z-s-.91*r)/r
     light*=(.11+.89*blend(stone,1,2.35))*(.44+.56*blend(cast,.43,1.87))
    }
   }
   const recess=.07*blend(s,mirrorStart,mirrorStart+5)*(1-blend(s,mirrorEnd-5,mirrorEnd))
   return [x,floor(Math.max(s,0),x,b)+scree+bank-recess,-s,x*.045+.15*sin(s*.073)+.04*sin(x*.44),s*.04+.076*sin(x*.47), .87*light,1.2*light,1.55*light]
  })
  add(s0,s1,geo,icyBed(s0)?floorIce:bed)
 }
 function wave(s,j){return sin(s*.11+4*j)*.54+.21*cos(s*.7)+sin(s*.038+j)*.73}
 for(const [s,x,r,H] of needles){
  const g=surface(49,64,(u,v)=>{
   // Reuse the same triangle count. A compressed vertical grid at the
   // summit resolves scree steps instead of tapering into a smooth cone.
   const a=2*PI*u,h=lerp(-65,H,1-(1-v)**1.55)
   // Broaden and split the summit above the flight path. The obstacle at
   // wing level retains the radius used by the collision code.
   const summit=blend(h,3,H*.87)
   const crag=field(sin(a)*4+h*.083,cos(a)*4+s*.17)
   const strata=field(sin(a)*9+h*.17,cos(a)*9+s*.41)
   const exposed=blend(Math.abs(h),2.9,6.5)
   const profile=widthAt(r,H,h)*(1+exposed*(-.058*crag+.025*cos(a*9)))
   // Generate a continuous angular field across the seam. Erosion and
   // slanted fracture planes create a split crown and a scree apron.
   const tilt=a+.006*s
   const rib=field(3.1*sin(tilt)+.031*h,3.1*cos(tilt)+s*.09)
   const shear=blend(rib,.31,.46)
   const skirt=blend(-h,4,Math.min(19,valley(s)[2]))
   const crest=blend(h,3.2,H*.65)
   const spall=blend(strata,.33,.5)*blend(crag,.17,.78)
   // Two tilted fracture planes. A hard lip and softer cut fall away
   // differently on each pinnacle but meet at its apex and angular seam.
   const facet=sin(tilt*4+.047*h+.73*crag)
   const split=blend(facet,-.44,.18),rake=sin(tilt*2+1.16+s*.017)
   const bench=Math.tanh(3.7*sin(h*1.96+.66*rake+.57*strata))
   const top=blend(h,H*.51,H)
   const w=profile*(1+summit*(.52*crag+.27*strata-.35)+crest*(.47*shear+.29*spall-.26)
    +skirt*(.18+.51*rib+.37*spall)+crest*(.23*rake+.24*split-.13+.063*bench)-.29*top)
   const y=h-crest*(1-blend(h,H-5,H))*(.88*crag+strata*.61+H*.23*(1-shear)+.65*spall+1.17*(1-split))
   const l=(.39+v*.37+.29*crag+.29*strata)*(1+crest*(.28*split-.23+.11*bench))
   const lean=r*(summit*(.13+.55*sin(s))+top*.52*cos(s*.37))
   return [x+w*sin(a)+lean,path(s)+y,-s+w*cos(a)-summit*(1.35+1.9*cos(s*.37)),u*2,v*4,l,l*1.03,l*1.1]
  })
  const m=add(s-10,s+10,g,s>=900&&s<1500?glacier:rock);m.castShadow=true
 }
 const archSurface=iceBridge(field)
 const geo=new T.BufferGeometry()
 for(const [name,array,n] of [['position',archSurface.p,3],['color',archSurface.rgb,3],['uv',archSurface.uv,2]])
  geo.setAttribute(name,new T.Float32BufferAttribute(array,n))
 geo.setIndex(archSurface.ix);geo.computeVertexNormals()
 const crystal=stone(ice,true,flow,false,cracks)
 // A closed shell never needs to shade the far wall through the near one.
 crystal.side=T.FrontSide
 const bridge=add(1654,1707,geo,crystal)
 // Expose only the live shader controls to the deterministic test harness.
 if(location.search.includes('qa=1')){
  bridge.userData.ice=flow.ice.opticalIce.value
  bridge.userData.light=flow.ice.fieldLight.value
 }
 // Short frozen rivulets under the shelf. Batch the spikes as a single mesh.
 const tips=[],tint=[],coord=[],indices=[]
 const frozen=rng(125)
 for(let k=0;k<164;k++){
  const x=frozen()*81-47
  const y=underside(x,field)+4.5+frozen()
  const r=.07+.41*frozen()**3,z=1+frozen()*2.2
  const len=Math.min(y-5,5.8+5.3*frozen()**2+.83*r)
  const base=tips.length/3
  for(let row=0;row<3;row++)for(let side=0;side<6;side++){
   const a=side*PI/3,rad=r*(1-row*.49)*(.88+.24*frozen())
   tips.push(x+rad*cos(a)+.12*row,path(eye)+y-row*len*.5,-eye+z+rad*sin(a))
   coord.push(.11*x+side*.01,y*.18-.09*len*row)
   tint.push(.77,.94,1.)
   const i=base+row*6+side,j=base+row*6+(side+1)%6
   if(row)indices.push(i-6,j-6,i,i,j-6,j)
  }
 }
 const curtains=new T.BufferGeometry()
 for(const [key,data,n] of [['position',tips,3],['uv',coord,2],['color',tint,3]])curtains.setAttribute(key,new T.Float32BufferAttribute(data,n))
 curtains.setIndex(indices);curtains.computeVertexNormals()
 add(1668,1690,curtains,glacier)
 skylight(pieces)
 flow.sun.value=bakeSun(pieces,flow.sun)
 const meadow=grass(scene,pieces,flow)
 // Soften direct and diffuse light where glacial ice meets the darker bed.
 for(const {m} of pieces)if(m.material.defines?.GLACIER&&!m.material.defines.ICEBED){
  const {position,color}=m.geometry.attributes
  for(let k=0;k<position.count;k++){
   const height=position.getY(k)-floor(-position.getZ(k),position.getX(k))
   const reach=blend(height,-.8,11)
   color.setXYZ(k,color.getX(k)*reach,color.getY(k)*reach,color.getZ(k)*reach)
  }
 }
 return (f,reverse)=>{
  const original=f.id!=='pass'&&f.id!=='lake'&&f.id!=='landing'
  meadow(original?f.s:7000,flow.directScreen.value)
  for(const {start,end,m} of pieces)m.visible=original&&start<f.s+620&&end>f.s-(reverse?620:64)
 }
}
function water(scene,ice,cracks){
 // End the reflection where the playable floor curves away from the plane.
 const centre=(mirrorStart+mirrorEnd)*.5,slope=grade(centre)
 const length=(mirrorEnd-mirrorStart)*Math.hypot(1,slope)
 const refl=new Reflector(new T.PlaneGeometry(71,length),{textureWidth:848,textureHeight:480,color:0x83b8cd,clipBias:.001})
 refl.name='RS-Espejo'
 refl.position.set(0,floor(centre,0),-centre)
 refl.rotation.x=-PI/2+Math.atan(slope)
 refl.renderOrder=1
 scene.add(refl)
 mirrorFinish(refl,ice,cracks)
 return f=>{
  refl.visible=f.id!=='pass'&&f.s>mirrorStart-165&&f.s<mirrorEnd+55
 }
}
function forestLayer(scene,maps,flow){
 const map=maps[3]
 const foreground=wood(scene,maps,flow,forest)
 const slalom=wood(scene,maps,flow,copse,true)
 const material=new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.5,transparent:true,forceSinglePass:true})
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{sunField:flow.sun,clock:flow.clock})
  shader.vertexShader=lightField+'uniform float clock; varying vec2 canopyLight;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   vec3 root=instanceMatrix[3].xyz;
   if(abs(root.z-cameraPosition.z)>245.){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
   }
   float crown=uv.y*uv.y;
   transformed.z+=.012*crown*sin(clock*1.18+.48*root.z+uv.x);
   #include <project_vertex>
   vec3 tip=(instanceMatrix*vec4(transformed,1.)).xyz;
   canopyLight=vec2(insolation(tip),sin(.336*root.z+.52*root.x));
  `)
  shader.uniforms.moonlight=moonlight
  shader.fragmentShader='uniform bool moonlight; varying vec2 canopyLight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   float top=smoothstep(.18,.94,vMapUv.y+.31*(.5-vMapUv.x));
   float lit=(.19+.81*canopyLight.x)*(.11+.89*top);
   vec3 leaf=outgoingLight;
   float copper=smoothstep(-.67,.83,canopyLight.y);
   leaf.g+=leaf.r*(.025+.15*copper);
   leaf.b+=leaf.r*.035;
   float foliage=smoothstep(.37,.83,sin(canopyLight.y*5.2+.3));
   leaf=mix(leaf,vec3(.11,.24,.044)*(leaf.r+leaf.g),foliage*.82);
   vec3 cold=vec3(.006,.013,.024)+leaf*vec3(.31,.38,.47)*(.39+.78*top);
   outgoingLight=cold+leaf*vec3(1.47,1.3,.84)*lit;
   if(moonlight)outgoingLight*=vec3(.29,.48,.78);
   #include <opaque_fragment>
  `).replace('#include <fog_fragment>',`
   #include <fog_fragment>
   gl_FragColor.a*=1.-smoothstep(108.,220.,vFogDepth);
  `)
 }
 const rand=rng(775)
 const trees=[]
 for(let i=0;i<4800;i++){
  const s=2610+rand()*1040,b=valley(s),j=i%2,d=j*2-1
  let x=b[j]+d*rand()*75,h=floor(s,x,b)
  if(i%4===0){x=(i%8===4?1:-1)*(14+rand()*12);h=Math.min(floor(s,x,b),path(s)-14.5)}
  else h+=Math.abs(x-b[j])*(.18+rand()*.15)
  trees.push([s,x,4+rand()*8,h])
 }
 // Round the crown and splay the higher branches in depth. A third,
 // inclined layer fills in the canopy on steep approaches from above.
 const geo=new T.PlaneGeometry(1,1,3,2),v=geo.attributes.position
 for(let n=0;n<v.count;n++){
  const u=v.getX(n),h=v.getY(n)+.5
  v.setZ(n,h*(.16-1.02*u*u)+.027*Math.sin(17*u+5*h))
 }
 const obj=new T.InstancedMesh(geo,material,trees.length*3)
 const p=new T.Object3D()
 trees.forEach(([s,x,l,y],i)=>{
  const tint=new T.Color().setHSL(.043+rand()*.116,.44,.32+rand()*.39)
  const width=l*(.69+.35*rand()),angle=rand()*Math.PI
  for(let k=0;k<3;k++){
   const top=k===2
   p.position.set(x,y+l*(top?.69:.49),-s)
   p.scale.set(width*(top?.82:1),l*(top?.64:1),l)
   p.rotation.set(top?-1.09:rand()*.19-.095,angle+k*1.55,.11*(rand()-.5),'YXZ')
   p.updateMatrix();obj.setMatrixAt(i*3+k,p.matrix);obj.setColorAt(i*3+k,tint)
  }
 })
 obj.renderOrder=1;scene.add(obj)
 return f=>{
  foreground(f);slalom(f)
  obj.visible=f.id!=='pass'&&f.s>2360&&f.s<3800
 }
}
export function terrain(scene,maps,sun,vapour,trace){
 const distant=horizon(scene,maps,vapour,trace),anchors=[]
 const flow={value:V(),sun,directScreen:{value:false},clock:{value:0},stone:{value:schist()},ice:iceOptics(maps[2],maps[7])},cracks=fractureMap()
 const fx=atmosphere(scene,maps[0]),draw=canyon(scene,maps,flow,anchors,cracks),river=water(scene,maps[0],cracks),trees=forestLayer(scene,maps,flow)
 const ledge=promontory(scene,maps[1],anchors)
 return (f,cam,motion,directScreen)=>{
  flow.directScreen.value=directScreen
  const v=motion?f.speed/78:0
  flow.clock.value=f.t
  flow.value.set(v*Math.tan(f.yaw),v*Math.tan(f.pitch),-v)
  ledge(f);distant(f,cam,directScreen);fx(f,flow.value);draw(f,cam.matrixWorld.elements[10]<.7);river(f);trees(f)
 }
}
