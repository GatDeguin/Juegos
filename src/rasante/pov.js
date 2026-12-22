import * as T from 'three'
import units from './pov.json'
import {rng} from './flight.mjs'
import {lightField} from './sunlight.js'

// All dimensions in metres in wrist space. Keep the chase LOD independent
// of the near-field mesh. The fourth channel distinguishes weave and hide.
const palette={
 leather:[0x4c4039,.49,.01,0],suede:[0x645247,.81,0,0],
 rubber:[0x202228,.62,0,0],plate:[0x686e71,.36,.4,0],
 steel:[0xc4cacf,.32,.7,0],shell:[0x323942,.4,.08,0],
 textile:[0xffffff,.56,0,2],nylon:[0x383f4a,.67,0,1],
 webbing:[0x292e36,.73,0,1],lining:[0x20222b,.71,0,1],
 kevlar:[0x4a4b4b,.58,.025,1],binding:[0x161b24,.45,0,1],
 stitch:[0x928473,.72,0,1],thread:[0x766e63,.68,0,1],
 chalk:[0xe2dac0,.52,.03,1],amber:[0xffb51a,.4,.04,1]
}
const cache=new Map()
const unpack=s=>new DataView(Uint8Array.from(atob(s),ch=>ch.charCodeAt(0)).buffer)

// Rotate the downstream chain about each progressive joint, starting
// at the fingertip. Keep dorsal pads, seams and finger in the same chain.
// The root blend is zero where each gusset meets the body of the glove.
function shape(geo,bones){
 const {position:p,normal:n}=geo.attributes
 const pos=[0,1].map(()=>new T.BufferAttribute(new Float32Array(p.count*3),3))
 const norm=pos.map(t=>t.clone())
 const base=[.101,.108,.103,.092],length=[.098,.106,.098,.083]
 const v=new T.Vector3(),normal=new T.Vector3(),axis=new T.Vector3(0,0,1)
 const vertical=new T.Vector3(0,1,0)
 for(let i=0;i<p.count;i++){
  if(!bones[i])continue
  v.fromBufferAttribute(p,i);normal.fromBufferAttribute(n,i)
  const k=bones[i]-1,thumb=k===4?1:0,x=v.x
  if(thumb){
   const a=.185*T.MathUtils.smoothstep(x,.045,.13)
   const dx=x-.045,z=v.z+.045
   v.x=.045+dx*Math.cos(a)-z*Math.sin(a)
   v.z=-.045+z*Math.cos(a)+dx*Math.sin(a)
   normal.applyAxisAngle(vertical,-a)
   // Opposition folds the thumb under the palm rather than stretching
   // it away from the web between the index and the thumb.
   const angle=-.41*T.MathUtils.smoothstep(x,.068,.135)
   v.x-=.069;v.y+=.021
   v.applyAxisAngle(axis,angle);normal.applyAxisAngle(axis,angle)
   v.x+=.069;v.y-=.021
  }else{
   const t=(x-base[k])/length[k]
   const strength=T.MathUtils.smoothstep(t,.14,.49)*[.25,.65,.94,1][k]
   for(const [at,angle] of [[.73,.27],[.43,.50],[.17,.24]]){
    if(t<at-.07)continue
    const a=-strength*angle*T.MathUtils.smoothstep(t,at-.07,at+.07)
    const cx=base[k]+length[k]*at,cy=.001-[.015,.022,.03,.037][k]*at*at
    v.x-=cx;v.y-=cy
    v.applyAxisAngle(axis,a);normal.applyAxisAngle(axis,a)
    v.x+=cx;v.y+=cy
   }
   // Spread a relaxed hand, gather the little and ring finger under load.
   // The second channel biases extension independently of the outer chain.
   const reach=T.MathUtils.smoothstep(t,.22,1)
   v.z+=[-.006,-.003,.001,.004][k]*reach
   const open=[-.009,-.001,.002,.008][k]*reach
   pos[1].setXYZ(i,0,(k===0?.014:-.004)*reach,open)
  }
  pos[thumb].setXYZ(i,v.x-x,v.y-p.getY(i),v.z-p.getZ(i))
  norm[thumb].setXYZ(i,normal.x-n.getX(i),normal.y-n.getY(i),normal.z-n.getZ(i))
 }
 geo.morphAttributes.position=pos
 geo.morphAttributes.normal=norm
 geo.morphTargetsRelative=true
}

