import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {elevation} from './race.mjs'
import {grit} from './surfaces.js'

// Distancias al borde de la carcasa, en metros. La lámina se desprende
// de la bandeja al chocar. El bastidor y los apoyos se quedan en la calle.
export const inset=.129, bottom=.144, top=.083, front=.206

// Las dos caras de un fragmento conservan la misma UV que la lámina
// original. No proyectar el desgaste en el mundo al volar los trozos.
const sheeting=`
  vec2 uvSign=partUV;
  vec2 q=uvSign*vec2(3.15,.9);
  vec4 worn=texture2D(wear,q*.68+seed);
  vec4 dust=texture2D(wear,q*2.16+seed);
  vec4 runs=texture2D(wear,q*vec2(2.2,.21)+seed);
  vec4 scrape=texture2D(wear,q*vec2(.32,4.4)+seed);
  vec2 rim=min(q,vec2(3.15,.9)-q);
  float edge=min(rim.x,rim.y);
  float grime=(1.-smoothstep(.0,.27,q.y))*(.4+.6*worn.g);
  float drips=smoothstep(.62,.92,runs.b*.64+runs.g*.36)*(.12+.32*worn.r);
  float cut=smoothstep(.71,.88,.63*scrape.b+.37*scrape.r)*smoothstep(.44,.73,worn.g);
  float chips=smoothstep(.69,.94,.42*dust.b+.35*worn.g+.23*dust.a);
  float wearMask=clamp(chips+cut+grime*chips*3.,0.,1.);
  // Cantos de las flechas y filete de seguridad antialiasados a distancia.
  float y=abs(uvSign.y-.5);
  float x=uvSign.x+.45*y;
  float chevron=min(abs(x-.438),abs(x-.81))-.088;
  float d=max(chevron,y-.392);
  float aa=max(.0005,fwidth(d)*.58);
  float arrow=1.-smoothstep(-aa,aa,d);
  float border=1.-smoothstep(.007,.007+fwidth(edge),abs(edge-.034));
  vec3 graphite=vec3(.016,.021,.026)*(.65+.49*worn.r+.37*worn.b);
  vec3 yellow=vec3(.97,.62,.015);
  vec3 foil=mix(graphite,yellow,arrow);
  foil=mix(foil,vec3(.37,.34,.28),border*.85);
  // El patrón de microprismas pierde contraste cuando ya no se resuelve.
  vec2 grid=q*vec2(116.,135.);
  grid.x+=.5*mod(floor(grid.y),2.);
  float prism=smoothstep(.32,.5,length(fract(grid)-.5))*(1.-smoothstep(.25,1.1,fwidth(q.x)*116.));
  foil*=.91+.13*dust.g+.14*(dust.a-.5)-.17*prism;
  foil=mix(foil,vec3(.15,.125,.09),wearMask*.85);
  foil*=1.-.47*grime-.42*drips;
  foil+=vec3(.10,.066,.037)*dust.b*grime;
  foil*=.28+.72*smoothstep(0.,.026,edge+.005*(dust.g-.5));
  diffuseColor.rgb=foil;
  roughnessFactor=clamp(.53-.17*arrow+.19*grime+.3*(dust.g-.5)-.23*drips,.21,.88);
  metalnessFactor=.11+.21*wearMask;
  normal=normalize(normal+.042*vec3(worn.gb-.5,dust.g-.5));
  // Respuesta angular de la cinta, sin encender la pintura negra.
  float backscatter=pow(max(dot(normal,normalize(vViewPosition)),0.),5.);
  totalEmissiveRadiance+=foil*arrow*(.126+.21*backscatter);
`

const moulding=`
  vec2 q=partPos.xy+vec2(.27,.83)*partPos.z;
  vec4 fleck=texture2D(wear,q*1.53+seed);
  vec4 scuff=texture2D(wear,q*vec2(.36,3.18)+seed);
  float dirt=1.-smoothstep(.0,.26,partPos.y);
  float abrasion=smoothstep(.67,.93,scuff.g*.49+scuff.b*.51)*(.26+.74*fleck.r);
  diffuseColor.rgb*=.58+.45*fleck.g+.39*scuff.r+.19*fleck.a;
  diffuseColor.rgb+=vec3(.056,.041,.026)*(dirt*fleck.b+.64*abrasion);
  roughnessFactor=clamp(partUV.y+.31*(fleck.g-.5)-.19*abrasion,.17,.92);
  metalnessFactor=partUV.x;
  normal=normalize(normal+vec3(fleck.gb-.5,scuff.b-.5)*.09);
`

