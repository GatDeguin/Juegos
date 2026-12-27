// Piezas rígidas del puesto de conducción. Un lote por articulación, con
// rugosidad, metalizado y colores del equipo por vértice.
import * as T from 'three'
import {lote,giro} from './taller.js'
import {brumar} from './luz.js'
const V=(...p)=>new T.Vector3(...p),Y=V(0,1,0),X=V(1,0,0),Z=V(0,0,1)
const goma=[0x171a20,.78,.01],anodizado=[0x263040,.38,.68],acero=[0xd9dce3,.28,.85]
const gris=[0x646a71,.46,.58],laton=[0xe39e41,.31,.76]
const ribete=[0xf1efe5,.45,.05],principal=[0xffffff,.43,.08,1],detalle=[0xffffff,.53,.07,2]
function guante(){
 const {cil,caja,parte,tubo,armar}=lote()
 // Textil acanalado bajo la muñequera y presillas de ajuste.
 const aro=(x,r,w,m)=>parte(new T.CylinderGeometry(r,r,w,36).scale(1,1,1.08),V(x,.031,.002),giro(Z,Math.PI/2),m)
 aro(-.096,.043,.038,goma)
 for(let i=0;i<8;i++)aro(-.111+i*.004,.04365,.00145,i%3?anodizado:gris)
 aro(-.081,.044,.008,principal);aro(-.075,.042,.003,ribete);aro(-.112,.045,.004,detalle)
 for(let k=-3;k<=3;k++){
  const a=k*.255,r=.0448
  caja([-.097,.031+r*Math.cos(a),.002+r*1.08*Math.sin(a)],[.017,.0035,.0095],goma,giro(X,a))
  if(k%2===0)caja([-.1,.033+r*Math.cos(a),.002+r*1.09*Math.sin(a)],[.006,.0018,.006],detalle,giro(X,a))
 }
 // Escudo de nudillos curvado. Cuatro placas siguen el guante cerrado.
 for(let i=-1.5;i<=1.5;i++){
  const z=i*.018,y=.066-i*i*.0018
  parte(new T.SphereGeometry(1,12,7).scale(.028,.0085,.0089),V(-.031,y,z),giro(Z,.095),i===-.5?principal:detalle)
  for(const dx of [-.011,-.004,.003,.01]){
   caja([-.031+dx,y+.008+dx*.096,z],[.002,.0016,.011],anodizado,giro(Z,.095))
  }
 }
 for(const f of [-1,1])tubo([[-.073,.058,f*.029],[-.054,.06,f*.036],[-.014,.064,f*.037],[.011,.054,f*.033]],.00155,ribete,14)
 return armar()
}

