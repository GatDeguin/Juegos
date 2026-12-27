// El patrón está en el espacio del cuerpo en reposo. Los orificios y
// costuras se deforman con cada hueso y se filtran al alejar la cámara.
import * as T from 'three'
const fade=T.MathUtils.smoothstep

export function sastreria(g,J){
 if(g.userData.ajustada)return
 g.userData.ajustada=true
 const {position:p,color:c}=g.attributes
 const k=J.k
 for(let i=0;i<p.count;i++){
  const d=(J.zn-p.getZ(i))/k,x=Math.abs(p.getX(i))/k,y=p.getY(i)/k
  const frente=fade(-y,.047,.11),espalda=fade(y,.022,.067)
  const axila=fade(x,.066,.112)*(1-fade(x,.146,.195))
  const parte=fade(d,.047,.092)*(1-fade(d,.174,.29))
  const aire=k*(.004+.016*axila)*parte
  const ribete=1-fade(c.getX(i),.14,.82)
  p.setY(i,p.getY(i)+aire*(espalda*.44-frente)-.001*frente*ribete)
  p.setZ(i,p.getZ(i)-.006*k*ribete*fade(x,.12,.16)*(1-fade(d,.028,.084)))
 }
 // Se conservan las normales lisas del modelo. El atributo del paquete es Int8 normalizado.
}

export function estampa(x,w,o){
 const {k,zn,word='',tinta,jersey,sombra}=o
 const S=1024
 x.save();x.scale(w/S,w/S)
 const h=dy=>(1.75-zn+k*dy)*S
 x.fillStyle=jersey;x.fillRect(0,0,S,S)
 // Tejido tonal y canesú. La impresión de las dorsales queda encima.
 x.fillStyle=tinta
 for(const mid of [256,768]){
  for(let i=-15;i<=15;i++){
   x.globalAlpha=.104;x.fillRect(mid+i*12-.5,h(.094),.86,775)
   x.globalAlpha=.037;x.fillRect(mid+i*12-6,h(.094),6,775)
  }
  for(let i=0;i<3;i++){
   x.globalAlpha=[.092,.065,.038][i];const a=h(.034+i*.022)
   x.beginPath();x.moveTo(mid-131,a);x.lineTo(mid,a+68);x.lineTo(mid+131,a)
   x.lineTo(mid+131,a+18);x.lineTo(mid,a+86);x.lineTo(mid-131,a+18);x.fill()
  }
 }
 x.globalAlpha=1
 x.textAlign='center';x.textBaseline='middle';x.lineJoin='round'
 function rotulo(s,u,y,z,curva=false){
  x.save();x.translate(u,h(y));x.scale(.5,1)
  x.font='900 '+z+'px BS'
  x.strokeStyle=sombra;x.lineWidth=4;x.fillStyle=tinta
  if(!curva){x.strokeText(s,1,2);x.fillText(s,0,0)}
  else{
   const len=x.measureText(s).width,span=len>270?270/len:1
   x.scale(span,1)
   let pos=-len/2
   for(const glyph of s){
    const advance=x.measureText(glyph).width
    const f=(pos+advance*.5)/len
    x.save();x.translate(pos+advance*.5,59*f*f);x.rotate(.47*f)
    x.strokeText(glyph,0,1);x.fillText(glyph,0,0);x.restore()
    pos+=advance
   }
  }
  x.restore()
 }
 rotulo(word,256,.197,word.length>6?65:72,true)
 rotulo(String(o.num),256,.362,203)
 rotulo(String(o.num),768,.276,289)
 // Escudo tejido de pecho y tres puntadas de refuerzo al otro lado.
 x.save();x.translate(303,h(.111));x.scale(.52*k,k);x.beginPath()
 x.moveTo(-22,-25);x.lineTo(22,-25);x.lineTo(22,2)
 x.quadraticCurveTo(20,18,0,26);x.quadraticCurveTo(-20,18,-22,2);x.closePath()
 x.fillStyle=tinta;x.fill();x.strokeStyle=sombra;x.lineWidth=2;x.stroke()
 x.scale(.79,.79);x.strokeStyle=jersey;x.stroke()
 x.fillStyle=jersey;x.font='900 34px BS'
 x.fillText(word==='RIBERA'?'R':'LP',0,-.5);x.restore()
 x.fillStyle=tinta
 for(let i=0;i<3;i++)x.fillRect(202+i*5,h(.111)-6*i,3,9+6*i)
 for(const j of [0,1]){
  x.fillRect(256-96+j*512,h(.536),192,3)
  x.fillRect(256-96+j*512,h(.543),192,1.5)
 }
 x.restore()
}

