import * as T from 'three'
import {rootLine,cutProfile} from './vision/nuca.mjs'

// UV seams must not turn into bald strips. Reconnect identical sites,
// then select the largest sheet. The other components are overlapping
// cards and have their own painted coverage.
function hairline(geo){
  const p=geo.attributes.position,faces=geo.index.array,n=p.count
  const equal=new Map(),edges=new Map(),labels=new Uint16Array(n),count=new Uint16Array(n)
  const point=Array.from({length:n},(_,i)=>new T.Vector3().fromBufferAttribute(p,i))
  const ids=point.map(({x,y,z},i)=>{
    const key=x+','+y+','+z
    if(!equal.has(key))equal.set(key,i)
    labels[i]=i
    return equal.get(key)
  })
  function root(i){
    while(labels[i]!==i)i=labels[i]=labels[labels[i]]
    return i
  }
  for(let i=0;i<faces.length;i+=3)for(let j=0;j<3;j++){
    const a=ids[faces[i+j]],b=ids[faces[i+(j+1)%3]]
    labels[root(b)]=root(a)
    const key=Math.min(a,b)*n+Math.max(a,b)
    edges.set(key,(edges.get(key)||0)+1)
  }
  let main=0
  for(const id of ids){
    const k=root(id)
    if(++count[k]>count[main])main=k
  }
  const rim=[]
  for(const [key,total] of edges){
    const a=Math.floor(key/n)
    if(total===1&&root(a)===main)rim.push(new T.Line3(point[a],point[key%n]))
  }
  const distance=new Float32Array(n),q=new T.Vector3()
  for(let i=0;i<n;i++){
    if(root(ids[i])!==main){distance[i]=-.01;continue}
    let d=.072**2
    for(const segment of rim){
      segment.closestPointToPoint(point[i],true,q)
      d=Math.min(d,q.distanceToSquared(point[i]))
    }
    distance[i]=Math.sqrt(d)
  }
  geo.setAttribute('rootDepth',new T.BufferAttribute(distance,1))
}

// Keep the two comb directions separate. Interpolating the coordinates
// themselves across the crown stretched the grain past the pixel filter.
// Fitted against the actual locks of the three cuts in bind space.
export const strandFit=[.16278,-.03686,-.00768,-2.00503,.30332,-.45,.91442,-.29103,1.16562,.27138]
export function strandPlanes(cut,x,y,z,p=strandFit){
  const h=y-1.353,d=z-.088,X=Math.abs(x)-.114
  const onSide=T.MathUtils.smoothstep(Math.abs(x),.067,.127)*(1-T.MathUtils.smoothstep(y,1.426,1.496))
  const crown=x+(cut===1?p[0]:p[1])*d+p[2]*h+p[3]*x*h+p[4]*x*d
  const side=h+p[5]*d+p[6]*d*d+p[7]*X+p[8]*X*h+p[9]*X*d
  return [crown,side,onSide]
}

// The neck and skull turn around different pivots. Give the lower hairline
// and its fibres matching weights, in the same rest frame as the boxer.
export function anchoredHair(geo,material,skeleton,cap=false){
  if(!geo.attributes.skinIndex){
    if(cap)hairline(geo)
    const p=geo.attributes.position,n=geo.attributes.normal
    const planes=cap&&new T.BufferAttribute(new Float32Array(3*p.count),3)
    const outward=new T.Vector3(),direction=new T.Vector3()
    const idx=new T.Uint16BufferAttribute(new Uint16Array(4*p.count),4)
    const mix=new T.Float32BufferAttribute(new Float32Array(4*p.count),4)
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const [scale,w]=rootLine(x,y,z)
      if(cap){
        p.setXYZ(i,...cutProfile(cap,x*scale,y,.067+(z-.067)*scale))
        planes.setXYZ(i,...strandPlanes(cap,p.getX(i),p.getY(i),p.getZ(i)))
        // Smooth a folded root against the shape of the scalp, retaining
        // the orientation of the exposed tips. Locks inherit this frame.
        outward.set(x,y-1.33,(z-.08)*.61).normalize()
        direction.fromBufferAttribute(n,i)
        if(direction.dot(outward)<0)direction.negate()
        const blend=T.MathUtils.smoothstep(direction.dot(outward),.25,.95)
        direction.lerp(outward,.78-.525*blend).normalize()
        n.setXYZ(i,direction.x,direction.y,direction.z)
      }
      idx.setXY(i,5,4)
      mix.setXY(i,w,1-w)
    }
    geo.setAttribute('skinIndex',idx)
    geo.setAttribute('skinWeight',mix)
    if(planes)geo.setAttribute('strandPlanes',planes)
  }
  const actor=new T.SkinnedMesh(geo,material)
  actor.frustumCulled=false
  actor.bind(skeleton,new T.Matrix4())
  return actor
}

