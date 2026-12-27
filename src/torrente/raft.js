import * as T from 'three'
import {light,bounce} from './lighting.js'
import {handline} from './handline.js'
import {pennant,checkers} from './cloth.js'
import {surfaceLevel} from './waves.mjs'
import {grid,object} from './land.js'
import {centre,river,gates,length,rng} from './course.mjs'
const {cos,sin,abs,PI}=Math
const V=(...p)=>new T.Vector3(...p)
function cord(group,points,r,material,segments=36){
 return object(group,new T.TubeGeometry(new T.CatmullRomCurve3(points),segments,r,9,false),material)
}
export function raft(scene,U){
 const boat=new T.Group()
 scene.add(boat)
 U.hullColor={value:new T.Vector3(.97,.304,.034)}
 const rubber=new T.ShaderMaterial({
  uniforms:U,side:T.DoubleSide,
  vertexShader:bounce+`
  varying vec3 N,P,bounced;
  varying vec2 q;
  void main(){
   q=uv;N=mat3(modelMatrix)*normal;
   P=(modelMatrix*vec4(position,1.)).xyz;
   bounced=indirectLight(P,N);
   gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`,
  fragmentShader:light+`
  varying vec3 N,P,bounced;
  varying vec2 q;
  uniform sampler2D grain;
  uniform vec3 hullColor;
  uniform float dark,time,saturation,rush;
  void main(){
   vec3 eye=normalize(cameraPosition-P);
   vec3 n=normalize(N);if(dot(n,eye)<0.)n=-n;
   float u=abs(q.x),v=q.y;
   vec2 tube=vec2(q.x*.76,v*.267);
   vec2 pad=abs(vec2((u-1.085)*.72,(v-1.73)*.267))-vec2(.067,.142);
   float edge=length(max(pad,0.))+min(max(pad.x,pad.y),0.)-.041;
   float band=1.-smoothstep(-.002,.002,edge);
   float weld=abs(fract(u*1.73+.07)-.5);
   float seam=abs(weld-.024);
   vec2 bias=mat2(.8,.6,-.6,.8)*tube;
   vec4 dirt=texture2D(grain,bias*1.66);
   vec4 fine=texture2D(grain,tube*3.9);
   vec3 base=mix(hullColor,vec3(.073,.087,.095),band);
   vec2 warp=tube*1160.;
   float weave=sin(warp.x)*sin(warp.y)*exp(-.15*length(fwidth(warp)));
   float scuff=texture2D(grain,bias*vec2(1.52,24.)).r;
   float rub=smoothstep(.48,.78,dirt.r)*smoothstep(.65,.88,scuff);
   base*=.966+.058*dirt.r+.044*(fine.a-.5)+.052*weave;
   // Roce oblicuo de los remos. El tejido claro sólo aflora en los
   // cortes secos, no sobre el refuerzo ni en la soldadura.
   vec2 drag=mat2(.91,.414,-.414,.91)*tube;
   float scratch=texture2D(grain,drag*vec2(1.4,37.)+.19*dirt.rb).r;
   float close=1.-smoothstep(.002,.012,length(fwidth(tube)));
   float nick=smoothstep(.59,.81,scratch)*smoothstep(.39,.75,dirt.r)*close;
   float chafe=(.81*rub+.67*nick)*(1.-.79*band)*smoothstep(.002,.009,seam);
   base+=vec3(.163,.12,.076)*chafe*(1.-.51*saturation);
   base*=1.-.17*nick-.071*smoothstep(.41,.74,dirt.r);
   base*=1.-.18*exp(-seam*415.)-.25*exp(-abs(edge)*258.);
   base+=.042*exp(-abs(edge+.009)*540.);
   vec3 sun=sunlight;
   float lit=sunAt(P,n);
   float ridge=sign(weld-.024)*exp(-seam*171.);
   n=normalize(n+.019*(dirt.gba-.5)+.042*(fine.gba-.5)+vec3(.101*ridge,0.,0.));
   float fres=pow(1.-max(0.,dot(n,eye)),3.);
   float diff=dot(n,sun);
   float wet=smoothstep(.32,.76,fine.r*.63+dirt.r*.37);
   vec2 run=tube*vec2(3.3,.82)-vec2(.012,.086)*time;
   vec4 trickle=texture2D(grain,run+.04*dirt.r);
   float film=clamp(.34*saturation+.56*rush+.79*smoothstep(.45,.67,trickle.r+.16*(dirt.r-.5))*saturation,0.,1.);
   n=normalize(n+film*.093*(trickle.gba-.5));
   vec3 ref=reflect(-eye,n);
   float light=max(dot(ref,sun),0.);
   float top=smoothstep(.21,.94,n.y);
   vec3 col=base*(vec3(.49,.41,.39)+min(bounced,vec3(.05))*.55+max(0.,diff)*.51*lit+.42*top);
   col+=vec3(.69,.86,1.)*(.041*top+.39*fres+.114*wet*top)*smoothstep(-.14,.32,ref.y);
   col+=lit*vec3(1.,.91,.79)*(.18*pow(light,26.)+(.48+wet*.84)*pow(light,136.)+.021*weave);
   col*=1.-.18*film;
   float strip=pow(max(0.,dot(ref,normalize(vec3(.18,.84,-.49)))),18.);
   col+=vec3(.63,.88,.98)*film*(.12*top+strip*.62+.19*fres+.24*wet*top);
   col+=lit*vec3(1.,.94,.84)*film*pow(light,190.)*1.4;
   // Gotas en el tubo: lado a la sombra y reflejo del cielo en el
   // mismo menisco. El caucho sigue mojado al salir de una rompiente.
   vec2 site=tube*56.;
   vec2 cell=floor(site);
   vec3 hash=fract(cell.xyx*.1031);hash+=dot(hash,hash.yzx+33.33);
   vec2 noise2=fract((hash.xx+hash.yz)*hash.zy);
   vec2 bead=(fract(site)-.5-.59*(noise2-.5))*vec2(1.,.81);
   float radius=.041+.138*noise2.y;
   float aa=min(.19,length(fwidth(site))*.46);
   float liquid=(1.-smoothstep(radius-aa,radius+aa+.001,length(bead)))*
    smoothstep(.33,.91,noise2.x+film*.78)*close*min(1.,saturation+.19);
   col*=1.-liquid*.39;
   col+=vec3(.55,.71,.81)*liquid*exp(-54.*length(bead+radius*vec2(.36,.29)))*(.38+lit);
   col+=vec3(.11,.085,.052)*nick*strip;
   float rope=1.67+.19*sin(3.14159*clamp(u/1.08,0.,1.));
   col*=1.-.52*exp(-abs(v-rope)*14.);
   col*=1.-.43*exp(-length(vec2(min(u,abs(u-1.08)),(v-1.76)*.34))*14.);
   col*=smoothstep(-.65,1.42,v)*.56+.44;
   col=mix(col,col*vec3(.48,.63,.8)+vec3(.015,.03,.045),dark);
   gl_FragColor=vec4(radiance(col),1.);
  }`
 })
 const pvc=new T.MeshStandardMaterial({color:0x232a2e,roughness:.53})
 const silver=new T.MeshStandardMaterial({color:0xdde7eb,roughness:.24,metalness:.37})
 const black=new T.MeshStandardMaterial({color:0x111417,roughness:.42})
 const thread=new T.MeshStandardMaterial({color:0x565146,roughness:.59})
 // Elliptical bow with parallel side tubes. v runs around the cross-section.
 function point(u,v,r=.267){
  // The rider can look back over the side during a recovery. Continue
  // the parallel tubes around the stern and close the far end of the deck.
  const rear=abs(u)>PI/2+1.36
  const arc=rear?PI+1.36-abs(u):Math.min(abs(u),PI/2)
  const a=arc*Math.sign(u),d=Math.min(1.36,Math.max(0,abs(u)-PI/2))
  return V((.846+r*cos(v))*sin(a),.202+.091*cos(a)**2+r*sin(v),-.68+(rear?1:-1)*(.729+r*cos(v))*cos(a)+d)
 }
 const skin=grid(324,56,(a,b)=>point((a-.5)*(2*PI+2.72),(.5-b)*2*PI).toArray())
 const uv=skin.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)-.5)*(2*PI+2.72),(uv.getY(i)-.5)*2*PI)
 object(boat,skin,rubber)
 // Recessed inflation valve seated along the inside normal of the port tube.
 const port=new T.Group(),a=-.59,v=2.27
 port.position.copy(point(a,v,.265))
 port.quaternion.setFromUnitVectors(V(0,1,0),point(a,v,.29).sub(point(a,v,.26)).normalize())
 boat.add(port)
 for(const [r,h,y,mat,sides] of [[.067,.009,0,pvc,40],[.049,.009,.006,black,40],[.043,.016,.014,thread,28],[.036,.011,.022,pvc,32],[.027,.009,.026,black,28]]){
  const ring=object(port,new T.CylinderGeometry(r,r*1.02,h,sides),mat)
  ring.position.y=y
 }
 object(port,new T.BoxGeometry(.056,.009,.011),pvc).position.y=.032
 cord(port,[V(-.042,.012,0),V(-.069,.015,.035),V(-.022,.014,.062),V(0,.026,.036)],.003,black,16)
 const deck=object(boat,new T.BoxGeometry(1.24,.092,2.41),black)
 deck.position.set(0,.074,0)
 for(let i=-4;i<=4;i++){
  const mat=i%2?pvc:black
  const floor=object(boat,new T.CylinderGeometry(.095,.095,2.38,24),mat)
  floor.rotation.x=PI/2;floor.position.set(i*.137,.048,0)
 }
 for(const k of [-1,1])for(const a of [.43/1.73,1.43/1.73,2.43/1.73]){
  const strip=grid(4,30,(u,v)=>point(k*a+(u-.5)*.028,v*PI,.27).toArray())
  const suv=strip.attributes.uv
  for(let j=0;j<suv.count;j++)suv.setXY(j,k*a+.019+(suv.getX(j)-.5)*.009,(1-suv.getY(j))*PI)
  object(boat,strip,rubber)
 }
 boat.userData.lines={'-1':{},1:{}}
 const anchors=[-2.69,-1.82,-1.08,0,1.08,1.82,2.69]
 for(const a of anchors){
  const mount=new T.Group();mount.position.copy(point(a,1.72,.269));mount.rotation.y=-Math.max(-PI/2,Math.min(PI/2,a))
  boat.add(mount)
  const patch=object(mount,new T.SphereGeometry(1,28,14),pvc)
  patch.scale.set(.094,.013,.095);patch.rotation.x=-.15
  const loop=object(mount,new T.TorusGeometry(.053,.009,10,32),silver)
  loop.rotation.x=.77;loop.position.set(0,.032,.037)
  const tr=object(mount,new T.CylinderGeometry(.025,.025,.087,16),black)
  tr.rotation.z=PI/2;tr.position.set(0,.018,-.012)
 }
 for(let k=0;k<anchors.length-1;k++){
  const strands=[[],[],[]],line=[]
  for(let i=0;i<=150;i++){
   const t=i/150,a=anchors[k]*(1-t)+anchors[k+1]*t
   const v=1.67+.19*sin(t*PI)
   const p=point(a,v,.29+.019*abs(cos(t*PI))**22)
   line.push(p)
   for(let j=0;j<3;j++){
    const b=t*PI*31+j*PI*2/3
    strands[j].push(p.clone().add(V(sin(a)*cos(b),sin(b),-cos(a)*cos(b)).multiplyScalar(.008)))
   }
  }
  const core=cord(boat,line,.013,black,60)
  const braids=strands.map((s,i)=>cord(boat,s,.0079,i===1?thread:black,185))
  if(abs(anchors[k])===1.82||abs(anchors[k+1])===1.82){
   const side=Math.sign(anchors[k])
   const behind=abs(anchors[k])>1.82||abs(anchors[k+1])>1.82
   boat.userData.lines[side][behind?'aft':'bow']=handline(side,core,braids,behind)
  }
 }
 const random=rng(251)
 const drops=new T.InstancedMesh(new T.SphereGeometry(1,8,5),new T.MeshPhongMaterial({color:0xa7def4,transparent:true,opacity:.44,specular:0xffffff,shininess:17}),750)
 const bead=new T.Object3D()
 for(let i=0;i<drops.count;i++){
  const a=(random()-.5)*3.67,v=1.1+random()*1.63,r=.0009+.0054*random()**4
  bead.position.copy(point(a,v,.267))
  bead.scale.set(r,r*.65,r*1.16)
  bead.updateMatrix();drops.setMatrixAt(i,bead.matrix)
 }
 boat.add(drops)
 return boat
}