function geometry(key){
 if(cache.has(key))return cache.get(key)
 const points=[],normals=[],colors=[],params=[],bones=[],indices=[]
 for(const [token,[vertex,faces]] of Object.entries(units[key])){
  const [color,r,m,fabric]=palette[token],tint=new T.Color(color)
  const v=unpack(vertex),ids=unpack(faces),base=points.length/3
  for(let i=0;i<v.byteLength;i+=10){
   for(let k=0;k<3;k++){
    points.push(.0001*v.getInt16(i+2*k,true))
    normals.push(v.getInt8(i+6+k)/127)
   }
   const packed=v.getUint8(i+9)
   bones.push(packed&7)
   colors.push(tint.r,tint.g,tint.b)
   params.push(r,m,fabric,(packed>>3)/31)
  }
  for(let i=0;i<ids.byteLength;i+=2)indices.push(base+ids.getUint16(i,true))
 }
 const geo=new T.BufferGeometry()
 for(const [key,data,n] of [['position',points,3],['normal',normals,3],['color',colors,3],['tailor',params,4]])
  geo.setAttribute(key,new T.Float32BufferAttribute(data,n))
 geo.setIndex(indices)
 if(key==='40_hand')shape(geo,bones)
 cache.set(key,geo)
 return geo
}

// Periodic grain, twill weave and broader yarn bundles in separate bands.
// A 64 mm swatch with mip levels keeps flecks from sparkling at a distance.
function swatch(){
 const N=256,bytes=new Uint8Array(N*N*4),random=rng(90217)
 const noise=Float32Array.from({length:N*N},()=>random()-.5)
 const sample=(x,y)=>noise[(x&255)+256*(y&255)]
 const phase=2*Math.PI/N
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const dot=(x+y*N)*4
  const a=x*phase,b=y*phase
  const grain=sample(x,y)*.46+(sample(x+1,y)+sample(x-1,y)+sample(x,y-1)+sample(x,y+1))*.2
  const rib=Math.sin(16*a+1.1*Math.sin(b*2))**12+Math.sin(14*b-.8*Math.cos(a*3))**12
  const weave=Math.cos(32*a+4*b)+Math.sin(38*b-2*a)+.41*Math.sin(19*b+16*a)
  bytes[dot]=128+147*grain
  bytes[dot+1]=122+39*weave+32*grain
  bytes[dot+2]=94+71* Math.min(2,rib)+44* Math.sin(6*a+3*b)* Math.cos(3*b)+32*grain
  bytes[dot+3]=255
 }
 const map=new T.DataTexture(bytes,N,N)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true
 return map
}
const clothMap=swatch()