// Draw tapered locks on the original scalp. The roots follow the same bone
// as the hairline. A seeded distribution keeps lighting stable across replays.
const cache=new WeakMap()
export function groom(scalp,cut,atlas,skeleton){
  if(cache.has(scalp))return locks(cache.get(scalp),atlas,skeleton)
  const positions=[],normals=[],colors=[],index=[],roots=[],uv=scalp.attributes.uv
  const {position:p,normal:n}=scalp.attributes
  let seed=329+cut
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const read=(attr,i)=>new T.Vector3().fromBufferAttribute(attr,i)
  for(let i=0;i<scalp.index.count;i+=3){
    const a=scalp.index.getX(i),b=scalp.index.getX(i+1),c=scalp.index.getX(i+2)
    const root=read(p,a),edge=read(p,b).sub(root),along=read(p,c).sub(root)
    const area=edge.clone().cross(along).length()*.5
    const amount=Math.min(17,Math.floor(random()+area*(cut===4?18700:30700)))
    for(let j=0;j<amount;j++){
      const u=Math.sqrt(random()),v=random()
      const point=root.clone().addScaledVector(edge,u*(1-v)).addScaledVector(along,u*v)
      const normal=read(n,a).multiplyScalar(1-u).addScaledVector(read(n,b),u*(1-v)).addScaledVector(read(n,c),u*v).normalize()
      if(normal.y<-.49||normal.lengthSq()<.85)continue
      const h=normal.y
      const twist=.22*Math.sin(137*point.z+60*point.x+41*point.y)+.34*(v-.5)
      const wind=new T.Vector3(-normal.x*.25+(cut===1?.24:-.05)+.27*Math.sin(103*point.z+17*point.x)+twist,
        -.68+1.1*h+.72*normal.z+.51*twist,-.92+.16*Math.cos(156*point.x))
      const tangent=wind.addScaledVector(normal,-wind.dot(normal)).normalize()
      const side=normal.clone().cross(tangent)
      const start=positions.length/3
      // Cards extend past the painted hairline. Test the root's actual
      // opacity, not the transparency of the strand tip or the background.
      const s0=uv.getX(a)*(1-u)+u*(uv.getX(b)*(1-v)+uv.getX(c)*v)
      const t0=uv.getY(a)*(1-u)+u*(uv.getY(b)*(1-v)+uv.getY(c)*v)
      const w=.00019+.00031*random(),height=(.0018+.0046*random()**2)*(cut===4?.69:1)*(.41+.59*T.MathUtils.smoothstep(h,-.19,.58))
      const length=height*(2.52+1.59*random())
      const light=.014+.013*random()**2
      for(const [s,t,z] of [[-1,0,-.00095],[1,0,-.00095],[-.63,.46,.55*height],[.63,.46,.55*height],[0,1,.23*height]]){
        const q=point.clone().addScaledVector(side,w*s+length*twist*t*t).addScaledVector(tangent,t*length).addScaledVector(normal,z)
        const m=normal.clone().addScaledVector(side,s*.27).addScaledVector(tangent,.49*t-.26).normalize()
        roots.push(s0,t0)
        positions.push(q.x,q.y,q.z);normals.push(m.x,m.y,m.z)
        const l=light*(.44+.6*t)
        colors.push(l,l*.94,l*.89)
      }
      // side = normal x tangent. Reverse the ribbon winding so the
      // outside uses the scalp normal instead of the dark reverse face.
      for(const k of [0,2,1,2,3,1,2,4,3])index.push(start+k)
    }
  }
  const g=new T.BufferGeometry()
  g.setIndex(index)
  for(const [key,values] of [['position',positions],['normal',normals],['color',colors]])
    g.setAttribute(key,new T.Float32BufferAttribute(values,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(roots,2))
  cache.set(scalp,g)
  return locks(g,atlas,skeleton)
}
// Card winding is independent of the authored scalp normals. Invert
// Three's automatic flip on the back pass so a fold does not go black.
function comb(shader){
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
    '#include <normal_fragment_begin>\nnormal*=faceDirection;')
}
// Geometry is shared. Each fighter installs its lighting and dye exactly once.
function locks(g,atlas,skeleton){
  const mat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,map:atlas,alphaTest:.79,roughness:.77})
  mat.onBeforeCompile=shader=>{
    comb(shader)
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
      'diffuseColor.a*=texture2D(map,vMapUv).a;')
  }
  const m=anchoredHair(g,mat,skeleton)
  m.name='Mechones'
  return m
}