// A single turned profile keeps the bumper, socket and mast watertight.
// Heights are local to the waterline, including on the scaled finish markers.
function buoyBody(){
 const profile=[
  [0,-.48],[.13,-.47],[.218,-.32],[.28,-.13],[.302,.13],
  [.314,.139],[.315,.189],[.309,.205],[.298,.211],
  [.285,.289],[.253,.359],[.206,.415],[.146,.459],
  [.126,.47],[.122,.497],[.134,.507],[.134,.55],[.125,.568],
  [.091,.576],[.085,.594],[.073,1.342],[.079,1.35],
  [.079,1.524],[.072,1.531],[.069,1.729],
  [.074,1.735],[.074,1.776],[.036,1.797],[.026,1.809],
  [.026,2.158],[.038,2.17],[.034,2.192],[0,2.202]
 ]
 return new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),32)
}

function markerMaterial(U,cloth){
 return new T.ShaderMaterial({
  uniforms:U,side:cloth?T.DoubleSide:T.FrontSide,defines:cloth?{PENNANT:1}:{},
  vertexShader:`
   varying vec3 P,N;
   varying vec2 st;
   varying float h;
   void main(){
    P=(modelMatrix*vec4(position,1.)).xyz;
    N=normalize(mat3(modelMatrix)*normal);
    h=position.y;st=uv;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
   }`,
  fragmentShader:light+`
   varying vec3 P,N;
   varying vec2 st;
   varying float h;
   uniform sampler2D grain;
   uniform float dark;
   float band(float a,float b){
    float w=max(.001,.55*fwidth(h));
    return smoothstep(a-w,a+w,h)-smoothstep(b-w,b+w,h);
   }
   void main(){
    vec3 n=normalize(N),V=normalize(cameraPosition-P);
    float lit=sunAt(P,n)*(1.-dark);
    vec3 yellow=vec3(1.,.716,.013);
    vec3 col;
    #ifdef PENNANT
     // Transmitted light picks out folds in the ripstop fabric.
     float through=abs(dot(n,sunlight));
     float face=abs(dot(n,V));
     vec2 hem=min(st,1.-st);
     float border=smoothstep(.014,.053,min(hem.x,hem.y));
     float weave=texture2D(grain,st*2.4).r;
     col=yellow*(.29+.69*through+.22*face+.17*lit)*(.84+.23*weave);
     col*=mix(.51,1.,border)*smoothstep(-.05,.11,st.x);
     col+=vec3(.16,.13,.014)*smoothstep(22.,67.,distance(cameraPosition,P))*(1.-.72*dark);
    #else
     // Molded vinyl, black rubber protection and a narrow reflective band.
     float rubber=band(.132,.209)+band(.496,.575)+band(1.346,1.528)+step(1.732,h);
     float pin=band(1.791,2.16);
     float tape=band(1.41,1.47);
     vec4 wear=texture2D(grain,vec2(st.x*1.8,h*1.46));
     n=normalize(n+.036*(wear.gba-.5));
     vec3 base=mix(yellow,vec3(.012,.019,.023),rubber);
     base=mix(base,vec3(.72,.77,.74),tape+.72*pin);
     float sky=clamp(.5+.5*n.y,0.,1.);
     float wrap=max(0.,dot(n,normalize(vec3(.86,.6,.43))));
     vec3 fill=mix(vec3(.16,.24,.29),vec3(.51,.59,.71),sky);
     fill+=vec3(.46,.42,.29)*wrap;
     col=base*(fill+.88*lit*max(0.,dot(n,sunlight)))*(.89+.15*wear.r);
     float rim=pow(1.-clamp(dot(n,V),0.,1.),4.);
     vec3 R=reflect(-V,n);
     float sheen=pow(max(0.,dot(R,normalize(vec3(.75,.41,.53)))),13.);
     float sun=pow(max(0.,dot(R,sunlight)),52.)*lit;
     col+=vec3(.65,.84,1.)*(.14*rim+.29*sheen+1.5*sun)*(1.-.78*rubber+pin);
     col*=.33+.67*smoothstep(-.07,.27,h+.035*(wear.r-.5));
     col*=1.-.24*exp(-abs(h-.575)*57.);
     // Only the retroreflective strip returns a strong highlight in caves.
     col+=tape*(.26+dark*1.13)*pow(max(0.,dot(n,V)),2.);
    #endif
    col*=mix(vec3(1.),vec3(.51,.62,.78),dark);
    gl_FragColor=vec4(col,1.);
   }`
 })
}

