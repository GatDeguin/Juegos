import * as T from 'three'

const {smoothstep}=T.MathUtils
const bell=(x,width)=>Math.exp(-(x*x)/(width*width))
// Sculpt in the bind coordinates of the ring mesh. Both UV seam copies
// must land on the same point. Values are offsets along the skin normal.
function surface(x,y,z,reaching){
  x=Math.abs(x)
  const back=1-smoothstep(z,-.085,.008)
  const armX=x-.299,armY=y-.922
  const u=.658*armX-.753*armY,v=.753*armX+.658*armY
  const outer=smoothstep(x,.215,.337)*(1-smoothstep(u,.393,.5))
  const scapula=back*bell(x-.155,.146)*bell(y-.848,.153)
  const ridge=y-.857-.36*(x-.13)
  const blade=x-.091-.244*(.89-y)
  const spine=bell(x-.041,.032)*bell(y-.731,.216)
  const tendon=bell(x-.063-.63*(1.072-y),.044)*bell(y-1.025,.113)
  const arm=bell(v,.117)*bell(u-.21,.137)
  const cap=bell(u-.07,.102)*bell(v-.043,.111)
  const triceps=bell(u-.219,.104)*bell(v-.02,.075)*back
  const split=bell(u-.202+.24*v,.026)*bell(v-.052,.08)
  if(reaching){
    // The medial edge loses prominence when the blade wraps around
    // the ribs. The posterior head of the deltoid and triceps shorten.
    return scapula*(.012*bell(blade-.078,.054)-.014*bell(blade,.064)
      -.005*bell(ridge,.041))+.006*tendon*back+
      outer*(.010*cap+.009*triceps-.003*split-.007*arm*smoothstep(z,.02,.102))
  }
  const lat=bell(x-.176+.38*(.704-y),.076)*bell(y-.645,.156)
  const lower=bell(y-.681-.58*(x-.16),.035)*bell(x-.164,.088)
  const groove=bell(x-.243-.25*(y-.84),.037)*bell(y-.875,.114)
  const trapezius=bell(y-.923+.50*(x-.135),.058)*bell(x-.104,.109)
  const dorsal=back*(.005*spine+.007*lat-.004*lower+.007*tendon+
    .010*trapezius-.009*groove)+scapula*(.012*bell(ridge,.031)+
    .009*bell(blade-.046,.085)-.007*bell(blade+.026,.024))
  const elbow=bell(u-.397,.049)*bell(v,.09)
  const front=smoothstep(z,.056,.176)
  const collar=bell(y-.947+.09*x,.022)*bell(x-.12,.107)
  const sternum=bell(x,.023)*bell(y-.828,.119)
  const pectoral=bell(x-.118,.11)*bell(y-.79,.098)
  const under=bell(y-.692-.25*(x-.13),.021)*bell(x-.143,.104)
  return dorsal+outer*(.019*cap+.012*triceps+.007*arm-.009*split+
    .009*arm*front+.004*elbow*back)+front*(.008*collar-.008*sternum+.010*pectoral-.006*under)
}

const unitNormal=new T.Vector3(),gradient=new T.Vector3()
function relief(x,y,z,n,moving){
  const h=.002
  gradient.set(
    surface(x+h,y,z,moving)-surface(x-h,y,z,moving),
    surface(x,y+h,z,moving)-surface(x,y-h,z,moving),
    surface(x,y,z+h,moving)-surface(x,y,z-h,moving)
  ).multiplyScalar(.5/h)
  // Remove the component perpendicular to the tangent plane before
  // changing the normal, otherwise the terminator swells at a UV cut.
  gradient.addScaledVector(n,-gradient.dot(n)).clampLength(0,.48)
  return surface(x,y,z,moving)
}
// Neutral radii, flexion, extension and abduction in metres. Fitted against
// transverse sections of the animated mesh (test-pulso-brazos.mjs).
export const liftShape=[.004,.004,.02608,.006,.01062,.014,.014,.001]