const tilt=.587
const Q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(Z,V(Math.sin(tilt),Math.cos(tilt),0),V(-Math.cos(tilt),Math.sin(tilt),0)))
const centro=V(.369,1.239,0)
const local=(x,y,z)=>V(x,y,z).applyQuaternion(Q).add(centro).toArray()
function manillar(){
 const {cil,caja,tubo,armar}=lote()
 const allen=(x,y,z,r=.006)=>{
  cil([x,y,z],Y,r*1.3,.002,gris)
  cil([x,y+.0026,z],Y,r,.004,acero,6)
  cil([x,y+.00472,z],Y,r*.48,.0006,goma,6)
 }
 for(const s of [-1,1]){
  // Abrazaderas, reguladores de tensión y líneas del freno y embrague.
  for(const [z,r,w,t] of [[.173,.017,.016,anodizado],[.179,.0176,.003,acero],[.166,.0176,.003,acero],[.206,.016,.005,gris],[.259,.017,.012,goma],[.268,.021,.009,principal],[.274,.02,.003,ribete]]){
   const x=.349-(z-.16)*.304,y=1.178+Math.min(.059,(z-.156)*.83)
   cil([x,y,s*z],V(-.32,z<.21?.81:.04,s),r,w,t,24)
  }
  cil([.334,1.253,.249*s],Y,.011,.014,anodizado);allen(.334,1.261,.249*s)
  cil([.307,1.241,.273*s],Z,.022,.005,goma,28)
  cil([.356,1.13,.095*s],Y,.028,.013,anodizado,24)
  cil([.356,1.138,.095*s],Y,.019,.007,laton,8);allen(.356,1.143,.095*s,.009)
  for(let j=0;j<4;j++)cil([.356,1.083+j*.007,.096*s],Y,.027,.003,j===2?laton:goma,24)
  for(const x of [.339,.366])allen(x,1.169,s*.056,.007)
  tubo([[.321,1.247,.24*s],[.305,1.265,.20*s],[.321,1.248,.153*s],[.354,1.189,.094*s],[.391,1.146,.03*s]],.0031,anodizado,28)
  tubo([[.32,1.249,.24*s],[.308,1.268,.20*s],[.324,1.25,.153*s],[.357,1.19,.094*s],[.394,1.148,.03*s]],.0012,gris,28)
  // Bordado y costura del protector central.
  for(const x of [.319,.324]){
   tubo([[x,1.162,s*.099],[x-.002,1.184,s*.099],[x+.008,1.202,s*.099],[x+.032,1.205,s*.099]],.00125,x>.32?detalle:anodizado)
  }
 }
 caja([.338,1.258,-.226],[.035,.035,.045],anodizado)
 cil([.338,1.28,-.226],Y,.012,.011,goma)
 cil([.338,1.286,-.226],Y,.009,.005,principal)
 caja([.309,1.296,.226],[.041,.004,.06],anodizado)
 for(let j=-1;j<=1;j++)caja([.309+j*.006,1.299,.226],[.002,.002,.032],gris)
 for(let s of [-1,1])allen(.309,1.298,.226+s*.023,.0038)
 // Latiguillo del freno y funda. El lazo permanece por debajo del campo de lectura.
 tubo([[.305,1.263,.244],[.302,1.304,.193],[.329,1.31,.118],[.377,1.282,.061],[.41,1.216,.018],[.416,1.077,.084]],.0057,goma,36)
 for(const z of [.194,.201]){
  cil([.301,1.302,z],V(-.18,.17,-1),.007,.004,gris,12)
 }
 for(let k=0;k<4;k++){
  const z=.024*k
  tubo([[.334,1.135,.05-z],[.324,1.156,.045-z],[.31,1.183,.047-z],[.305,1.215,.044-z]],.0014,goma,12)
 }
 // Soportes, carcasa y parasol de la pantalla solidarios a la dirección.
 caja(local(0,0,0),[.135,.049,.016],goma,Q)
 caja(local(0,0,.008),[.129,.044,.004],anodizado,Q)
 caja(local(0,.024,.006),[.138,.003,.023],anodizado,Q)
 for(const s of [-1,1]){
  caja(local(.061*s,0,.011),[.003,.034,.003],detalle,Q)
  caja([.361,1.202,.046*s],[.012,.049,.009],gris)
 }
 return armar()
}

function tablero(padre){
 const canvas=document.createElement('canvas')
 canvas.width=256;canvas.height=80
 const x=canvas.getContext('2d',{alpha:false}),map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const m=new T.MeshBasicMaterial({map})
 // El canal alfa en el pase HDR marca los objetos sin arrastre de cámara.
 m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <dithering_fragment>','gl_FragColor.a=0.;')}
 const screen=new T.Mesh(new T.PlaneGeometry(.116,.038),m)
 screen.name='Velocímetro';screen.position.set(...local(0,0,.0107));screen.quaternion.copy(Q)
 padre.add(screen)
 let prev=-1,age=.15
 return (v,rpm,dt)=>{
  age+=dt
  if(age<.079)return
  const km=Math.max(0,Math.round(v*3.6)),bar=Math.min(14,Math.round((rpm??(.16+v/27))*14))
  const key=km*16+bar
  if(prev===key)return
  age=0;prev=key
  x.fillStyle='#071314';x.fillRect(0,0,256,80)
  for(let i=0;i<14;i++){
   x.fillStyle=i<bar?(i<10?'#54f5df':i<12?'#ffcc52':'#ff492a'):'#203835'
   x.fillRect(3+18*i,1,14,14)
  }
  x.fillStyle='#dcfff8';x.font='900 70px Arial';x.textAlign='right'
  x.fillText(km,153,76)
  x.textAlign='left';x.font='bold 26px Arial';x.fillStyle='#7ec9c6';x.fillText('km/h',165,67)
  map.needsUpdate=true
 }
}