// One small, tiled field shared by every dye. Pigment and the specular
// tilt follow each bundle, with shorter flyaway fibres travelling across
// the part. Both channels filter towards neutral grey in the wide shot.
let field
function strandField(){
  if(field)return field
  const w=256,h=64,data=new Uint8Array(2*w*h)
  let seed=38017
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5
  const fine=Float32Array.from({length:w},noise),tufts=Float32Array.from({length:32},noise)
  const gloss=Float32Array.from({length:w},noise)
  const lerp=(a,u)=>{
    const k=Math.floor(u),mask=a.length-1
    return T.MathUtils.lerp(a[k&mask],a[(k+1)&mask],u-k)
  }
  const byte=x=>Math.min(255,Math.max(0,128+255*x))
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const k=2*(i+j*w),a=i*2*Math.PI/w,b=j*2*Math.PI/h
    const u=i+2.76*Math.sin(a*3+b)+.76*Math.sin(a*9-b*3)+.31*Math.sin(a*7+b*6)
    const bundle=lerp(tufts,u*.125)
    const fibre=lerp(fine,u)+.47*lerp(fine,u*.5+3*Math.sin(b*2))
    data[k]=byte(.69*fibre+.42*bundle+.18*noise())
    data[k+1]=byte(.74*lerp(gloss,u)+.57*bundle+.13*noise())
  }
  field=new T.DataTexture(data,w,h,T.RGFormat)
  field.wrapS=field.wrapT=T.RepeatWrapping
  field.generateMipmaps=true
  field.minFilter=T.LinearMipmapLinearFilter
  field.magFilter=T.LinearFilter
  field.anisotropy=2
  field.needsUpdate=true
  return field
}

