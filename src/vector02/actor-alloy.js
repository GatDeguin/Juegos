import {counter} from './counter.js'
import {rotorWake} from './field-fx.js'
import {moduleOn} from './plates.js'
import {vectorPlate} from './vector-suit.js'
// Geometrías y óptica de la colección, extraídas de la edición 0.1.
// Sin dependencias del controlador, del guardado ni de la escena anterior.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'

const ease=x=>T.MathUtils.smoothstep(x,0,1)
var gripColor = 0xe4e0d9, Os = 6910856, kt = 1054248, Ri = 4279136, Fs = 15926540, Zn = 55551, Qu = 14548991, ed = Math.PI / 2, cx = mergeVertices(new RoundedBoxGeometry(1, 1, 1, 1, 0.2).deleteAttribute("uv"));
function chamfer(i, e) {
  if (!e) return new T.BoxGeometry(...i);
  let t = cx.clone(), n = t.attributes.position, s = t.attributes.normal;
  e = Math.min(e, Math.min(...i) * 0.5);
  for (let r = 0; r < n.count; r++) n.setXYZ(r, Math.sign(n.getX(r)) * (i[0] / 2 - e) + s.getX(r) * e, Math.sign(n.getY(r)) * (i[1] / 2 - e) + s.getY(r) * e, Math.sign(n.getZ(r)) * (i[2] / 2 - e) + s.getZ(r) * e);
  return t;
}
var Assembly = class {
  indices = [];
  pos = [];
  nor = [];
  tint = [];
  add(e, t, n, s) {
    e.rotateX(s[0]).rotateY(s[1]).rotateZ(s[2]).translate(...t);
    let r = new T.Color(n), a = e.attributes.normal, o = e.attributes.position, c = n === Zn || n === Qu ? 1 : 0, l = this.pos.length / 3;
    for (let h = 0; h < (e.index?.count ?? o.count); h++) this.indices.push(l + (e.index ? e.index.getX(h) : h));
    for (let h = 0; h < o.count; h++) this.pos.push(o.getX(h), o.getY(h), o.getZ(h)), this.nor.push(a.getX(h), a.getY(h), a.getZ(h)), this.tint.push(r.r, r.g, r.b, c);
    e.dispose();
  }
  box(e, t, n, s = 0, r = 0, a = 0, o = 0) {
    this.add(chamfer(t, s), e, n, [r, a, o]);
  }
  dial(e, t, n, s, r = 12, a = ed, o = 0) {
    this.add(new T.CylinderGeometry(t, t * 1.06, n, r), e, s, [a, 0, o]);
  }
  mesh(e) {
    let t = new T.BufferGeometry();
    if(this.joints)t.setAttribute("hinges",new T.Float32BufferAttribute(this.joints,4));
    return t.setAttribute("position", new T.Float32BufferAttribute(this.pos, 3)), t.setAttribute("normal", new T.Float32BufferAttribute(this.nor, 3)), t.setAttribute("tint", new T.Float32BufferAttribute(this.tint, 4)), t.setIndex(this.indices), new T.Mesh(t, e);
  }
};
function gauntletFinish() {
  const mat=new T.ShaderMaterial({ uniforms: { spark: { value: 0 }, idle: { value: 0 }, grasp:{value:0}, alloy:{value:vectorAlloy()} }, vertexShader: `
    attribute vec4 tint;
    attribute vec4 hinges;
    uniform float grasp;
    varying vec4 base;
    varying vec3 eye, normalV,local,edgeN;
    mat2 bend(float r){float c=cos(r),s=sin(r);return mat2(c,s,-s,c);}
    void main(){
      vec3 joint=position,dir=normal;
      if(hinges.x>0.){
        // Aplicar primero la falange distal y después la intermedia.
        if(hinges.z>0.){
          mat2 endJoint=bend(.56*grasp);
          joint.yz=hinges.zw+endJoint*(joint.yz-hinges.zw);
          dir.yz=endJoint*dir.yz;
        }
        mat2 nearJoint=bend(grasp);
        joint.yz=hinges.xy+nearJoint*(joint.yz-hinges.xy);
        dir.yz=nearJoint*dir.yz;
      }
      vec4 p=modelViewMatrix*vec4(joint,1.);
      gl_Position=projectionMatrix*p;
      base=tint;
      eye=-p.xyz;
      normalV=normalMatrix*dir;
      local=position.xyz;edgeN=dir;
    }`, fragmentShader: `
    varying vec4 base;
    varying vec3 eye, normalV,local,edgeN;
    uniform float spark,idle;
    ${vectorSurface}
    void main(){
      vec3 n=normalize(normalV),v=normalize(eye);
      // Grano blando en el guante, esmalte satinado en los nudillos.
      float soft=1.-smoothstep(.031,.149,max(base.r,max(base.g,base.b)));
      vec2 data=machining(local*.073,normalize(edgeN),n,.24-.12*soft);
      vec3 refl=reflect(-v,n);
      float side=pow(1.-max(0.,dot(n,v)),2.);
      float key=max(0.,dot(n,vec3(-.63,.74,.23)));
      float red=pow(max(0.,dot(n,vec3(.92,.25,-.28))),2.);
      float card=smoothstep(.88,.99,dot(refl,vec3(-.21,.87,.44)));
      float stripe=1.-smoothstep(.02,.22,abs(refl.y-.28*refl.x-.65));
      float cool=max(0.,dot(n,vec3(-.55,.80,-.22)));
      float ao=clamp(.70+local.z*.138,.25,1.);
      vec3 bounce=vec3(.081,.133,.231)+vec3(.72,.76,.85)*key;
      vec3 rim=vec3(.12,.52,1.)*cool*cool*(.39+.91*side);
      vec3 hot=vec3(.97,.086,.034)*red;
      vec3 finish=base.rgb*bounce*ao+rim+hot+vec3(.63,.79,1.)*(.083*stripe+.6*card+.089*side);
      // VZ_SURFACE
      float wear=clamp(.22*data.y,0.,.35)*(1.-.87*soft);
      finish=mix(finish,vec3(.28,.32,.36),wear)*(.79+.29*data.x);
      finish+=steelKey(n,v,normalize(vec3(-.6,.71,.25)),.41+.19*data.x+.18*soft,vec3(.037));
      vec2 warp=vec2(local.x+.58*local.y,local.x-.61*local.y)*12.;
      vec2 fade=1.-smoothstep(vec2(.4),vec2(2.8),fwidth(warp));
      float knit=dot(fade,sin(warp));
      vec3 cloth=base.rgb*(.47+.69*key+.27*cool)+.022*vec3(.71,.77,.89)*side;
      finish=mix(finish,cloth*ao*(1.+.057*knit),.71*soft);
      finish=mix(finish,finish*vec3(1.,.97,.91)+base.rgb*(.084+.095*side),1.-soft);
      finish*=.932+.104*smoothstep(-.74,.14,local.x);
      // Las caras internas del guante reciben menos luz junto al puño.
      float occluded=(1.-smoothstep(-.72,.27,local.z))*(1.-smoothstep(.9,2.7,abs(local.x)));
      finish*=1.-.42*occluded;
      if(base.r>.802 && base.b<.005)finish=finish*vec3(.74,.24,.29)+vec3(.135,.002,.004);
      if(base.g>.58&&base.b>.53)finish+=vec3(.17,.155,.14)*(1.-.57*occluded);
      finish+=vec3(.052,.36,.91)*spark*(.065+side*.74);
      if(base.w>.5){
        float visor=local.y+4.167-.23*local.x+.21*refl.y;
        float glint=1.-smoothstep(.03,.095+fwidth(visor),abs(visor));
        finish=base.rgb*(.79+idle*.065-.24*side)+spark*vec3(.55,1.,1.);
        finish+=vec3(.47,.70,.82)*(.21*glint+.12*stripe);
      }
      gl_FragColor=vec4(finish,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  mat.userData.vzSurface=`
   float shelter;
   vec3 incident=vzRadiance(eye,n,shelter);
   vec3 hue=(incident+.038)/(.038+dot(incident,vec3(.29,.58,.13)));
   finish*=mix(vec3(.85),clamp(hue,.28,1.87),.69);
   finish+=base.rgb*incident*ao+incident*(.055+.12*pow(1.-clamp(dot(v,n),0.,1.),2.));
  `
  mat.defaultAttributeValues.hinges=[0,0,0,0];
  return mat;
}
function palmGeometry(auxiliary=false) {
  let i = new Assembly();
  i.box([-3.636, -1.467, -0.414], [3.641, 5.022, 2.736], kt, 1.19, 0, -0.081, -0.394), i.box([-4.262, -1.776, 0.214], [2.364, 4.235, 1.544], Ri, 0.645, 0, -0.191, -0.402), i.box([-4.675, -1.778, 0.719], [1.492, 2.897, 1.009], gripColor, 0.418, 0, -0.24, -0.418), i.box([-4.853, -1.731, 1.21], [0.417, 1.885, 0.114], Fs, 0, 0, -0.238, -0.412), i.box([0, -0.1, -0.1], [8.44, 9.23, 3.34], kt, 1.12), i.box([0,
  -0.26, 1.03], [8.29, 7.78, 2.12], Ri, 0.845), i.box([0, -0.23, 1.35], [7.71, 7.18, 1.82], gripColor, 0.88), i.box([0, -0.25, 2.226], [6.412, 1.36, 0.143], Fs, 0, 0, 0, -0.29);
  for (let e of [-1, 1]) {
    i.box([e * 3.945, -0.207, 0.714], [0.77, 6.77, 1.842], Os, 0.34, 0, e * 0.22, -e * 0.111), i.box([e * 1.923, 3.281, 0.86], [3.69, 1.89, 1.96], gripColor, 0.634, -0.23, -e * 0.138, -e * 0.09), i.box([e * 2.314, 3.184, 1.808], [1.946, 0.284, 0.216], kt, 0.081, -0.23, -e * 0.138, -e * 0.09), i.box([e * 2.314, 3.264, 1.936], [1.226, 0.123, 0.087], Zn, 0, -0.23, -e * 0.138, -e * 0.09), i.box([e * 3.885,
    0.167, 1.214], [0.494, 3.639, 1.23], kt, 0.21, 0, e * 0.28, -e * 0.111), i.box([e * 3.739, 0.222, 1.768], [0.214, 2.546, 0.248], Zn, 0, 0, e * 0.28, -e * 0.111);
    for (let t of [-2.494, 2.1]) i.dial([e * 2.843, t, 2.254], 0.183, 0.102, Ri, 8), i.box([e * 2.843, t, 2.316], [0.214, 0.074, 0.032], kt, 0, 0, 0, 0.821);
  }
  if(auxiliary){
    // La base del módulo apoya sobre un rebaje con orejetas remachadas.
    i.box([0,-.37,2.19],[6.91,8.27,.25],kt,.113)
    for(const side of [-1,1]){
      i.box([3.16*side,-.37,2.51],[.61,4.98,.75],Ri,.22)
      for(const j of [-1,1]){
        i.box([3.13*side,-.37+1.75*j,2.87],[.83,.73,.33],Os,.105)
        i.dial([3.13*side,-.37+1.75*j,3.08],.175,.162,kt,8)
      }
    }
    return i
  }
  i.dial([0, -0.299, 2.26], 2.577, 0.386, kt, 10), i.dial([0, -0.299, 2.44], 2.313, 0.304, Ri, 10), i.dial([0, -0.299, 2.563], 2.043, 0.271, kt, 24), i.dial([0, -0.299, 2.68], 1.872, 0.246, Zn, 28), i.dial([0, -0.299, 2.76], 1.658, 0.223, kt, 24), i.dial([0, -0.299, 2.889], 1.39, 0.298, 20925, 10), i.dial([0, -0.299, 2.984], 0.962, 0.316, Zn, 10), i.dial([0, -0.299, 3.116], 0.514, 0.182, Qu, 6);
  for (let e = 0; e < 4; e++) i.box([e * 0.48 - 0.72, -3.027, 2.253], [0.237, 0.438, 0.094], kt, 0, 0, 0, -0.208);
  for (let e = 0; e < 10; e++) {
    let t = e * 0.2 * Math.PI;
    i.box([2.154 * Math.cos(t), -0.299 + 2.154 * Math.sin(t), 2.61], [0.113, 0.313, 0.086], e % 2 ? Os : Zn, 0, 0, 0, t);
  }
  return i;
}
function fingerGeometry(i) {
  let e = new Assembly(), t = i === 4, n = [1.89, 1.974, 1.9, 1.68, 2.04][i], s = t ? [2.464, 2.344, 2.381] : [3.684, 2.45, 2.18], r = t ? [-0.112, -0.682, -1.311] : [0.035, -0.359 - i * 0.109, -0.973 - i * 0.135], a = 0, o = 0;
  const hinge1=[s[0]*Math.cos(r[0]),s[0]*Math.sin(r[0])];
  const hinge2=[hinge1[0]+s[1]*Math.cos(r[1]),hinge1[1]+s[1]*Math.sin(r[1])];
  e.joints=[];
  for (let c = 0; c < 3; c++) {
    let l = r[c], h = Math.cos(l), d = Math.sin(l), u = s[c], f = n * (1 - c * 0.103), g = (y, m) => [0, a + y * h - d * m, o + y * d + h * m];
    // Fuelles oscuros entre segmentos. Los herrajes se mueven con su
    // falange en el mismo lote que el guante, también al soltar la celda.
    e.dial([0,a,o],f*.505,f*.993,kt,14,0,ed)
    e.box(g(u*.5,0),[f*.961,u+.302,f*.895],kt,.63,l)
    e.box(g(u*.492,f*.215),[f*.992,u*.903,f*.732],c===1?Ri:gripColor,.51,l)
    if(c===0){
      e.box(g(-.208,.26),[f*.942,1.642,1.91],Os,.383,-.377)
      e.box(g(-.172,1.082),[f*.672,.583,.47],kt,.14,-.377)
      e.box(g(-.148,1.31),[f*.444,.206,.079],Zn,0,-.377)
      e.box(g(u*.60,f*.577),[f*.725,t?.44:.58,.095],Fs,.04,l,0,-.21)
    }else{
      const axle=g(0,0)
      for(const sign of [-1,1]){
        axle[0]=sign*f*.501
        e.dial(axle,f*.251,.081,Os,10,0,ed)
        axle[0]=sign*f*.529
        e.dial(axle,f*.152,.082,kt,8,0,ed)
      }
      e.box(g(u*.56,f*.579),[f*.654,.194,.08],kt,.031,l)
      if(c===1)e.box(g(u*.334,f*.57),[f*.678,.15,.099],Zn,0,l)
      else e.box(g(u-.11,0),[f*.852,.724,f*.796],Ri,.357,l)
    }
    a+=u*h;o+=u*d
    while(e.joints.length<e.tint.length)e.joints.push(c?hinge1[0]:0,c?hinge1[1]:0,c===2?hinge2[0]:0,c===2?hinge2[1]:0);
  }
  return e;
}
// Una lámina de datos lineales para todos los metales de patrulla.
// RG son las pendientes del relieve, B la aspereza y A la abrasión.
// El filtro piramidal integra las estrías al alejar el arma de cámara.
let vectorAlloyMap
function vectorAlloy(){
  if(vectorAlloyMap)return vectorAlloyMap
  const size=256,mask=size-1,data=new Uint8Array(size*size*4)
  const height=new Float32Array(size*size),rub=new Float32Array(size*size)
  let state=56931
  const roll=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
  const at=(x,y)=>(x&mask)+((y&mask)<<8)
  for(let y=0;y<size;y++){
    const cut=(roll()-.5)*.46
    for(let x=0;x<size;x++)height[at(x,y)]=cut+(roll()-.5)*.24
  }
  for(let j=0;j<214;j++){
    const x=size*roll(),y=size*roll(),angle=(roll()-.5)*(j%4?.34:4.5)
    const u=Math.cos(angle),v=Math.sin(angle),span=4+roll()**3*76
    for(let t=0;t<span;t++){
      const i=at(Math.floor(x+u*t),Math.floor(y+v*t))
      const w=Math.sin(t*Math.PI/span)
      height[i]-=.6*w;rub[i]=Math.max(rub[i],w)
    }
  }
  const byte=f=>Math.max(0,Math.min(255,f))
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=at(x,y)
    data[i*4]=byte(128+139*(height[at(x-1,y)]-height[at(x+1,y)]))
    data[i*4+1]=byte(128+139*(height[at(x,y-1)]-height[at(x,y+1)]))
    data[i*4+2]=byte(141+121*height[i]+34*Math.sin(.0981748*x+.7*Math.sin(.073631*y))*Math.cos(.147262*y))
    data[i*4+3]=255*rub[i]
  }
  const tex=new T.DataTexture(data,size,size)
  tex.name="Vector/NiCr";tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.needsUpdate=true
  return vectorAlloyMap=tex
}
const vectorSurface=`
  uniform sampler2D alloy;
  uniform mat3 normalMatrix;
  vec2 machining(vec3 p,vec3 face,inout vec3 n,float strength){
    vec3 w=face*face;w*=w;w/=max(.0001,w.x+w.y+w.z);
    vec4 a=texture2D(alloy,p.zy),b=texture2D(alloy,p.zx),c=texture2D(alloy,p.xy);
    vec3 delta=(vec3(0.,a.g,a.r)-vec3(0.,.502,.502))*w.x
              +(vec3(b.g,0.,b.r)-vec3(.502,0.,.502))*w.y
              +(vec3(c.r,c.g,0.)-vec3(.502,.502,0.))*w.z;
    vec3 d=normalMatrix*delta;
    n=normalize(n+(d-n*dot(n,d))*strength/max(length(normalMatrix*face),.0001));
    return a.ba*w.x+b.ba*w.y+c.ba*w.z;
  }
  // Lóbulo GGX con visibilidad de Smith correlacionada. Las fuentes
  // extensas tienen una anchura mínima para las piezas subpíxel.
  vec3 steelKey(vec3 n,vec3 v,vec3 l,float rough,vec3 f0){
    vec3 h=normalize(v+l);
    float nl=max(.0,dot(n,l)),nv=max(.025,dot(n,v));
    float nh=max(.0,dot(n,h)),vh=clamp(dot(v,h),0.,1.);
    float a=rough*rough,a2=a*a,q=nh*nh*(a2-1.)+1.;
    float d=a2/(3.141593*q*q);
    float vis=.5/max(.001,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
    vec3 fr=f0+(1.-f0)*pow(1.-vh,5.);
    return fr*(nl*vis*d);
  }
`
// La carcasa, el cerrojo y el bloque de energía se agrupan por
// articulación. Cada arma se crea sólo al equiparla por primera vez.
function vectorArma(tipo) {
  const grupo=new T.Group(),chasis=new Assembly(),carro=new Assembly(),carga=new Assembly(),rotor=new Assembly();
  const corta=tipo===0,larga=tipo===1,ancha=tipo===2;
  const color=[0x20242a,0x34c5a9,0xf69024][tipo],grafito=corta?0x14181d:0x222e44,negro=0x090e18,
    plata=0x8b9aa8,laton=0xd98a3e,rojo=0xe23027;
  const largo=[29.6,38,30][tipo],ancho=[5.7,6.3,7.8][tipo],alto=[5.9,6.1,6.3][tipo];
  const metal=gauntletFinish();
  // El eje Z recorre toda la corredera. La oclusión se toma del
  // fresado y los cantos, no de la profundidad de la propia pieza.
  metal.uniforms.service={value:0}
  metal.uniforms.port={value:new T.Vector3(0,alto,-largo)}
  metal.uniforms.socket={value:new T.Vector3(-ancho*.492,alto-1.05,corta?-7.26:-9.57)}
  metal.userData.vzSurface+=`
    finish+=vzSpecular(eye,n,rough)*(.074+.29*chrome+.19*graz)*(1.-.92*rubber)*ao;
  `
  metal.fragmentShader=`
    varying vec4 base;
    varying vec3 eye,normalV,local,edgeN;
    uniform float idle,spark,service;
    uniform vec3 port,socket;
    ${vectorSurface}
    void main(){
      vec3 n=normalize(normalV),v=normalize(eye);
      vec2 surface=machining(local*.079,normalize(edgeN),n,.39);
      vec3 R=reflect(-v,n);
      vec3 a=abs(normalize(edgeN));
      float bevel=smoothstep(.01,.19,1.-max(a.x,max(a.y,a.z)));
      float graz=1.-clamp(dot(n,v),0.,1.);
      float key=max(0.,dot(n,vec3(-.56,.80,.21)));
      float trim=max(0.,dot(n,vec3(.68,.49,-.54)));
      float chrome=smoothstep(.055,.42,base.b)*smoothstep(.04,.16,base.g);
      float rubber=1.-smoothstep(.009,.032,max(max(base.r,base.g),base.b));
      // Marcas fijas en la pieza, atenuadas cuando el píxel abarca
      // varios surcos. Los golpes de luz recorren los cantos al girar.
      float grain=surface.x;
      float wear=clamp(bevel*smoothstep(.41,.82,grain)+surface.y*(.37+.3*bevel),0.,1.);
      float groove=local.y*14.+local.x*8.2+local.z*.39;
      float brush=(.42*sin(groove)+.23*sin(groove*1.58))*(1.-smoothstep(.4,3.1,fwidth(groove)));
      vec3 coat=mix(base.rgb,vec3(.36,.43,.46),wear*.56*(1.-rubber));
      float ao=.76+.17*n.y+.15*key;
      vec3 slotPoint=local-socket;
      vec3 slotEdge=max(abs(slotPoint)-vec3(.92,1.65,2.83),vec3(0.));
      // La junta sigue oscura con el alojamiento vacío. El borde
      // proyecta una sombra corta cuando termina de entrar la batería.
      float pocket=exp(-dot(slotEdge,slotEdge)*1.46);
      ao*=1.-(.53-.18*service)*pocket;
      vec3 diffuse=coat*vec3(.39+.61*key,.46+.61*key,.55+.58*key)*ao;
      float strip=1.-smoothstep(.01,.19,abs(R.y-.21*R.x-.57));
      float slot=1.-smoothstep(.018,.112,abs(R.x+.43*R.y+.67));
      float spec=pow(max(0.,dot(R,vec3(-.31,.87,.38))),21.);
      float edge=pow(graz,3.)*(.34+.59*bevel);
      vec3 light=vec3(.58,.8,1.)*(.26*strip+.61*spec+.38*edge+.55*bevel*key);
      light+=vec3(.99,.46,.16)*(.14*slot+.18*trim*trim);
      float paint=smoothstep(.081,.25,max(base.g-base.r,base.r-base.b));
      float rough=clamp(.44+.26*rubber-.13*chrome+.31*(grain-.49)+.13*surface.y+.126*paint,.26,.84);
      float metalness=(1.-paint)*(1.-rubber)*(.65+.27*chrome);
      vec3 f0=mix(vec3(.04),max(coat,vec3(.095)),metalness);
      vec3 finish=(diffuse*(1.-.34*metalness)+light*(.29+.3*chrome+.15*brush)*(1.-.86*rubber)*(1.-.68*paint))*(.905+.171*grain);
      vec3 sky=normalize(vec3(-.51,.81,.43));
      finish+=steelKey(n,v,sky,rough,f0)*vec3(1.07,1.29,1.58)*ao;
      finish+=steelKey(n,v,normalize(vec3(.71,.51,.68)),max(.39,rough),f0)*vec3(1.27,.58,.22);
      float coatF=.04+.96*pow(graz,5.);
      finish+=paint*(1.-wear)*coatF*(.6*strip+.38*slot+.71*spec)*vec3(.84,.91,1.);
      finish+=vec3(.021,.085,.197)*graz*key;
      // VZ_SURFACE
      vec3 firePos=local-port;
      finish+=vec3(.4,.71,1.)*spark*(.08+edge*.54+trim*.18)*136./(36.+dot(firePos,firePos));
      finish+=vec3(.006,.043,.067)*(.87+.13*idle+.34*service)/(1.+dot(slotEdge,slotEdge)*2.);
      finish*=1.-.27*pocket;
      if(base.w>.5){
        float sweep=smoothstep(-.5,.5,service*8.-(local.z+12.));
        float pane=local.y-port.y-.17*local.z+.53*R.y-.72;
        float glint=1.-smoothstep(.033,.137+fwidth(pane),abs(pane));
        finish=base.rgb*(.81+.06*idle+.32*service*sweep-.24*graz)+vec3(.37,.83,.98)*spark;
        finish+=vec3(.48,.72,.87)*(.27*glint+.16*strip);
      }
      gl_FragColor=vec4(finish,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  grupo.name=["V-9","Fulgor","Trueno"][tipo];
  // Talón de la empuñadura y textura antideslizante.
  chasis.box([0,-1.5,.15],[3.35,11.4,4.23],grafito,.67,-.18);
  for(const lado of [-1,1]){
    chasis.box([lado*1.56,-2,.06],[.61,8.65,3.69],negro,.29,-.18);
    for(let k=0;k<8;k++)chasis.box([lado*1.795,-4.8+.77*k,.74-.135*k],[.34,.39,3.51],Ri,.14,-.18,0,.07*lado);
  }
  chasis.box([0,-6.86,1.05],[4.05,1.1,4.87],grafito,.35,-.18);
  chasis.box([0,2.85,-4],[4.63,2.66,16.5],grafito,.6);
  chasis.box([0,1.2,-7.49],[1.18,3.34,.91],negro,.34,-.31);
  chasis.box([0,-.38,-4.61],[1.04,.76,5.9],grafito,.25);
  chasis.box([0,1.19,-4.5],[.69,2.31,.64],laton,.25,.3);
  const zFin=-largo;
  // Dos cañones cortos en Trueno, una camisa ventilada en Ráfaga.
  for(const k of ancha?[-1,1]:[0]){
    const x=ancha?k*1.86:0;
    chasis.dial([x,alto,-largo*.5],ancha?1.78:1.68,largo,negro,20);
    for(let j=0;j<3;j++)chasis.dial([x,alto,zFin+.39+j*.64],ancha?1.83:1.87,.32,j===1?color:plata,22);
  }
  const caja=corta?carro:chasis,fondo=corta?largo+.52:18.6;
  caja.box([0,alto,4.34-fondo*.5],[ancho,4.81,fondo],grafito,.64);
  for(const lado of [-1,1]){
    const x=lado*(ancho*.5-.12);
    caja.box([x,alto+.16,3.65-fondo*.5],[.62,3.86,fondo-1.65],color,.27);
    caja.box([x*1.06,alto-.16,-3.58],[.64,2.57,8.2],negro,.24);
    caja.box([x*1.08,alto+.05,-3.59],[.61,1.16,6.68],corta?grafito:Ri,.19);
    for(let k=0;k<5;k++)caja.box([x*1.15,alto+.05,-1.4-k*1.12],[.35,.76,.46],corta?(k<3?Zn:negro):k<4?Zn:laton,.079,.28);
    for(let k=0;k<4;k++)caja.box([x*1.108,alto-.14,1.03+.7*k],[.37,2.87,.39],grafito,.084,.25);
    caja.dial([lado*1.64,alto-1.54,4.27],.22,.23,plata,8);
    caja.box([lado*1.65,alto+2.52,2.6],[.95,1.01,2.16],negro,.15);
    caja.dial([lado*1.65,alto+2.56,3.71],.204,.12,Zn,12);
  }
  caja.box([0,alto+2.23,-3.98],[ancho*.77,.62,14.1],negro,.24);
  caja.box([0,alto+.19,4.39],[ancho*.65,2.9,.52],negro,.21);
  caja.dial([0,alto+.21,4.73],1.23,.44,plata,10);
  caja.dial([0,alto+.21,4.94],.968,.42,grafito,16);
  caja.dial([0,alto+.21,5.15],.58,.21,Zn,16);
  if(!corta)for(let k=0;k<6;k++)caja.box([0,alto+2.68,-1.2-k*1.24],[ancho*.68,.37,.71],Ri,.078);
  // Un disco de estado por familia. El aro tallado queda fijado al
  // exterior, mientras la pieza interior gira con el pulso de energía.
  const bronce=0xb06931,acero=corta?0x353940:0x55687b,aluminio=0xb6bcc0
  const radio=corta?1.08:ancha?1.42:1.29
  caja.dial([0,alto+.21,4.77],radio+.23,.59,negro,12)
  caja.dial([0,alto+.21,5.05],radio+.102,.17,acero,16)
  rotor.dial([0,0,.027],radio,.18,grafito,18)
  rotor.dial([0,0,.134],radio*.63,.15,negro,16)
  rotor.dial([0,0,.226],radio*.28,.067,corta?laton:ancha?Fs:Qu,14)
  for(let k=0;k<10;k++){
    const a=k*Math.PI/5
    rotor.box([radio*.81*Math.cos(a),radio*.81*Math.sin(a),.108],
      [radio*.24,radio*.139,.09],k===0?Zn:k%2?laton:plata,0,0,0,a)
  }
  const tornillo=(pieza,x,y,z)=>{
    pieza.dial([x,y,z],.233,.168,negro,10,0,ed)
    pieza.dial([x-.102,y,z],.167,.125,plata,8,0,ed)
    pieza.dial([x-.174,y,z],.085,.036,grafito,6,0,ed)
  }
  // Nervio de fundición y clips visibles desde el costado izquierdo.
  // Los retenes van unidos al panel que los transporta al abrirlo.
  const flanco=-ancho*.5
  // Ranura de inspección a ras del labio superior. Las marcas de cobre
  // y el resorte viajan con la misma pieza en el ciclo de la corredera.
  const lip=alto+2.47,rail=ancho*.367
  caja.box([-rail,lip,-3.24],[.548,.32,9.8],acero,.115)
  caja.box([-rail,lip+.179,-3.04],[.347,.136,7.69],negro,.047)
  for(let j=0;j<9;j++){
    const z=.26-j*.808
    caja.box([-rail,lip+.263,z],[.32,.083,j%4===0?.317:.138],j%4===0?laton:plata)
  }
  for(const side of [-1,1]){
    const post=side*ancho*.359
    caja.dial([post,alto+1.362,4.442],.235,.307,negro,10)
    caja.dial([post,alto+1.362,4.593],.167,.114,plata,8)
    caja.dial([post,alto+1.362,4.664],.102,.041,grafito,6)
  }
  if(larga||ancha){
    const run=ancha?8.71:18.77
    chasis.box([flanco-.233,alto+1.82,-13.25-run*.5],[.355,.48,run],acero,.119)
    chasis.box([flanco-.393,alto+1.808,-13.25-run*.5],[.122,.239,run-.5],negro)
    for(let j=0;j<(ancha?4:8);j++){
      const t=-13.96-j*2.139
      chasis.box([flanco-.442,alto+1.81,t],[.135,.465,.235],plata,.051,.26)
    }
  }
  caja.box([flanco-.176,alto+1.575,-3.67],[.29,.264,12.479],acero,.09)
  caja.box([flanco-.235,alto-1.72,1.14],[.247,.254,5.58],negro,.063)
  caja.box([flanco-.386,alto-.31,.19],[.46,2.74,.37],aluminio,.114,.24)
  for(const z of [-6.64,-.72,3.18])tornillo(caja,flanco-.347,alto+1.57,z)
  for(let j=0;j<4;j++){
    caja.box([flanco-.414,alto-.79,-2.13-j*.97],[.163,.151,.635],plata)
    caja.box([flanco-.414,alto+.923,-2.13-j*.97],[.165,.079,.638],acero)
  }
  chasis.box([-2.242,2.08,-.396],[.514,1.276,4.394],acero,.184,.17)
  chasis.box([-2.55,2.12,-.956],[.341,.83,3.615],negro,.149,.166)
  for(let j=0;j<5;j++)chasis.box([-2.76,2.204,.35-j*.55],[.154,.66,.225],j===0?laton:acero,0,.247)
  tornillo(chasis,-2.495,2.46,1.363)
  // Mantener un reborde rayado y dos puntos de referencia aun cuando
  // los puertos de carga queden ocultos por la mano.
  for(const lado of [-1,1]){
    caja.box([lado*(ancho*.5-.37),alto-.09,4.27],[.494,3.113,.506],acero,.147)
    caja.dial([lado*(ancho*.5-.46),alto-1.47,4.554],.233,.119,negro,8)
    caja.dial([lado*(ancho*.5-.46),alto-1.47,4.62],.117,.059,aluminio,6)
  }
  if(corta){
    // V-9. Bloque frontal fijo y patín largo de pavón negro. El puente
    // del alza recorre la guía central sin arrastrar el punto delantero.
    const pavon=0x14171b,rosca=0x3e454b,negroMate=0x06080a
    chasis.box([0,2.48,-17.58],[4.64,2.19,19.96],pavon,.34)
    chasis.box([0,1.41,-17.98],[3.94,.76,17.08],negroMate,.18)
    chasis.box([0,alto,-26.82],[5.97,5.23,4.38],pavon,.65)
    chasis.box([0,alto+.09,-28.31],[6.22,5.26,1.04],negroMate,.28)
    chasis.box([0,alto+2.7,-27.88],[.67,1.03,1.19],negroMate,.15)
    chasis.box([0,alto+2.91,-27.26],[.39,.46,.12],Zn,.055)
    chasis.dial([0,alto,-29.08],2.14,.35,rosca,12)
    chasis.dial([0,alto,-29.34],1.56,.42,negroMate,16)
    caja.box([0,alto+2.38,-12.12],[3.95,.43,23.85],negroMate,.18)
    caja.box([0,alto+2.56,-5.18],[2.73,.25,5.99],rosca,.11)
    caja.box([0,alto+2.65,-5.14],[2.36,.17,5.23],pavon,.083)
    for(let k=0;k<6;k++)caja.box([0,alto+2.742,-6.83+.63*k],[1.7,.079,.229],negroMate)
    // Inscripción del cuerpo de policía en el lomo, calada en dos piezas.
    caja.box([0,alto+2.57,-12.51],[2.94,.19,6.19],pavon,.064)
    for(const s of [-1,1]){
      caja.box([s*.44,alto+2.687,-13.91],[.19,.04,2.31],aluminio,0,0,-s*.31)
    }
    for(const [x,z,w,d] of [[0,-12.12,1.48,.19],[0,-11.12,1.48,.19],[.63,-10.93,.21,2.18],[-.63,-11.62,.21,.98],[0,-9.91,1.48,.19]]){
      caja.box([x,alto+2.686,z],[w,.04,d],aluminio)
    }
    for(const s of [-1,1]){
      const x=s*2.65
      chasis.box([x,2.43,-18.46],[.76,1.56,16.16],rosca,.204)
      chasis.box([s*3.04,2.42,-18.73],[.116,.94,13.42],negroMate)
      chasis.box([s*3.126,2.57,-23.1],[.064,.156,3.29],Zn)
      caja.box([x,alto+2.19,-15.48],[.79,1.04,18.33],pavon,.16)
      caja.box([s*3.04,alto+.31,-16.87],[.22,2.27,14.71],negroMate,.105)
      for(let k=0;k<8;k++){
        const z=-22.96+1.33*k
        if(s>0)caja.box([s*3.19,alto+.34,z],[.28,2.11,.48],rosca,.098,.38)
        caja.box([s*2.36,alto+2.69,z],[.97,.084,.67],negroMate)
        if(k<3)caja.box([s*2.36,alto+2.732,z],[.74,.062,.367],Zn)
      }
      for(let k=0;k<4;k++)chasis.box([s*3.102,alto-.4,-25.88-.58*k],[.092,2.76,.254],rosca,.037,-.27)
      if(s<0)for(const z of [-26.55,-20.2,-13.23])tornillo(chasis,-3.09,2.47,z)
      caja.box([s*.874,alto+2.478,1.98],[.33,.72,3.42],acero,.14)
      caja.box([s*.834,alto+2.812,2.69],[.238,.123,1.776],aluminio)
    }
    for(let j=0;j<3;j++)caja.box([flanco-.196,alto+.92,-10.5-j*.605],[.27,1.495,.27],negro,0,.46)
    caja.box([0,alto+1.915,4.363],[2.198,.357,.37],negro,.079)
    caja.box([0,alto+1.91,4.591],[1.137,.178,.21],laton)
    chasis.box([0,alto-2.817,-13.13],[4.063,1.139,4.533],grafito,.324)
    chasis.box([0,alto-3.212,-13.58],[2.435,.624,3.119],acero,.19)
  }else{
    const z=-largo*.5-4.88;
    const soporte=larga?chasis:carro;
    // El puño de apoyo ocupa nueve unidades bajo el riel. El nervio
    // inferior es más estrecho para cerrar anular y meñique.
    soporte.box([0,2.93,-20.64],[4.38,3.99,5.55],grafito,.69);
    soporte.box([0,-.74,-20.64],[3.42,6.04,5.79],grafito,.64);
    soporte.box([0,-4.52,-20.64],[2.47,3.18,5.49],grafito,.58);
    soporte.box([0,-6.13,-20.64],[3.21,.57,5.96],negro,.21);
    for(let j=0;j<9;j++)soporte.box([0,1.63-j*.86,-20.65],[j<6?3.56:2.63,.36,j<6?6.14:5.86],negro,.13);
    chasis.box([0,alto,z],[ancho*.91,4.2,largo-14.65],grafito,.63);
    for(let j=0;j<(larga?13:8);j++)chasis.box([0,alto+2.21,-10-j*1.54],[ancho*.61,.52,.85],negro,.106);
    for(const lado of [-1,1]){
      const x=lado*ancho*.448;
      chasis.box([x,alto+.31,z],[1.05,3.77,largo-15.8],color,.37);
      for(let j=0;j<(larga?8:5);j++)chasis.box([x*1.15,alto+.36,-13.4-j*2.13],[.64,2.27,1.19],negro,.208,-.33);
    }
    if(larga){
      // Alza abierta con punto suspendido. El centro es hueco.
      for(const lado of [-1,1]){
        chasis.box([2.23*lado,alto+4.5,-6.45],[.67,4.86,1.54],grafito,.23,0,0,.08*lado);
        chasis.box([2.33*lado,alto+3.12,-6.35],[1.05,1.12,2.15],color,.19);
      }
      chasis.box([0,alto+6.74,-6.45],[4.87,.64,1.6],negro,.28);
      chasis.dial([0,alto+4.61,-6.45],.22,.31,Qu,12);
      carro.box([0,alto+2.43,-16],[3.12,.78,8.91],plata,.13);
      carro.box([0,alto+2.89,-12],[4.8,.96,1.2],grafito,.21);
      carro.box([0,alto+3.06,-11.72],[3.53,.42,.75],color,.14);
      // Ráfaga: bastidor de óptica, anclajes y puente de refrigeración.
      for(const s of [-1,1]){
        chasis.box([s*1.986,alto+6.411,-6.25],[1.087,.706,1.879],acero,.174,0,0,-s*.51)
        chasis.box([s*2.387,alto+4.398,-6.288],[.475,2.041,1.198],acero,.113)
        chasis.box([s*2.627,alto+4.42,-6.32],[.191,.938,.718],negro,.072)
        chasis.box([s*2.184,alto+5.6,-5.595],[.223,.632,.178],laton)
        chasis.dial([s*1.369,alto+6.686,-5.628],.174,.124,plata,8)
        chasis.box([s*2.655,alto-.441,-25.31],[.691,.461,18.745],acero,.16)
        chasis.box([s*2.109,alto+1.95,-23.06],[.625,.476,15.088],acero,.19)
      }
      chasis.dial([-2.57,alto+3.874,-6.465],.672,1.212,negro,12,0,ed)
      chasis.dial([-3.14,alto+3.874,-6.465],.624,.531,acero,16,0,ed)
      chasis.dial([-3.44,alto+3.874,-6.465],.39,.127,laton,10,0,ed)
      for(const j of [-32.81,-29.68,-15.12]){
        chasis.box([0,alto+.09,j],[6.874,4.961,.961],grafito,.321)
        chasis.box([0,alto+2.596,j],[4.271,.38,.804],acero,.084)
        tornillo(chasis,-3.426,alto,j)
      }
      for(let j=0;j<5;j++)chasis.box([-3.375,alto-1.154,-18.41-j*2.116],[.157,.344,1.32],laton)
      chasis.dial([0,alto,-35.052],2.078,2.019,acero,12)
      carro.box([flanco-.531,alto+1.788,-12.524],[1.99,.688,1.431],grafito,.174)
      carro.box([flanco-1.574,alto+1.837,-12.524],[.629,.857,1.883],acero,.181)
      carro.box([flanco-1.886,alto+1.79,-12.524],[.127,.527,1.214],negro)
    }else{
      carro.box([0,alto-1.91,-20.5],[8.65,4.63,9.63],negro,.83);
      for(let j=0;j<6;j++)carro.box([0,alto-1.84,-16.8-j*1.5],[8.97,4.77,.88],j%3===0?color:Ri,.33);
      chasis.box([0,alto+2.57,-23.8],[.64,1.02,1.34],Fs,.14);
      // Trueno: bloque doble, fuelle articulado y refuerzos laterales.
      for(const s of [-1,1]){
        chasis.dial([s*2.232,alto+.16,-25.58],1.863,4.635,acero,14)
        chasis.dial([s*2.19,alto+.16,-27.39],1.921,.431,grafito,14)
        chasis.box([s*2.58,alto+1.91,-18.67],[1.03,.857,16.443],grafito,.28)
        chasis.box([s*2.514,alto+2.29,-18.252],[.271,.24,14.631],laton,.06)
        chasis.box([s*3.66,alto-.179,1.73],[1.101,4.337,6.913],acero,.436)
        chasis.box([s*3.96,alto+.103,1.899],[.94,3.231,5.633],color,.364)
        chasis.box([s*2.763,alto+.38,4.667],[1.229,3.376,1.443],grafito,.276)
        chasis.dial([s*2.691,alto+.436,5.409],.508,.237,negro,12)
        chasis.dial([s*2.691,alto+.436,5.556],.275,.093,laton,10)
        carro.box([s*4.233,alto-2.13,-20.35],[.797,1.098,8.718],acero,.249)
        for(let j=0;j<6;j++)carro.box([s*4.667,alto-2.159,-16.921-j*1.382],[.18,.601,.707],j%2?negro:laton)
      }
      for(let j=0;j<4;j++)chasis.box([-4.426,alto+.303,.675+j*.822],[.28,2.288,.391],negro,0,-.283)
      chasis.box([0,alto+2.361,-9.526],[5.631,.948,5.588],acero,.254)
      for(let j=0;j<5;j++)chasis.box([0,alto+2.817,-7.553-j*.92],[3.837,.329,.417],grafito)
      chasis.box([0,alto+3.019,-10.23],[.401,.19,2.98],Fs)
    }
  }
  // Cassette de pulso lateral. La pestaña indica qué lado se abre.
  const z=corta?-7.26:-9.57,x=-ancho*.492;
  carga.box([x,alto-1.05,z],[1.45,3.4,6.4],negro,.32);
  carga.box([x-.59,alto-1.03,z],[.83,2.83,5.62],plata,.24);
  carga.box([x-1,alto-1.15,z],[.38,1.95,4.67],grafito,.14);
  // Lengüeta exterior para el pulgar y el índice. El reborde inferior
  // apoya en el medio sin que los dedos pasen por delante del indicador.
  carga.box([x-1.04,alto-3.57,z],[1.18,1.98,4.67],negro,.24)
  carga.box([x-1.54,alto-3.64,z],[.46,1.27,4.41],acero,.14)
  for(let j=-2;j<=2;j++)carga.box([x-1.79,alto-3.65,z+j*.78],[.17,.92,.39],j?grafito:laton,.067)
  chasis.box([x-.16,alto-1.05,z],[.62,3.83,6.95],negro,.24)

  // Al retirar el cassette quedan a la vista los contactos del hueco.
  for(const lado of [-1,1]){
    const p=z+lado*2.596
    tornillo(carga,x-.981,alto-.204,p)
    tornillo(carga,x-.981,alto-1.8,p)
    carga.box([x-.434,alto+.597,p],[1.166,.259,.571],bronce,.093)
    carga.box([x-.893,alto-2.377,p],[.347,.316,.738],negro,.068)
  }
  for(let j=0;j<6;j++){
    const p=z-2.03+j*.798
    chasis.box([x-.275,alto-.836,p],[.669,1.612,.416],j%2?bronce:acero,.107)
    carga.box([x+.708,alto-.979,p],[.391,1.243,.361],laton,.074)
  }
  // Puente mecanizado, abrazaderas de acero y dos tornillos solidarios
  // de la corredera. El émbolo giratorio queda libre por debajo.
  caja.box([0,alto+2.26,3.27],[4.44,.63,2.17],acero,.159)
  for(const a of [-1,1]){
    caja.box([a*2.03,alto+2.89,3.71],[.525,1.35,1.8],grafito,.123)
    caja.dial([a*2.03,alto+2.82,4.64],.206,.17,plata,10)
    caja.dial([a*2.03,alto+2.82,4.747],.102,.057,negro,6)
  }
  // Dos largueros flanquean el disco giratorio y soportan el contador.
  for(const side of [-1,1]){
    caja.box([side*1.951,alto-.084,5.1425],[.36,1.96,1.605],grafito,.067)
    caja.box([side*2.108,alto-.084,5.483],[.104,.981,.573],acero,.027)
  }
  const fijo=chasis.mesh(metal),movil=carro.mesh(metal),celda=carga.mesh(metal),aro=rotor.mesh(metal)
  aro.position.set(0,alto+.21,5.315)
  ;(corta?movil:fijo).add(aro)
  if(larga){
    const vidrio=new T.Mesh(new T.PlaneGeometry(3.936,3.584),new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`
        varying vec2 p;varying vec3 optic;
        void main(){
          p=uv*2.-1.;
          vec4 eye=modelViewMatrix*vec4(position,1.);
          vec3 axis=normalize(normalMatrix*normal);
          vec3 through=refract(normalize(eye.xyz),axis,1./1.52);
          optic=vec3(dot(normalize(normalMatrix[0]),through),dot(normalize(normalMatrix[1]),through),abs(dot(axis,normalize(eye.xyz))));
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader:`
        varying vec2 p;varying vec3 optic;
        void main(){
          float border=smoothstep(.73,1.,max(abs(p.x),abs(p.y)));
          float streak=1.-smoothstep(.04,.22,abs(p.y-.47*p.x-.57+optic.x*.65));
          float mark=1.-smoothstep(.011,.081,abs(length(p+.26*optic.xy)-.367));
          vec3 rgb=mix(vec3(.038,.19,.26),vec3(.32,.94,.91),border*.66+streak*.39);
          rgb+=vec3(.35,.23,.08)*(1.-optic.z);
          rgb=mix(rgb,vec3(.91,.99,.72),mark);
          gl_FragColor=vec4(rgb,.21+.25*border+.13*streak+.58*mark);
          #include <tonemapping_fragment>
      #include <colorspace_fragment>
        }`
    }))
    vidrio.position.set(0,alto+4.758,-6.056)
    fijo.add(vidrio)
  }
  const sight=moduleOn(corta?movil:fijo,'sight',0,alto+3.68,3.77,91)
  // El patín reemplaza las aletas de la cara izquierda. Retrocede y
  // vuelve con la corredera, también durante la recarga a media carrera.
  const brake=corta?moduleOn(movil,'brake',-3.139,alto+.29,-18.29,91):null
  if(brake)brake.rotation.y=-Math.PI/2
  // Dos cargas, una sola geometría. La luz de la expulsada se apaga
  // independientemente de la que lleva la mano de apoyo.
  const usada=new T.Mesh(celda.geometry,metal),asiento=new T.Vector3(x,alto-1.05,z)
  const cara=pieza=>{
    const modulo=moduleOn(pieza,['pulse','flux','twin'][tipo],x-1.19,alto-1.15,z,100)
    modulo.rotation.y=-Math.PI/2
    return modulo
  }
  const insert=cara(celda),testigo=cara(usada)
  celda.name='Celda · recambio'
  usada.name='Celda · salida'
  usada.visible=false
  grupo.add(fijo,movil,celda,usada);
  return {grupo,movil,celda,usada,asiento,testigo,aro,metal,alto,largo,sight,brake,insert,counter:counter(corta?movil:fijo,alto,tipo)};
}
function vectorDestello() {
  const mat=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{pulse:{value:0},tone:{value:new T.Color(0x91eaff)},shot:{value:0}},
    vertexShader:`
      varying vec2 q;
      void main(){
        q=2.*uv-1.;
        vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
        eye.xy+=position.xy*length(modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 q;
      uniform vec3 tone;
      uniform float pulse,shot;
      void main(){
        float r=length(q);
        float a=atan(q.y,q.x)+shot;
        float rays=pow(.5+.5*cos(a*7.+1.1*sin(a*3.)),14.);
        float tail=max(0.,1.-r);
        float haze=pow(tail,3.);
        float flash=exp(-r*r*49.)+.7*rays*tail*tail;
        float line=exp(-abs(q.y)*79.)*tail;
        gl_FragColor=vec4((tone*(1.5*haze+flash)+vec3(1.,.79,.45)*(flash+line))*pulse,1.);
      }`});
  const plume=new T.Mesh(new T.PlaneGeometry(1,1),mat);
  plume.frustumCulled=false;
  return plume;
}
export function firstPersonRig() {
  let i = new T.Group(), e = new T.Group(), t = gauntletFinish();
  i.add(e), i.name = "Vector/Gauntlet";
  // El origen del brazal coincide con la articulación de la muñeca.
  // El forro entra 17 mm en la pieza de Blender y se prolonga hasta el codo.
  const manga=new Assembly()
  manga.box([0,-42.75,0],[7.9,28.5,5.98],kt,1.53)
  for(let j=0;j<5;j++)manga.box([0,-30.76-j*1.62,0],[8.32+.11*j,.97,6.28+.09*j],kt,.46)
  const n=palmGeometry().mesh(t),s=manga.mesh(t)
  s.position.set(0,-4.08,0)
  e.add(n,s)
  const shell=vectorPlate(s,'vbracer')
  shell.scale.setScalar(100)
  const r = Array.from({ length: 5 }, (_, d) => {
    const u = fingerGeometry(d).mesh(t);
    if(d===4)u.position.set(-3.28,-2.37,-.206);
    else u.position.set(-3.024+2.052*d,[3.82,4.09,3.793,3.168][d],.114);
    u.scale.y=[.985,1.068,.979,.796,1.022][d];
    e.add(u);
    return u;
  });
  // La mano de apoyo comparte la malla articulada, pero no el
  // movimiento del gatillo. En Trueno acompaña la guía de la bomba.
  const apoyo=e.clone();
  // La mano de apoyo lleva el reloj. La de tiro, los nudillos. No
  // duplicar el protector al clonar ni tapar el disco de la muñeca.
  const knuckle=moduleOn(e,'knuckle',-.08,2.98,1.951,88)
  knuckle.rotation.x=-.211
  apoyo.children[0].geometry=palmGeometry(true).mesh(t).geometry
  apoyo.scale.set(-.92,.92,.92);
  apoyo.rotation.set(-ed,0,ed-.81,"ZYX");
  const antebrazo=apoyo.children[1];
  function sujetar(larga){
    for(let j=0;j<5;j++){
      const dedo=apoyo.children[j+2]
      if(larga){
        // Cuatro dedos por delante y el pulgar en oposición por detrás.
        dedo.rotation.set([-1.32,-1.31,-1.21,-.98,-.39][j],0,j===4?Math.PI:0,'ZXY')
      }else{
        dedo.rotation.set(j===4?-1.2:-.74-.08*j,j===4?.18:0,[.06,.03,-.026,-.084,-.19][j],'ZXY')
      }
    }
  }
  i.add(apoyo);
  // El brazal queda en el dorso de la mano de apoyo. En la pistola
  // aparece sólo al extraer y volver a colocar la celda lateral.
  const cuff=moduleOn(apoyo,'cuff',0,-.37,2.27,89)
  cuff.rotation.z=.14
  const arsenal=[],plume=vectorDestello();
  const aimStub=new T.Vector3(0,-1,0),hacia=new T.Vector3(),inverse=i.matrix.clone();
  function codo(parte,brazo,lado,kick){
    // Resolver el antebrazo en el marco de la muñeca. Su raíz sigue
    // al arma pero el extremo inferior busca el codo bajo la cámara.
    hacia.set(lado>0?.51:-.16,-.60-.019*kick,-.59);
    parte.updateMatrix();
    hacia.applyMatrix4(inverse.copy(i.matrix).invert());
    hacia.applyMatrix4(inverse.copy(parte.matrix).invert());
    brazo.quaternion.setFromUnitVectors(aimStub,hacia.sub(brazo.position).normalize());
  }
  i.add(plume);
  let activo,anterior=0,variante=0;
  const tonos=[0x71deff,0x63ffc4,0xff8b23];
  const sitio=new T.Vector3(),paso=new T.Vector3(),aLocal=new T.Quaternion()
  const pinza=new T.Quaternion().setFromEuler(new T.Euler(-1.46,-.05,1.59,'ZYX'))
  const agarre=new T.Quaternion()
  const dedosRiel=[-1.32,-1.31,-1.21,-.98,-.39],dedosCelda=[-1.13,-1.30,-1.38,-1.44,-.57]
  // La carcasa y la placa de Blender ya están modeladas en posición de
  // servicio. Al girar la pieza, mantener el eje en su centro, no en el arma.
  function colocar(pieza,asiento,x,y,z){
    pieza.position.copy(asiento).applyQuaternion(pieza.quaternion).negate().add(asiento)
    pieza.position.x+=x;pieza.position.y+=y;pieza.position.z+=z
  }
  function relevo(arma,t,reduced,recarga,light){
    const {asiento,usada,celda}=arma
    const cambio=recarga&&t>=.153
    usada.visible=cambio&&t<.72
    celda.visible=!cambio||t>=.3
    if(!cambio){
      celda.position.set(0,0,0)
      celda.quaternion.identity()
      return
    }
    aLocal.copy(i.quaternion).invert()
    // El muelle libera la celda a lo largo de la guía. Fuera de la caja
    // cae hacia la izquierda de la cámara y se apaga el último contacto.
    if(usada.visible){
      const sale=ease((t-.153)/.128)
      const vuelo=Math.max(0,(t-.266)/.401)
      const giro=vuelo*(reduced?.31:1)
      usada.rotation.set(.73*giro,1.95*giro,-2.83*giro,'ZYX')
      colocar(usada,asiento,-7.31*sale,0,0)
      paso.set(-.777*vuelo,.081*vuelo-.535*vuelo*vuelo,.062*vuelo)
      usada.position.add(paso.applyQuaternion(aLocal).divideScalar(i.scale.x))
      arma.testigo.material.userData.light.value.copy(light).multiplyScalar(1-sale)
    }
    // Preparar la segunda carga por debajo de la pantalla. Durante los
    // últimos centímetros avanza recta por los seis contactos.
    const alzar=ease((t-.265)/.194),entrar=ease((t-.553)/.201)
    const fuera=1-entrar,bajo=1-alzar,arco=4*alzar*bajo
    const alinear=1-ease((t-.495)/.156)
    const giro=(reduced?.36:1)*alinear
    celda.rotation.set(.15*giro,-.13*giro,-(.24+.38*bajo)*giro,'ZYX')
    colocar(celda,asiento,-10.86*fuera,-4.62*alinear,.94*alinear)
    paso.set(-.075*bajo-.016*arco,-.388*bajo,.069*bajo+.031*arco)
    celda.position.add(paso.applyQuaternion(aLocal).divideScalar(i.scale.x))
  }
  function l(h,d,u,f,g,y,weapon=0,loading=0,charge=1,remaining=15,hp=5,total=5,injury=null,reduced=false,rain=false,blind=0) {
    const tipo=weapon===1||weapon===2?weapon:0;
    const arma=arsenal[tipo]??=vectorArma(tipo);
    if(activo!==arma){
      if(activo)activo.grupo.visible=false;
      activo=arma;
      sujetar(tipo!==0)
      if(!arma.grupo.parent)i.add(arma.grupo);
      arma.grupo.visible=true;
      plume.material.uniforms.tone.value.setHex(tonos[tipo]);
    }
    const m=y?h:0,p=y?d:0,E=y?f-.5:0,P=y?g-.5:0;
    const tiempo=1-p,fuerza=tipo===0?1:tipo===1?.62:1.34;
    const kick=fuerza*(1-.57*Math.exp(-32*tiempo))*Math.exp(-6.5*tiempo)*p;
    const regreso=fuerza*Math.sin(Math.PI*tiempo)*p*p;
    const tiron=tipo===0?ease(tiempo/.09)*(1-ease((tiempo-.117)/.34)):ease(tiempo/.115)*(1-ease((tiempo-.175)/.47));
    arma.counter(remaining,hp,total,loading)
    const light=arma.sight.material.userData.light.value
    if(loading)light.setRGB(.93,1+loading,.48)
    else if(charge<.205)light.setRGB(12,.24,.044)
    else light.setRGB(.67,.84+.24*charge,1.31)
    cuff.material.userData.light.value.copy(light)
    // Las dos mangas comparten la misma señal de carga y pulso del disparo.
    shell.material.userData.rainFilm.value=rain?.76:0
    shell.material.userData.windClock.value=reduced?0:h
    shell.material.userData.light.value.setRGB(.32,.81,.94).multiplyScalar(.84+.3*charge+.42*kick)
    if(arma.brake)arma.brake.material.userData.light.value.copy(light)
    arma.insert.material.userData.light.value.copy(light)
    const recarga=loading>0&&loading<1;
    const rec=recarga&&y?ease(loading/.265)*(1-ease((loading-.9)/.1)):0;
    const alzar=ease(blind)*(1-rec),bajar=ease(u)*(1-.85*rec)*(1-alzar);
    const pulso=recarga?0:d;
    if(pulso>anterior+.15)variante=(variante+1.78)%6.283;
    anterior=pulso;
    i.visible=u<.995||recarga&&y||alzar>.001;
    i.scale.setScalar(tipo===0?.0142:.0126);
    // Abrir el encuadre bajo la mira antes de apuntar a los blancos
    // bajos del lateral derecho. El arma mantiene su eje de disparo.
    const claro=ease((f-.345)/.254)*ease((g-.425)/.554)*(1-rec);
    // La V-9 es más larga. Bajar sobre todo la boca, para dejar la vía
    // derecha libre sin expulsar la corredera ni el indicador del cuadro.
    const lowReady=(tipo===0?1:.63)*(1-claro)*(1-rec)
    const vista=1-.93*rec
    i.position.set(.392+.094*E*vista+.052*bajar-.272*rec-.019*kick+.059*claro,
      -.243-.089*P*vista-.416*bajar+.039*kick-.023*regreso+.103*rec+.003*Math.sin(2.2*m)-(y?.332:.39)*claro-.097*lowReady,
      -.913+.113*kick-.038*regreso+.218*rec+.075*bajar);
    // Al insertar, enderezar la muñeca para dejar libre la ventana de
    // servicio. La mira recupera su trayectoria al terminar la maniobra.
    const presentar=rec*ease((loading-.27)/.26)
    i.rotation.set(.161-.28*P*vista+.244*kick-.126*regreso-.38*bajar+.066*rec-.46*claro-.168*lowReady,
      .429-.47*E*vista-.014*kick+.31*rec+.144*presentar,
      -.117-.093*E*vista-.08*regreso-.59*rec+.57*presentar-.52*bajar+.007*Math.sin(m*1.88),"YXZ");
    // El antebrazo se defiende por reflejo. Mezclar el gesto con la pose
    // antes de resolver los codos mantiene dedos, culata y mira unidos.
    // Asomar el arma por encima del canto sin asomar la cabeza. Rotar
    // desde el hombro antes de resolver las dos cadenas del antebrazo.
    i.position.y+=alzar*(.45+.027*kick)
    i.position.z+=.136*alzar
    i.position.x-=.133*alzar
    i.rotation.z-=.72*alzar
    i.rotation.x+=.083*alzar
    i.rotation.y-=.099*alzar
    const shock=(injury?.drive||0)*(1-bajar)*(1-.74*rec)
    if(shock){
      const side=injury.side,roll=injury.roll*(1-bajar)*(1-.74*rec)
      i.position.x-=side*(side<0?.078:.133)*roll
      i.position.y+=shock*(injury.low?.098:injury.heavy?-.109:-.074)
      i.position.z+=.105*shock
      i.rotation.x+=roll*(injury.high?-.43:injury.low?.24:.17)
      i.rotation.y+=side*roll*.39
      i.rotation.z+=side*.57*roll-.11*shock
    }
    if(!reduced&&hp===1&&!recarga){
      const breath=Math.sin(m*3.96)
      i.position.y+=.008*breath
      i.rotation.z+=.014*breath+.003*Math.sin(m*27)
    }
    // El eje de los nudillos sigue la empuñadura al rotar el arma.
    // La muñeca absorbe el golpe antes que el antebrazo.
    e.position.set(2.82,-1.51,.82);
    e.scale.set(1.04,1.089,1.048)
    e.rotation.set(-ed+.097,-.081+.027*kick,-ed+.147,"ZYX");
    i.updateMatrix();
    codo(e,s,1,kick);
    t.uniforms.grasp.value=-.348-.061*kick+.043*regreso+.045*rec;
    for(let v=0;v<5;v++){
      const S=r[v],w=.009*Math.sin(m*2.69+v*.884);
      S.rotation.set(v===4?-1.59:(v===0?-.81-.23*kick:-1.088-.049*v)+w,
        v===4?.38:0,[.074,.051,-.041,-.085,-.21][v],"ZXY");
    }
    // La mano baja a buscar el recambio mientras sale la celda anterior.
    // Sólo abandona la lengüeta cuando el cerrojo termina de asentar.
    const reach=recarga?ease((loading-.153)/.147)*(1-ease((loading-.761)/.219)):0
    const apertura=recarga?ease((loading-.153)/.128)*(1-ease((loading-.553)/.201)):0
    const pase=reach*(1-reach)*4
    const bombeo=tipo===2?ease((loading-.81)/.105)*(1-ease((loading-.915)/.085)):0
    arma.movil.position.z=(tipo===0?2.78:tipo===1?2.2:4.6)*(tiron+(tipo===2?bombeo:.58*rec))
    relevo(arma,loading,reduced,recarga,light)
    apoyo.visible=tipo!==0||recarga
    if(apoyo.visible){
      const corta=tipo===0
      apoyo.rotation.set(-ed,0,ed+.046,'ZYX')
      if(corta)apoyo.position.set(-14.5,-23.6,-5.2)
      else apoyo.position.set(-3.05,-1.99,-20.59+(tipo===2?arma.movil.position.z:0))
      if(reach){
        // Resolver la palma en coordenadas del cartucho para que siga el
        // mismo arco al bajar detrás de la cobertura o recibir un impacto.
        sitio.set(-6.74,-5.34,1.2).add(arma.asiento)
          .applyQuaternion(arma.celda.quaternion).add(arma.celda.position)
        apoyo.position.lerp(sitio,reach)
        apoyo.position.x-=4.24*pase
        apoyo.position.y-=2.11*pase
        apoyo.quaternion.slerp(agarre.copy(arma.celda.quaternion).multiply(pinza),reach)
      }
      for(let j=0;j<5;j++){
        const finger=apoyo.children[j+2]
        const grip=corta?(j===4?-1.2:-.74-.08*j):dedosRiel[j]
        const twist=corta?[.06,.03,-.026,-.084,-.19][j]:j===4?Math.PI:0
        finger.rotation.set(grip*(1-reach)+dedosCelda[j]*reach+.31*pase,
          corta&&j===4?.18*(1-reach):0,twist*(1-reach),'ZXY')
      }
      codo(apoyo,antebrazo,-1,kick)
    }
    if(apertura>0)arma.insert.material.userData.light.value.setRGB(tipo===2?2.36:.21,1.55,tipo===2?.16:1.32)
    arma.aro.rotation.z=y?tiron*(tipo===2?-1.43:.78)+apertura*2.65:0
    arma.aro.position.z=5.315+.213*tiron+.112*apertura
    arma.metal.uniforms.service.value=apertura
    const flash=ease((pulso-.67)/.22)*(y?1:.38);
    t.uniforms.spark.value=pulso*.46;
    t.uniforms.idle.value=Math.sin(m*3.76);
    arma.metal.uniforms.spark.value=.31*pulso+.41*flash;
    arma.metal.uniforms.idle.value=t.uniforms.idle.value;
    plume.position.set(0,arma.alto,-arma.largo-3.8);
    plume.visible=flash>.001;
    if(plume.visible){
      plume.material.uniforms.pulse.value=flash;
      plume.material.uniforms.shot.value=variante;
      plume.scale.setScalar((tipo===2?29:22)*(.62+.66*flash));
    }
  }
  l(0,0,0,.5,.5,false);
  return {root:i,animate:l,muzzle:plume};
}

const id=Math.PI,Oc=2*id
const PanelBuilder = class {
  xyz = [];
  paint = [];
  color = new T.Color();
  finish = 0;
  set(e, t) {
    this.color.setHex(e), this.finish = t;
  }
  tri(e, t, n) {
    let { r: s, g: r, b: a } = this.color, o = this.finish;
    this.xyz.push(...e, ...t, ...n), this.paint.push(s, r, a, o, s, r, a, o, s, r, a, o);
  }
  quad(e, t, n, s) {
    this.tri(e, t, n), this.tri(e, n, s);
  }
  plate(e, t, n, s, r = 0, a = 0.16) {
    let o = 0, c = 0, l = 0;
    for (let g = 0; g < e.length; g++) {
      let y = e[g], m = e[(g + 1) % e.length];
      c += y[0], l += y[1], o += y[0] * m[1] - m[0] * y[1];
    }
    o < 0 && (e = [...e].reverse()), c /= e.length, l /= e.length, this.set(s, r);
    let h = (g, y) => e.map(([m, p]) => [c + (m - c) * g, l + (p - l) * g, y]), d = h(1 - a, t), u = h(1, t - n), f = a ? h(1, t - n * 0.36) : d;
    for (let g = 1; g < e.length - 1; g++) this.tri(d[0], d[g], d[g + 1]), this.tri(u[0], u[g + 1], u[g]);
    for (let g = 0; g < e.length; g++) {
      let y = (g + 1) % e.length;
      a && this.quad(d[g], f[g], f[y], d[y]), this.quad(f[g], u[g], u[y], f[y]);
    }
  }
  strip(e, t, n, s, r, a, o = 0, c = 0, l = 0.024) {
    let h = Math.cos(c), d = Math.sin(c);
    this.plate([[-s, -r], [s, -r], [s, r], [-s, r]].map(([u, f]) => [e + (h * u - d * f) / 2, t + (d * u + h * f) / 2]), n, l, a, o, 0);
  }
  lathe(e, t, n, s, r, a = 0, o = 12, c = id / o, l = Oc) {
    this.set(r, a);
    let h = (u) => s.map(([f, g]) => [e + f * Math.cos(u), t + f * n * Math.sin(u), g]), d = h(c);
    for (let u = 1; u <= o; u++) {
      let f = h(c + l * u / o);
      for (let g = 0; g < s.length - 1; g++) s[g][0] && this.tri(d[g], d[g + 1], f[g]), s[g + 1][0] && this.tri(d[g + 1], f[g + 1], f[g]);
      d = f;
    }
  }
  disc(e, t, n, s, r, a, o = 0, c = 12, l = 1) {
    this.lathe(e, t, l, [[0, n], [s * 0.84, n], [s, n - 0.25 * r], [s, n - r], [0, n - r]], a, o, c);
  }
  ring(e, t, n, s, r, a, o = 0, c = 12, l = 1, h = r) {
    this.lathe(e, t, l, [[s - r, n - h], [s - r, n - r * 0.2], [s - r * 0.73, n], [s - r * 0.23, n], [s, n - r * 0.2], [s, n - h], [s - r, n - h]], a, o, c);
  }
  shape() {
    let e = new T.BufferGeometry();
    return e.setAttribute("position", new T.Float32BufferAttribute(this.xyz, 3)), e.setAttribute("paint", new T.Float32BufferAttribute(this.paint, 4)), e.computeVertexNormals(), e.computeBoundingSphere(), e;
  }
};

export function patrolRig(k,loadout=0) {
  const root=new T.Group(), stance=new T.Group(), body=new T.Group(), head=new T.Group(), gun=new T.Group()
  root.name="Vector/"+k
  root.add(stance);stance.add(body);body.add(head,gun)
  const family=k%3,role=k%4,rank=Math.floor(k/4),lead=k%2===1?1:-1
  const heavy=role===2, scout=role===1
  const chassis=[0x32384a,0x283544,0x49363b][rank], rubber=0x151a25, steel=0x778698
  const red=[0xd33030,0xe84928,0xab2230,0xd6223f][role], edge=0xff8051
  const lamp=[0xff4919,0xff8628,0xff3d15,0xff5136][role], white=0xffe8ce
  const shoulder=heavy?.234:scout?.202:.218
  const slot=family===0&&[1,2,3].includes(loadout)?loadout:0
  const barrel=family===0?[.312,.342,.504,.366][slot]+[.007,-.011,.023,.035][role]:family===1?.246:.32
  const mouth=family===0?(slot===3?.087:.049):.042
  const uniforms={charge:{value:0},hit:{value:0},flash:{value:0},supply:{value:1},alloy:{value:vectorAlloy()},
    lightPoint:{value:new T.Vector3()},radius:{value:1}}
  const material=new T.ShaderMaterial({uniforms,vertexShader:`
    attribute vec4 paint;
    varying vec3 N,V,local,face;
    varying vec4 tint;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      V=-p.xyz;N=normalMatrix*normal;tint=paint;local=position;face=normal;
      gl_Position=projectionMatrix*p;
    }`,fragmentShader:`
    varying vec3 N,V,local,face;
    varying vec4 tint;
    uniform float charge,hit,flash,radius,supply;
    uniform vec3 lightPoint;
    ${vectorSurface}
    void main(){
      vec3 n=normalize(N),v=normalize(V);
      // Desvanecer el relieve de mecanizado antes de que el rayado se
      // convierta en ruido especular sobre el cristal y los casquillos.
      float footprint=length(fwidth(local));
      float detail=1.-smoothstep(.0008,.006,footprint);
      float ceramic=step(.24,tint.a)*(1.-step(.46,tint.a));
      float powder=step(.5,tint.a)*(1.-step(1.5,tint.a))*smoothstep(.35,.68,tint.r)*smoothstep(.11,.28,tint.g)*(1.-smoothstep(.12,.31,tint.b));
      vec2 finish=machining(local*2.18,normalize(face),n,(.056+.132*detail)*(1.-.65*ceramic-.29*powder));
      float enamel=smoothstep(.24,.32,tint.a)*(1.-smoothstep(.42,.56,tint.a));
      enamel=max(enamel,smoothstep(.17,.42,tint.r-tint.b));
      float roughness=clamp(.35+.24*(finish.x-.38)+.26*finish.y+.23*(1.-step(.1,tint.a))+.083*(1.-detail),.31,.77);
      float chip=finish.y*.39*enamel;
      float rim=pow(1.-clamp(dot(n,v),0.,1.),2.6);
      float metal=step(.5,tint.a)*(1.-enamel);
      float key=max(0.,dot(n,vec3(-.5,.72,.48)));
      float bounce=max(0.,dot(n,vec3(.62,-.71,.30)));
      vec3 env=vec3(.29,.36,.47)*(.84+.33*n.y)+vec3(1.2,1.07,.94)*key;
      env+=vec3(.53,.19,.08)*bounce;
      vec3 r=reflect(-v,n);
      float panel=smoothstep(.75,.975,dot(r,vec3(-.39,.77,.51)));
      float trim=1.-smoothstep(.025,.15,abs(r.y-.41-.27*r.x));
      vec3 rgb=tint.rgb*env+vec3(.39,.55,.80)*rim*.47;
      rgb+=vec3(.92,.87,.80)*(.029+.16*metal)*(panel+.36*trim);
      if(tint.a>.5&&tint.a<1.5){
        // Bancos de tubos en el techo y marcas de cepillado ancladas al metal.
        float slat=abs(fract((r.y+.18*r.x)*5.)-.5);
        float light=1.-smoothstep(.054,.145+fwidth(slat),slat);
        float grain=local.y*650.+local.x*79.+local.z*111.;
        float micro=sin(grain)*(1.-smoothstep(.4,3.4,fwidth(grain)));
        float brushed=light*smoothstep(.12,.51,r.y)*(.83+.17*micro);
        float lacquer=enamel;
        float reflected=smoothstep(.41,.87,r.y)*(.36+.64*rim);
        float floorBand=1.-smoothstep(.035,.18,abs(r.y+.26+.09*r.x));
        float scuff=dot(local,vec3(34.,12.,17.));
        float rub=sin(scuff)*cos(4.8*scuff+7.*local.x);
        rub*=1.-smoothstep(.14,.84,fwidth(scuff));
        // El acabado en polvo no muestra las bandas del aluminio cepillado.
        float wear=mix(1.,.12,powder);
        rgb*=vec3(.87,.89,.93)*(.99+(.095*rub+.054*micro)*wear);
        rgb+=powder*vec3(.26,.195,.081)*(.45*trim+.62*rim);
        rgb+=vec3(.15,.21,.28)*(brushed+.46*reflected)*(1.-.45*lacquer);
        rgb+=vec3(.16,.057,.025)*max(0.,-r.y)*(.17+.52*rim)+vec3(.052,.061,.084)*floorBand;
        // El acero refleja la línea de ventanas y la pintura la dispersa.
        float window=pow(max(0.,dot(r,vec3(-.53,.38,.757))),28.);
        rgb+=vec3(.55,.71,.91)*window*(.79+.21*rub*wear)*(.88-.46*lacquer);
      }
      if(tint.a>.24&&tint.a<.46){
        float dark=1.-smoothstep(.27,.31,tint.a);
        float edge=pow(1.-clamp(dot(n,v),0.,1.),4.);
        float hairline=abs(fract(8.2*(r.y-.17*r.x))-.5);
        float stria=(1.-smoothstep(.012,.047+fwidth(hairline),hairline))*smoothstep(.08,.61,r.y);
        vec3 spec=vec3(.73,.88,1.)*(.31*panel+.21*trim+.086*stria*detail);
        float white=smoothstep(.16,.5,tint.r);
        float horizon=smoothstep(-.35,.42,r.y+.13*r.x);
        vec3 ceiling=mix(vec3(.14,.10,.074),vec3(.21,.28,.36),horizon);
        vec3 lacquer=tint.rgb*(ceiling+key*.66+.19*bounce)+spec*(.20+.21*white)+.085*rim;
        // Detrás del cristal oscuro hay un colector óptico a 18 mm.
        // El rayo transmitido abandona la lente al girar la cabeza.
        vec3 ray=transpose(normalMatrix)*refract(-v,n,1./1.51);
        ray=normalize(ray);
        vec2 inner=local.xy+ray.xy*.018;
        float shutter=length((inner-vec2(0.,-.032))*vec2(.47,1.));
        float scan=(1.-smoothstep(.006,.033,shutter))*(.36+.64*charge);
        vec3 lens=tint.rgb*.37+vec3(.004,.009,.014)+spec*.57+.39*edge*vec3(.3,.55,.74)+vec3(.62,.038,.016)*scan;
        float pane=1.-smoothstep(.014,.056+fwidth(r.y),abs(r.y+.19*r.x-.47));
        lens+=vec3(.21,.34,.44)*pane*(.38+.62*edge);
        // Una junta de servicio sigue el volumen cilíndrico del muslo
        // o del hombro. El metal aparece en el reborde donde roza la tapa.
        if(tint.a>.39){
          float leg=step(.4,tint.a);
          float u=abs(local.x)+.31*(local.z-.065);
          float y=local.y+mix(.084,.313,leg);
          float arc=abs(y+.49*u-.016);
          float bevel=max(.0007,fwidth(arc)*.59);
          float joint=1.-smoothstep(.001,.0025+bevel,arc);
          float border=1.-smoothstep(.001,.002+bevel,abs(arc-.0036));
          float stripe=1.-smoothstep(.005,.009+bevel,abs(y+.49*u-.028));
          float tooth=1.-smoothstep(.002,.004+bevel,abs(u-.023));
          float closure=step(.0,local.z)*(1.-smoothstep(.004,.007+bevel,abs(y-.003)))*tooth;
          float erosion=clamp(finish.y*3.2+.23*border,0.,1.);
          lacquer=mix(lacquer,vec3(.032,.045,.054),.85*joint);
          lacquer=mix(lacquer,vec3(.023,.04,.06)+.096*spec,.81*stripe);
          lacquer=mix(lacquer,vec3(.38,.18,.045),closure);
          lacquer=mix(lacquer,vec3(.24,.28,.31)+spec,.64*erosion);
          lacquer+=vec3(.32,.24,.14)*border*detail;
        }
        rgb=mix(lacquer,lens,dark);
      }
      rgb=mix(rgb,vec3(.24,.31,.37),chip)*(.97+(.13*finish.x-.06)*(1.-.83*powder));
      vec3 f0=mix(vec3(.043),max(tint.rgb,vec3(.09)),metal*.76);
      vec3 keyDir=normalize(vec3(-.52,.74,.53));
      rgb+=steelKey(n,v,keyDir,roughness,f0)*vec3(1.22,1.27,1.33);
      rgb+=steelKey(n,v,normalize(vec3(.86,.16,-.36)),max(.42,roughness),f0)*vec3(.44,.73,1.);
      float coatF=.04+.96*rim*rim;
      rgb+=vec3(.85,.93,1.)*enamel*(1.-chip)*coatF*(panel+.37*trim);
      // VZ_SURFACE
      if(powder>.05){
        // El filo y los alojamientos expuestos reciben desgaste irregular.
        // Describirlos en el espacio de la tapa, también cuando se desprende.
        vec2 q=vec2(abs(local.z),local.y);
        float bore=min(length(q-vec2(.004,.021)),length(q-vec2(.009,-.382)));
        bore=mix(bore,length(q-vec2(.215,-.023)),step(.136,abs(local.x)));
        float seat=1.-smoothstep(.009,.023,bore);
        float scuff=1.-smoothstep(.0005,.0035+footprint,abs(bore-.014));
        float lip=1.-smoothstep(.004,.034,abs(q.y-.153));
        float grit=clamp(2.6*finish.y+1.9*(finish.x-.38),0.,1.);
        float sky=smoothstep(-.29,.84,n.y);
        vec3 base=rgb*(.55+.39*sky)*(1.-seat*.47);
        vec3 strip=vec3(.22,.32,.42)*(.15+.85*pow(max(0.,r.y),3.))*(.23+trim+.52*rim);
        float exposed=clamp(grit*(scuff*.76+lip*.29+rim*.42),0.,1.);
        rgb=mix(rgb,mix(base,vec3(.27,.31,.35),exposed)+strip,powder);
      }
      rgb+=vec3(.85,.13,.035)*charge*(.55*rim+.034);
      if(tint.a>1.5)rgb=tint.rgb*(.055+1.495*supply+.65*charge)+vec3(.92,.34,.056)*charge*charge;
      if(flash>.005){
        vec3 toFlash=((viewMatrix*vec4(lightPoint,1.)).xyz+V)/max(.0001,radius);
        float d2=max(.001,dot(toFlash,toFlash));
        float lamp=max(0.,dot(toFlash*inversesqrt(d2),n));
        rgb+=vec3(1.,.39,.068)*flash*(.06+lamp)*.135/(.067+d2);
      }
      rgb+=hit*vec3(.99,.47,.16)*(.19+.63*rim);
      gl_FragColor=vec4(rgb,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`})
  material.userData.vzSurface=`
      float shelter;
      vec3 indirect=vzRadiance(V,n,shelter);
      rgb+=vzSpecular(V,n,.31+.18*ceramic)*(.09+.27*metal+.12*rim);
      float pearl=ceramic*smoothstep(.19,.61,tint.r);
      vec3 rimReturn=vec3(.23,.085,.027)*pow(max(0.,dot(n,normalize(vec3(-.93,.14,-.19)))),2.);
      rgb=rgb*(.69+.126*shelter)+tint.rgb*(indirect*(1.-.63*metal)*(1.-.37*pearl)+pearl*rimReturn);
  `
  const geometries=[], wings=[], limbs=[],plates={}
  function plate(key,obj){(plates[key]??=[]).push(obj);return obj}
  const mount=(node,builder)=>{
    const geo=builder.shape()
    // Suavizar alrededor de cada anillo, conservando las aristas
    // cortadas de las tapas y los anclajes mecánicos.
    // Suavizar sólo la circunferencia. Las tapas y los cambios de
    // pendiente quedan duros. Cada sección elíptica tiene su propio eje.
    for(const [from,to,below,above] of builder.rounded||[]){
      const normals=geo.attributes.normal.array,points=geo.attributes.position.array
      for(let j=from;j<to;j+=3){
        const [,w,d,z0,x0]=Math.abs(points[j+1]-below[0])<1e-6?below:above
        const x=(points[j]-x0)/(w*w),z=(points[j+2]-z0)/(d*d)
        const span=Math.hypot(normals[j],normals[j+2])/Math.max(.0001,Math.hypot(x,z))
        normals[j]=x*span;normals[j+2]=z*span
      }
    }
    geometries.push(geo)
    const mesh=new T.Mesh(geo,material);node.add(mesh)
    return mesh
  }
  // Secciones del carenado en altura, semianchos y centro en profundidad.
  // Los extremos cerrados evitan huecos al girar las bielas.
  function loft(b,rows,color,finish=0,sides=12){
    b.set(color,finish)
    let prev,last
    for(const [y,width,depth=width,z=0,x=0] of rows){
      const ring=[]
      for(let j=0;j<sides;j++){
        const a=Oc*(j+.5)/sides
        ring.push([x+width*Math.sin(a),y,z+depth*Math.cos(a)])
      }
      const from=b.xyz.length
      if(prev)for(let j=0;j<sides;j++){
        const next=(j+1)%sides
        b.quad(prev[j],prev[next],ring[next],ring[j])
      }
      const row=[y,width,depth,z,x]
      if(prev)(b.rounded??=[]).push([from,b.xyz.length,last,row])
      last=row
      for(let j=1;j<sides-1;j++){
        if(!prev)b.tri(ring[0],ring[j+1],ring[j])
        else if(y===rows[rows.length-1][0])b.tri(ring[0],ring[j],ring[j+1])
      }
      prev=ring
    }
  }
  function servo(b,x,y,z,r){
    b.disc(x,y,z,r,.74*r,rubber,1,10)
    b.ring(x,y,z+.12*r,.88*r,.21*r,steel,1,12)
    b.disc(x,y,z+.18*r,.53*r,.31*r,chassis,1,8)
    b.strip(x,y,z+.22*r,.68*r,.16*r,lamp,2)
  }
  function fastener(b,x,y,z){
    b.disc(x,y,z,.012,.008,rubber,1,8)
    b.disc(x,y,z+.003,.007,.006,steel,1,6)
  }
  function buildWalker(){
    // Serie civil de custodia, modificada por ARGOS. La carcasa es
    // independiente del fuelle del cuello y de la cintura cardánica.
    const pearl=[0xe8e5dc,0xd4e2e6,0xc8c9c6,0xe6dbcd][role]
    const joint=0x10161d,glass=0x070f18,gasket=0x283239,cold=0x288898
    const chest=new PanelBuilder()
    loft(chest,[[-.323,.147,.087],[-.295,.172,.113],[-.234,.158,.107],[-.185,.121,.086],[-.069,.089,.08]],joint,.37)
    for(let j=0;j<6;j++){
      const y=-.215+j*.025
      loft(chest,[[y,.103,.095],[y+.012,.106,.097]],j===0||j===5?steel:gasket,1)
    }
    loft(chest,[[-.151,.139,.113],[-.102,.16,.122],[.064,.17,.13]],joint,.37)
    loft(chest,[[-.067,.15,.12],[-.047,.169,.134],[.048,.173,.141],
      [.17,shoulder*.87,.149],[.237,shoulder*.89,.147],[.284,shoulder*.84,.132],[.316,.128,.104]],pearl,.38,22)
    loft(chest,[[.278,.188,.117],[.299,.182,.117],[.363,.089,.086],[.427,.072,.069]],joint,.36,18)
    loft(chest,[[.344,.114,.094],[.352,.105,.091]],steel,1,18)
    chest.strip(0,.194,.149,.122,.011,joint,0,0,.007)
    // Collarín, dos hojas de protección y las tomas de aire bajo
    // la placa de serie quedan unidas al torso al girar para lanzar.
    for(const s of [-1,1])chest.plate([[0,.211],[s*.117,.255],[s*.103,.282],[0,.253]],.146,.026,gasket,1,.09)
    const hatch=new PanelBuilder()
    hatch.plate([[-.128,.122],[-.071,.044],[.071,.044],[.128,.122]],.15,.029,steel,1,.07)
    hatch.plate([[-.081,.103],[-.062,.072],[.062,.072],[.081,.103]],.156,.019,joint,0)
    const socket=plate('core',mount(body,hatch))
    // Se desprenden juntos. El módulo no puede quedar colgado en el aire.
    moduleOn(socket,'keel',0,.089,.155)
    for(let j=-2;j<=2;j++)chest.strip(j*.021,.194,.154,.009,.006,j===0?lamp:gasket,j===0?2:1)
    for(const side of [-1,1]){
      chest.strip(side*.124,.249,.121,.01,.059,steel,1,side*.32)
      chest.strip(side*.116,-.148,.076,.029,.131,steel,1,-side*.23,.03)
      chest.strip(side*.112,-.141,.093,.01,.107,joint,0,-side*.23)
      servo(chest,side*.114,-.259,.089,.043)
      if(heavy)chest.strip(side*.173,.102,-.104,.081,.267,pearl,.38,0,.121)
      for(let j=0;j<3;j++)chest.strip(side*.104,.006+j*.016,.116,.03,.005,gasket)
    }
    chest.strip(0,.153,-.131,.208,.265,gasket,1,0,.069)
    mount(body,chest)
    const helm=new PanelBuilder()
    loft(helm,[[-.131,.053,.075,.02],[-.106,.083,.1,.016],[-.045,.112,.121],
      [.048,.121,.128],[.105,.103,.108],[.139,.067,.074],[.15,.028,.034]],glass,.27,22)
    const rim=new PanelBuilder()
    for(const side of [-1,1]){
      rim.strip(.113*side,.025,.018,.039,.088,steel,1,-.079*side,.082)
      helm.strip(.115*side,.021,.034,.027,.059,joint,.36,-.079*side,.069)
      helm.strip(.044*side,.061,.114,.081,.011,steel,1,side*.08,.008)
      helm.strip(.106*side,.016,.018,.022,.086,gasket,1,0,.088)
      rim.strip(.112*side,-.017,.036,.0055,.121,cold,1,-.077*side)
      rim.strip(.09*side,-.092,.067,.006,.074,cold,1,-side*.49)
      rim.strip(.046*side,-.125,.082,.062,.0055,cold,1,side*.21)
      helm.strip(.042*side,-.029,.127,.067,scout?.011:.014,lamp,2,side*.07)
      fastener(helm,side*.092,.071,.078)
    }
    helm.disc(0,-.032,.128,heavy?.028:.021,.018,0x8c2216,1,12)
    helm.disc(0,-.032,.134,heavy?.017:.014,.011,lamp,2,12)
    if(role===3)helm.strip(-.122,.099,.013,.013,.151,steel,1)
    mount(head,helm)
    // El puente entra 12 mm en ambas sienes. Las patillas enlazan
    // las dos guías de cada mejilla al desprenderse el conjunto.
    rim.strip(0,.025,-.052,.218,.023,gasket,1,0,.021)
    for(const side of [-1,1])rim.strip(.104*side,-.065,.054,.013,.036,gasket,1,-.19*side,.036)
    plate('head',mount(head,rim))

    // El centro del receptor es el anclaje de las manos. Comparten
    // su transformación, incluido el retroceso y la bajada al cubrirse.
    const rifle=new PanelBuilder(), bore=heavy?.078:.042
    const coat=[0x242d3c,0xb36135,0x24b8a4,0xf39027][slot]
    gun.name=['V-9','V-9 · Triple','Fulgor','Trueno'][slot]
    rifle.strip(0,-.019,.02,.081,.111,chassis,0,0,.246)
    rifle.strip(0,.009,.224,.107,.108,0x333b4a,1,0,.29)
    rifle.strip(0,-.084,.094,.072,.131,rubber,0,-.09,.067)
    rifle.strip(0,.072,.166,.1,.027,coat,1,0,.21)
    for(let j=0;j<4;j++)rifle.strip(0,.084,.164-j*.045,.109,.012,steel,1,0,.018)
    if(role===3||role===0){
      rifle.strip(0,.105,.096,.039,.058,rubber,0,0,.081)
      rifle.disc(0,.124,.161,role===3?.051:.038,.144,steel,1)
      rifle.disc(0,.124,.163,.026,.017,lamp,2)
    }
    // Los cuatro perfiles comparten ambos puntos de empuñadura. El tubo
    // queda embutido en el receptor incluso con el Fulgor más largo.
    const guard=barrel-.027,length=guard-.211
    const half=Math.max(.058,bore+.007)+(slot===3?.019:0)
    rifle.plate([[-half,.041],[-half,-.022],[-half+.018,-.046],[half-.018,-.046],
      [half,-.022],[half,.041],[half-.018,.067],[-half+.018,.067]],guard,length,coat,.39,.09)
    for(const s of [-1,1]){
      rifle.strip(s*.053,.049,.213,.012,.028,coat,.39,0,.174)
      rifle.strip(s*half,.012,guard-.016,.006,.042,gasket,1,0,length-.021)
    }
    if(slot===1){
      // Tres nervios de cobre escalonados, legibles también de frente.
      for(let j=-1;j<=1;j++){
        const h=j===0?.042:.033
        rifle.strip(j*.033,.067,guard+.009,.024,h,coat,1,0,length+.011)
        rifle.strip(j*.033,.067,guard+.011,.012,h-.013,0xff9d44,2,0,.008)
      }
    }else if(slot===2){
      // Óptica en puente y mangas ventiladas en los dos flancos.
      for(const s of [-1,1]){
        rifle.strip(s*.046,.097,.24,.018,.081,coat,.38,0,.037)
        for(let j=0;j<7;j++){
          const z=guard-.029-j*(length-.061)/6
          rifle.strip(s*(half+.002),.007,z,.012,.078,coat,.38,-s*.12,.015)
        }
        rifle.strip(s*(half-.009),.045,guard-.004,.024,.03,steel,1,0,length-.01)
      }
      rifle.strip(0,.139,.24,.11,.016,rubber,0,0,.037)
      rifle.strip(0,.14,.243,.061,.006,coat,2,0,.007)
    }else if(slot===3){
      for(let j=0;j<4;j++){
        rifle.strip(0,-.042,guard-.014-j*.026,half*2+.006,.056,j===0?coat:gasket,1,0,.016)
      }
    }else{
      rifle.strip(0,.066,guard-.004,.021,.026,steel,1,0,.039)
      rifle.strip(0,.069,guard-.002,.009,.011,lamp,2,0,.007)
    }
    rifle.disc(0,.006,barrel,bore,barrel-.208,rubber,1)
    rifle.disc(0,.006,barrel+.029,bore+.012,.074,steel,1)
    if(slot===3){
      // La placa doble avanza por delante del anillo de blindaje. El
      // destello y la trayectoria nacen en el centro de ambas salidas.
      const r=heavy?.052:.039
      rifle.strip(0,.006,barrel+.052,4.32*r,2.12*r,coat,.38,0,.028)
      for(const s of [-1,1]){
        const x=s*r*1.046
        rifle.disc(x,.006,barrel+.071,r,.028,steel,1)
        rifle.disc(x,.006,barrel+.075,r*.78,.017,glass)
        rifle.ring(x,.006,barrel+.077,r*.729,.007,0xff8027,2)
      }
    }else{
      rifle.disc(0,.006,barrel+.033,bore-.009,.022,0x0b0f18)
      rifle.ring(0,.006,barrel+.036,bore-.007,.009,lamp,2)
    }
    if(role===1)rifle.disc(0,-.054,barrel+.016,.025,.122,red,1)
    if(heavy)rifle.disc(0,-.071,.216,.079,.142,red,1)
    const grip=[new T.Vector3(-lead*.041,-.063,.183),new T.Vector3(lead*.038,-.066,.013)]
    // La mano del disparador pertenece a la muñeca, incluso al soltar
    // el fusil. La palma de apoyo se monta más abajo con el lanzador.
    const trigger=new PanelBuilder()
    loft(trigger,[[-.052,.039,.05],[-.027,.061,.061],[.029,.057,.065],[.046,.041,.052]],rubber,0,8)
    for(let j=-1;j<=1;j++)trigger.strip(0,.022*j,.061,.075,.017,0x454e5e)
    mount(gun,rifle)
    for(const side of [-1,1]){
      const pad=new T.Group(),armor=new PanelBuilder(),upper=new PanelBuilder(),fore=new PanelBuilder(),thigh=new PanelBuilder(),shin=new PanelBuilder(),boot=new PanelBuilder()
      loft(armor,[[-.127,.081,.087],[-.059,.096,.104],[.014,.096,.103],[.064,.084,.093],[.092,.055,.068],[.104,.024,.038]],pearl,.395,18)
      loft(armor,[[-.116,.086,.089],[-.108,.087,.092]],gasket,1)
      armor.strip(.033*side,-.051,.099,.038,.012,cold,1)
      if(heavy)armor.strip(.067*side,.004,.073,.053,.106,steel,1,side*.18)
      mount(pad,armor);wings.push(pad)
      plate(side<0?'armL':'armR',pad)
      loft(upper,[[-.347,.045],[-.307,.065],[-.261,.064],[-.183,.057],[0,.072]],joint,.37)
      loft(upper,[[-.226,.059],[-.211,.067],[-.132,.078],[-.08,.085]],pearl,.38,16)
      loft(fore,[[-.298,.037],[-.248,.05],[-.096,.061],[-.03,.063],[.057,.043]],joint,.37)
      loft(fore,[[-.225,.053],[-.206,.061],[-.117,.071],[-.065,.06]],steel,1,16)
      loft(fore,[[-.221,.052,.021,.04],[-.121,.068,.036,.046],[-.085,.054,.019,.047]],pearl,.38)
      loft(fore,[[-.252,.055],[-.228,.057]],gasket,1)
      loft(thigh,[[-.451,.067],[-.375,.073],[-.167,.083],[-.092,.101],[.039,.091]],joint,.37)
      loft(thigh,[[-.388,.069,.079],[-.33,.081,.091],[-.206,.092,.104],[-.134,.099,.108],[-.106,.09,.097]],pearl,.405,18)
      loft(thigh,[[-.116,.091,.101],[-.097,.087,.099]],steel,1)
      thigh.strip(side*.05,-.139,.095,.016,.051,gasket,1,side*.16)
      loft(shin,[[-.434,.042],[-.336,.052],[-.167,.054],[-.041,.073],[.054,.067]],joint,.37)
      const greave=new PanelBuilder()
      loft(greave,[[-.352,.05,.058],[-.309,.054,.071],[-.177,.067,.077],[-.068,.077,.079],[-.052,.071,.078]],pearl,.38,18)
      for(const limbSide of [-1,1]){
        shin.strip(limbSide*.054,-.267,-.045,.014,.241,steel,1,limbSide*-.069,.017)
        fore.strip(limbSide*.043,-.143,.052,.013,.131,gasket,1)
      }
      for(let j=0;j<3;j++)shin.strip(side*.032,-.108-.019*j,.072,.03,.006,joint)
      loft(boot,[[-.096,.074,.149,.054],[-.052,.077,.146,.057],[-.012,.069,.117,.041],[.021,.058,.074],[.099,.048,.053]],joint,.36)
      loft(boot,[[-.104,.076,.151,.054],[-.081,.079,.15,.054]],gasket)
      servo(upper,0,-.305,.046,.048)
      servo(shin,0,-.017,.069,.061)
      const arm=mount(body,upper);arm.add(pad);pad.position.y=-.014
      const tibia=mount(stance,shin)
      plate(side<0?'legL':'legR',mount(tibia,greave))
      limbs.push({side,arm,fore:mount(body,fore),thigh:mount(stance,thigh),shin:tibia,
        boot:mount(stance,boot),hand:side===lead?mount(body,trigger):null,grip:grip[Number(side===lead)]})
    }
  }
  function pulseEmitter(){
    const b=new PanelBuilder(),r=heavy?.076:.056
    // El fondo del conducto y los dos asientos forman una sola camisa.
    b.lathe(0,.006,1,[[0,barrel-.038],[r-.034,barrel-.038],[r-.032,barrel-.035],
      [r-.032,barrel-.014],[r-.025,barrel-.014],[r-.024,barrel-.012],
      [r-.024,barrel+.015],[r-.022,barrel+.017],[r-.009,barrel+.017],
      [r-.005,barrel+.011],[r-.005,barrel],[r,barrel-(barrel+.043)*.25],
      [r,-.043],[0,-.043]],rubber,1,24)
    b.ring(0,.006,barrel+.008,r+.012,.026,steel,1,24,1,.075)
    b.ring(0,.006,barrel+.022,r-.013,.01,lamp,2,24)
    b.ring(0,.006,barrel-.011,r-.027,.003,0x96351b,2,24,1,.006)
    b.strip(0,-.031,.076,r*2.12,.093,red,1,0,.107)
    mount(gun,b)
  }
  function buildHound(){
    const honey=[0xffc633,0xffca2b,0xf4b027,0xffd55c][role]
    const yellow=0xffda64,under=0x171b20,boot=0x171b24,poly=0x242737
    const back=new PanelBuilder(),face=new PanelBuilder()
    // El frente de cada pieza lateral se dibuja en XY y se monta
    // hacia fuera, con los motores coaxiales a sus respectivos ejes.
    function lateral(host,part,s){
      for(let j=0;j<part.xyz.length;j+=3){
        const x=part.xyz[j],z=part.xyz[j+2]
        part.xyz[j]=s*z
        part.xyz[j+2]=-s*x
      }
      host.xyz.push(...part.xyz);host.paint.push(...part.paint)
    }
    function hub(b,x,y,z,r){
      b.disc(x,y,z,r,r*.61,under,1,14)
      b.ring(x,y,z+.002,r*.89,.011,0x59616b,1,14)
      b.disc(x,y,z+.005,r*.60,.01,poly,1,8)
      b.disc(x,y,z+.008,r*.213,.008,steel,1,6)
    }
    // Viga hueca central y dos hombros independientes de las tapas.
    const tube=[[-.155,-.018],[-.111,-.077],[.111,-.077],[.155,-.018],
      [.155,.137],[.099,.197],[-.099,.197],[-.155,.137]]
    back.plate(tube,.553,1.125,under,1,.089)
    back.plate(tube.map(([x,y])=>[x*1.09,y*1.04]),.291,.586,honey,1,.038)
    back.plate(tube,.495,.992,boot,0,.12)
    back.strip(0,.187,.421,.236,.054,yellow,1,0,.841)
    back.strip(0,.219,.214,.227,.031,under,1,0,.538)
    back.strip(0,.233,.183,.211,.014,0x474d52,1,0,.481)
    for(const s of [-1,1]){
      back.strip(.11*s,.239,.105,.032,.046,boot,1,0,.329)
      back.strip(.11*s,.267,.091,.019,.013,steel,1,0,.283)
      back.strip(.11*s,.269,.112,.02,.012,red,1,0,.049)
    }
    const hatch=new PanelBuilder()
    for(let j=0;j<8;j++)hatch.strip(0,.235,.142-.045*j,.172,.009,under,1,0,.019)
    plate('core',mount(body,hatch))
    back.strip(0,-.058,.457,.207,.058,poly,1,0,.903)
    back.plate(tube,.553,.089,honey,1,.16)
    for(const s of [-1,1]){
      const box=new T.Group(),casing=new PanelBuilder()
      body.add(box);wings.push(box)
      const shell=[[-.305,-.012],[-.262,-.069],[.217,-.069],[.274,-.021],
        [.299,.121],[.232,.19],[-.244,.19],[-.304,.144]]
      casing.plate(shell,.18,.091,honey,1,.131)
      casing.plate([[-.292,.11],[-.176,.105],[-.154,.135],[.208,.135],[.206,.086],
        [-.146,.084],[-.182,.063],[-.292,.063]],.183,.023,under,1,.027)
      casing.strip(.018,.109,.188,.301,.015,steel,1)
      casing.strip(-.006,.026,.189,.29,.044,poly,1,0,.019)
      for(let j=-3;j<=3;j++)casing.strip(.037*j,.026,.198,.012,.042,steel,1,.38,.013)
      for(let k=-1;k<=1;k++){
        casing.disc(s*-.181+k*.042,.103,.2,.016,.022,poly,1,8)
        casing.disc(s*-.181+k*.042,.106,.202,.008,.011,k?steel:0xb8dbe8,1,8)
      }
      for(const f of [-1,1]){
        const x=f*.394*s
        hub(casing,x,.066,.218,.103)
        casing.strip(x,.174,.168,.177,.037,yellow,1,0,.046)
        fastener(casing,f*.215,-.023,.186)
      }
      casing.plate([[s*.462,-.054],[s*.565,-.061],[s*.607,.143],
        [s*.56,.181],[s*.477,.188]],.171,.292,honey,1,.116)
      casing.strip(s*.541,.07,.178,.053,.137,poly,1,-s*.214)
      for(let k=-1;k<=1;k++)casing.strip(s*(.54+k*.007),.071-.033*k,.186,.027,.016,k>0?0x61f7d8:0x536366,k>0?2:0)
      for(let k=0;k<6;k++)casing.strip(-.097+.029*k,-.036,.181,.012,.023,0xbf7e14,0,-.31)
      lateral(back,casing,s)
      const pod=new PanelBuilder()
      pod.plate([[-.051,-.041],[.051,-.041],[.064,.036],[-.064,.036]],.057,.183,boot,1)
      pod.strip(0,.004,.059,.076,.016,0xff3015,2)
      box.position.set(.084*s,.134,-.578);box.rotation.y=Math.PI
      mount(box,pod)
    }
    mount(body,back)
    // Apertura de amenaza roja en un bloque óptico blindado.
    const visor=new PanelBuilder()
    visor.plate([[-.156,.087],[-.119,.142],[.119,.142],[.156,.087],
      [.126,-.109],[.082,-.134],[-.108,-.126]],.089,.203,honey,1,.148)
    face.plate([[-.117,.089],[.117,.089],[.102,-.094],[-.09,-.094]],.112,.073,under,1,.113)
    face.disc(0,.012,.135,.084,.082,steel,1,16)
    face.ring(0,.012,.149,.081,.014,boot,1,18)
    face.disc(0,.012,.152,.069,.022,0x4c0f12,1,16)
    face.ring(0,.012,.159,.064,.018,0xff1005,2,18)
    face.disc(0,.012,.161,.042,.014,0xff1810,2,14)
    face.disc(-.013,.024,.165,.017,.01,white,2,8)
    for(const s of [-1,1]){
      face.strip(s*.122,.009,.102,.014,.097,under,1,s*.107)
      face.strip(s*.124,.022,.113,.007,.047,0xff3415,2,s*.107)
      fastener(face,s*.112,.102,.093)
    }
    mount(head,face)
    plate('head',mount(head,visor))
    head.add(gun)
    const emitter=new PanelBuilder()
    emitter.disc(0,.004,barrel,.041,.146,boot,1,14)
    emitter.ring(0,.004,barrel+.008,.038,.008,steel,1,12)
    emitter.disc(0,.004,barrel+.01,.021,.014,0xff3119,2,10)
    mount(gun,emitter)
    for(const side of [-1,1])for(const fore of [-1,1]){
      const femur=new PanelBuilder(),piston=new PanelBuilder(),foot=new PanelBuilder()
      const cover=new PanelBuilder(),fork=new PanelBuilder()
      loft(femur,[[-.459,.027],[-.421,.051],[-.247,.043],[-.094,.059],
        [-.034,.077],[.041,.079],[.086,.049]],under,1,12)
      cover.plate([[-.075,.047],[-.032,.094],[.024,.099],[.077,.056],
        [.075,-.087],[.05,-.308],[.04,-.416],[.012,-.449],
        [-.026,-.443],[-.045,-.414],[-.05,-.278],[-.074,-.088]],.081,.094,honey,1,.15)
      cover.strip(.046,-.126,.08,.009,.226,yellow,1,-.075)
      fastener(cover,.004,.021,.087)
      fastener(cover,.009,-.382,.085)
      hub(cover,0,-.417,.036,.053)
      const shell=new PanelBuilder()
      lateral(shell,cover,side)
      fork.plate([[-.046,.009],[-.018,.049],[.03,.043],[.048,.003],
        [.031,-.208],[.015,-.401],[-.016,-.414],[-.031,-.213]],.029,.058,boot,1,.086)
      // Espinilla de dos largueros, articulación y almohadilla reemplazable.
      for(const k of [-1,1]){
        fork.strip(k*.017,-.176,.036,.014,.279,poly,1,k*.039,.023)
        fork.strip(k*.016,-.348,.037,.016,.169,under,1,-k*.074,.028)
      }
      hub(fork,0,-.428,.043,.039)
      lateral(piston,fork,side)
      loft(foot,[[-.057,.04,.052],[-.04,.056,.067],[-.018,.059,.068],
        [.025,.052,.061],[.041,.034,.043]],boot,0,12)
      for(const y of [-.031,-.014])loft(foot,[[y,.061,.07],[y+.008,.061,.07]],0x282b32,1,12)
      const upper=mount(stance,femur)
      plate((fore<0?'rear':'leg')+(side<0?'L':'R'),mount(upper,shell))
      limbs.push({side,fore,upper,lower:mount(stance,piston),pad:mount(stance,foot)})
    }
  }
  function buildInterceptor(){
    // Cruceta plegable de patrulla. Los motores posteriores van más altos:
    // los cuatro discos de giro se leen por separado incluso de frente.
    const hull=new PanelBuilder(),camera=new PanelBuilder(),graphite=0x262b34,basalt=0x424853
    const signal=0xff2011,trim=0xb8c5ca,span=heavy?1.052:scout?.949:1
    loft(hull,[[-.141,.149,.291],[-.076,.237,.37],[.081,.231,.422],
      [.154,.163,.396],[.186,.128,.326]],graphite,1,10)
    hull.plate([[-.17,.172],[.17,.172],[.217,.064],[.128,.014],
      [-.128,.014],[-.217,.064]],.416,.194,basalt,1,.17)
    hull.strip(.063,.186,.235,.028,.009,trim,0,0,.531)
    hull.strip(-.08,.181,.15,.043,.009,red,1,0,.39)
    hull.strip(0,.087,.426,.27,.035,rubber,0)
    hull.strip(0,-.217,.304,.163,.262,graphite,1,0,.155)
    // Tapa extraíble y junta del módulo de vuelo, iluminada de canto.
    hull.strip(0,.184,.232,.152,.034,rubber,0,0,.439)
    const hatch=new PanelBuilder()
    hatch.strip(0,.198,.204,.122,.019,basalt,1,0,.403)
    for(let j=-2;j<=2;j++)hatch.strip(0,.211,.048+j*.049,.096,.013,graphite,1,0,.023)
    hatch.strip(0,.205,.201,.068,.018,signal,2,0,.037)
    plate('core',mount(body,hatch))
    hull.strip(0,-.293,.308,.151,.053,steel,1,0,.093)
    for(const side of [-1,1]){
      hull.strip(side*.118,.088,.431,.065,.013,signal,2)
      hull.strip(side*.218,.028,.212,.041,.086,rubber,0,0,.439)
      hull.strip(side*.221,.055,.215,.037,.031,red,1,0,.162)
      hull.strip(side*.167,-.151,.244,.027,.221,basalt,1,side*.25,.069)
      hull.strip(side*.197,-.259,.274,.057,.039,rubber,0,0,.319)
      hull.disc(side*.157,.122,.415,.012,.009,rubber,1,8)
      for(let j=0;j<5;j++)hull.strip(side*.128,.158,-.025-.051*j,.069,.013,rubber,0,0,.019)
    }
    mount(body,hull)
    // Estabilizador y lente del sensor: aro activo, pupila y reflejo.
    camera.disc(0,0,.047,.158,.173,basalt,1,16)
    camera.disc(0,0,.072,.139,.052,rubber,0,20)
    const visor=new PanelBuilder()
    visor.ring(0,0,.087,.131,.022,red,1,20)
    plate('head',mount(head,visor))
    camera.ring(0,0,.092,.11,.019,signal,2,22)
    camera.disc(0,0,.088,.092,.034,0x32111c,1,18)
    camera.disc(0,0,.097,.061,.023,signal,2,16)
    camera.disc(0,0,.099,.031,.016,0x9b1219,1,12)
    camera.disc(-.027,.024,.101,.017,.013,white,2,8)
    mount(head,camera);pulseEmitter()
    for(const side of [-1,1]){
      // Dos semibrazos rígidos en el primer lote de cada costado. Al
      // romperse se conserva la geometría real de ese lado, con sus motores.
      const pod=new T.Group(),bracket=new PanelBuilder(),fans=[]
      body.add(pod);wings.push(pod)
      plate(side<0?'rotorL':'rotorR',pod)
      pod.position.set(.424*side,0,0)
      bracket.strip(-.264*side,.044,.182,.047,.045,graphite,1,0,.364)
      for(const fore of [-1,1]){
        const forward=fore>0,x=side*((forward?.704:.517)*span-.424)
        const y=forward?-.008:.143,z=fore*(forward?.432:.481)
        const ax=-.264*side,ay=.044,az=fore*.152
        const d=Math.hypot(x-ax,z-az),palmGeometry=(x-ax)/d,dz=(z-az)/d
        const i=bracket.xyz.length
        bracket.plate([[0,-.084],[d,-.058],[d,.058],[0,.084]],.033,.087,basalt,1,.134)
        bracket.strip(.34*d,0,.039,.029,.153,trim,0)
        bracket.strip(.72*d,0,.039,.26*d,.088,graphite)
        bracket.strip(.661*d,0,.045,.086*d,.07,red,1)
        for(let j=i;j<bracket.xyz.length;j+=3){
          const u=bracket.xyz[j],v=bracket.xyz[j+1],h=bracket.xyz[j+2]
          bracket.xyz[j]=ax+palmGeometry*u+dz*v
          bracket.xyz[j+1]=ay+h+u*(y-ay)/d
          bracket.xyz[j+2]=az+dz*u-palmGeometry*v
        }
        const motor=(rows,c,m=1)=>loft(bracket,rows.map(([h,r])=>[y+h,r,r,z,x]),c,m,12)
        motor([[-.101,.054],[-.084,.081],[.021,.091],[.043,.078]],graphite)
        motor([[.039,.081],[.079,.074]],steel)
        motor([[.074,.076],[.106,.055]],rubber)
        motor([[.109,.031],[.138,.019]],trim)
        motor([[-.088,.071],[-.065,.081]],red)
        bracket.strip(x,y-.046,z+.09,.095,.029,signal,2,0,.009)
        const fan=new PanelBuilder(),r=(forward?.314:.294)*span
        for(const end of [-1,1]){
          const blade=[[.02,-.025],[r*.73,-.061],[r,-.05],[r,.011],[r*.81,.031],[r*.28,.046],[.021,.021]]
          fan.plate(blade.map(([u,v])=>[u*end,v*end]),.012,.018,graphite,1,.09)
          fan.strip(r*.84*end,-.012*end,.013,.023,.078,forward?red:trim,forward?1:0)
          fan.strip(r*.78*end,-.011*end,.014,.007,.082,trim,0)
        }
        fans.push({fore,x,y,z,fan,radius:r})
      }
      mount(pod,bracket)
      for(const {fore,x,y,z,fan,radius} of fans){
        const rotor=mount(pod,fan)
        rotor.position.set(x,y+.102,z)
        limbs.push({side,fore,rotor,radius})
      }
    }
  }
  if(family===0)buildWalker()
  else if(family===1)buildHound()
  else buildInterceptor()
  const spark=new T.Mesh(new T.PlaneGeometry(.62,.62),new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 uvF;
      void main(){uvF=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float flash;varying vec2 uvF;
      void main(){
        float d=length(uvF);
        float ray=pow(abs(sin(atan(uvF.y,uvF.x)*3.+flash*2.)),12.);
        float core=1.-smoothstep(.008,.104+ray*.169,d);
        float halo=pow(1.-smoothstep(.0,.309,d),2.);
        gl_FragColor=vec4(1.,.32+.59*core,.038+.49*core,(core+.82*halo)*flash);
      }`}))
  spark.position.set(0,.006,barrel+mouth);gun.add(spark)
  // Resolver ambos codos y ambas rodillas en sus marcos locales. Los
  // objetivos de muñeca son puntos del arma y los de tobillo del apoyo.
  const down=new T.Vector3(0,-1,0),axis=new T.Vector3(),bend=new T.Vector3(),joint=new T.Vector3(),start=new T.Vector3(),end=new T.Vector3()
  function bone(mesh,a,b,len){
    axis.subVectors(b,a)
    mesh.position.copy(a)
    mesh.scale.y=axis.length()/len
    mesh.quaternion.setFromUnitVectors(down,axis.normalize())
  }
  function chain(upper,lower,a,b,x,y,z,first,last){
    axis.subVectors(b,a)
    const d=Math.max(.001,axis.length()),t=(d*d+first*first-last*last)/(2*d)
    axis.normalize()
    bend.set(x,y,z).addScaledVector(axis,-bend.dot(axis)).normalize()
    joint.copy(a).addScaledVector(axis,t).addScaledVector(bend,Math.sqrt(Math.max(.0001,first*first-t*t)))
    bone(upper,a,joint,first)
    bone(lower,joint,b,last)
  }
  const carry=new T.Group()
  if(!family){
    body.add(carry)
    // Las falanges viajan con el objeto al armar el lanzamiento. No queda
    // un segundo guante pegado al guardamanos tras retirar la mano.
    const palm=new PanelBuilder()
    loft(palm,[[-.059,.035,.045],[-.021,.056,.054],[.027,.054,.049],[.051,.041,.038]],rubber,.36,10)
    for(let j=0;j<4;j++){
      palm.strip(lead*.015,(j-1.5)*.021,.058,.082,.018,steel,1,.06*lead,.028)
      palm.strip(lead*.051,(j-1.5)*.021,.044,.024,.019,0x334355,1,.06*lead,.048)
    }
    palm.strip(-lead*.049,.026,.031,.026,.065,steel,1,lead*.54,.037)
    mount(carry,palm)
    limbs.find(l=>l.side!==lead).hand=carry
  }
  const wake=family===2?rotorWake(limbs):null
  function animate(time,warn,hit,id,duck=0,run=0,flash=0,toss,pitch=0,damage,zone,motion){
    const phase=time*2.4+id*2.12,breath=time?Math.sin(phase):0
    const aim=ease(warn*2.1+.085)*(1-duck)*(1-.35*run)
    const brace=Math.max(aim,flash),cover=Math.max(duck,hit*.54)
    const sideHit=zone?.endsWith('L')?-1:zone?.endsWith('R')?1:lead
    const legL=damage?.legL||0,legR=damage?.legR||0
    const recoil=hit*sideHit,tilt=legL-legR
    const stride=motion?.phase||0,drift=motion?.drift||0
    stance.rotation.y=0
    if(family===1){
      // Los eslabones se resuelven desde las caderas ya orientadas, con
      // contacto fijo en el piso durante cada apoyo del trote diagonal.
      const beat=stride+id
      stance.rotation.y=motion.turn
      const load=motion.crouch,bias=motion.bias
      const rearL=damage?.rearL||0,rearR=damage?.rearR||0
      const lean=Math.max(legL,rearL)-Math.max(legR,rearR)
      body.rotation.set(.024*breath+.099*cover-.18*hit+.078*load-.059*flash+.13*motion.pitch,
        .23*recoil-.107*bias,motion.bank+.052*run*Math.sin(beat)+.173*lean-.084*bias)
      body.position.set(-.033*bias,.026*run*Math.abs(Math.sin(beat))-.017*cover-.057*load,.048*load-.032*flash)
      head.position.set(0,.068-.016*cover,.524)
      head.rotation.set(.026*(1-brace)+pitch*brace-body.rotation.x-.096*hit+.32*motion.down,
        motion.look-body.rotation.y+.029*breath*(1-brace),-.029*breath,'YXZ')
      gun.position.set(0,-.112,-.092-.031*flash)
      gun.rotation.x=-.177*flash
      motion.prepare()
      for(let j=0;j<limbs.length;j++){
        const {side,fore,upper,lower}=limbs[j]
        const limp=fore<0?(side<0?rearL:rearR):(side<0?legL:legR)
        start.set(.222*side,.066,.394*fore).applyQuaternion(body.quaternion).add(body.position)
        if(!lower.visible){
          motion.kneel(j,start,end)
          bone(upper,start,end,.417)
          continue
        }
        motion.place(j,start,end,limp,duck)
        // El par posterior carga la pelvis. La rodilla recoge hacia
        // delante, en oposición al tren delantero, sin mover las huellas.
        chain(upper,lower,start,end,side*(fore<0?.29:.13),.041,-fore,.417,.428)
      }
    }else if(family===2){
      const fly=1-motion.land
      const dip=(.349+.881*pitch+.054*breath+.085*brace-.144*hit+.148*run)*fly
      const bank=(damage?.rotorL||0)-(damage?.rotorR||0)
      body.rotation.set(dip,.094*breath*(1-brace)-.28*drift,
        (lead*(.064*breath+.27*run)+.32*recoil+.46*bank+.24*drift)*fly)
      body.position.y=(.029*breath-.052*hit)*fly
      head.position.set(0,-.024,.412)
      head.rotation.set(pitch-dip,.177*breath*(1-brace)-body.rotation.y,-body.rotation.z)
      gun.position.set(0,-.319,.275-.027*flash)
      gun.rotation.set(pitch-dip-.069*flash,-body.rotation.y,0)
      for(const {side,fore,rotor} of limbs){
        if(damage?.[side<0?'rotorL':'rotorR']>=1)continue
        const spin=fore*side*(time*(24.1+role*1.7+fore*.81)+id*.71+hit*.87)
        rotor.rotation.set(-Math.PI*.5,0,spin+side*.43+fore*.84)
      }
      wake(time,damage)
    }else{
      body.position.set(motion.lean,-motion.sink,motion.driveZ)
      body.rotation.set(.064+.153*brace+.37*duck-.15*motion.strike-.049*flash+motion.pitch+.257*motion.down,
        motion.yaw+motion.twist+.092*run*Math.sin(stride)-.141*tilt*motion.down,
        .071*lead*duck+motion.bank+.071*tilt+.097*tilt*motion.down,'YXZ')
      head.position.set(lead*(.034+.042*brace),.503+.013*breath-.034*cover,.01+.037*brace)
      head.rotation.set(.55*pitch-body.rotation.x+.096*cover-.17*hit+.335*motion.release,
        -body.rotation.y+.069*breath*(1-brace)+motion.flinch+motion.look,lead*.094*brace)
      gun.position.set(lead*(.174-.068*brace),.036+.171*brace-.107*cover+.008*breath-motion.rise,
        .299-.057*flash)
      const armDamage=(damage?.armR||0)-(damage?.armL||0)
      gun.rotation.set(.51*(1-brace)+pitch*brace-body.rotation.x+.33*cover-.159*flash+.21*Math.abs(armDamage)*(1-brace),
        -lead*(.884-.82*brace)-body.rotation.y,.111*lead*(1-brace)-.25*armDamage,'YXZ')
      // Recoger el arma contra el peto antes de que el brazo auxiliar
      // llegue al tope. Así las manos conservan el punto de agarre.
      for(const {side,grip} of limbs){
        start.set(shoulder*side,.254,0)
        end.copy(grip).applyQuaternion(gun.quaternion).add(gun.position).sub(start)
        const length=end.length()
        if(length>.591)gun.position.addScaledVector(end,.591/length-1)
      }
      motion.prepare()
      for(let i=0;i<limbs.length;i++){
        const {side,arm,fore,thigh,shin,hand,grip}=limbs[i]
        start.set(shoulder*side,.254,0)
        end.copy(grip).applyQuaternion(gun.quaternion).add(gun.position)
        hand.quaternion.copy(gun.quaternion)
        if(motion.disabled){
          // Soltar ambas presas. Al fallar el tren inferior los brazos
          // amortiguan el cabeceo; de pie el brazo sano protege el núcleo.
          const blend=motion.release,k=motion.down,reach=motion.reach
          end.x+=(side*(.104+.243*k-.277*reach)-end.x)*blend
          end.y+=(-.035-.234*k+.233*reach-end.y)*blend
          end.z+=(.235+.018*k-.042*reach+.048*Math.sin(Math.PI*reach)-end.z)*blend
          end.sub(start).clampLength(0,.591).add(start)
          hand.rotateX(blend*(.56+.68*k))
          hand.rotateZ(-side*blend*.73)
        }else if(side!==lead){
          // La palma auxiliar abandona el guardamanos durante la ronda.
          // El hombro conserva sus dos segmentos, también al recogerla.
          const signal=motion?.signal||0
          if(signal){
            const w=Math.abs(signal),halt=signal>0
            end.x+=(side*(halt?.25:.162)-end.x)*w
            end.y+=((halt?.282:.49)-end.y)*w
            end.z+=((halt?.521:.101)-end.z)*w
          }
          if(toss?.active&&time){
            const wind=ease(toss.wind),release=ease(toss.flight/.21)
            const weight=ease(toss.wind*4)*(1-ease((toss.flight-.19)/.34))
            const reach=.31-.4*wind+.59*release
            end.x+=(side*(.38+.06*wind)-end.x)*weight
            end.y+=(-.14+.73*wind-.42*release-end.y)*weight
            end.z+=(reach-end.z)*weight
          }
          if(signal||toss?.active)end.sub(start).clampLength(0,.591).add(start)
          if(signal){
            carry.rotateX(-1.53*Math.abs(signal))
            carry.rotateZ(lead*signal*.61)
          }
          if(toss?.active){
            const weight=ease(toss.wind*4)*(1-ease((toss.flight-.19)/.34))
            carry.rotateX(-weight*1.27)
            carry.rotateZ(lead*.46*weight)
          }
        }
        if(arm.visible){
          hand.position.copy(end)
          // Al cruzar la mano sobre el peto, adelantar el polo del
          // codo antes de que la muñeca pase el plano medio del cuerpo.
          const guard=motion.release*(1-motion.down)
          chain(arm,fore,start,end,(.93+.44*guard)*side,-1,-.43+1.96*guard,.31,.285)
        }
        const limp=side<0?legL:legR
        start.set(.117*side,-.255,0).applyQuaternion(body.quaternion).add(body.position)
        if(shin.visible){
          motion.place(i,start,end,limp)
          chain(thigh,shin,start,end,side*.46,.14,1,.442,.43)
        }else{
          motion.kneel(i,start,end)
          bone(thigh,start,end,.442)
        }
      }
    }
    uniforms.charge.value=warn;uniforms.hit.value=hit;uniforms.flash.value=flash
    const outage=motion.disabled||motion.down>0||damage?.rotorL>=1||damage?.rotorR>=1
    uniforms.supply.value=outage ? .052 : 1-.58*(damage?.head||0)
    spark.visible=flash>.018
    spark.scale.setScalar(.61+.69*flash)
    if(flash>.005){
      gun.localToWorld(uniforms.lightPoint.value.copy(spark.position))
      uniforms.radius.value=root.getWorldScale(axis).x
    }
  }
  const bones={body,stance,head,gun,limbs,plates,lead,barrel,heavy}
  return {root,wings,bones,carry,muzzle:spark,feet:limbs.map(l=>l.pad||l.boot).filter(Boolean),animate,
    shutdown(){wake?.(0);uniforms.supply.value=uniforms.charge.value=uniforms.hit.value=uniforms.flash.value=0;spark.visible=false},
    dispose(){
    root.removeFromParent()
    for(const geometry of geometries)geometry.dispose()
    spark.geometry.dispose();spark.material.dispose();material.dispose()
  }}
}