// The inside of a bend moves with the boxing pose. Compute its direction
// in the upper-arm frame, including the change of pole during an uppercut.
// Bake the spatial envelopes and their first derivatives in the bind pose.
function fibres(geometry,rest,s,active){
  const shoulder=rest[s+'shoulder'],elbow=rest[s+'elbow']
  const u=elbow.clone().sub(shoulder).normalize()
  const w=rest[s+'hand'].clone().sub(elbow).normalize()
  const radial=new T.Vector3(),axis=new T.Vector3()
  const p=geometry.attributes.position
  const ids=new Set()
  for(let i=0;i<active.length;i+=7)ids.add(active[i])
  const samples=[],fold=[]
  const {skinIndex,skinWeight}=geometry.attributes
  const proximal=s==='l-'?11:7,span=u.clone().add(w).normalize()
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)*(s==='l-'?1:-1)
    if(x<=.254)continue
    radial.fromBufferAttribute(p,i).sub(elbow)
    const length=radial.dot(span)
    const blend=smoothstep(radial.dot(u)+radial.dot(w),-.15,.15)
    axis.lerpVectors(u,w,blend).normalize()
    const t=radial.dot(axis)
    if(t<-.52||t>.333)continue
    radial.addScaledVector(axis,-t)
    const r=radial.length()
    // The armpit blends into the chest and the wrist into the wrap.
    const mask=smoothstep(x,.254,.356)*smoothstep(t,-.52,-.347)*
      (1-smoothstep(t,.20,.333))*(1-smoothstep(r,.116,.187))
    if(!mask||r<.022)continue
    // Only vertices carried by the two links of this elbow. Keep the
    // original skin weights, including the duplicated edges of the UVs.
    if(skinIndex&&Math.abs(length)<.205&&skinWeight.getZ(i)===0){
      const a=skinIndex.getX(i),b=skinIndex.getY(i)
      if((a===proximal||a===proximal+1)&&(!skinWeight.getY(i)||b===proximal||b===proximal+1)){
        const w=a===proximal?skinWeight.getY(i):skinWeight.getX(i)
        const sign=length<0?-1:1
        fold.push(i*3,w,sign,1-smoothstep(Math.abs(length),.17,.205),
          .0007*smoothstep(Math.abs(length),0,.04))
      }
    }
    radial.multiplyScalar(1/r)
    samples.push(3*i,radial.x,radial.y,radial.z,axis.x,axis.y,axis.z,1/r)
    for(const [centre,width] of [[-.313,.104],[-.186,.128],[-.181,.093],[-.222,.122],[-.02,.074],[.107,.119]]){
      const d=mask*bell(t-centre,width)
      samples.push(d,-2*(t-centre)/(width*width)*d)
    }
    if(!ids.has(i))active.push(i,0,0,0,0,0,0)
  }
  return {u,samples:new Float32Array(samples),motion:new Float32Array(active),fold:new Float32Array(fold),elbow}
}

export function sculptBody(geometry,rest){
  const {position:p,normal:n}=geometry.attributes
  const active=[[],[]],v=new T.Vector3()
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(y<.415||y>1.14||Math.abs(x)>.68)continue
    unitNormal.fromBufferAttribute(n,i).normalize()
    const offset=relief(x,y,z,unitNormal,false)
    v.copy(unitNormal).multiplyScalar(offset)
    p.setXYZ(i,x+v.x,y+v.y,z+v.z)
    unitNormal.sub(gradient).normalize()
    n.setXYZ(i,unitNormal.x,unitNormal.y,unitNormal.z)
    // The face and anterior chest have their own compression solvers.
    if(y>1.054||Math.abs(x)<.018||(Math.abs(x)<.26&&z>.054))continue
    const d=relief(x,y,z,unitNormal,true)
    if(Math.abs(d)<.00012&&gradient.lengthSq()<.0009)continue
    v.copy(unitNormal).multiplyScalar(d)
    active[x>0?1:0].push(i,v.x,v.y,v.z,-gradient.x,-gradient.y,-gradient.z)
  }
  return active.map((a,i)=>rest?fibres(geometry,rest,i?'l-':'r-',a):{motion:new Float32Array(a)})
}