export function slalom(scene,U){
 const fabric=markerMaterial(U,true),finish=checkers()
 const buoy=new T.Group()
 object(buoy,buoyBody(),markerMaterial(U,false))
 const poles=[]
 for(const gate of [...gates,{s:length,w:11,u:0}]){
  const {s,u,w}=gate
  for(const side of [-1,1]){
   const m=buoy.clone()
   m.scale.x=side
   m.position.set(centre(s)+u+side*w,river(s),-s)
   if(s===length)m.scale.multiplyScalar(2.7)
   const wave=pennant(m,s===length?finish:fabric,s+side)
   scene.add(m);poles.push({s,m,side,wave,x:u+side*w})
  }
 }
 return f=>{
  for(const b of U.rayBuoy.value)b.w=0
  const gate=gates[f.next],s=gate?.s??length
  U.nearestGate.value.set(centre(s)+(gate?.u??0),gate?.w??11,s,gate?1:2.7)
  for(const {s,m,side,wave,x} of poles){
   m.visible=s-f.s<121&&s-f.s>-.27
   if(m.visible){
    const heel=surfaceLevel(x-.32,s,f.t)-surfaceLevel(x+.32,s,f.t)
    m.rotation.z=.054*sin(f.t*3.8+s+side)-.52*heel
    m.position.y=river(s)+surfaceLevel(x,s,f.t)*.87-.026
    if(s===U.nearestGate.value.z){
     U.rayBuoy.value[side<0?0:1].set(m.position.x,m.position.y,m.position.z,Math.abs(m.scale.x))
    }
    wave(f.t)
   }
  }
 }
}
