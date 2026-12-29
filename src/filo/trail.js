import * as T from 'three'
import {grandstand} from './grandstand.js'
import {rnd,clamp,smooth} from './mountain.js'
const V=(...v)=>new T.Vector3(...v),PI=Math.PI
const paint=(color,glow=false)=>glow?new T.MeshBasicMaterial({color,side:2}):new T.MeshStandardMaterial({color,side:2})
function label(text){
 const cv=document.createElement('canvas');cv.width=1024;cv.height=112
 const ctx=cv.getContext('2d')
 ctx.fillStyle='#0c1421';ctx.fillRect(0,0,1024,112)
 ctx.textAlign='center';ctx.fillStyle='#fff';ctx.font='italic 900 94px Arial'
 ctx.fillText(text,498,90);ctx.fillStyle='#ff3b09';ctx.fillText('//',690,90)
 const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace
 return new T.MeshBasicMaterial({map})
}
function* grid(xn,yn,fn){
 const count=(xn+1)*(yn+1)
 const pos=new Float32Array(count*3),uv=new Float32Array(count*2),ix=new Uint16Array(xn*yn*6)
 let k=0,l=0
 for(let j=0;j<=yn;j++){
  for(let i=0;i<=xn;i++){
   const [x,y,z,u,v]=fn(i/xn,j/yn)
   pos[3*k]=x;pos[3*k+1]=y;pos[3*k+2]=z;uv[2*k]=u;uv[2*k+1]=v
   if(i&&j){
    const b=k-xn-1
    ix[l++]=b-1;ix[l++]=b;ix[l++]=k;ix[l++]=b-1;ix[l++]=k;ix[l++]=k-1
   }
   k++
  }
  if(j%10===9)yield
 }
 const g=new T.BufferGeometry()
 g.setIndex(new T.BufferAttribute(ix,1));g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('uv',new T.BufferAttribute(uv,2))
 yield
 g.computeVertexNormals();g.computeBoundingSphere()
 return g
}
export function makeLandscape(scene,m,tex){
 const stands=grandstand(scene)
 const coal=paint(0x192030),gold=paint(0xffbe61,true),orange=paint(0xff490e,true),white=paint(0xe9f5ff),black=paint(0x101621)
 const blue=paint(0x0784be),red=paint(0xd82c0c),finish=label('META'),bright=paint(0xf3faff,true)
 const timber=paint(0x663727),glass=paint(0x48342d,true),lantern=paint(0xff9450,true),hearth=paint(0xffdc96,true)
 const marker=new T.MeshBasicMaterial({color:0x75dcf7,transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true})
 const lamp=paint(0xff4635,true)
 const brushed=new T.MeshStandardMaterial({color:0x8995a2,roughness:.36,metalness:.43})
 const fabric=paint(0xea5523),wave={value:0}
 fabric.emissive.setHex(0xc63803);fabric.emissiveIntensity=.34
 const fabricGeo=new T.PlaneGeometry(1,1,12,4)
 const stem=paint(0x161e27)
 const fadePole=p=>{
  p.uniforms.pathFocus=m.data.focus
  p.vertexShader='uniform vec4 pathFocus;\n'+p.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
   if(instanceMatrix[3].z+pathFocus.y>.45)gl_Position=vec4(2.,2.,2.,1.);`)
 }
 stem.onBeforeCompile=fadePole
 // Share wind and cut with the shadow pass. The pole and the fabric's
 // left hem touch at every angle. Low pennants mark only the boundary.
 const fabricDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
 fabric.onBeforeCompile=fabricDepth.onBeforeCompile=p=>{
  fadePole(p);p.uniforms.clock=wave
  p.vertexShader='uniform float clock;varying vec3 weave;\n'+p.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float height=length(instanceMatrix[1].xyz);
   float edge=1.-smoothstep(.46,.61,height);
   float gust=clock*(.87+.1*sin(instanceMatrix[3].z))+instanceMatrix[3].x*.84;
   float pulse=gust*6.3+uv.x*6.21;
   transformed.z+=uv.x*(.108*sin(pulse)+.029*sin(3.*pulse+uv.y*3.));
   transformed.y+=uv.x*(.072*sin(gust*4.+uv.x*6.)-.092-.13*(uv.y-.5));
   transformed.y*=1.-edge*uv.x*.87;
   weave=vec3(uv.xy,edge);`)
  p.fragmentShader='varying vec3 weave;\n'+p.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float band=1.-smoothstep(.05,.075,abs(weave.x-.14-.06*abs(weave.y-.5)));
   float hem=1.-smoothstep(.012,.035,min(weave.y,1.-weave.y));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.066,.19,.26),weave.z);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.764,.54),band*.9);
   diffuseColor.rgb*=1.-.36*hem;`)
  .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance*=1.-weave.z*.97;')
 }
 const lodge=new T.MeshBasicMaterial({map:tex.meta,side:2,alphaTest:.48})
 const trees=new T.MeshBasicMaterial({map:tex.lenga,side:2,alphaTest:.48,transparent:false})
 const twig=new T.PlaneGeometry(1,1,5,3).translate(.5,.39,0)
 const leaves=new T.MeshBasicMaterial({map:tex.rama,side:T.DoubleSide,alphaTest:.40,color:0xe9edf6})
 leaves.onBeforeCompile=p=>{
  p.uniforms.gust=wave
  p.vertexShader='uniform float gust;\n'+p.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float phase=gust*1.64+instanceMatrix[3].z*.77+instanceMatrix[3].x;
    transformed.y+=uv.x*uv.x*(.012*sin(phase)+.005*sin(2.8*phase+uv.x*4.));
    transformed.z+=uv.x*.015*cos(phase);`)
 }
 // Shafts live in the world so that trunks, the tunnel wall and the rider occlude them.
 const shafts=new T.ShaderMaterial({
  uniforms:{clock:wave},transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`varying vec2 st;varying float depth,phase;
   void main(){st=uv;phase=instanceMatrix[3].z;
    vec4 q=modelViewMatrix*instanceMatrix*vec4(position,1.);depth=-q.z;gl_Position=projectionMatrix*q;}`,
  fragmentShader:`uniform float clock;varying vec2 st;varying float depth,phase;
   void main(){
    float u=st.x-.5-(st.y-.5)*.54;
    float s=u*59.+phase+.12*sin(clock*.57+phase);
    float ray=clamp(.46+.23*cos(s*.61)+.22*sin(s*.25)+.11*sin(s*1.73)+.07*cos(s*3.14),0.,1.);
    float fade=smoothstep(1.6,7.,depth)*(1.-smoothstep(19.,50.,depth));
    float a=exp(-u*u*(22.+76.*st.y))*sin(st.y*3.14159)*fade*ray;
    gl_FragColor=vec4(1.,.83,.57,a*.72);
    #include <colorspace_fragment>
   }`
 })
 const bole=new T.CylinderGeometry(.74,1,1,11,5)
 const bverts=bole.attributes.position
 for(let i=0;i<bverts.count;i++){
  const v=V().fromBufferAttribute(bverts,i)
  const r=1+.108*Math.cos(v.x*8+v.z*9+v.y*5)+.06*Math.sin(v.x*14-v.y*9)
  bverts.setXYZ(i,v.x*r+.125*Math.cos(v.y*4),v.y,v.z*r)
 }
 bole.computeVertexNormals()
 const signal=new T.CylinderGeometry(1,1,1,24),cube=new T.BoxGeometry(),pole=new T.CylinderGeometry(.78,1,1,8),plane=new T.PlaneGeometry(),stone=new T.DodecahedronGeometry(1,3)
 // Conservá las UV de la veta. Promediá las normales también a través
 // de las costuras de textura, sin redondear por completo las aristas.
 const verts=stone.attributes.position, shared=new Map(), keys=[]
 for(let i=0;i<verts.count;i++){
  const v=V().fromBufferAttribute(verts,i)
  const key=[v.x,v.y,v.z].map(x=>Math.round(x*1e4)).join(',')
  keys.push(key)
  if(!shared.has(key))shared.set(key,V())
  const rib=Math.cos(7*v.x+2.4*v.y-4*v.z)
  const bed=Math.sin(14*v.y-3*v.z+v.x*3.2)
  v.multiplyScalar(.939+.09*Math.sin(v.x*6+v.z*5)*Math.cos(v.y*4)+.072*rib+.046*bed)
  v.y*=1.09-.08*Math.abs(v.y)+.079*rib
  v.z+=.089*v.y
  verts.setXYZ(i,v.x,v.y,v.z)
 }
 stone.computeVertexNormals()
 const norm=stone.attributes.normal, tmp=V()
 keys.forEach((key,i)=>shared.get(key).add(tmp.fromBufferAttribute(norm,i)))
 for(const n of shared.values())n.normalize()
 keys.forEach((key,i)=>{
   tmp.fromBufferAttribute(norm,i).lerp(shared.get(key),.67).normalize()
   norm.setXYZ(i,tmp.x,tmp.y,tmp.z)
 })
 const parts=new Map(),jobs=new Map(),step=40
 let c,previousSector
 function* section(start){
  const end=start+step, bins=new Map(),group=new T.Group()
  function add(geo,mat,shadow=true){
   const o=new T.Mesh(geo,mat);o.castShadow=shadow;o.receiveShadow=true;group.add(o)
  }
  // One reusable primitive and a matrix per instance instead of baking copies of all vertices.
  function instance(geo,mat,p,q,scale){
   let byShape=bins.get(mat)
   if(!byShape){byShape=new Map();bins.set(mat,byShape)}
   let list=byShape.get(geo)
   if(!list){list=[];byShape.set(geo,list)}
   list.push(new T.Matrix4().compose(p,q,scale))
  }
  function put(geo,mat,x,y,z,w,h,d,rx=0,ry=0,rz=0){
   instance(geo,mat,V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),V(w,h,d))
  }
  function rod(a,b,r,mat){
   const v=b.clone().sub(a),length=v.length()
   instance(pole,mat,a.clone().lerp(b,.5),new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()),V(r,length,r))
  }
  function at(d,x=0,h=0){return V(c.center(d)+x,c.y(d,x)+h,-d)}
  add(yield* grid(64,72,(i,j)=>{
   const d=start+j*step,k=2*i-1
   const x=k*14+Math.sign(k)*Math.pow(Math.abs(k),9)*24
   return [c.center(d)+x,c.y(d,x,true),-d,x,d]
  }),m.snow,false)
  if(end>=c.limits[3]&&start<=c.limits[4]&&c.limits[4]>c.limits[3]){
   // Each gallery opens into daylight. Irregular elliptical cross-sections run along the actual course.
   for(let a=c.limits[3]+19;a<c.iceEnd-18;a+=152){
    const lo=Math.max(a,start),hi=Math.min(a+114,end,c.iceEnd-10)
    if(hi<=lo)continue
    const arch=(i,d,front=0)=>{
     const t=PI*(i*1.24-.12)
     const bump=.6*Math.sin(6*t+d*.48)+.29*Math.sin(13*t-d*.32)+.142*Math.cos(d*1.4+t*16)
     const r=9.6+bump+Math.sin(.17*d)*.54+(1-c.tunnel(d))*2
     const lip=1.3*Math.sin(t*7+.2*d)+.87*Math.cos(t*13+.34*d)+.44*Math.sin(28*t+d)
     const extra=front*(7.4+lip+1.7*Math.sin(t*3))
     const depth=front*(1.9+lip*.81)+2.4*Math.sin(front*PI)
     const u=i*2.8+.09*Math.sin(.32*d+i*10)
     return [c.center(d)+Math.cos(t)*(r+extra*1.71),c.base(d)+Math.sin(t)*(r*.74+extra)-1,-d+depth,
      front>0?u+front*.27:u,front>0?-front:d/12]
    }
    // Corte frontal del glaciar. La primera sección se comparte con la
    // galería y los estratos exteriores sobresalen sobre el acceso.
    if(lo===a)add(yield* grid(46,12,(i,j)=>{
      const p=arch(i,a,j)
      p[4]=-j
      return p
    }),m.ice,false)
    add(yield* grid(46,Math.max(1,Math.ceil(hi-lo)),(i,j)=>arch(i,lo+(hi-lo)*j)),m.ice,false)
   }
  }
  function flag(d,x,low=false){
   const p=at(d,x,-.16)
   let rise=0
   for(const dist of [2,5,9,14]){
     const u=Math.max(0,d-dist)
     rise=Math.max(rise,c.y(u,x*.83)-p.y-dist*.16)
   }
   const flutter=rnd(Math.floor(d)*7+Math.sign(x))
   const h=(low?1.95:2.77)+Math.min(1.42,rise)+.22*flutter
   put(pole,stem,p.x,p.y+h*.5,p.z,.026,h,.026)
   const az=.11+.32*flutter,l=low?.79:1.13+flutter*.09
   put(fabricGeo,fabric,p.x+.5*l*Math.cos(az),p.y+h-(low?.24:.36),p.z-.5*l*Math.sin(az),l,low?.423:.69,1,0,az,0)
   if(!low){
    put(pole,stem,p.x,p.y+.31,p.z,.054,.36,.054)
    put(pole,stem,p.x,p.y+h-.031,p.z,.038,.063,.038)
   }
   put(pole,stem,p.x,p.y+.51,p.z,.035,.46,.035)
  }
  function trunk(d,x,w,h,k){
   const seed=d*3.1+x*7,t=rnd(seed),f=rnd(seed+14),near=Math.abs(x)<7
   const a=at(d,x,-.28)
   const ankle=a.clone().add(V((near?.14:.42)*(2*t-1),1.88,.18*(2*f-1)))
   const b=ankle.clone().add(V((t-.38)*1.94,h*.31,(f-.5)*1.33))
   function branch(from,to,r){
    const v=to.clone().sub(from),length=v.length()
    instance(bole,m.bark,from.clone().lerp(to,.5),new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()),V(r,length,r))
   }
   branch(a,ankle,w*1.12)
   branch(ankle,b,w*.87)
   put(stone,m.rock,a.x,a.y-.09,a.z,w*1.7,w*1.06,w*1.82,.09,f,-.12)
   for(let j=0;j<3;j++){
    const n=seed+j*11.38,u=rnd(n+1),v=rnd(n+7),dir=j===0?-k:k
    const root=b.clone().lerp(ankle,j===0?.27:j===2?.51:0)
    const fork=root.clone().add(V(dir*(.6+u*1.42),1+v*1.32,(u-.46)*2.5))
    const tip=fork.clone().add(V(dir*(v-.3)*2,h*(.16+.22*v),1.6*(f-.49)))
    branch(root,fork,w*(.36+.27*u))
    branch(fork,tip,w*(.17+.21*u))
    const width=(3.6+t*1.48+v*1.7)*(j===2?.74:1)
    const az=j===2?1.29+u*.55:(u-.5)*1.22
    put(twig,leaves,root.x,root.y,root.z,dir*width,width*(.51+.29*v),1,.32*(f-.5),az,dir*(.31*u-.1))
    if(j!==2)put(twig,leaves,fork.x,fork.y,fork.z,-dir*width*.91,width*.67,1,-.31*v,az-.94,-dir*v*.41)
    if(j!==0)put(twig,leaves,tip.x,tip.y,tip.z,dir*width*.93,width*.6,1,.25*u,az+.39,dir*.06)
   }
  }
  for(let d=start;d<end;d+=4){
   yield
   const z=c.zone(d),w=c.half(d),far=d<0||d>c.length-44
   if(!far&&((z===1&&d%20===4)||(z===3&&c.tunnel(d)>.8&&d%32===4))){
    const j=rnd(d+47),a=at(d,1.3+j,4.22)
    put(plane,shafts,a.x,a.y,a.z,12+j*5,10+j*2,1,0,-Math.atan(c.tangent(d))+.11,(j-.5)*.24)
   }
   if(d%16===0&&d>=0&&d<c.length-28){
    if(z===5||z===4){
     for(const k of [-1,1]){
      const p=at(d,k*7.25,.49)
      put(pole,coal,p.x,p.y,p.z,.052,1.42,.052)
      put(pole,gold,p.x,p.y+.67,p.z,.083,.49,.083)
     }
    }else if(z!==2)flag(d,(d%32?1:-1)*(w-.3),true)
   }
   for(const k of [-1,1]){
    const r=rnd(d*4+k),q=rnd(d-k*22)
    if(z===1&&!far){
     trunk(d+r*3,k*(w+.65+r*4),.25+q*.31,6+r*5,k)
     for(let l=0;l<2;l++){
      const p=at(d+q*6,k*(w+5.5+l*6+r*4),4.7)
      put(plane,trees,p.x,p.y,p.z,(9+r*6)*(q>.5?1:-1),11+q*7,1,0,q*.94-.47,(r-.5)*.31)
     }
    }
    if(z===1&&k>0&&d%144===0){
     const a=at(d,0,9.8)
     rod(a.clone().add(V(-28,1,3)),a.clone().add(V(28,2,-3)),.034,black)
     put(cube,red,a.x+3,a.y-.3,a.z-1,1.68,1.78,1.35)
     put(cube,coal,a.x+3,a.y-.14,a.z-1,1.7,.92,1.38)
     put(cube,white,a.x+3,a.y+.65,a.z-1,1.87,.17,1.5)
     rod(a.clone().add(V(3,.57,-1)),a.clone().add(V(3,1.52,-.32)),.06,black)
    }
    if(z===2&&k>0&&d%40===0){
     const a=at(d,13,0),b=at(d+40,13,8)
     put(pole,coal,a.x,a.y+3.84,a.z,.21,8.64,.21)
     put(cube,red,a.x,a.y+.84,a.z,.62,2.25,.62)
     const top=a.clone().add(V(0,8,0))
     put(cube,black,top.x,top.y,top.z,4.1,.23,.42)
     for(const dir of [-1,1]){
      const offset=V(dir*1.69,.14,0)
      const end=b.clone().add(offset),src=top.clone().add(offset)
      rod(top.clone().add(V(0,-1.66,0)),src,.084,coal)
      put(cube,brushed,src.x,src.y,src.z,.53,.24,1.44)
      let prev=src
      for(let j=1;j<=8;j++){
       const p=src.clone().lerp(end,j/8)
       p.y-=.72*Math.sin(j*PI/8)
       rod(prev,p,.034,black);prev=p
       if(j%4!==2)continue
       const foot=p.clone().add(V(-dir*.22,-2.19,0))
       rod(p,foot,.045,coal)
       put(cube,coal,foot.x,foot.y,foot.z,2.51,.13,.56)
       put(cube,red,foot.x,foot.y+.31,foot.z+dir*.22,2.45,.49,.084)
       for(const side of [-1,1]){
        const strut=foot.clone().add(V(side*1.19,0,0))
        rod(strut,p.clone().add(V(0,-.63,0)),.044,black)
        rod(strut,strut.clone().add(V(0,-.55,-dir*.44)),.038,black)
       }
      }
     }
    }
    if((z===4||z===0||z===3||z===5)&&!far){
     const cliff=z===4||(z===0&&k<0&&!c.school&&Math.sin(d*.046)>.02)
     if(!cliff&&r<.66)continue
     const size=cliff?4+r*6:.31+q*1.06
     const p=at(d+q*3,k*(w+size+q*4),-.6)
     put(stone,m.rock,p.x,p.y,p.z,size*(1+q*.54),size*(cliff?1.45+q*.85:.49+r*.45),size*(.64+q),.57*r,k*q*4,k*r*.47)
    }
   }
  }

  for(const f of c.features){
   if(f.d<start||f.d>=end)continue
   const {d,x,w,kind}=f,p=at(d,x)
   if(kind==='gate'){
    for(const k of [-1,1])flag(d,x+k*w)
    if(c.school){
     // Trazos rasantes sobre la curva entre puertas, sin volumen ni sombra.
     const previous=c.gates[c.gates.indexOf(f)-1]||{x:0,d:11}
     const path=t=>at(t,previous.x+(x-previous.x)*smooth((t-previous.d)/(d-previous.d)),.027)
     for(let i=0;i<20;i++){
      const dist=d-(d-previous.d)*i/20,a=path(dist)
      const v=path(dist+.25).sub(path(dist-.25))
      put(plane,marker,a.x,a.y,a.z,.093,.47,1,-PI/2+Math.atan2(v.y,Math.hypot(v.x,v.z)),-Math.atan2(v.x,-v.z))
     }
    }
   }else if(kind==='tree')trunk(d,x,.63,8,Math.sign(x))
   else if(kind==='log'){
    const trunkPoint=i=>V(p.x+i,p.y+1.64+.018*i+.051*Math.sin(i*1.3),-d+.067*i+.072*Math.sin(i))
    for(let j=-5;j<5;j++){
     const a=trunkPoint(j*2-.12),b=trunkPoint(j*2+2.12),v=b.clone().sub(a)
     const mid=a.clone().lerp(b,.5)
     instance(bole,m.bark,mid,new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()),V(.317,a.distanceTo(b),.322))
     put(stone,white,mid.x,mid.y+.257,mid.z,1.47,.116+rnd(d+j)*.093,.297,0,-.059,.02)
    }
    for(const k of [-1,1]){
     const foot=at(d,k*8.4,-.5)
     rod(foot,trunkPoint(k*8.8).add(V(0,.79,0)),.44,m.bark)
     put(twig,leaves,foot.x,p.y+1.5,foot.z,-k*4.87,3.1,1,0,.21*k,.05)
     const arm=trunkPoint(k*4.17)
     rod(arm,arm.clone().add(V(k*1.1,1.1,-.52)),.18,m.bark)
    }
    for(const k of [-1,1]){const wrap=trunkPoint(k*3);put(cube,orange,wrap.x,wrap.y,wrap.z,.16,.70,.69,0,-.06,.032)}
   }else if(kind==='rock')put(stone,m.rock,p.x,p.y,-d,w,1.36,w)
   else if(kind==='rail'){
    const deckPoint=u=>V(c.center(u)+x,c.bed(u,x)+.41,-u)
    for(let i=0;i<13;i++){
     const a=deckPoint(d+i),b=deckPoint(d+i+1)
     const yaw=-Math.atan(b.x-a.x),len=1/Math.cos(yaw),angle=Math.atan((b.y-a.y)/len)
     const center=a.clone().lerp(b,.5),rot=new T.Euler(angle,yaw,0,'YXZ')
     const deck=(mat,x,y,z,w,h,l)=>{
      const q=V(x,y,z).applyEuler(rot).add(center)
      put(cube,mat,q.x,q.y,q.z,w,h,l,angle,yaw)
     }
     const length=len/Math.cos(angle)+.15
     deck(red,0,-.323,0,2.39,.566,length)
     deck(black,0,-.039,0,2.44,.083,length)
     for(const k of [-1,1]){
      deck(brushed,1.205*k,-.033,0,.062,.09,length)
      deck(white,.898*k,.004,0,.014,.009,length)
      for(const y of [-.112,-.389])deck(coal,1.202*k,y,.297,.022,.032,.035)
      if(i%4===2)for(const f of [-1,1]){
       const stripe=V(k*1.207,-.255,f*.111).applyEuler(rot).add(center)
       put(cube,white,stripe.x,stripe.y,stripe.z,.022,.395,.094,angle+.48,yaw)
      }
     }
    }
   }else if(kind==='jump'){
    for(const k of [-1,1])flag(d,4.1*k)
    for(let i=0;i<16;i++){
     const a=at(d-.33,i*.55-4.1,.026)
     put(cube,blue,a.x,a.y,a.z,.56,.02,.28,.16)
    }
   }
  }
  // Alpine lodges. The facade, balcony and roof occupy different depths in orbit and follow views.
  function cabin(dist,side,seed){
   const yaw=-Math.atan(c.tangent(dist)) - side*(1.29+.11*rnd(seed))
   const a=at(dist,side*(Math.max(10,c.half(dist))+10.8))
   a.y=c.y(dist,side*(c.half(dist)-.36))-.17
   const cos=Math.cos(yaw),sin=Math.sin(yaw),width=10+rnd(seed+2)*3.5,half=width*.5
   function block(mat,x,y,z,w,h,d,roll=0){
    put(cube,mat,a.x+x*cos+z*sin,a.y+y,a.z-x*sin+z*cos,w,h,d,0,yaw,roll)
   }
   const floors=seed%2?2:3,top=2.69*floors
   block(m.rock,0,-3.11,0,width+.25,7.33,7.2)
   block(timber,0,top/2+.22,0,width,top,7)
   for(let story=0;story<floors;story++){
    const y=story*2.69+.27
    block(black,0,y,3.92,width+.47,.24,1.45)
    block(white,0,y+.135,4.54,width+.56,.12,.35)
    const bays=5,step=width/bays
    for(let col=0;col<bays;col++){
     const x=(col-2)*step
     const lumen=rnd(seed*83+story*5+col)
     block(coal,x,y+1.32,3.506,step*.89,2.18,.079)
     block(lumen<.21?glass:lumen<.66?lantern:hearth,x,y+1.31,3.56,step*.77,1.91,.04)
     block(timber,x,y+1.32,3.61,.083,2.03,.096)
     block(black,x,y+1.73,3.62,step*.81,.069,.093)
     for(const k of [-1,1])block(timber,x+k*.46*step,y+1.31,4.48,.11,2.72,.11)
    }
    for(let i=-11;i<=11;i++)block(timber,i*width/22,y+.57,4.56,.061,.94,.079)
    block(black,0,y+1.01,4.57,width+.2,.096,.142)
    for(const k of [-1,1])for(let j=-1;j<2;j++){
     const z=j*2.19
     block(k===side?gold:lantern,k*(half+.02),y+1.38,z,.066,1.48,1.39)
     block(coal,k*(half+.067),y+1.38,z,.076,1.51,.079)
    }
   }
   for(let row=0;row<12;row++)block(timber,0,top+.25+row*.27,0,width*(1-row/12),.294,6.99)
   const slope=Math.atan(3.3/half),span=(half+.94)/Math.cos(slope)
   for(const k of [-1,1]){
    const x=k*(half+.76)*.5
    block(coal,x,top+1.54,0,span,.35,10.15,-k*slope)
    block(white,x,top+1.84,0,span+.14,.37,10.24,-k*slope)
    block(timber,x,top+1.47,5.14,span,.28,.28,-k*slope)
    for(let n=0;n<14;n++){
     const u=(half+.69)*(n+.5)/14
     block(hearth,k*u,top+3.24-u*Math.tan(slope),5.23,.081,.083,.06)
    }
   }
   block(m.rock,half*.43,top+2.56,-1.64,.86,3.03,1.1)
   block(white,half*.43,top+4.1,-1.64,.95,.12,1.18)
  }
  if(start===0||start<=c.length&&end>c.length){
   const finishLine=start!==0,d=finishLine?c.length:2.4,w=finishLine?10:4.38
   const p=at(d)
   for(const k of [-1,1]){
    if(!finishLine){
     const yaw=-Math.atan(c.tangent(d)*.72)
     // La salida sigue la curva inicial. Conservá el semáforo a la vista
     // desde el casco y dejá espacio al barrido de la cámara de seguimiento.
     const pos=V(k<0?-3.19:w,0,0).applyAxisAngle(V(0,1,0),yaw).add(p)
     const {x,z}=pos,y=c.y(-z,x-c.center(-z))
     put(bole,m.bark,x,y+.83,z,.162,3.51,.162)
     put(stone,white,x,y+2.56,z,.19,.086,.172)
     put(stone,white,x,y-.018,z,.32,.18,.29)
     for(const h of [.64,.71,.78,1.45,2.27]){
      put(pole,h>2?red:brushed,x,y+h,z,.184,.091,.184,.086,yaw,k*.159)
     }
     for(let j=0;j<2;j++){
      const u=V(k*.47,1.42+j*.91,0).applyAxisAngle(V(0,1,0),yaw).add(pos)
      put(fabricGeo,fabric,u.x,y+1.42+j*.91,u.z,k*.98,.205+j*.13,1,0,yaw,-k*.055)
     }
     if(k<0){
      const facing=Math.atan2(-x,-z),dx=Math.sin(facing),dz=Math.cos(facing)
      put(cube,black,x+.165*dx,y+1.946,z+.165*dz,.414,.454,.259,0,facing)
      put(signal,brushed,x+.311*dx,y+1.946,z+.311*dz,.162,.066,.162,Math.PI/2,facing)
      put(signal,lamp,x+.35*dx,y+1.946,z+.35*dz,.129,.018,.129,Math.PI/2,facing)
     }
    }else {
     put(cube,coal,p.x+w*k,p.y+1.81,p.z,.22,6,.22)
     for(let i=0;i<3;i++)put(cube,red,p.x+w*k,p.y+.4+i*.4,p.z,.265,.28,.265)
     put(cube,coal,p.x+k*w,p.y+5.48,p.z,.13,1.36,.13)
     put(cube,black,p.x+k*w,p.y+6.1,p.z,1.77,.82,.32,-.22)
     for(let col=-2;col<=2;col++)for(const row of [-1,1]){
      put(cube,bright,p.x+k*w+.334*col,p.y+6.14+.193*row,p.z+.165-.043*row,.286,.318,.084,-.22)
     }
     for(const j of [-1,1]){
      yield
      cabin(d+j*9.8,k,5+(k+1)*2+(j+1)/2)
     }
     for(const u of [-1,1])put(pole,coal,p.x+k*w+u*.28,p.y+2.4,p.z,.088,5.32,.088)
     for(let n=0;n<9;n++)put(cube,brushed,p.x+k*w,p.y+.36+n*.5,p.z,.77,.057,.079,0,0,n%2?.79:-.79)
     const panorama=at(d+28,k*21,2.67)
     panorama.y=c.y(d+28,k*(c.half(d)-.36))+2.21
     put(plane,lodge,panorama.x,panorama.y,panorama.z,26,13,1,0,-k*.52)
    }
   }
   if(finishLine){
    put(plane,finish,p.x,p.y+4.65,p.z,20.4,2.12,1)
    for(let j=-19;j<20;j++){
     const a=at(d,j*.5,.03)
     put(cube,j%2?red:white,a.x,a.y,a.z,.5,.065,.61,-.19)
    }
   }
  }
  // Snow banks, padded boards and spectator terraces follow the spline outside the riding lane.
  for(let d=Math.max(start,c.length-19);d<Math.min(end,c.length+14);d++){
   if(d%6===0)yield
   for(const k of [-1,1]){
    const x=Math.max(c.half(d),10),y=c.y(d,k*(c.half(d)-.36)),dy=c.y(d+1,k*(c.half(d+1)-.36))-y
    const p=V((c.center(d)+c.center(d+1))*.5+k*(x+.31),y+dy*.5,-d-.5)
    const pitch=Math.atan(dy),yaw=-Math.atan(c.tangent(d)),length=1.11/Math.cos(yaw)
    put(cube,coal,p.x+k*1.4,p.y-1.34,p.z,3.35,2.85,length,0,0)
    put(cube,black,p.x+k*2.19,p.y+.23,p.z,1.54,.74,length,0,0)
    put(cube,red,p.x,p.y+.18,p.z,.09,.36,length,pitch,yaw)
    put(cube,orange,p.x,p.y+1.064,p.z,.074,.047,length,pitch,yaw)
    for(let i=0;i<6;i++){
     const u=(i-2.5)/6
     put(cube,red,p.x,p.y+.365+i*.116,p.z,.018,.018,length,pitch,yaw)
     put(cube,red,p.x-u*c.tangent(d),p.y+.694-u*dy,p.z+u,.019,.76,.019)
    }
    if(d%3===0){
     put(pole,black,p.x,p.y+.55,p.z,.048,1.26,.048)
     put(pole,gold,p.x,p.y+1.19,p.z,.055,.075,.055)
    }else for(let n=0;n<2;n++)put(cube,white,p.x-.065*k,p.y+.196,p.z+n*.19-.09,.04,.21,.072,.38,yaw)
   }
  }
  for(const [mat,byShape] of bins)for(const [geo,matrices] of byShape){
   const mesh=new T.InstancedMesh(geo,mat,matrices.length)
   for(let i=0;i<matrices.length;i++)mesh.setMatrixAt(i,matrices[i])
   mesh.castShadow=mat!==marker&&mat!==shafts&&mat!==trees&&mat!==lodge&&mat!==leaves
   mesh.receiveShadow=mat!==shafts;mesh.computeBoundingSphere()
   if(mat===shafts)group.userData.shafts=mesh
   if(mat===fabric)mesh.customDepthMaterial=fabricDepth
   group.add(mesh)
  }
  scene.add(group)
  return group
 }
 function free(g){
  g.removeFromParent()
  for(const o of g.children)if(o.isInstancedMesh)o.dispose();else o.geometry.dispose()
 }
 function clear(){previousSector=undefined;stands.hide();for(const g of parts.values())free(g);parts.clear();jobs.clear()}
 function prepare(start,urgent){
  if(parts.has(start)||start>c.length+40)return
  let job=jobs.get(start)
  if(!job){job=section(start);jobs.set(start,job)}
  do{
   const chunk=job.next()
   if(chunk.done){
    parts.set(start,chunk.value);jobs.delete(start)
    return
   }
  }while(urgent)
 }
 function update(course,s,low,waiting=false,lineHelp='Suave'){
  if(course!==c){clear();c=course}
  lamp.color.setHex(waiting?0xff4635:0x57ff81)
  marker.visible=lineHelp!=='Oculta'
  marker.opacity=lineHelp==='Clara'?.86:.38
  stands.update(c,s,low)
  wave.value=s.t
  const pos=Math.floor(s.d/step)*step,visible=low?120:200
  for(const [key,g] of parts)if(key<pos-80||key>pos+320){free(g);parts.delete(key)}
  for(const key of jobs.keys())if(key<pos-80||key>pos+320)jobs.delete(key)
  // Seek and first frame synchronously fill visible ground. Stream two sectors beyond it.
  for(let start=pos-step;start<=pos+visible;start+=step)prepare(start,true)
  // Leave boundary frames free for buffer uploads and disposal, then resume prefetch.
  const deadline=performance.now()+(pos===previousSector?.42:0)
  previousSector=pos
  for(let start=pos+visible+step;start<=Math.min(pos+visible+80,c.length+40);start+=step){
   while(!parts.has(start)&&performance.now()<deadline)prepare(start,false)
  }
  for(const [key,g] of parts){
   g.visible=key>=pos-40&&key<=pos+visible
   if(g.userData.shafts)g.userData.shafts.visible=!low&&key-pos<=80
  }
 }
 // The distant course uses shader variants which may not appear at the starting gate.
 // Compile matching instanced meshes without adding placeholders to the scene.
 const programs=new T.Group()
 for(const [shape,mat] of [[plane,finish],[plane,lodge],[twig,leaves],[pole,m.bark],[cube,m.rock],[cube,bright],[pole,gold],[plane,shafts]]){
  programs.add(new T.InstancedMesh(shape,mat,1))
 }
 return {update,clear,spectators:stands.crowd,finishMap:finish.map,programs}
}