// At deep flexion the two bellies can pass through each other. Compress
// only the tissue inside the fold. Project the joint bisector back through
// the two actual skin matrices, so the correction is in bind space and
// respects twist, axial stretch and changes of girth.
function pullAxis(out,v,matrix){
  const m=matrix.elements,{x,y,z}=v
  return out.set(x*m[0]+y*m[1]+z*m[2],x*m[4]+y*m[5]+z*m[6],x*m[8]+y*m[9]+z*m[10])
}
// A compressed fold occludes the panels as well as diffuse light. Keep
// this separate from pigment, tattoos, injury and ear translucency.
function creaseLight(geometry,material){
  if(!material)return
  const patch=new T.BufferAttribute(new Uint8Array(geometry.attributes.position.count),1,true)
  geometry.setAttribute('foldShade',patch.setUsage(T.DynamicDrawUsage))
  const previous=material.onBeforeCompile
  material.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer)
    shader.vertexShader='attribute float foldShade; varying float vFoldShade;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvFoldShade=foldShade;')
    shader.fragmentShader='varying float vFoldShade;\n'+shader.fragmentShader
      .replace('#include <tonemapping_fragment>',`
        gl_FragColor.rgb*=mix(vec3(1.),vec3(.105,.054,.036),vFoldShade);
        #include <tonemapping_fragment>`)
  }
  return patch
}
function elbowFold(p,n,patch){
  const x=new T.Vector3(),y=x.clone(),a=x.clone(),b=x.clone(),c=x.clone(),d=x.clone()
  const shaded=[false,false]
  return (side,{u,fold,elbow},direction,arm,fore,gain)=>{
    if(patch&&(gain||shaded[side])&&fold?.length){
      const start=fold[0]/3,end=1+fold[fold.length-5]/3
      patch.array.fill(0,start,end)
      if(!patch.updateRanges.some(r=>r.start===start))patch.addUpdateRange(start,end-start)
      patch.needsUpdate=true
      shaded[side]=!!gain
    }
    if(!gain)return
    y.copy(u).transformDirection(arm)
    x.subVectors(direction,y).normalize()
    y.add(direction).normalize()
    pullAxis(a,x,arm);pullAxis(b,x,fore).sub(a)
    pullAxis(c,y,arm);pullAxis(d,y,fore).sub(c)
    for(let i=0;i<fold.length;i+=5){
      const k=fold[i],w=fold[i+1],s=fold[i+2]
      const px=p[k]-elbow.x,py=p[k+1]-elbow.y,pz=p[k+2]-elbow.z
      const hx=a.x+w*b.x,hy=a.y+w*b.y,hz=a.z+w*b.z
      const inside=hx*px+hy*py+hz*pz
      if(inside>=-.009&&inside<=.024)continue
      const gx=c.x+w*d.x,gy=c.y+w*d.y,gz=c.z+w*d.z
      const along=gx*px+gy*py+gz*pz
      if(inside<0){
        // Round the back of the joint by redistributing the stretched
        // skin around the olecranon, without moving either bone.
        if(Math.abs(along)>=.06)continue
        const cap=gain*smoothstep(-inside,.009,.025)*(1-smoothstep(Math.abs(along),.02,.06))
        const tip=smoothstep(-inside,.015,.04)
        const across=cap*(.011-.005*tip),slide=cap*tip*(.007-.22*along)
        p[k]+=hx*across+gx*slide;p[k+1]+=hy*across+gy*slide;p[k+2]+=hz*across+gz*slide
        continue
      }
      const gap=fold[i+4]-s*along
      const ease=.019
      if(gap<=-ease)continue
      const compression=gain*fold[i+3]*smoothstep(inside,.024,.066)
      if(patch)patch.array[k/3]=Math.round(255*compression*smoothstep(gap,-ease,.005))
      const amount=gap>=ease?gap:(gap+ease)*(gap+ease)/(4*ease)
      const delta=s*amount*compression/Math.max(.19,gx*gx+gy*gy+gz*gz)
      p[k]+=delta*gx;p[k+1]+=delta*gy;p[k+2]+=delta*gz
      const incidence=Math.max(.05,-s*(gx*n[k]+gy*n[k+1]+gz*n[k+2]))
      const turn=-s*compression*Math.min(1,.5+.5*gap/ease)*(.46+1.27*incidence)
      n[k]+=turn*gx;n[k+1]+=turn*gy;n[k+2]+=turn*gz
    }
  }
}

