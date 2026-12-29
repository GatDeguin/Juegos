import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {bareHand} from './manos.js'
import {diccion} from '../vision/diccion.mjs'

// Only the boxing build carries the dense facial basis. Load the portrait
// once, on the first visit to the dressing room or the blue corner.
const portrait=typeof __OTHER_SPORT__!=='undefined'&&__OTHER_SPORT__?null:
  require('../gnm/retrato.js').retrato
const {sin,cos,PI}=Math
const v=(...xyz)=>new T.Vector3(...xyz)
const mesh=(parent,geometry,material)=>{
  const part=new T.Mesh(geometry,material)
  parent.add(part)
  part.castShadow=part.receiveShadow=true
  return part
}
const cloth=(color,bumpMap,roughness=.78)=>new T.MeshStandardMaterial({color,bumpMap,bumpScale:.0009,roughness})
function grain(){
  const w=96,data=new Uint8Array(4*w*w)
  for(let i=0;i<w*w;i++){
    const x=i%w,y=i/w|0
    const h=119+61*cos((x+y)*PI/2)+33*sin(PI*x/2)+17*sin(8713*i)
    data.set([h,h,h,255],4*i)
  }
  const tex=new T.DataTexture(data,w,w)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.repeat.set(7,5);tex.needsUpdate=true
  return tex
}
function curve(list,r,w=7,count=24){
  return new T.TubeGeometry(new T.CatmullRomCurve3(list.map(p=>v(...p))),count,r,w)
}
function egg(x,y,z,w,h,d){
  return new T.SphereGeometry(1,14,10).scale(w,h,d).translate(x,y,z)
}
function shell(levels,folds=0){
  const xyz=[],uv=[],index=[],segs=48
  for(let j=0;j<levels.length;j++){
    const [y,w,d,z=0,x=0]=levels[j]
    for(let k=0;k<=segs;k++){
      const u=k/segs,t=u*PI*2,s=x+w*sin(t)
      const hem=Math.min(1,j,levels.length-j-1)
      const r=folds*hem*(.0034*sin(13*t+17*y)+.00271*sin(t*5-y*41)+.004*sin(y*94+3*cos(4*t+y*12)))
      xyz.push(s+r*sin(t),y+r*.63,z+(d+r)*cos(t))
      uv.push(u,y)
      if(j&&k){
        const a=j*(segs+1)+k,b=a-segs-1
        index.push(b-1,b,a,a,a-1,b-1)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index);g.computeVertexNormals()
  return g
}
function chestBadge(){
  const c=document.createElement('canvas');c.width=256;c.height=192
  const p=c.getContext('2d')
  p.textAlign='center'
  p.fillStyle='#d7ae67'
  p.font='900 36px Arial';p.fillText('C L U B',128,52)
  p.fillStyle='#efe4c6'
  p.font='900 65px Arial';p.fillText('PULSO',128,116)
  p.fillStyle='#bf4941';p.fillRect(29,129,198,9)
  p.fillStyle='#d8ab70';p.font='bold 24px Arial';p.fillText('BUENOS AIRES',128,169)
  const map=new T.CanvasTexture(c)
  map.anisotropy=4;map.colorSpace=T.SRGBColorSpace
  return map
}
function clubJacket(fabric){
  const m=new T.MeshPhysicalMaterial({color:0x26364a,roughness:.73,
    sheen:.43,sheenColor:0x617184,sheenRoughness:.62,bumpMap:fabric,bumpScale:.0019})
  const patch=chestBadge()
  m.onBeforeCompile=s=>{
    s.uniforms.pulsoEmbroidery={value:patch}
    s.vertexShader='attribute vec3 cutPanel;varying vec3 weave;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nweave=cutPanel;')
    s.fragmentShader='uniform sampler2D pulsoEmbroidery;varying vec3 weave;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float x=abs(weave.x),y=weave.y;
        float dist=y+.228*x-1.498;
        float thread=sin(weave.x*1640.+y*192.)*sin(y*2400.);
        float seam=smoothstep(.026,.028,x)*smoothstep(.024,.048,weave.z);
        float aa=max(.0005,fwidth(dist)*.73);
        float light=1.-smoothstep(.0034-aa,.0034+aa,abs(dist));
        float red=1.-smoothstep(.007-aa,.007+aa,abs(dist+.015));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.64,.531,.363),light*seam);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.232,.021,.018),red*seam);
        vec2 signUV=(weave.xy-vec2(.112,1.37))/vec2(.111,.078)+.5;
        vec4 embroidery=texture2D(pulsoEmbroidery,clamp(signUV,0.,1.));
        diffuseColor.rgb=mix(diffuseColor.rgb,embroidery.rgb,embroidery.a*step(.045,weave.z));
        float puckers=sin(x*119.-y*43.)+.43*cos(y*167.+x*85.);
        float crease=exp(-43.*abs(x-.174+.036*sin(y*24.)))*puckers;
        diffuseColor.rgb*=.987+.077*thread+.136*crease;
      `)
  }
  return m
}
function jacketFit(levels,parent,fabric){
  // Sew the badge and stripes to the resting cloth. Stretch each side
  // from its own underarm, leaving the zipper and collar line in place.
  const rows=[levels[0]]
  for(let i=1;i<levels.length;i++){
    const a=levels[i-1],b=levels[i],n=Math.ceil((b[0]-a[0])/.014)
    for(let k=1;k<=n;k++)rows.push([0,1,2,3].map(j=>T.MathUtils.lerp(a[j]||0,b[j]||0,k/n)))
  }
  const g=shell(rows,.73),p=g.attributes.position
  const rest=p.clone(),tension=new Float32Array(p.array.length)
  g.setAttribute('cutPanel',rest)
  p.setUsage(T.DynamicDrawUsage);g.attributes.normal.setUsage(T.DynamicDrawUsage)
  const ridge=d=>d*Math.exp(.5-.5*d*d)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),a=Math.abs(x),z=p.getZ(i),y=p.getY(i)
    const side=Math.sign(x),angle=Math.atan2(x,z)
    const edge=T.MathUtils.smoothstep(a,.022,.168)
    const gather=T.MathUtils.smoothstep(y,.853,1.37)*edge
    const under=y-.89-.56*a-.032*sin(12*x)
    const pull=gather*(.011*ridge((under-.244)/.022)-.007*ridge((under-.19)/.026)
      +.005*ridge((under-.111)/.021))
    const waist=edge*.0064*ridge((under-.049)/.015)
    tension[3*i]=side*.019*gather+sin(angle)*(pull-waist)
    tension[3*i+1]=.036*gather+.013*edge
    tension[3*i+2]=cos(angle)*(pull+waist)+.013*gather
  }
  mesh(parent,g,clubJacket(fabric))
  let lastLeft=-1,lastRight=-1
  return (left,right)=>{
    if(left===lastLeft&&right===lastRight)return
    lastLeft=left;lastRight=right
    for(let i=0;i<p.array.length;i+=3){
      const w=rest.array[i]<0?left:right
      for(let k=i;k<i+3;k++)p.array[k]=rest.array[k]+tension[k]*w
    }
    p.needsUpdate=true;g.computeVertexNormals()
  }
}
function hand(parent,s,skin,nail){
  // Local +Y follows the metacarpals, local +Z is the back of the hand.
  const hand=new T.Group();parent.add(hand)
  const palm=[egg(0,.048,0,.041,.064,.022),egg(.018*s,.04,-.012,.023,.042,.014)]
  const nails=[]
  for(let j=0;j<4;j++){
    const a=(1.5-j)*.018*s,h=[.07,.078,.073,.054][j]
    const dx=s*(1.5-j)*.004
    const pt=(u,y,z)=>[a+dx*u,.082+y*h,z]
    const path=[pt(0,0,0),pt(.34,.36,-.003),pt(.8,.66,-.014),pt(1,.83,-.029)]
    palm.push(curve(path,j===3?.0074:.0088,8,10))
    palm.push(egg(...path[3],.0078,.0084,.0085))
    nails.push(egg(...pt(1,.92,-.023),.0052,.0026,.006))
  }
  palm.push(curve([[.026*s,.029,0],[.04*s,.059,-.008],[.052*s,.075,-.023],[.048*s,.091,-.033]],.012))
  palm.push(egg(.048*s,.091,-.033,.011,.011,.011))
  mesh(hand,mergeGeometries(palm),skin);mesh(hand,mergeGeometries(nails),nail)
  return hand
}
// Keep the piping on the deformed cloth. A second, flat strip used
// to pass through folds at the elbow and break up against the silhouette.
function stitchedSleeve(suit){
  const outer=suit.clone()
  outer.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 sleeveUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nsleeveUV=uv;')
    shader.fragmentShader='varying vec2 sleeveUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float u=sleeveUV.x, v=sleeveUV.y;
      float span=mix(.27,.538,smoothstep(.0,.92,v));
      float offset=min(u,1.-u)*span;
      float width=clamp(fwidth(u)*span*.7,.00034,.023);
      float fade=1.-smoothstep(.841,.938,v);
      float seam=1.-smoothstep(.0031-width,.0031+width,offset);
      float edge=1.-smoothstep(.0008-width,.0008+width,abs(offset-.0053));
      float fine=sin(v*1068.)*sin(u*600.);
      float stitch=.53+.43*fine*(1.-smoothstep(.001,.005,fwidth(v)));
      float face=1.-smoothstep(.003,.024,width);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.318,.255,.167)*(.68+.34*stitch),face*fade*seam);
      diffuseColor.rgb+=vec3(.084,.065,.048)*edge*fade*stitch*face;
    `)
  }
  return outer
}
function sleeve(parent,s,navy,pipe,skin,nail,outer){
  const cap=v(s*.213,1.406,.003)
  const cuff=new T.Group();parent.add(cuff)
  const posed=bareHand(parent,s),wrist=posed?null:hand(parent,s,skin,nail)
  const steps=40,sections=24,stride=sections+1
  const clothMesh=mesh(parent,new T.PlaneGeometry(1,1,sections,steps),outer)
  const g=clothMesh.geometry,a=g.attributes.position
  // The cloth is swept through the solved elbow. A single section spans
  // the joint so no hard seam opens as she folds her arms.
  const normals=g.attributes.normal
  a.setUsage(T.DynamicDrawUsage)
  normals.setUsage(T.DynamicDrawUsage)
  clothMesh.frustumCulled=false
  const cuffBand=mesh(cuff,new T.CylinderGeometry(.034,.048,.059,24),navy)
  cuffBand.position.y=-.018
  const trim=mesh(cuff,new T.CylinderGeometry(.038,.039,.004,24),pipe)
  trim.position.y=-.003
  const X=v(),Y=v(),Z=v(),ab=v(),bc=v(),elbow=v(),center=v(),radial=v()
  const axis=v(0,1,0),arcStart=v(),inward=v()
  return (goal,direction,gesture,point,turn,palm=null,cheer=0,wrap=false)=>{
    // The scapula rises with the cheering arm. Leave the opposite
    // shoulder fixed so its wrist remains planted on Vega's back.
    cap.set(s*(.213-.017*cheer),1.406+.038*cheer,.003+.022*cheer)
    const reach=Y.subVectors(goal,cap).length()
    Y.normalize()
    X.set(s*(.56-.19*cheer),-1,-.24-.27*cheer)
    // When presenting her wrist the elbow follows the metacarpals. The
    // shoulder still carries its weight and the palm stays on the mark.
    if(wrap)X.multiplyScalar(.29).sub(direction)
    X.addScaledVector(Y,-X.dot(Y)).normalize()
    const len=.318,dist=Math.min(reach,.633)*.5
    elbow.copy(cap).addScaledVector(Y,dist).addScaledVector(X,Math.sqrt(Math.max(0,len*len-dist*dist)))
    ab.subVectors(elbow,cap).normalize();bc.subVectors(goal,elbow).normalize()
    const pull=wrap?.059:0
    cuff.position.copy(goal).addScaledVector(bc,-pull)
    cuff.quaternion.setFromUnitVectors(axis,bc)
    if(posed){
      const close=T.MathUtils.smoothstep(cheer,.1,.67)
      const inward=palm||v(-s,.49-.78*turn,.08+.41*turn-.99*close)
      posed.aim(goal,direction,inward,.26+.58*gesture,.05,point,close)
      if(wrap)(posed.actor.userData.forearm??=v()).copy(bc)
    }
    else{
      wrist.position.copy(goal);wrist.quaternion.setFromUnitVectors(axis,direction.normalize());wrist.rotateY(s*-.46)
    }
    // Circular elbow fillet, tangent at both ends. A single transported
    // frame keeps the side stripe on the outside even above the shoulder.
    const angle=ab.angleTo(bc),bend=Math.tan(.5*angle)
    const radius=Math.min(.104,.267/Math.max(.001,bend))
    const start=len-radius*bend,arc=angle*radius,length=start*2+arc
    arcStart.copy(cap).addScaledVector(ab,start)
    Z.crossVectors(ab,bc).normalize();inward.crossVectors(Z,ab)
    for(let j=0;j<=steps;j++){
      const u=Math.max(0,(j-5)/(steps-5)),along=u*(length-.026-pull)
      const phi=T.MathUtils.clamp((along-start)/radius,0,angle)
      Y.copy(ab).multiplyScalar(cos(phi)).addScaledVector(inward,sin(phi))
      X.crossVectors(Y,Z)
      center.copy(arcStart).addScaledVector(ab,radius*sin(phi)+Math.min(0,along-start))
        .addScaledVector(inward,radius*(1-cos(phi))).addScaledVector(bc,Math.max(0,along-start-arc))
      const r=.087*(1-u)+.043*u+.009*sin(PI*u)
      const capAngle=j<5?(5-j)*1.529/5:0
      if(j<5)center.addScaledVector(ab,-.083*sin(capAngle))
      const bunch=angle*Math.exp(-((u-.522)**2)/.013)
      const elastic=T.MathUtils.smoothstep(u,.77,.94)
      for(let i=0;i<=sections;i++){
        const t=i*2*PI/sections
        const inner=.5-.5*cos(t)
        const wrinkle=.0027*sin(t*5+.23*j)+.0018*sin(t*3-32*u+turn)
        const tension=sin(71*u+1.73*sin(2*t)-.84*cheer)+.42*cos(93*u+t*2)
        const compression=.006*bunch*inner+.0031*elastic+.0014*(1-cheer)
        const rr=cos(capAngle)*(r+wrinkle+tension*compression)
        radial.copy(center).addScaledVector(X,rr*cos(t)).addScaledVector(Z,rr*sin(t))
        a.setXYZ(j*stride+i,radial.x,radial.y,radial.z)
      }
    }
    a.needsUpdate=true
    g.computeVertexNormals()
    // The two UV end vertices are one physical point.
    for(let j=0;j<=steps;j++){
      const i=j*stride
      radial.fromBufferAttribute(normals,i).add(center.fromBufferAttribute(normals,i+sections)).normalize()
      normals.setXYZ(i,radial.x,radial.y,radial.z)
      normals.setXYZ(i+sections,radial.x,radial.y,radial.z)
    }
    return posed?.actor||wrist
  }
}