// Keep the dye independent of the lighting, from dark cropped hair to
// Silvo's silver top. Sample the existing atlas over a slightly wider
// area to feather the temple. Root density follows the head in rest space.
export function fadeCrop(mat,cut){
  // Fine strands must never reserve a whole depth pixel in front of
  // the opaque roots. Coverage per MSAA sample keeps the soft contour.
  mat.transparent=false
  mat.alphaToCoverage=true
  mat.depthWrite=true
  mat.alphaTest=.31
  mat.roughness=.732
  mat.bumpScale=.00024
  mat.onBeforeCompile=(shader,r)=>{
    comb(shader)
    const coverage=!!r.getContext().getContextAttributes()?.antialias
    if(coverage)shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',
      'diffuseColor.a=smoothstep(.085,1.02,diffuseColor.a);if(diffuseColor.a<.068)discard;')
    shader.uniforms.clipped={value:cut===4?1:0}
    shader.uniforms.sweptFringe={value:cut===2}
    shader.uniforms.strandField={value:strandField()}
    const varyings='varying float rootDepthV; varying vec3 vScalp,vPart;\n'
    shader.vertexShader=varyings+'attribute float rootDepth; attribute vec3 strandPlanes;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvScalp=position;rootDepthV=rootDepth;vPart=strandPlanes;')
    shader.fragmentShader=varyings+'uniform float clipped; uniform bool sweptFringe; uniform sampler2D strandField;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec4 strand=texture2D(map,vMapUv);
        float density=texture2D(map,vMapUv,2.55).a;
        float fibre=dot(strand.rgb,vec3(.299,.587,.114));
        float nape=vScalp.y-1.195-.69*max(vScalp.z,0.);
        float temple=(1.-smoothstep(.00,.153,nape))*(1.-smoothstep(.128,.202,vScalp.z));
        float edge=smoothstep(.12,.153,abs(vScalp.x));
        float taper=1.-(.52+.16*clipped)*temple*(1.-.56*edge);
        float line=smoothstep(.03,.996,density);
        float thick=mix(strand.a,line,.44)*taper;
        float combLength=(vScalp.z-.08)*(2.-6.*(vScalp.y-1.32));
        vec2 topFibre=texture2D(strandField,vec2(vPart.x*8.1,combLength*6.)).rg;
        vec2 sideFibre=texture2D(strandField,vec2(vPart.y*8.1,(vScalp.y+vScalp.z)*6.)).rg;
        vec2 bundle=mix(topFibre,sideFibre,vPart.z)-.5;
        float grain=bundle.r;
        float strength=(.169+1.05*sqrt(fibre))*(.66+.33*line);
        // Short hairs break up the hard coverage steps on the receding
        // temple. Attenuate them before the strands become sub-pixel.
        float arc=(abs(vScalp.x)+.15*vScalp.y-.81*vScalp.z)*1860.;
        float ripple=sin(arc)*sin(arc*.511+vScalp.y*631.)*(1.-smoothstep(1.45,3.15,fwidth(arc)));
        float scatter=.014*grain+.011*bundle.g+.0044*ripple;
        float rootMask=smoothstep(-.002,.017+.013*temple,rootDepthV+scatter);
        float fringe=mix(.064,1.,rootMask);
        float solid=smoothstep(.023,.043,rootDepthV+.31*scatter);
        float opacity=thick+grain*smoothstep(.02,.44,density)*(1.-line*.95)*.45;
        if(rootDepthV>=0.){
          opacity=max(opacity*fringe+.62*ripple*rootMask*(1.-rootMask),solid*.965);
          strength*=.79+.21*rootMask;
        }else{
          // Only the overlapping cards. Taper the exposed ends into
          // separate fibres rather than covering the crown in rectangles.
          float tips=smoothstep(1.395,1.453,vScalp.y);
          opacity*=mix(1.,clamp(.29+.61*grain+.26*bundle.g,.08,.84),tips);
          strength=mix(strength,.68+.12*line,.57*tips);
        }
        if (sweptFringe) {
          // Only the forehead and temples of the swept cut. The unmodified
          // depth ramp still closes the crown and seats the nape on the neck.
          float templeMask=smoothstep(.08,.149,vScalp.z);
          float front=smoothstep(.139,.225,vScalp.z);
          float flow=.11+.19*sin(87.*vScalp.x);
          float swath=vScalp.x*(1.96-4.3*vScalp.z)+flow*(vScalp.y-1.35);
          // Reuse the filtered field. The tufts follow the hairline in bind
          // space so they never slide across the brow when the head turns.
          float wisps=texture2D(strandField,vec2(swath*6.33,(vScalp.y-.5*vScalp.z)*4.6)).g-.5;
          float brush=.0036*sin(78.*swath)+.0019*sin(146.*swath+.6);
          float endSpread=clamp(.028*wisps+.015*grain,-.011,.009);
          float stroke=(.0094+brush+endSpread)*(.63+.37*front);
          float tips=smoothstep(-.002,mix(.042,.030,front),rootDepthV-stroke);
          float roots=smoothstep(.031,.047,rootDepthV-.49*stroke);
          float margin=templeMask*(1.-smoothstep(.047,.061,rootDepthV));
          opacity=mix(opacity,max(min(thick,1.)*tips,roots),margin);
        }
        diffuseColor=vec4(diffuseColor.rgb*strength,clamp(opacity,0.,1.));
        vec2 combAxis=vec2(1.-vPart.z,-sign(vScalp.x)*vPart.z);
        vec3 fibreDirection=dFdx(vViewPosition)*dot(dFdy(vPart.xy),combAxis)
                           -dFdy(vViewPosition)*dot(dFdx(vPart.xy),combAxis);
        fibreDirection*=inversesqrt(1.e-14+dot(fibreDirection,fibreDirection));
      `)
      .replace('#include <opaque_fragment>',`
        outgoingLight*=max(.28,.88+1.35*grain+.32*bundle.g);
        #if NUM_DIR_LIGHTS > 0
        vec3 strandView=normalize(vViewPosition);
        for(int i=0;i<NUM_DIR_LIGHTS;i++){
          vec3 L=directionalLights[i].direction,H=normalize(strandView+L);
          float pitch=dot(fibreDirection,H)+.065+.46*bundle.g;
          float glint=exp(-27.*pitch*pitch)*smoothstep(-.19,.84,dot(L,normal));
          glint*=max(0.,.48+.45*smoothstep(.11,.8,line)+1.86*grain);
          outgoingLight+=glint*directionalLights[i].color*(.0038+.024*sqrt(max(diffuseColor.rgb,vec3(0.))));
        }
        #endif
        #include <opaque_fragment>`)
  }
}