// Each instance has its own neutral pigmentation and build. Always
// recompute from that shape, including on rewind and in slow motion.
export function shoulderMotion(geometry,active,material){
  const {position,normal}=geometry.attributes
  const p=position.array,n=normal.array,base=p.slice(),neutral=n.slice()
  const bend=new T.Vector3(),world=new T.Vector3(),inverse=new T.Quaternion()
  const fold=elbowFold(p,n,creaseLight(geometry,material))
  return (side,drive,newSkin,upper,direction,shape=liftShape,arm,forearm)=>{
    const {motion:a,u,samples:v}=active[side]
    for(let j=0;j<a.length;j+=7){
      const k=a[j]*3
      for(let i=1;i<=3;i++){
        const q=k+i-1
        if(newSkin&&i!==2)base[q]=p[q]
        p[q]=base[q]+drive*a[j+i]
        n[q]=neutral[q]+drive*a[j+i+3]
      }
    }
    normal.needsUpdate=true
    if(!upper||!v)return fold(side,active[side],null,null,null,0)
    const raise=smoothstep(world.copy(u).applyQuaternion(upper).y,-.62,.57)
    bend.copy(direction).applyQuaternion(inverse.copy(upper).invert())
    const cosine=u.dot(bend)
    bend.addScaledVector(u,-cosine)
    // Dampen the flexion axis as the arm straightens. It is undefined
    // at full lockout and must not flip the profile between two frames.
    bend.multiplyScalar(1/Math.sqrt(bend.lengthSq()+.043))
    const flex=smoothstep(1-cosine,.041,1.15)
    const cap=shape[0]+shape[7]*raise
    const mass=shape[1],biceps=shape[2]*flex,triceps=shape[3]*(1-flex)
    const hinge=shape[4]*flex,fore=shape[5]+shape[6]*flex
    for(let j=0;j<v.length;j+=20){
      const k=v[j],x=v[j+1],y=v[j+2],z=v[j+3]
      const h=x*bend.x+y*bend.y+z*bend.z
      const front=.25*(1+h)*(1+h),back=.25*(1-h)*(1-h)
      const b=biceps*front,t=triceps*back
      const radius=cap*v[j+8]+mass*v[j+10]+b*v[j+12]+t*v[j+14]+hinge*v[j+16]+fore*v[j+18]
      const slope=cap*v[j+9]+mass*v[j+11]+b*v[j+13]+t*v[j+15]+hinge*v[j+17]+fore*v[j+19]
      const tangent=.5*v[j+7]*((1+h)*biceps*v[j+12]-(1-h)*triceps*v[j+14])
      p[k]+=x*radius;p[k+1]+=y*radius;p[k+2]+=z*radius
      n[k]-=slope*v[j+4]+tangent*(bend.x-x*h)
      n[k+1]-=slope*v[j+5]+tangent*(bend.y-y*h)
      n[k+2]-=slope*v[j+6]+tangent*(bend.z-z*h)
    }
    fold(side,active[side],direction,arm,forearm,arm&&forearm?smoothstep(-cosine,.19,.62):0)
  }
}