export function barrierFinish(foil){
  const mat=new T.MeshStandardMaterial({vertexColors:!foil,side:foil?T.DoubleSide:T.FrontSide,envMapIntensity:foil ? .48 : .81})
  mat.customProgramCacheKey=()=>foil?'safety-foil':'impact-guard'
  mat.onBeforeCompile=s=>{
    s.uniforms.wear={value:grit}
    const varyings='varying vec2 partUV;varying vec3 partPos;varying float seed;\n'
    s.vertexShader=varyings+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      partUV=uv;partPos=position;seed=fract(-modelMatrix[3].z*.173);
    `)
    s.fragmentShader=varyings+'uniform sampler2D wear;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',
      '#include <normal_fragment_maps>\n'+(foil?sheeting:moulding))
  }
  return mat
}

const rubber=[0x22282b,.05,.63],edge=[0x384045,.16,.53],recess=[0x0c1013,.02,.77]
const zinc=[0xabb2ac,.78,.42],steel=[0x687377,.71,.48],bolt=[0xc1c5bb,.84,.32]
const footInset=.272

// Oclusión de contacto sobre el suelo inclinado. Preservar el canal alfa
// que usa la calzada mojada en la pasada de reflejos.
const contact=new T.ShaderMaterial({
  transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
  blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
  vertexShader:`
    varying vec3 local;
    void main(){
      local=vec3(position.xz,abs(position.x)-.45);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    varying vec3 local;
    void main(){
      vec2 p=abs(local.xy);
      float halfWidth=local.z;
      vec2 d=max(p-vec2(halfWidth-.035,.185),vec2(0.));
      float ao=.44*exp(-32.*dot(d,d))+.35*exp(-260.*dot(d,d));
      float dx=min(p.x,abs(p.x-halfWidth+${footInset}));
      vec2 pad=max(vec2(dx-.212,p.y-.222),vec2(0.));
      ao+=.45*exp(-490.*dot(pad,pad));
      gl_FragColor=vec4(0.,0.,0.,min(.92,ao));
    }`
})
export function contactShadow(half,s){
  const g=new T.PlaneGeometry(2*(half+.45),1.4).rotateX(-Math.PI/2)
  const pos=g.attributes.position
  for(let i=0;i<pos.count;i++)pos.setY(i,elevation(s-pos.getZ(i))-elevation(s)+.003)
  const shadow=new T.Mesh(g,contact)
  shadow.position.x=half
  return shadow
}

// Una malla por barrera. El segundo par de coordenadas lleva metal y
// rugosidad para poder agrupar herrajes, junta y carcasa en un solo dibujo.
export function guardGeometry(w,h,s){
  const parts=[]
  function add(g,x,y,z,[color,metal,rough]){
    const c=new T.Color(color)
    g.translate(x,y,z)
    const {position,uv}=g.attributes
    const rgb=new T.BufferAttribute(new Float32Array(3*position.count),3)
    for(let i=0;i<position.count;i++){
      rgb.setXYZ(i,c.r,c.g,c.b)
      uv.setXY(i,metal,rough)
    }
    g.setAttribute('color',rgb)
    parts.push(g)
    return g
  }
  function bar(x,y,z,dx,dy,dz,r,finish){
    return add(new RoundedBoxGeometry(dx,dy,dz,r>.024?2:1,r),x,y,z,finish)
  }
  function stud(x,y,z,r,depth,sides,paint,angle=0){
    const g=new T.CylinderGeometry(r*.94,r,depth,sides).toNonIndexed()
    g.rotateX(Math.PI/2).rotateZ(angle)
    add(g,x,y,z,paint)
  }
  const mid=w/2,cy=(bottom+h-top)*.5
  // Cuerpo de caucho, talón, nervios y dos huecos de agarre en la tapa.
  bar(mid,(h+.073)/2,-.026,w-.024,h-.099,.394,.057,rubber)
  bar(mid,.111,0,w,.083,.46,.026,edge)
  bar(mid,.158,.172,w-.036,.017,.042,.008,recess)
  bar(mid,h-.065,-.014,w-.036,.094,.375,.032,edge)
  for(const x of [mid*.43,mid*1.57]){
    bar(x,h-.027,-.025,.431,.026,.171,.012,steel)
    bar(x,h-.016,-.025,.396,.013,.134,.006,recess)
    bar(x,h-.009,.026,.364,.017,.035,.008,rubber)
  }
  for(const x of [.059,w-.059]){
    bar(x,h*.5+.031,-.007,.118,h-.093,.434,.032,rubber)
    for(const u of [-.023,.023])bar(x+u,h*.5+.03,.21,.02,h-.21,.023,.009,edge)
    for(const y of [.213,h-.152])bar(x,y,.217,.092,.044,.018,.007,[0xd58b23,.21,.39])
  }
  // Tres zapatas con la suela cortada según la pendiente local.
  for(const x of [footInset,mid,w-footInset]){
    const pad=bar(x,.056,0,.476,.112,.45,.021,rubber)
    const pos=pad.attributes.position
    for(let i=0;i<pos.count;i++){
      const t=1-Math.min(1,pos.getY(i)/.091)
      pos.setY(i,pos.getY(i)+t*(elevation(s-pos.getZ(i))-elevation(s)-.006))
    }
    for(const u of [-.155,-.078,0,.078,.155])bar(x+u,.078,.223,.05,.039,.014,.006,recess)
  }
  // Perfil de aluminio plegado, sello de goma y respaldo expuesto al romperse.
  const dx=w-2*inset,dy=h-top-bottom
  bar(mid,cy,.152,dx+.059,dy+.057,.055,.018,recess)
  for(const side of [-1,1]){
    bar(mid,cy+side*(dy/2+.011),.193,dx+.05,.026,.04,.007,zinc)
    bar(mid+side*(dx/2+.011),cy,.193,.026,dy,.04,.007,zinc)
    bar(mid,cy+side*(dy/2-.003),.204,dx,.009,.013,.004,recess)
    bar(mid+side*(dx/2-.003),cy,.204,.009,dy,.013,.004,recess)
  }
  for(const x of [inset+.077,mid,w-inset-.077])for(const y of [bottom+.072,h-top-.072]){
    stud(x,y,.207,.032,.004,16,recess)
    stud(x,y,.212,.026,.008,16,steel)
    stud(x,y,.217,.021,.005,16,zinc)
    stud(x,y,.224,.016,.013,6,bolt,x*5+y)
    stud(x,y,.231,.007,.002,6,recess,x*5+y)
  }
  return mergeGeometries(parts)
}
