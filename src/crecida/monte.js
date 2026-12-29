import * as T from 'three'
import {center,delta,ground,grade,FIN,RIO,seed,smooth,clamp,obstacles} from './trayecto.js'
import leaves from './monte.png'
import dirt from '../liza/pack/barro_c.webp'
import bump from '../liza/pack/barro_n.jpg'
import grass from '../liza/pack/hierba_c.webp'
import bark from '../liza/pack/corteza_c.webp'
import planks from '../liza/pack/tabla_c.webp'
import stone from '../liza/pack/piedra_c.webp'
const {abs,cos,sin,PI}=Math
export async function maps(){
  const loader=new T.TextureLoader(),maps={}
  await Promise.all(Object.entries({leaves,dirt,bump,grass,bark,planks,stone}).map(async([key,url])=>{
    const t=await loader.loadAsync(url)
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=key==='dirt'?8:2
    if(key!=='bump')t.colorSpace=T.SRGBColorSpace
    maps[key]=t
  }))
  return maps
}
const perlin=`
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
  vec2 a=floor(p),b=fract(p); b=b*b*(3.-2.*b);
  return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
}
float canopy(vec2 p){return noise(.22*p)*.6+noise(.73*p)*.22+noise(2.6*p)*.12+noise(7.*p)*.06;}
`
// Low, wind-driven spray in world space. One draw call, no overlaid
// camera quad. The forest, banks and branches occlude each pocket.
function spray(root,U){
  const rnd=seed(631),positions=[],tex=[],ids=[]
  for(let s=2;s<FIN;s+=4+rnd()*5){
    const side=rnd()<.5?-1:1,x=side*(2.7+rnd()*2.8),h=ground(s,x)
    const size=1.6+2.3*rnd(),half=2.2+3.3*rnd()
    const j=positions.length/3
    for(const y of [0,1])for(const i of [-1,1]){
      positions.push(center(s)+x+i*half,h-.55+size*y,-s+i*.87)
      tex.push((i+1)*.5,y)
    }
    ids.push(j,j+1,j+2,j+2,j+1,j+3)
  }
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geom.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
  geom.setIndex(ids)
  const vapor=new T.Mesh(geom,new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,uniforms:U,
    vertexShader:`
      uniform float time,squall;varying vec2 coord;varying vec3 at;
      void main(){
        coord=uv;at=position;
        at.x+=sin(time*.9+position.z*.42)*.84+uv.y*squall*.73;
        gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
      }`,
    fragmentShader:perlin+`
      uniform float time,squall,flash;uniform vec3 mist;
      varying vec2 coord;varying vec3 at;
      void main(){
        float d=distance(at,cameraPosition);
        float vis=smoothstep(2.,8.,d)*(1.-smoothstep(17.,39.,d));
        if(vis<=.0)discard;
        vec2 uv=at.xy*vec2(.58,1.65)+vec2(.31*at.z-.99*time,time*-.27);
        vec2 xy=2.*coord-1.;
        float envelope=max(0.,1.-dot(xy,xy));
        float density=.64*noise(uv)+.36*noise(uv*2.6+time*.24);
        float alpha=vis*envelope*envelope*(.22+.29*squall)*smoothstep(.14,.89,density);
        gl_FragColor=vec4(mist*(1.19+.49*flash),alpha);
        #include <colorspace_fragment>
      }`
  }))
  vapor.renderOrder=3
  root.add(vapor)
}
function path(t,U,shade){
  const pos=[],uv=[],ix=[]
  const columns=[-78,-50,-36,-26,-21,-18,-15,-13,-11,-9,-8,-7,-6,-5,-4,-3.5,-3,-2.5,-2,-1.5,-1,-.5,0,.5,1,1.5,2,2.5,3,3.5,4,5,6,7,8,9,11,13,15,18,21,26,36,50,78]
  for(let s=-52;s<FIN+53;s+=.6)for(const [i,x] of columns.entries()){
    let n=pos.length/3,k=n-columns.length
    pos.push(center(s)+x,ground(s,x),-s);uv.push(x,s)
    if(k>=0&&i>0)ix.push(k-1,k,n-1,n-1,k,n)
  }
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geom.setIndex(ix)
  const material=new T.ShaderMaterial({uniforms:{...U,barro:{value:t.dirt},relieve:{value:t.bump},pasto:{value:t.grass},shade:{value:shade}},
   vertexShader:`varying vec3 P; varying vec2 st;
   void main(){P=position;st=uv;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
   fragmentShader:perlin+`
   uniform sampler2D barro,relieve,pasto,shade;
   uniform vec3 mist;
   uniform float time,flash,fogRate,squall;
   varying vec3 P; varying vec2 st;
   void main(){
    vec2 p=P.xz;float d=length(P-cameraPosition);
    float edge=abs(st.x)+.96*noise(p*1.2)+.41*noise(p*5.)+.19*noise(p*14.);
    float way=1.-smoothstep(3.18,3.94,edge);
    vec2 u=p*.22+.026*noise(.66*p);
    vec3 alb=texture2D(barro,u).rgb;
    vec3 grad=texture2D(relieve,u).xyz*2.-1.;
    vec3 grass=texture2D(pasto,p*.225).rgb;
    float rut=1.-smoothstep(.12,.72,abs(abs(st.x+.19*sin(p.y*1.8))-1.17));
    float f=canopy(p);
    float basin=.36*sin(.92*st.y+.8*st.x)+.28*cos(.73*st.y-2.1*st.x)+.18*sin(.27*st.y+3.3*st.x);
    // El mismo umbral de profundidad que en footing(). La textura solo ensancha el borde.
    float margin=.037+.076*noise(p*3.4);
    float wet=basin+.32*rut-.45;
    float pool=smoothstep(-margin,margin,wet)*way;
    float light=.45+.9*f+.6*smoothstep(.55,.84,f);
    vec3 soil=vec3(.122,.043,.021)*(.22+4.9*alb.r+.32*noise(2.*p))*(1.-.31*rut);
    vec3 color=mix(grass*vec3(.26,.46,.26)+vec3(.005,.015,.007),soil,way);
    vec3 V=normalize(cameraPosition-P);
    vec2 ripple=mat2(.86,-.51,.51,.86)*p*3.1,cell=floor(ripple);
    float r=hash(cell),age=fract(time*(1.31+.52*r)+r);
    vec2 offset=(vec2(hash(cell+7.),hash(cell+17.))-.5)*.37;
    float rad=length(fract(ripple)-.5-offset);
    float front=rad-age*(.31+.21*r);
    float ring=sin(63.*front)*exp(-abs(front)*16.)*(1.-age)*(1.-smoothstep(.26,.36,rad));
    vec3 N=normalize(vec3(grad.x,1.,grad.y)+pool*vec3(.29*ring,1.,-.2*ring));
    float fres=pow(1.-clamp(dot(V,N),0.,1.),3.);
    float speck=pow(max(0.,dot(N,normalize(vec3(-.3,.65,-sign(V.z)) + V))),14.);
    vec3 reflected=mix(vec3(.033,.066,.072),mist,smoothstep(.34,.65,canopy(vec2(p.x,p.y*.21)+grad.xy*.44+ring*.025)));
    float bank=1.-smoothstep(10.,13.7,abs(st.y-192.));
    float tree=sin(7.5*p.x+1.8*noise(vec2(p.x,st.y*.12))+.096*grad.x+.14*ring);
    reflected*=.72+.28*smoothstep(-.9,.2,tree);
    color*=1.-.22*way*smoothstep(-.22,.02,wet)-.21*bank;
    color=color*light+way*(.019*fres+.083*speck)*vec3(.66,.9,1.);
    color=mix(color,.078*color+reflected*(.14+.68*pow(1.-abs(V.y),2.))+.045*ring,.86*pool);
    float apron=max(1.-smoothstep(4.,7.,abs(st.x)),0.)*smoothstep(4.4,6.8,max(-st.y,st.y-384.));
    float cover=texture2D(shade,vec2(.5+st.x/64.,(st.y+64.)/512.)).r;
    color*=(1.-apron*.77)*(.3+.7*cover);
    // Wind pushes loose spray along the saturated track and backlights
    // the denser pockets under a flash. The footing boundary stays put.
    vec2 drift=vec2(time*.64-.75*cos(.74*time),-.21*time);
    float vapor=noise((p-drift)*vec2(.34,.69));
    float scud=smoothstep(.37,.92,vapor)*(.18+.25*squall)*smoothstep(3.,10.,d)*way;
    float fog=1.-(1.-scud)*exp(-fogRate*fogRate*d*d);
    color+=vec3(.19,.22,.25)*pool*pow(max(0.,ring),2.)*(.66+flash*1.6+squall);
    gl_FragColor=vec4(mix(color*(1.+flash*1.3),mist,fog),1.);
    #include <colorspace_fragment>
   }`})
  return new T.Mesh(geom,material)
}
const tmp=new T.Object3D()
export class Batch{
  constructor(geo,mat){this.geo=geo;this.mat=mat;this.list=[]}
  add(x,y,z,sx,sy,sz,rx=0,ry=0,rz=0,col=0xffffff){
    tmp.position.set(x,y,z);tmp.scale.set(sx,sy,sz);tmp.rotation.set(rx,ry,rz,'YXZ');tmp.updateMatrix()
    this.list.push([tmp.matrix.clone(),new T.Color(col)])
  }
  between(a,b,r,c=0xffffff){
    const v=b.clone().sub(a)
    tmp.position.copy(a).lerp(b,.5);tmp.scale.set(r,v.length(),r)
    tmp.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());tmp.updateMatrix()
    this.list.push([tmp.matrix.clone(),new T.Color(c)])
  }
  finish(root){
    if(!this.list.length)return
    const mesh=new T.InstancedMesh(this.geo,this.mat,this.list.length)
    for(const [i,[m,c]] of this.list.entries()){mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)}
    root.add(mesh)
    return mesh
  }
}
function plant(which){
  // Las hojas ocupan superficies curvas con tallos, en grupos con varios azimuts.
  const geo=new T.PlaneGeometry(1,1,4,3).translate(0,.5,0),p=geo.attributes.position,uv=geo.attributes.uv
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i)
    p.setZ(i,(x*x*.82+.19*y*y)*y)
    uv.setXY(i,(which%2)*.5+.006+.488*uv.getX(i),(which<2?.5:0)+.005+.49*uv.getY(i))
  }
  return geo
}
// Hojas lanceoladas con nervio, caída y curva. Cada mata se arma alrededor de un punto de apoyo.
export function lance(){
  const geo=new T.PlaneGeometry(1,1,4,10),p=geo.attributes.position
  const colors=[]
  for(let i=0;i<p.count;i++){
    const t=p.getY(i)+.5,x=p.getX(i),vein=1.-2.*abs(x)
    p.setXYZ(i,x*(.016+.28*sin(t*PI)**.69),.68*sin(t*2.35)+.027*vein,.1*t+.92*t*t)
    const l=.34+.6*t+.29*vein
    colors.push(l,l,l*.9)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  return geo
}
function wood(){
  const geo=new T.CylinderGeometry(.52,1,1,8,6,true),p=geo.attributes.position,u=geo.attributes.uv
  for(let n=0;n<p.count;n++){
    const y=p.getY(n)+.5,b=1+.53*(1-smooth(y*5))+.1*cos(p.getX(n)*23)
    p.setXYZ(n,p.getX(n)*b+.21*sin(y*6),y,p.getZ(n)*b+.38*sin(y*9));u.setY(n,u.getY(n)*5)
  }
  geo.computeVertexNormals()
  return geo
}
export function forest(root,t,U){
  // Oclusión de los apoyos sobre el camino y las dos riberas, anclada en metros.
  const field=document.createElement('canvas')
  field.width=512;field.height=4096
  const ctx=field.getContext('2d')
  ctx.fillStyle='#fff';ctx.fillRect(0,0,field.width,field.height)
  const patch=document.createElement('canvas');patch.width=patch.height=64
  const brush=patch.getContext('2d'),grad=brush.createRadialGradient(32,32,0,32,32,32)
  grad.addColorStop(0,'#000d');grad.addColorStop(.4,'#0006');grad.addColorStop(1,'#0000')
  brush.fillStyle=grad;brush.fillRect(0,0,64,64)
  function darken(x,s,r){ctx.drawImage(patch,(x+32-r)*8,(s+64-r)*8,16*r,16*r)}
  for(const {kind,s,side} of obstacles){
    if(kind==='roca')for(let j=0;j<7;j++)darken(side*(.74+.49*j),s,1.53)
    if(kind==='tronco')for(let j=0;j<7;j++)darken(side*j*.63,s,1.21)
  }
  const shade=new T.CanvasTexture(field)
  shade.flipY=false
  root.add(path(t,U,shade));spray(root,U)
  const rnd=seed(8149),vary=seed(4291),detail=seed(930),chunks=[]
  const leaf=new T.MeshBasicMaterial({map:t.leaves,alphaTest:.37,side:T.DoubleSide})
  leaf.onBeforeCompile=s=>{
    Object.assign(s.uniforms,U)
    s.vertexShader='uniform float time,squall; varying float sun;\n'+s.vertexShader.replace('#include <project_vertex>',`
      vec4 w=instanceMatrix*vec4(transformed,1.);
      float h=position.y;
      w.x+=h*h*(.067*sin(w.x+time*2.1)+.047*sin(w.z*.61+time*3.3)+(.12+.19*squall)*sin(time*1.1+w.z*.1));
      sun=(.45+.61*h)*(.93+.19*sin(w.x*1.6+w.z*.31)+.19*sin(.8*w.z));
      vec4 mvPosition=viewMatrix*w;
      gl_Position=projectionMatrix*mvPosition;`)
    s.fragmentShader='varying float sun;uniform float flash;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=sun*(1.+flash);')
  }
  const bark=new T.MeshStandardMaterial({map:t.bark,bumpMap:t.bark,bumpScale:.014,roughness:.81})
  bark.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float base=1.-smoothstep(.24,1.04,vMapUv.y+.28*texture2D(map,vMapUv*2.13).r);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.48,.67,.42),base);
    `)
  }
  const stones=new T.MeshLambertMaterial({map:t.stone})
  const trunk=wood(),bough=new T.CylinderGeometry(.28,1,1,6,1,true),rock=new T.DodecahedronGeometry(1,0)
  const atlas=Array.from({length:4},(_,i)=>plant(i))
  const blade=lance(),bladeMat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.42})
  bladeMat.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 leafUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n leafUV=uv;')
    s.fragmentShader='varying vec2 leafUV;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float u=abs(leafUV.x-.5),v=leafUV.y;
      float ribs=(v-.29*u+.056*u*u)*116.;
      float edge=smoothstep(.36,.5,u);
      float vein=1.-smoothstep(.003,.024+fwidth(u),u);
      float lines=sin(ribs)*(1.-smoothstep(.7,3.1,fwidth(ribs)));
      diffuseColor.rgb*=vec3(.83,.94,.81)*(.74+.24*v+.114*lines+.51*vein);
      diffuseColor.rgb+=vec3(.017,.009,.002)*edge*(.6+.4*sin(67.*v));
    `)
  }
  for(let from=-64;from<FIN+64;from+=32){
    const group=new T.Group();root.add(group);chunks.push({from,group})
    const trunks=new Batch(trunk,bark),limbs=new Batch(bough,bark),rocks=new Batch(rock,stones)
    const veg=atlas.map(g=>new Batch(g,leaf))
    const palms=new Batch(blade,bladeMat)
    for(const side of [-1,1]){
      for(let j=0;j<58;j++){
        const s=from+detail()*32,off=side*(3.32+detail()**1.7*9.8)
        if(s<8||s>FIN-8||delta(s)<10.1)continue
        const x=center(s)+off,y=ground(s,off)-.065
        const h=Math.min(abs(off)-2.56,.41+detail()**1.9*1.8)*(delta(s)<11?.6:1)
        darken(off,s,h*.82)
        for(let f=0;f<9;f++){
          const r=h*(.61+.42*detail())
          palms.add(x,y,-s,r,.96*r,r,.42*detail()-.34,2.4*f+s,.32*detail()-.16,f%3?0x436b39:0x67883c)
        }
      }
      for(let i=0;i<98;i++){
        const s=from+32*rnd(),off=side*(4.3+rnd()**1.38*32)
        if(delta(s)<10||((s<6&&s>-17||s>FIN-5&&s<FIN+18)&&abs(off)<8))continue
        const x=center(s)+off,y=ground(s,off)-1.25,z=-s,r=.115+rnd()**1.8*.4,h=10+16*rnd()
        const opening=(.5+.5*sin(s*.118+side*2))*smooth((13-abs(off))/7)
        if(vary()<.78*opening**3)continue
        const fall=(rnd()-.5)*.2
        const orientation=rnd()*6
        darken(off,s,1.12+2.5*r)
        trunks.add(x,y,z,r,h,r,0,orientation,fall,rnd()<.68?0x82766a:0x797c63)
        const count=abs(off)<13?5:2
        for(let n=0;n<count;n++){
          const a=2.4*n+s,bh=4.5+rnd()*6+1.4*n,l=1.23+rnd()*2.55
          const ax=x+cos(a)*l,az=z+sin(a)*l,ay=y+bh+rnd()*1.7
          const anchor=new T.Vector3(0,bh,0).applyEuler(new T.Euler(0,orientation,fall,'YXZ'))
          limbs.between(new T.Vector3(x+anchor.x,y+bh,z+anchor.z),new T.Vector3(ax,ay,az),r*.47,0x786858)
          const k=rnd()<.72?0:1
          veg[k].add(ax,ay-.83,az,4+5*rnd(),2.4+3*rnd(),2,.19+rnd()*.7,a,rnd()-.5,k?0x598272:0x92b4a4)
        }
        if(abs(off)<8){
          for(let n=0;n<4;n++){
            const a=n*1.55+s
            limbs.between(new T.Vector3(x,y+2,z),new T.Vector3(x+cos(a)*r*3,y+.63,z+sin(a)*r*3),r*.71,0x5b4e44)
          }
        }
      }
      for(let i=0;i<268;i++){
        const s=from+rnd()*32,off=side*(2.95+rnd()**1.58*10)
        if(delta(s)<9||((s<4&&s>-15||s>FIN-4&&s<FIN+15)&&abs(off)<6))continue
        const x=center(s)+off,y=ground(s,off)-.06,h=(.38+rnd()*1.22)*clamp((abs(off)-2.6)/1.8,.25)
        if(rnd()<.16)rocks.add(x,y,-s,h*.61,h*.42,h*.8,.3,s,.3,0x717869)
        const patch=.5+.5*sin(s*.62+off*.45)
        if(vary()<.36*patch)continue
        darken(off,s,h*.81)
        const k=rnd()<.24+patch*.61?2:3,a=rnd()*PI,c=new T.Color().setHSL(.23+vary()*.16,.21+vary()*.28,.15+vary()*.22)
        for(let n=0;n<2;n++)veg[k].add(x,y,-s,h*(.94+vary()*.72),h*(.61+vary()*.64),h,.12+.43*vary(),a+n*1.62,(vary()-.5)*.5,c)
        if(vary()<.12&&abs(off)>4.4)veg[1].add(x,y,-s,h*1.3,h*1.91,h,.24,a,.08,0x789d62)
      }
      for(let i=0;i<92;i++){
        const s=from+rnd()*32,off=side*(1.8+rnd()*1.65)
        if(delta(s)<11)continue
        const r=.02+.105*rnd()**2
        rocks.add(center(s)+off,grade(s),-s,r*1.6,r*.57,r,rnd(),s,0,0x98735e)
      }
    }
    for(const b of [trunks,limbs,rocks,palms,...veg])b.finish(group)
  }
  return s=>{for(const c of chunks)c.group.visible=abs(c.from+16-s)<89}
}

export function river(root,U){
  const geo=new T.PlaneGeometry(154,20,180,40).rotateX(-PI/2)
  const mat=new T.ShaderMaterial({uniforms:U,vertexShader:`
    varying vec3 p; uniform float time;
    void main(){p=position;
     p.y+=.052*sin(4.*p.x+time*5.+p.z*3.)+.04*sin(p.z*7.-p.x*1.7-time*4.);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:perlin+`
    varying vec3 p; uniform vec3 mist; uniform float time,flash;
    void main(){
      vec2 q=vec2(p.x+time*3.7,p.z*3.);
      float n=canopy(q*1.5),foam=smoothstep(.66,.83,n+.12*noise(q*8.));
      // Estelas aguas abajo de los dos pilotes de cada tramo del puente.
      float downstream=1.76-abs(p.x);
      float span=abs(mod(p.z+1.,2.)-1.);
      float wake=exp(-4.*abs(span-.13-.24*abs(downstream)))*exp(-abs(downstream)*1.28);
      float impact=sin(85.*length(fract(p.xz*2.7)-.5)-time*19.);
      float streak=smoothstep(.45,.77,canopy(q*vec2(.28,.8)+n));
      vec3 col=mix(vec3(.059,.034,.018),vec3(.135,.214,.215),n*n)+vec3(.32,.34,.33)*foam+.055*streak;
      col+=vec3(.29,.33,.35)*wake*(.34+.66*streak)+.012*impact*foam;
      col*=.57+.43*smoothstep(1.4,3.8,abs(p.x));
      gl_FragColor=vec4(mix(col*(1.+flash),mist,smoothstep(16.,50.,abs(p.x))),1.);
      #include <colorspace_fragment>
    }`})
  const stream=new T.Mesh(geo,mat);stream.position.z=-RIO;root.add(stream)
  return stream
}
