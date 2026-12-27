import * as T from 'three'
import {rnd,clamp} from './mountain.js'
// Fine powder travels in a rolling sheet before breaking up into individual crystals.
function spray(){
 const size=128,bytes=new Uint8Array(size*size)
 for(let i=0;i<bytes.length;i++)bytes[i]=rnd(143+i)*255
 const map=new T.DataTexture(bytes,size,size,T.RedFormat)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.generateMipmaps=true;map.needsUpdate=true
 const material=new T.ShaderMaterial({
  uniforms:{grain:{value:map},state:{value:new T.Vector4()}},
  transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
  vertexShader:`uniform vec4 state;attribute float layer;varying vec2 st;varying float phase;
   void main(){
    st=uv;phase=layer;
    float reach=uv.x, loft=uv.y;
    float wave=.84+sin(reach*7.+state.x*(6.+layer)+layer*2.2)*.16;
    float height=(.05+reach*(3.05-1.32*reach))*state.y;
    vec3 p=vec3(.11+reach*(1.19+.64*state.y)+.32*loft*loft,
      .012+height*loft*wave+.49*reach,
      .08+reach*1.74-.18*loft);
    p.x*=1.-.26*layer;
    p.y*=1.-.17*layer;
    p.z+=layer*reach*(.72+.44*state.y)+.29*loft*wave;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`varying vec2 st;varying float phase;uniform sampler2D grain;uniform vec4 state;
   void main(){
    vec2 uv=st-vec2(state.x*(1.73-.27*phase),state.x*.48+phase*1.82);
    float a=texture2D(grain,uv*vec2(.083,.047)).r;
    float b=texture2D(grain,uv*.274+a*.016).r;
    float c=texture2D(grain,uv*.81+b*.026).r;
    float billow=.47*a+.31*b+.22*c;
    float taper=smoothstep(.0,.17,st.x)*(1.-smoothstep(.41,1.,st.x));
    float opacity=smoothstep(.07,.31,st.y)*(1.-smoothstep(.18,.97,st.y));
    vec3 col=mix(vec3(.78,.91,1.1),vec3(1.42,1.02,.67),smoothstep(.1,.7,st.y));
    col=mix(col,vec3(.42,.66,.92),state.z);
    gl_FragColor=vec4(col,state.y*taper*opacity*smoothstep(.14,.77,billow)*(.65-.14*phase));
    #include <colorspace_fragment>
   }`
 })
 // Three depth slices in a single draw, no additional sorting or uploads.
 const plane=new T.PlaneGeometry(1,1,24,7)
 const geo=new T.InstancedBufferGeometry()
 geo.index=plane.index
 for(const [name,a] of Object.entries(plane.attributes))geo.setAttribute(name,a)
 geo.setAttribute('layer',new T.InstancedBufferAttribute(new Float32Array([2,1,0]),1))
 geo.instanceCount=3
 const sheet=new T.Mesh(geo,material)
 sheet.frustumCulled=false
 return sheet
}

export function powder(scene){
 const max=5120, p=new Float32Array(3*max),scale=new Float32Array(max),opacity=new Float32Array(max)
 const g=new T.BufferGeometry()
 for(let [attr,v,k] of [['position',p,3],['r',scale,1],['a',opacity,1]])g.setAttribute(attr,new T.BufferAttribute(v,k).setUsage(T.DynamicDrawUsage))
 // DynamicDrawUsage alone still uploads the entire allocation.
 function updatePrefix(attr,count){
  attr.clearUpdateRanges()
  if(count){
   attr.addUpdateRange(0,count*attr.itemSize)
   attr.needsUpdate=true
  }
 }
 const iceTint=new T.Color(.52,.83,1),nightTint=new T.Color(.62,.69,.89)
 const uniforms={height:{value:720},tint:{value:new T.Color()}}
 const snow=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,
  vertexShader:`attribute float r,a;uniform float height;varying float alpha,cloud,spark,seed;
   void main(){vec4 pos=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*pos;seed=fract(float(gl_VertexID)*.61803399);
    float size=height*abs(r)/max(.01,-pos.z);
    spark=step(a,0.);cloud=step(r,0.);
    float grain=(1.-cloud)*(1.-spark);
    gl_PointSize=clamp(size*(1.+.43*grain),1.,76.);
    alpha=abs(a)*mix(1.,smoothstep(.11,.97,size),grain);
   }`,
  fragmentShader:`uniform vec3 tint;varying float alpha,cloud,spark,seed;
  void main(){vec2 q=gl_PointCoord-.5;
    // Anisotropic flecks and broken grains, with a few glints. Stable
    // per-particle orientation avoids flickering through a helmet turn.
    float grain=(1.-cloud)*(1.-spark);
    float aspect=fract(71.371*seed);
    float angle=seed*6.283185;
    float c=cos(angle),s=sin(angle);
    vec2 local=mat2(c,-s,s,c)*q;
    vec2 shape=local*vec2(1.+.81*aspect,1.);
    float contour=.068*smoothstep(-.25,.11,local.y)*smoothstep(-.2,.09,local.x);
    shape.y+=contour;
    float f=mix(dot(q,q),dot(shape,shape),grain)*4.;
    float soft=max(0.,1.-f);
    float mask=mix(smoothstep(.0,.73,soft),soft*soft*soft,cloud);
    if(cloud>.5){
     vec2 ij=floor(gl_PointCoord*64.);
     vec3 h=fract(ij.xyx*vec3(.131,.113,.147));h+=dot(h,h.yzx+19.73);
     mask*=.56+.74*fract((h.x+h.y)*h.z);
    }
    float glint=smoothstep(.93,.99,fract(seed*19.377));
    float light=1.+grain*(.16-.38*local.y-.29*aspect+glint*.79);
    vec3 color=mix(tint*light,vec3(2.6,1.42,.67),spark);
    float opacity=mix(1.,.76+.27*glint,grain);
    gl_FragColor=vec4(color,alpha*mask*opacity);
  #include <colorspace_fragment>
  }`}))
 snow.frustumCulled=false;scene.add(snow)
 const veil=spray();snow.add(veil)
 const ribbon=new T.BufferGeometry(),v=new T.BufferAttribute(new Float32Array(3*4*160),3),colors=[],indices=[]
 for(let i=0;i<160;i++){
  colors.push(.9,.95,1,0, .13,.187,.276,.78, .97,.852,.72,.66, 1,.98,.94,0)
 }
 ribbon.setAttribute('position',v);ribbon.setAttribute('color',new T.Float32BufferAttribute(colors,4))
 ribbon.setIndex(new T.BufferAttribute(new Uint16Array(160*18),1))
 const contact=Array.from({length:160},()=>({}))
 const trail=new T.Mesh(ribbon,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.71,depthWrite:false}))
 trail.frustumCulled=false;scene.add(trail)
 const random=Array.from({length:max},(_,i)=>[rnd(i),rnd(i+177),rnd(i*11+17),rnd(i*37+7)])
 function update(c,s,history,at,weather,height,low,stance=1){
  let count=0
  const x=c.center(s.d)+s.x,y=c.y(s.d,s.x),z=-s.d,pressure=clamp(s.edge+s.land*.67)
  // A slow broadside skid still digs up powder, but it tapers off as speed drops.
  const braking=f=>f.brake*Math.sqrt(clamp((f.v-2.25)/5))
  const drag=braking(s)
  const force=clamp((pressure-.12)*1.34)*clamp((s.v-4)/10+.4*drag)
  // Submit once with zero opacity during countdown to warm the shader and texture.
  veil.visible=!low&&!s.rail&&!s.airTime&&(force>.04||s.t===0)
  if(veil.visible){
   veil.position.set(x,y,z);veil.rotation.y=-Math.atan(c.tangent(s.d))-s.ang
   veil.scale.x=s.brake>.3?-stance:s.lean>0?-1:1
   veil.material.uniforms.state.value.set(s.t,force,clamp(weather.night+weather.ice),0)
  }
  function emit(x,y,z,r,a){
   p[count*3]=x;p[count*3+1]=y;p[count*3+2]=z
   scale[count]=r;opacity[count]=a;count++
  }
  // Reconstruct contact per recorded sample, including disjoint strokes after a jump.
  const amount=low?880:1740
  const tail=at<0?[s]:history,end=at<0?0:at
  let n=0,ix=0
  const idx=ribbon.index.array
  for(let i=end+1;i>=0&&n<160;i--){
   const f=i>end?s:tail[i]
   if(!f||n&&f.t>=contact[n-1].t-.0001)continue
   const a=contact[n],edge=.107*f.lean
   a.t=f.t;a.d=f.d;a.x=c.center(f.d)+f.x+edge;a.y=c.y(f.d,f.x+edge)
   a.v=f.v;a.lean=f.lean;a.vx=f.vx;a.load=clamp(f.edge+.83*f.land+.33*f.brake)
   a.drag=braking(f)
   a.ground=!f.airTime&&!f.rail&&f.v>(f.brake>.1?2.26:3)
   if(a.ground){
    const cut=clamp(a.load)
    const crumbled=.021*Math.sin(f.d*9.2)+.013*Math.sin(f.d*16.4)
    const speed=clamp(f.v/22)
    const width=.078+.077*(1-Math.abs(f.lean))+.048*cut*speed+.28*f.brake+.27*a.drag+crumbled*(.42+cut*.61)
    // Keep the ridges at the edge of the cut after brake release.
    ribbon.attributes.color.setW(4*n+1,.59+.19*cut+.17*a.drag)
    ribbon.attributes.color.setW(4*n+2,.48+.18*cut+.26*a.drag)
    for(let j=0;j<4;j++){
     const u=f.x+edge+(j===0?-1:j===1?-.24:j===2?.29:1)*width+crumbled*(j===1?.6:-.23)
     v.setXYZ(4*n+j,c.center(f.d)+u,c.y(f.d,u)+(j===2?.032+.025*cut+.026*a.drag:j===1?.024-.011*cut:.024),-f.d)
    }
    if(n&&contact[n-1].ground)for(let j=0;j<3;j++){
     const b=n*4+j
     idx[ix++]=b-4;idx[ix++]=b;idx[ix++]=b+1;idx[ix++]=b+1;idx[ix++]=b-3;idx[ix++]=b-4
    }
   }
   n++
  }
  const ice=weather.ice
  for(let i=0;i<amount&&n>1;i++){
   const [a,b,k,r]=random[i],age=(s.t*2.15+a)%1
   const t=age*.465,when=s.t-t
   let j=Math.min(n-2,Math.floor(t*30))
   while(j>0&&contact[j].t<when)j--
   while(j<n-2&&contact[j+1].t>when)j++
   const f=contact[j],next=contact[j+1]
   if(!f.ground||!next.ground||next.t>when)continue
   const u=(f.t-when)/(f.t-next.t)
   const strength=clamp((.105+f.load*1.25)*Math.min(1,f.v*.068)+f.drag*.21)*(1-.36*ice)
   const side=Math.abs(f.lean)>.08?-Math.sign(f.lean):b>.5?1:-1
   const py=f.y+(next.y-f.y)*u+.035+t*(strength*(1.9+8.6*k)-10.9*t)
   const px=f.x+(next.x-f.x)*u+t*(side*(2.5+b*9.2)*strength+.16*f.vx)
   const pz=-f.d+(f.d-next.d)*u+.19+r*.26-t*f.v*(.05+.26*r)
   const cloud=i%4===0
   const alpha=cloud?(.19+.14*f.drag)*strength*(1-.44*ice):.72
   emit(px,py,pz,cloud?-(.124+(.52+.76*r)*age):.002+k*k*.018,alpha*(1-age)*(.32+strength))
  }
  // Spray from the entire loaded edge, using the same yaw and stance as the deck.
  // Its low arc and widening fan are visible at Escuela's speed limit, including Eco.
  if(drag>.025&&!s.airTime&&!s.rail){
   const yaw=stance*s.brake*.99-Math.atan(c.tangent(s.d))-s.ang
   const sn=Math.sin(yaw),cs=Math.cos(yaw)
   const load=drag*(.36+.64*pressure)*(1-.48*ice)
   for(let i=0;i<(low?142:336);i++){
    const [a,b,k,r]=random[i+1674],age=(s.t*2.76+a)%1
    const along=(2*b-1)*(.69+age*.48*load)
    const across=-stance*(.13+age*(.51+1.32*r)*load)
    const dx=sn*along+cs*across,dz=cs*along-sn*across+age*.61
    const lift=age*(1-age)*(.49+2.13*k)*load
    const puff=i%5===0
    emit(x+dx,c.y(s.d-dz,x+dx-c.center(s.d-dz))+.034+lift,z+dz,
     puff?-(.088+age*.51):.004+.015*k,(1-age)*load*(puff?.41:.98))
   }
  }
  // A fine, curling sheet of backlit grains along the loaded edge.
  if(pressure>.16&&n>2&&!s.airTime&&!s.rail&&s.v>4){
   const dir=s.lean>0?-1:1,push=pressure*clamp(s.v/14)
   for(let i=0;i<(low?214:850);i++){
    const [a,b,k,r]=random[i+1024],age=(s.t*3.75+a)%1
    const f=contact[Math.min(n-1,Math.floor(age*6))]
    if(!f.ground)continue
    const span=age*(.92+1.51*b)*push
    const lift=age*(1-age)*(.33+3.65*b)*push
    const haze=i%9===0
    emit(f.x+dir*(span+.07+r*.18),f.y+.05+lift*(.23+k),-f.d+.17+age*.33,
     haze?-(.09+.51*age):.002+.012*r,(1-age)*push*(haze?.24:1))
   }
  }
  // Wrap a world-space field outside the frustum instead of carrying flakes with the rider.
  const wrap=(point,origin,span)=>point-span*Math.floor((point-origin)/span+.5)
  const flakes=Math.floor((110+weather.storm*1130+weather.forest*310)*(low?.55:1))
  for(let i=0;i<flakes;i++){
   const [a,b,k,r]=random[i+32]
   const sx=wrap(a*32+s.t*(weather.storm*7+.23)+.21*Math.sin(s.t*1.7+11*k),x,32)
   const sy=wrap(b*16-s.t*(1.05+1.8*r),y,16)
   const sz=wrap(k*34,z-11,34)
   const fade=clamp(Math.min(16-Math.abs(sx-x),8-Math.abs(sy-y),17-Math.abs(sz-z+11))*.52)
   emit(sx,sy,sz,.003+r*r*.014,fade*(.28+.41*b))
  }
  // Thrown powder and crystals at the leading edge, also visible from helmet height.
  if(!s.airTime&&!s.rail&&s.v>5&&pressure>.075){
   const dir=Math.sign(s.lean)||1,fx=Math.atan(c.tangent(s.d)+s.vx/s.v)
   const force=clamp(pressure*1.7+s.brake*.3),speed=clamp(s.v/17)
   for(let i=0;i<(low?154:590);i++){
    const [a,b,k,r]=random[i+105]
    const t=(s.t*(1.5+1.26*r)+a)%1
    const reach=(.14+t*(.26+1.25*b))*dir
    const fore=.68+.19*k+t*(1.15*r-.59)
    const rise=(4.96*k+1.27)*t*(1-t)*force*speed
    const dust=i%4===0
    emit(x+reach*Math.cos(fx)+fore*Math.sin(fx),y+.022+rise,z+reach*Math.sin(fx)-fore*Math.cos(fx),
     dust?-(.045+.24*t):.0015+.007*b*b,(dust?.19:.66)*(1-t)*force*(1-.45*ice))
   }
  }
  if(c.length-s.d<33)for(let i=0;i<395;i++){
   const [a,b,k,r]=random[i]
   const t=(a+s.t*1.32)%1
   emit(c.center(c.length)+(i%2?1:-1)*(8.56+t*(b-.5)*2.25),c.y(c.length)+t*(9+k*4)-t*t*10.7,-c.length+r-.5,.025+.058*r,-.97)
  }
  uniforms.height.value=height
  uniforms.tint.value.setRGB(1,.846,.692).lerp(iceTint,weather.ice).lerp(nightTint,weather.night)
  for(const key in g.attributes)updatePrefix(g.attributes[key],count)
  g.setDrawRange(0,count)
  updatePrefix(v,n*4)
  updatePrefix(ribbon.attributes.color,n*4)
  updatePrefix(ribbon.index,ix)
  ribbon.setDrawRange(0,ix)
  trail.material.opacity=(.67+pressure*.19)*(1-weather.night*.75)
 }
 return {update,snow,trail}
}