let opticas,puños
export function instalarMandos(rig){
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.1})
 mat.userData.u=rig.mat.userData.u
 brumar(mat,{clave:'mandos',previo:s=>{
  s.vertexShader='attribute vec3 acabado;varying vec3 vF;varying vec3 vPieza;\n'+s.vertexShader
   .replace('#include <begin_vertex>','#include <begin_vertex>\nvF=acabado;vPieza=position;')
  s.fragmentShader='uniform vec3 uPal[4];uniform float uSu;uniform sampler2D tDe;varying vec3 vF;varying vec3 vPieza;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
   if(vF.z>.5)diffuseColor.rgb*=(vF.z>1.5?uPal[1]:uPal[0]);
   vec3 polvoP=texture2D(tDe,vec2(vPieza.x+vPieza.z*.45,vPieza.y+vPieza.z)*6.7).rgb;
   float mugre=uSu*smoothstep(.6-uSu*.28,.86-uSu*.13,polvoP.r);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.229,.087,.049)*(.71+polvoP.b),mugre);`)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(vF.x,.92,mugre);')
   .replace('#include <metalnessmap_fragment>','float metalnessFactor=vF.y*(1.-mugre);')
   .replace('#include <opaque_fragment>',`float fR=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
   outgoingLight+=diffuseColor.rgb*(.078+.12*(1.-uBr))+(vec3(.032,.056,.061)+diffuseColor.rgb*.16)*fR;
   #include <opaque_fragment>`)
   .replace('#include <dithering_fragment>','gl_FragColor.a=0.;')
 }})
 const attach=(padre,geo,nombre)=>{
  const m=new T.Mesh(geo,mat)
  m.name=nombre;m.receiveShadow=true;m.frustumCulled=false
  padre.add(m)
  return m
 }
 const g=rig.g
 const cab=attach(g.frente,opticas??=manillar(),'Mandos')
 const lcd=tablero(cab),parts=[cab]
 for(const side of ['L','R'])parts.push(attach(g['mano'+side],puños??=guante(),'Protección '+side))
 lcd(0,.18,.1)
 return (visible,v,rpm,dt)=>{
  for(const m of parts)m.visible=visible
  if(visible)lcd(v,rpm,dt)
 }
}

// Con la rueda rápida integramos el paso de los 36 rayos en el obturador.
// Los huecos entre radios y el centro del buje siguen siendo transparentes.
export function discoRueda(){
 const g=new T.RingGeometry(.128,1,56,1)
 const crear=()=>{
 const m=brumar(new T.MeshStandardMaterial({
  color:0xb8bcc2,transparent:true,side:T.DoubleSide,
  roughness:.53,metalness:.61,depthWrite:false,forceSinglePass:true
 }),{clave:'radios',previo:s=>{
  s.vertexShader='varying vec2 vR;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vR=position.xy;`)
  s.fragmentShader='uniform float uVelo;varying vec2 vR;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   float r=length(vR);
   float a=atan(vR.y,vR.x);
   float pulse=abs(fract(a*2.86479+.17*r)-.5);
   float streak=abs(fract(a*2.86479-.17*r+.4)-.5);
   float ray=1.-smoothstep(.018,.16,min(streak,pulse));
   float strength=.034+.054*(1.-r)+mix(.165*ray,.027,uVelo);
   diffuseColor.a*=strength*smoothstep(.13,.21,r)*(1.-smoothstep(.948,1.,r));`)
 }})
 m.userData.u={uVelo:{value:0}}
 return m
 }
 return {gDisco:g,crear}
}