// Integrate against the same, already shadowed light as the surface BRDF.
// The RGB widths approximate a radial diffusion integral on the coach's
// bind normals. The back-light fit is only for thin tissue, never hair.
const dermis=T.ShaderChunk.lights_fragment_begin.replace(/RE_Direct\([^;]+;/g,`$&
  {
    float incidence=dot(geometryNormal,directLight.direction);
    vec3 widthRGB=vec3(.47566,.28372,.17541);
    vec3 ramp=max(vec3(0.),1.-abs(incidence)/widthRGB);
    float front=max(incidence,0.),rear=max(-incidence,0.);
    vec3 spread=(front+.25*widthRGB*ramp*ramp)*vec3(.93078,.97492,.99056);
    vec3 pass=rear*rear*max(vec3(0.),vec3(1.13666,.05769,-.04629)+rear*vec3(-.46687,.20870,.17457));
    vec3 irradianceDelta=(spread-front)*.64+pass*thinSkin;
    reflectedLight.directDiffuse+=directLight.color*BRDF_Lambert(material.diffuseColor)*irradianceDelta;
  }`)
function softenHairline(actor){
  const {geometry:g,materials:[skin,hair]}=actor,{uv,color,position:p}=g.attributes
  const group=g.groups.find(part=>part.materialIndex===1)
  const edge=new Set(),stride=p.count,ix=g.index.array
  const add=(a,b)=>{
    const key=Math.min(a,b)*stride+Math.max(a,b)
    if(!edge.delete(key))edge.add(key)
  }
  // The cap uses v=0 everywhere. Exclude the individual locks, whose
  // tapered tips have v=1, then look only at the cap's outside edges.
  for(let i=group.start;i<group.start+group.count;i+=3){
    const a=ix[i],b=ix[i+1],c=ix[i+2]
    if(uv.getY(a)||uv.getY(b)||uv.getY(c))continue
    add(a,b);add(b,c);add(c,a)
  }
  const vertices=new Set()
  for(const key of edge){vertices.add(key%stride);vertices.add(Math.floor(key/stride))}
  const s=skin.color,h=hair.color
  for(const i of vertices){
    const front=T.MathUtils.smoothstep(p.getZ(i),.049,.106)
    const mix=front*(.305+.084*sin(i*127.13))
    // Interpolate pigment on this instance only. No transparent lip or
    // offset alpha card to disrupt depth of field around the forehead.
    color.setXYZ(i,color.getX(i)*(1-mix)+s.r/h.r*mix,
      color.getY(i)*(1-mix)+s.g/h.g*mix,color.getZ(i)*(1-mix)+s.b/h.b*mix)
  }
}
function eyesAndSkin(actor){
  const [skin,,eyes]=actor.materials
  const {geometry:g}=actor,{color,position:p,uv}=g.attributes
  const v=g.morphAttributes.position[0]
  // Use lid motion in the actual head basis to locate the upper lash
  // line. Pigment stays on the margin during speech and full closure.
  for(let i=0;i<g.userData.gnm.skinVertices;i++){
    const x=Math.abs(p.getX(i))-.035,y=p.getY(i)-1.723,z=p.getZ(i)
    if(Math.abs(x)>.032||Math.abs(y)>.035||z<.079)continue
    const lash=T.MathUtils.smoothstep(-v.getY(i),.003,.009)
    const orbit=Math.exp(-(x*x/.00038+y*y/.000145))
    const crease=orbit*Math.exp(-(((y-.007)/.0028)**2))
    const line=1-.8*lash-.13*crease
    color.setXYZ(i,color.getX(i)*line*(1-.17*orbit),color.getY(i)*line*(1-.26*orbit),color.getZ(i)*line*(1-.157*orbit))
  }
  const eyeGroup=g.groups.find(group=>group.materialIndex===2)
  for(const i of new Set(g.index.array.subarray(eyeGroup.start,eyeGroup.start+eyeGroup.count))){
    uv.setXY(i,.5+.853*(uv.getX(i)-.5),.527+.866*(uv.getY(i)-.5))
  }
  eyes.color.set(0xb9a89e)
  eyes.specularIntensity=.34
  const eye=eyes.onBeforeCompile
  eyes.onBeforeCompile=function(s,r){
    eye.call(this,s,r)
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 iris=vMapUv-gnmFocus-.5;
      float cornea=1.-smoothstep(.145,.19,length(iris));
      float veil=1.-.48*smoothstep(.49,.71,vMapUv.y);
      float wet=exp(-1250.*dot(iris+vec2(.036,-.068),iris+vec2(.036,-.068)));
      outgoingLight=outgoingLight*veil*(1.-.24*cornea)+wet*vec3(.86,1.,1.06);
      #include <opaque_fragment>`)
  }
  eyes.customProgramCacheKey=()=> 'pu-ines-cornea'
  const paint=skin.onBeforeCompile,brows=new T.Vector2()
  skin.onBeforeCompile=function(s,r){
    paint.call(this,s,r)
    s.uniforms.coachBrows={value:brows}
    // Bind-space cylindrical coordinates continue around the ear and
    // down to the collar, where the portrait's face decal fades to zero.
    s.vertexShader='uniform vec2 coachBrows;varying vec3 skinMM;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      skinMM=position*1000.-vec3(0.,1723.,0.);
      // The upper orbit carries the eyebrow. Leave lids, lashes and
      // eyeballs strictly on the portrait's original blink channels.
      vec2 orbitMM=(ink.xy-vec2(.5,.383))*vec2(195.,-256.);
      float archX=abs(orbitMM.x);
      float aboveLid=smoothstep(6.,13.,orbitMM.y)*(1.-smoothstep(19.,39.,orbitMM.y));
      float archWeight=aboveLid*smoothstep(3.,12.,archX)*(1.-smoothstep(35.,56.,archX));
      float query=orbitMM.x<0.?coachBrows.x:coachBrows.y;
      float raise=archWeight*query*step(.01,ink.z);
      transformed.y+=raise*.0026;
      transformed.z+=raise*.00059;
    `)
    s.fragmentShader='varying vec3 skinMM;\n'+s.fragmentShader
      .replace('void main() {',`
        float complexionNoise(vec2 q){
          vec2 p=floor(q),f=fract(q);
          f=f*f*(3.-2.*f);
          return mix(mix(gpHash(p),gpHash(p+vec2(1.,0.)),f.x),
                     mix(gpHash(p+vec2(0.,1.)),gpHash(p+1.),f.x),f.y)-.5;
        }
        void main() {`)
      .replace(/float randB=sin\(mm\.x[\s\S]*?vec2 cell=mm/,`
        float outer=smoothstep(15.,47.,ax);
        float hairAxis=ax+mm.y*mix(.28,1.01,outer);
        float waviness=complexionNoise(mm*vec2(.37,.13));
        float archY=12.48+sin(2.66*slope)*5.7+.53*sign(mm.x)+waviness*.63;
        float strand=complexionNoise(vec2(hairAxis*1.47,mm.y*.182));
        float widthMM=4.25-2.03*outer+.85*waviness;
        float border=abs(mm.y-archY);
        float brow=1.-smoothstep(.38*widthMM,widthMM+min(2.6,pixel),border);
        brow*=smoothstep(7.,15.,ax)*(1.-smoothstep(43.,54.,ax));
        float tuft=(.78+.14*waviness+.32*strand*(1.-smoothstep(.7,2.1,pixel)));
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.023,.013,.011),eyebrowTint,.29),
          lit*brow*clamp(tuft,0.,.96));
        vec2 cell=mm`)
      .replace('#include <roughnessmap_fragment>',`
        float mmx=abs(mm.x),u=mm.y;
        vec2 patchMM=vec2(89.*atan(skinMM.x,skinMM.z+3.),skinMM.y+.14*skinMM.z);
        float footprint=max(length(dFdx(patchMM)),length(dFdy(patchMM)));
        float ear=smoothstep(78.,91.,abs(skinMM.x))*(1.-smoothstep(21.,45.,skinMM.z))
                   *(1.-smoothstep(33.,47.,abs(skinMM.y+31.)));
        float thinSkin=ear*.44+.052*smoothstep(141.,156.,skinMM.z);
        float coarse=complexionNoise(patchMM*.136);
        float mottling=complexionNoise(patchMM*.553+coarse*.43)*(1.-smoothstep(1.4,3.1,footprint));
        float pore=complexionNoise(patchMM*1.18+mottling*.51)*(1.-smoothstep(.53,1.81,footprint));
        float spot=smoothstep(.326,.47,-mottling)*(.42+.58*lit);
        float temple=exp(-length((vec2(mmx,u)-vec2(51.,-8.))*vec2(.063,.097)));
        float fine=sin(1.91*u+.035*mmx+.58*sin(.24*mmx))*exp(-abs(u-33.)*.136);
        fine+=temple*sin(2.6*u-.44*mmx);
        fine*=lit*(1.-smoothstep(.63,1.72,pixel));
        float collar=smoothstep(124.,182.,-skinMM.y);
        diffuseColor.rgb*=1.+.176*pore-.042*fine-.145*spot+.117*mottling+coarse*vec3(.046,.103,.119);
        diffuseColor.rgb*=vec3(1.,.975,.95)*(1.-.19*collar);
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+.14*mottling+.11*pore-.044*lit,.31,.69);`)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        float ridge=.000079*pore+.000087*mottling+.000035*fine+.00019*coarse;
        vec3 dpX=-dFdx(vViewPosition),dpY=-dFdy(vViewPosition);
        vec3 tangentX=cross(dpY,normal),tangentY=cross(normal,dpX);
        float signedArea=dot(dpX,tangentX);
        vec3 grad=dFdx(ridge)*tangentX+dFdy(ridge)*tangentY;
        normal=normalize(normal-sign(signedArea)*grad/max(abs(signedArea),1e-10));
      `)
      .replace('#include <lights_fragment_begin>',()=>dermis)
  }
  skin.customProgramCacheKey=()=> 'pu-ines-tez-3'
  return brows
}
function tiedHair(axis,fibre){
  // Each lock is a flattened, tapered section. Its fibres follow the
  // sweep into the tie instead of following the silhouette of the skull.
  const bundles=[],threads=[],lights=[]
  const ribbon=(pts,span,depth,side)=>{
    const path=new T.CatmullRomCurve3(pts.map(p=>v(...p))),n=16,m=10
    const g=new T.TubeGeometry(path,n,1,m)
    const pos=g.attributes.position,tangent=v(),out=v(),across=v(),mid=v(),at=v()
    for(let j=0;j<=n;j++){
      const t=j/n,weight=.27+.73*Math.pow(sin(PI*t),.49)
      path.getPointAt(t,mid);path.getTangentAt(t,tangent)
      if(!j)out.set(side,.21,-.13)
      out.addScaledVector(tangent,-out.dot(tangent)).normalize()
      across.crossVectors(tangent,out)
      for(let k=0;k<=m;k++){
        const a=k*2*PI/m+.33*sin(PI*t)
        at.copy(mid).addScaledVector(out,depth*weight*cos(a))
          .addScaledVector(across,span*weight*sin(a))
        pos.setXYZ(j*(m+1)+k,at.x,at.y,at.z)
      }
    }
    // TubeGeometry's original frame winds in the other direction.
    const indices=g.index.array
    for(let i=0;i<indices.length;i+=3){
      const b=indices[i+2];indices[i+2]=indices[i];indices[i]=b
    }
    g.computeVertexNormals()
    bundles.push(g)
  }
  for(const s of [-1,1]){
    for(let i=0;i<6;i++){
      const u=i/5,q=.005*sin(2.3*i+s)
      const sweep=[[s*(.066+.013*u),.167-.076*u,.041],
        [s*(.075+.019*u+q*.4),.158-.078*u+q,.005],
        [s*(.071+.01*u),.143-.074*u+q,-.042],
        [s*(.049+.013*u+q),.12-.056*u,-.071],
        [s*.031,.096-.041*u+q,-.091],[s*.009,.077-.022*u,-.11]]
      ribbon(sweep,.012+.002*sin(i*2),.0064,s)
      for(let j=0;j<4;j++){
        const offset=sweep.map(([x,y,z],k)=>[x+s*(.005+.0031*sin(3*i+1.9*j+k)),y+.0042*(j-1.5)+.003*sin(k*2+i-j),z-.001*k])
        const grey=(i*7+j)%17===1
        ;(grey?lights:threads).push(curve(offset,grey?.00037:.00071,4,11))
      }
    }
    // Overlapping turns squeezed toward the tie, with the tucked ends
    // slightly below centre. Leave the nape clear of the jacket collar.
    for(let j=0;j<4;j++){
      const coil=[]
      for(let i=0;i<=12;i++){
        const t=i/12,a=.5*PI*j+s*t*PI*1.47+.19*s
        const r=.034-.025*t*t+.003*sin(3*a+s)
        coil.push([s*(.003+.037*sin(1.3*t)+.002*sin(a*3)),.068+r*sin(a),-.124+r*1.19*cos(a)])
      }
      ribbon(coil,.013,.011,s)
      for(let k=0;k<6;k++){
        const strand=coil.map(([x,y,z],i)=>{
          const t=i/12,r=1+.071*(k-2.3)+.04*sin(t*7+k*j)
          return [x+s*(.008+.0018*sin(k+t*6)),.068+(y-.068)*r,-.124+(z+.124)*r]
        })
        const grey=j===1&&k===2
        ;(grey?lights:threads).push(curve(strand,grey?.00035:.00067+.00026*cos(k),4,14))
      }
    }
    for(let j=0;j<8;j++){
      const t=j/7
      threads.push(curve([[s*.077,.125,.014],[s*(.091+.002*t),.099,.03],
        [s*(.092+.005*t),.067+.021*t,.026-.037*t],[s*.091,.046+.029*t,.003+.033*t]],.00044,3,8))
    }
  }
  bundles.push(egg(0,.068,-.121,.039,.031,.036))
  // Bury the tapered starts under the crown, exposing the ribbons only
  // where the gathered hair sweeps away from the scalp toward the knot.
  function gather(parts){
    const g=mergeGeometries(parts),p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const crown=T.MathUtils.smoothstep(y,.102,.153)
      const fade=T.MathUtils.smoothstep(z,-.091,-.019)
      p.setXYZ(i,x*(1-fade*(.057+.062*crown)),y-.0055*crown*fade,z)
    }
    g.computeVertexNormals()
    return g
  }
  const hair=new T.MeshPhysicalMaterial({color:0x261a18,roughness:.68,sheen:.16,
    sheenColor:0x695044,sheenRoughness:.65,anisotropy:.24,specularIntensity:.53})
  hair.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 fibreUV;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nfibreUV=uv;')
    s.fragmentShader='varying vec2 fibreUV;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float thread=fibreUV.y+.012*sin(10.*fibreUV.x);
      float fine=sin(295.31*thread)*(.5+.5*cos(81.68*thread));
      float streak=sin(56.55*thread)*.133+.21*fine*(1.-smoothstep(.006,.023,fwidth(thread)));
      diffuseColor.rgb*=.92+streak;
    `)
  }
  mesh(axis,gather(bundles),hair)
  mesh(axis,gather(threads),cloth(0x322521,fibre,.64))
  mesh(axis,gather(lights),cloth(0x75635b,null,.65))
}
function characterHead(parent,fibre){
  const tint=new T.Color(0x9c6850)
  const actor=portrait(T,{id:5,soft:true,eyeTone:0,style:4,tint,hairColor:0x211719,
    origin:[0,1.723,.115],scale:[1.101,1.094,1.082],chest:0,skull:1,
    neckLength:36,neckWidth:.95})
  const head=actor.mesh
  softenHairline(actor)
  const brows=eyesAndSkin(actor)
  head.name='Inés · rostro'
  parent.add(head)
  head.frustumCulled=false
  const base=new T.Bone(),axis=new T.Bone()
  head.add(base);base.add(axis)
  axis.position.set(0,1.652,.014)
  head.bind(new T.Skeleton([base,axis]))
  // Breathing already rotates the jaw, lower teeth and tongue together in
  // this portrait. Keep the old extra opening for the silent victory smile.
  const geometry=actor.geometry,p=geometry.attributes.position
  const channels=head.morphTargetInfluences
  const offsets=new Float32Array(3*p.count)
  const rounding=new Float32Array(3*p.count)
  for(let i=0;i<geometry.userData.gnm.skinVertices;i++){
    const x=p.getX(i),y=p.getY(i)-1.723,z=p.getZ(i)
    const mask=T.MathUtils.smoothstep(z,.043,.118)*(1-T.MathUtils.smoothstep(Math.abs(x),.019,.061))
    const jaw=mask*(1-T.MathUtils.smoothstep(y,-.092,-.066))
    offsets[3*i+1]=-.012*jaw
    offsets[3*i+2]=-.004*jaw
    if(!geometry.attributes.ink.getX(i))continue
    const lips=mask*T.MathUtils.smoothstep(z,.124,.148)
      *Math.exp(-(((y+.081)/.016)**2))
    rounding[3*i]=-.246*x*lips
    rounding[3*i+1]=-.087*(y+.081)*lips
    rounding[3*i+2]=.0056*lips
  }
  geometry.morphAttributes.position.push(new T.BufferAttribute(offsets,3),new T.BufferAttribute(rounding,3))
  head.updateMorphTargets()
  // The base portrait retains its five calibrated channels.
  const factors=head.morphTargetInfluences
  tiedHair(axis,fibre)
  const ring=new T.MeshStandardMaterial({color:0xc3a877,roughness:.32,metalness:.77})
  for(const s of [-1,1]){
    const stud=mesh(axis,new T.TorusGeometry(.011,.0017,7,18),ring)
    stud.position.set(s*.087,.018,-.008);stud.rotation.y=.64*s
  }
  return (t,effort,eyes,pitch,angle,roll,motion,smile,speech=null,accent=0)=>{
    axis.rotation.set(pitch,angle,roll,'YXZ')
    brows.set(accent,accent*.67)
    const blink=motion*Math.pow(Math.max(0,cos(2.057*t+.75*sin(t*.37))),165)
    actor.update({blink,smile,breath:speech?speech.open*.74:effort*.78,focus:.12+.2*effort,
      strain:0,x:eyes*.76,y:-.29*pitch+.009*cos(t*3)})
    // updateMorphTargets allocates a new array. The portrait's calibrated
    // controls must feed the same array used by the skin shader.
    for(let i=0;i<5;i++)factors[i]=channels[i]
    factors[5]=speech?0:effort
    factors[6]=speech?speech.round*(.37+.63*speech.open):0
  }
}

export function makeCoach(scene){
  const root=new T.Group(),body=new T.Group()
  root.name='Inés · entrenadora';root.visible=false;root.userData.portrait=true
  root.add(body);scene.add(root)
  const grainMap=grain(),navy=cloth(0x1d2d43,grainMap),wine=cloth(0x9d3027,grainMap)
  const pipe=cloth(0xe2cfaa,grainMap),collar=cloth(0x121d2a,grainMap)
  navy.side=pipe.side=collar.side=T.DoubleSide
  const skin=cloth(0xa7654c,grainMap,.54),nail=cloth(0xc18370,null,.43)
  const drape=jacketFit([[.858,.212,.135],[.86,.214,.138],[.888,.21,.133],[.902,.21,.134],
    [.927,.217,.146],[.96,.215,.147],[1,.206,.132],[1.037,.197,.131],
    [1.081,.177,.13],[1.118,.18,.12],[1.16,.184,.13],[1.21,.196,.136],
    [1.249,.203,.143,.011],[1.31,.214,.151,.021],[1.345,.22,.15,.017],
    [1.39,.227,.137,.011],[1.43,.251,.124],[1.474,.229,.107],
    [1.49,.167,.095],[1.501,.122,.086],[1.508,.105,.08]],body,grainMap)
  mesh(body,shell([[1.491,.146,.109],[1.515,.115,.105],[1.556,.092,.097],[1.559,.089,.089],[1.542,.066,.069]],.08),collar)
  mesh(body,shell([[1.54,.103,.102],[1.546,.101,.101]],0),wine)
  const teeth=[]
  for(const s of [-1,1]){
    const pants=mesh(root,shell([[.073,.065,.063],[.109,.069,.069],[.147,.077,.078],[.175,.09,.086],[.246,.097,.087],
      [.338,.105,.095],[.425,.092,.097],[.468,.094,.092],[.51,.099,.1],
      [.65,.109,.106],[.78,.117,.117],[.821,.116,.111],[.865,.105,.088],[.895,.093,.086]],1.2),navy)
    pants.position.set(s*.108,0,s*.026);pants.rotation.z=s*.036
    mesh(root,egg(s*.129,.068,.056+s*.026,.076,.063,.156),collar)
  }
  const zipLine=[[0,.881,.136],[.009,.935,.148],[-.004,1.09,.133],[0,1.205,.143],
    [0,1.31,.177],[0,1.39,.153],[0,1.464,.118],[0,1.516,.113],[0,1.554,.099]]
  const path=new T.CatmullRomCurve3(zipLine.map(p=>v(...p)))
  const alloy=new T.MeshStandardMaterial({color:0xbcb59d,metalness:.72,roughness:.31})
  mesh(body,curve(zipLine,.0056,8,50),collar)
  for(let i=0;i<=100;i++){
    const p=path.getPointAt(i/100)
    teeth.push(new T.BoxGeometry(.0054,.003,.0037).translate(p.x+(i%2?1:-1)*.001,p.y,p.z+.0057))
  }
  mesh(body,mergeGeometries(teeth),alloy)
  mesh(body,new T.BoxGeometry(.012,.037,.006).translate(-.003,1.535,.11),alloy)
  const cord=curve([[-.091,1.535,.018],[-.105,1.487,.092],[-.072,1.354,.169],[-.012,1.22,.167],
    [.063,1.359,.169],[.099,1.486,.093],[.087,1.536,.018]],.0037,7,42)
  mesh(body,cord,wine)
  const whistle=new T.Group();body.add(whistle);whistle.position.set(-.012,1.23,.169)
  mesh(whistle,new T.BoxGeometry(.017,.041,.013).translate(0,-.024,0),alloy)
  mesh(whistle,new T.CylinderGeometry(.014,.014,.021,16).rotateX(PI/2).translate(0,-.048,.003),alloy)
  const face=characterHead(body,grainMap)
  const sleeves=new T.MeshPhysicalMaterial({color:0x243449,roughness:.735,sheen:.4,
    sheenColor:0x617184,sheenRoughness:.62,bumpMap:grainMap,bumpScale:.0018,side:T.DoubleSide})
  const outer=stitchedSleeve(sleeves)
  const arms=[-1,1].map(s=>sleeve(body,s,sleeves,pipe,skin,nail,outer))
  // Match the actor's moving right shoulder blade, after applying his
  // final world transform. Match skin, not the centre of the arm bone.
  const cap=v(.213,1.406,.003),touch=v(),wrist=v(),guide=v(),normal=v()
  const ready=v(.59,.24,.47).normalize()
  const across=v().crossVectors(ready,v(-1,.49-.78*.04,.08+.41*.04)).normalize()
  const restQ=new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(across,ready,v().crossVectors(across,ready)))
  function congratulate(hero,time){
    const ease=T.MathUtils.smoothstep(time,2.42,3.59)
    if(!ease)return
    hero.root.updateMatrixWorld(true)
    const at=(index,out)=>body.worldToLocal(hero.body.localToWorld(hero.body.getVertexPosition(index,out)))
    at(1947,touch)
    guide.subVectors(at(1815,guide),touch).normalize()
    normal.crossVectors(guide,at(2555,normal).sub(touch)).normalize()
    if(normal.z>0)normal.negate()
    // 24 mm seats the heel of this skinned palm against the back. Keep
    // a short interval of actual contact between the two lifts.
    const tap=1-T.MathUtils.smoothstep(Math.abs(time-6.66),0,.17)
      +.73*(1-T.MathUtils.smoothstep(Math.abs(time-7.05),0,.17))
    wrist.copy(touch).addScaledVector(normal,.024+.065*tap).addScaledVector(guide,-.059)
    wrist.sub(cap).clampLength(0,.624).add(cap)
    wrist.lerp(v(.237,1.193,.356),1-ease)
    // Turn during the reach, not in one tick as the shoulder target
    // comes online. The final contact frame still uses the skin normal.
    const hand=arms[1](wrist,guide.addScaledVector(normal,-.065),
      .17-.10*ease,.03+.05*ease,.04+.23*ease,normal)
    if(ease<1)hand.quaternion.slerp(restQ,1-ease)
  }
  return {root,body,arms,congratulate,play(cut,t,reduced){
    const j=cut.index,n=cut.scene.no,m=reduced?0:1
    if(cut.award){
      const smooth=(a,b)=>T.MathUtils.smoothstep(t,a,b)
      const lift=smooth(2.34,3.58),look=smooth(5.55,6.1)
      const nod=Math.sin(Math.PI*smooth(6.23,7.06)),beat=m*sin(3.85*t)
      body.position.set(0,.005*beat,0)
      body.rotation.set(.015+.046*nod,.035+.1*look,-.028*beat,'YXZ')
      face(t,.25*lift,.16,-.093-.074*lift+.144*nod,.23+.46*look,-.049*look,m,.18+.61*lift)
      whistle.rotation.z=.094*beat+.13*lift
      const punch=lift*(1-.31*smooth(4.5,5.17)+.23*smooth(5.53,6.02))*(1-.93*smooth(6.03,7.2))
      drape(punch,.44*lift)
      arms[0](v(-.31-.075*punch,1.15+.768*punch+.034*beat,.38-.189*punch),
        v(-.23,.1+.95*punch,.77-.49*punch),.97,.01,.37,null,punch)
      if(t<2.43)arms[1](v(.237,1.193,.356),ready,.17,.03,.04)
      return
    }
    const speaking=cut.line.who==='Inés',listen=speaking?0:1
    const tip=speaking&&(j===cut.scene.lines.length-1||n===2&&j===6)&&n!==18
    const speech=speaking&&!reduced?diccion(cut):null
    const run=m*cut.t,word=speech?.energy||0
    const beat=sin(2.4*run+n),breath=sin(2.9*run-.2)
    const respond=m*Math.sin(PI*T.MathUtils.smoothstep(cut.progress,0,.96))
    const explain=(tip?.81:.31)*respond
    const dry=[0,3,7,8,12,16,18].includes(n)
    const plan=tip?-.01:-.11
    const downward=[0,1,5,8,9,10,13,14,18].includes(n)&&j<2
    const wrap=n===0&&!tip||n===18&&j>=6
    // The eyes lead the nod. Hold focus on the wrist through the handoff
    // and lift toward the other boxer at the end of an answer.
    const attending=wrap?(j===0||j===5||n===18?.96:
      .18+.61*(1-T.MathUtils.smoothstep(cut.progress,.14,.71))):0
    const eyesDown=wrap?.545*attending:downward?.28*(1-T.MathUtils.smoothstep(cut.progress,.29,.77)):0
    body.position.set(0,.004*breath*m,.003*beat*m)
    body.rotation.set(.025+.015*beat*m+.06*eyesDown,plan+.02*sin(run*1.71),-.021*beat,'YXZ')
    const tone=listen?.08+.045*respond:.01+.014*beat
    const tilt=-.079+eyesDown+.04*respond*sin(PI*cut.progress*2)+.009*word
    const question=speaking&&cut.line.es?.includes('?')
    const accent=speech?respond*((question?.79:tip?-.31:.36)+.19*beat+.14*word):0
    face(run,word,.21+.04*beat-.196*attending,tilt,.43+tone+.047*beat-.33*attending,-.023+.044*respond,m,dry?.18*respond:.012,speech,accent)
    whistle.rotation.z=.073*beat+.2*explain
    const guide=tip?explain:.08*respond
    drape((n%2?guide*.28:explain)*.42,(n%2?explain:guide*.28)*.42)
    for(let i=0;i<2;i++){
      const s=i===0?-1:1,active=i===n%2
      const k=active?explain:guide*.28
      const point=active&&n%3===1?guide:0
      const x=s*(.184-.069*k)+.029*k,y=1.088+.376*k+.01*beat*m
      const z=.338+.057*point-.036*k+.027*s
      arms[i](v(x,y,z),v(-s*.51,-.26+1.07*k,.71-.25*k),tip?.76:.08,point,k)
    }
  }}
}