export function costura(s){
 s.vertexShader='varying vec3 fibra;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfibra=position;')
 s.fragmentShader='varying vec3 fibra;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`
  vec2 grid=vec2(fibra.x+fibra.y*.47,fibra.z)*vec2(386.,478.);
  float filterW=length(fwidth(grid));
  grid.x+=.5*mod(floor(grid.y),2.);
  vec2 local=fract(grid)-.5;
  float hole=(1.-smoothstep(.117,.342,length(local)))*(1.-smoothstep(.46,1.24,filterW));
  float seam=(1.-smoothstep(.00024,.00123,abs(vB-.0039)))+
    (1.-smoothstep(.00024,.00123,abs(vB-.0173)));
  float light=.5+.5*sin(6.2832*(grid.x+grid.y));
  diffuseColor.rgb*=1.-hole*.48+seam*(.13*light-.06);
  #ifdef USE_NORMALMAP
   normal=normalize(normal+tbn*vec3(local*hole*.94+(light-.5)*.053,0.));
  #endif
 `)
}

// Sombra de la pelota sobre dedos y muñeca en el armado. La posición
// es la del objeto dibujado, incluso en la repetición a cámara lenta.
export function unirCuello(s,color,zn,cy){
 // Las dos superficies se iluminan igual en la unión. Se conserva
 // la dirección de las luces al girar la cabeza y al cambiar de sede.
 s.uniforms.uUnion={value:new T.Vector3(0,cy,zn)}
 s.uniforms.uBasePiel={value:color}
 s.uniforms.uBaseCuello={value:color.perfil}
 s.vertexShader='uniform vec3 uUnion;varying vec3 vContact;\n'+s.vertexShader.replace('#include <begin_vertex>',`
  #include <begin_vertex>
  vContact=position-uUnion;
 `)
 s.fragmentShader='uniform vec3 uBasePiel;uniform mat3 uBaseCuello;varying vec3 vContact;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
  float nRel=length(vContact.xy);
  float neckBlend=(1.-smoothstep(.007,.031,abs(vContact.z)))*(1.-smoothstep(.079,.107,nRel));
  vec3 ringDir=mat3(viewMatrix)*uBaseCuello*normalize(vec3(vContact.xy,.009));
  vec3 diffuseNeck=vec3(.263,.257,.225);
  #if NUM_DIR_LIGHTS > 0
    for(int k=0;k<NUM_DIR_LIGHTS;++k){
     float projN=max(0.,dot(ringDir,directionalLights[k].direction));
     diffuseNeck+=.30*directionalLights[k].color*projN;
    }
  #endif
  outgoingLight=mix(outgoingLight,uBasePiel*diffuseNeck,neckBlend*.96);
  #include <opaque_fragment>`)
}
export function dermis(m,base,tono,zn,cy){
 const color=new T.Color(tono)
 color.perfil=new T.Matrix3()
 const pelota={value:new T.Vector3(0,0,-3)}
 m.customProgramCacheKey=()=> 'pique-piel-3'
 m.onBeforeCompile=s=>{
  base(s)
  unirCuello(s,color,zn,cy)
  s.uniforms.uBalon=pelota
  s.uniforms.uPiel={value:color}
  s.uniforms.uCut={value:zn}
  s.vertexShader='varying vec3 reposo,mundo;\n'+s.vertexShader.replace('#include <project_vertex>',`
   reposo=position;
   mundo=(modelMatrix*vec4(transformed,1.)).xyz;
   #include <project_vertex>`)
  s.fragmentShader='uniform vec3 uBalon,uPiel;uniform float uCut;varying vec3 reposo,mundo;\n'+s.fragmentShader
   .replace('#include <roughnessmap_fragment>',`
    vec2 poreUV=vec2(reposo.x+.51*reposo.y,reposo.z+.21*reposo.y)*.88;
    vec3 muestra=texture2D(normalMap,poreUV).xyz-.5;
    float cerca=1.-smoothstep(.002,.009,length(fwidth(reposo)));
    float palma=smoothstep(.271,.462,abs(reposo.x));
    float nuca=smoothstep(uCut-.098,uCut-.008,reposo.z)*(1.-smoothstep(.061,.122,abs(reposo.x)));
    float mancha=(texture2D(normalMap,poreUV*.124).r-.5);
    float cobertura=mix(.54,.13,palma);
    diffuseColor.rgb=mix(diffuseColor.rgb,uPiel,mix(cobertura,.945,nuca));
    diffuseColor.rgb*=1.+(.168*muestra.b+.18*muestra.r)*cerca+.080*mancha;
    float roughnessFactor=clamp(.526-uSu*.132+.057*vC.g+.25*muestra.x+.098*mancha,.315,.76);
    float radio=length(mundo-uBalon);
    float ao=1.-smoothstep(.118,.148,radio);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.41,.31,.26),ao);
   `)
   .replace('#include <normal_fragment_maps>',`
    normal=normalize(normal+tbn*vec3(muestra.xy*.38*cerca,0.));
   `)
   .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
    reflectedLight.indirectDiffuse*=vec3(.95,.97,1.035);
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*max(0.,1.-abs(dot(normal,normalize(vViewPosition))))*vec3(.065,.032,.021);
    reflectedLight.directSpecular*=1.-ao*.88;
   `)
 }
 return {color,pelota}
}