function clothMaterial(sunField,wrist=null,wind=null){
 const mat=new T.MeshStandardMaterial({vertexColors:true,color:wrist?0xf59b08:0xffffff})
 mat.customProgramCacheKey=()=>wrist?'sleeve':'glove'
 mat.onBeforeCompile=shader=>{
  shader.uniforms.swatch={value:clothMap}
  shader.uniforms.sunField=sunField
  shader.uniforms.wrist={value:wrist}
  shader.uniforms.wind={value:wind}
  const vars='varying vec4 finish;varying vec3 inside;varying vec3 originalNormal;\n'
  shader.vertexShader=vars+'attribute vec4 tailor;uniform mat3 wrist;uniform vec3 wind;\n'+shader.vertexShader
   .replace('#include <beginnormal_vertex>',`
    #include <beginnormal_vertex>
    originalNormal=normal;
    inside=position;
    finish=tailor;
    ${wrist?`float bind=smoothstep(-.137,-.072,position.x);
    objectNormal=normalize(mix(objectNormal,wrist*objectNormal,bind));`:''}
   `)
   .replace('#include <begin_vertex>',`
    #include <begin_vertex>
    ${wrist?`
     // Small travelling compression ridges in the fabric. Follow the same
     // displacement at raised stitch vertices and fade to zero at the cuff.
     float sweep=position.x*86.+wind.x+wind.z*position.z*26.;
     float puff=sin(sweep)*sin(position.y*37.+position.z*22.+wind.z)
      +.38*sin(1.86*sweep+position.y*78.-wind.z);
     transformed.yz*=1.+(.016+.029*wind.y)*puff*(1.-bind);
     transformed=mix(transformed,wrist*transformed,bind);
    `:''}
   `)
  shader.fragmentShader=lightField+vars+'uniform sampler2D swatch;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`
    diffuseColor.rgb=mix(vec3(1.),diffuseColor.rgb,step(1.5,finish.z));
    #include <color_fragment>
    vec3 u=inside*15.625;
    vec3 w=pow(abs(originalNormal),vec3(4.));
    w/=max(.001,w.x+w.y+w.z);
    vec3 fibres=w.z*texture2D(swatch,u.xy).rgb+w.x*texture2D(swatch,u.yz).rgb+w.y*texture2D(swatch,u.xz).rgb;
    vec3 p=inside*1000.;
    float canvas=step(.5,finish.z);
    float metal=finish.y;
    float along=-cameraPosition.z;
    float frost=smoothstep(870.,1050.,along)*(1.-smoothstep(2000.,2080.,along));
    float arch=smoothstep(1595.,1666.,along)*(1.-smoothstep(1690.,1736.,along));
    float spray=smoothstep(2040.,2090.,along)*(1.-smoothstep(2130.,2200.,along));
    vec3 point=cameraPosition-vViewPosition*mat3(viewMatrix);
    float sunlight=insolation(point)*(1.-arch);
    float cool=frost*clamp(.24+.35*(1.-sunlight)+.52*arch,0.,1.);
    float lightwell=smoothstep(.09,.98,finish.w);
    float grain=(fibres.r-.5)*2.3;
    float braid=(fibres.g-.48)*1.9;
    float weft=(fibres.b-.46);
    // Wrinkles follow compression around the cuff and along the finger beds.
    float bias=p.x+.28*p.z-.16*p.y;
    float ripple=sin(.42*bias+1.62*sin(.085*p.z+.046*p.y)+.61*sin(.133*p.x));
    float folds=pow(.5+.5*ripple,5.)*(.6+.4*cos(.18*p.z+.1*p.x));
    float wrinkle=(1.-metal)*folds*(1.-smoothstep(.85,3.1,fwidth(bias)));
    float nap=mix(grain,.68*braid+.51*weft,canvas);
    diffuseColor.rgb*=.94+.42*nap+.14*weft-.23*wrinkle;
    diffuseColor.rgb*=.29+.71*lightwell;
    diffuseColor.rgb*=1.-spray*.16;
   `)
   .replace('#include <roughnessmap_fragment>',`
    float roughnessFactor=clamp(finish.x+.09*nap+.06*wrinkle+.06*(1.-lightwell)-spray*.19,.24,.92);
   `)
   .replace('#include <metalnessmap_fragment>','float metalnessFactor=finish.y;')
   .replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
    vec3 tx=cross(dy,normal),ty=cross(normal,dx);
    float det=dot(dx,tx);
    float bump=(.00029*nap+.00022*weft-.00067*wrinkle)*(1.-.88*metal);
    vec3 slope=(tx*dFdx(bump)+ty*dFdy(bump))*sign(det);
    normal=normalize(normal-slope/max(.00000025,abs(det)));
   `)
   .replace('#include <opaque_fragment>',`
    // Broad grazing sheen on woven yarn, narrow sky reflection on hide.
    vec3 V=normalize(vViewPosition);
    float grazing=1.-clamp(dot(normal,V),0.,1.);
    vec3 sky=inverseTransformDirection(reflect(-V,normal),viewMatrix);
    float refl=smoothstep(-.2,.7,sky.y);
    float fresnel=pow(grazing,3.);
    float edge=pow(grazing,2.35);
    vec3 bounce=mix(vec3(.55,.64,.78),vec3(.92,.87,.76),refl);
    outgoingLight+=(.24+.76*lightwell)*(
     bounce*(.012+.043*refl+.11*fresnel)*(1.-finish.x+.62*metal)
     +vec3(.079,.099,.137)*edge*(.58+.42*canvas)
     +diffuseColor.rgb*(.24+.07*nap));
    // The hands sit on the camera rig and do not receive the chase
    // shadow map. Reuse the terrain visibility field and glacial skylight.
    vec3 horizon=mix(vec3(.57,.67,.84),vec3(1.04,.98,.94),sunlight);
    vec3 facing=inverseTransformDirection(normal,viewMatrix);
    float facingIce=.27+.58*abs(facing.x)+.15*(1.-facing.y);
    outgoingLight*=mix(horizon,vec3(.42,.65,.99),cool);
    outgoingLight+=lightwell*lightwell*cool*facingIce*vec3(.008,.042,.086)*(.27+1.12*edge);
    outgoingLight+=lightwell*spray*vec3(.023,.037,.046)*(.46+edge);
    float waterfall=smoothstep(2040.,2075.,along)*(1.-smoothstep(2160.,2220.,along));
    outgoingLight+=waterfall*edge*vec3(.075,.109,.128)*lightwell;
    float skyGlint=pow(max(dot(sky,normalize(vec3(-.43,.64,-.34))),0.),9.);
    outgoingLight+=vec3(.072,.092,.108)*skyGlint*lightwell*(1.-roughnessFactor);
    #include <opaque_fragment>
   `)
 }
 return mat
}

// Bind sleeve smoothly to the rolling cuff. Both axes are reflected across
// the palm plane, so the conjugate S*R*S rotates the cuff in sleeve space.
export function fitPOV(arm,hand,sunField){
 const glove=new T.Mesh(geometry('40_hand'),clothMaterial(sunField))
 glove.name='30_glove' // same semantic wrist as chase and replay
 glove.userData.lod='pov'
 hand.add(glove)
 const wrist=new T.Matrix3()
 const wind=new T.Vector3()
 hand.tension=(time,pressure,bank,side)=>wind.set(-time*8.1+side,pressure,side+.41*bank)
 const sleeve=new T.Mesh(geometry('50_sleeve'),clothMaterial(sunField,wrist,wind))
 sleeve.name='50_sleeve'
 sleeve.position.copy(hand.position)
 sleeve.scale.z=hand.scale.z
 sleeve.onBeforeRender=()=>{
  wrist.setFromMatrix4(hand.matrix)
  const e=wrist.elements
  // hand.matrix already contains the right-hand reflection.
  e[2]*=-1;e[5]*=-1;e[8]*=-1
 }
 arm.add(sleeve)
 return glove
}
