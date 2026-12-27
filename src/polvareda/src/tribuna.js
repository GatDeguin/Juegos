import * as T from 'three'
import {U,brumar} from './luz.js'

// iF es una semilla estable por persona. La postura, la mano dominante,
// el tiempo de reacción y el pulso son independientes de la tasa de cuadros.
const atributos=`
attribute vec4 aM;
attribute float iF;
uniform float uT,uEx,uSu;
uniform vec3 uHe;
mat2 giro(float a){
  float c=cos(a),s=sin(a);
  return mat2(c,s,-s,c);
}
`
const gesto=`
  float brazo=floor((aM.b*2.-1.)*1.02+.5);
  float ds=length(instanceMatrix[3].xyz-uHe);
  float modo=floor(iF*5.);
  float mano=step(.5,fract(iF*37.1))*2.-1.;
  float fase=6.283*fract(iF*11.8);
  float pulso=uT*(5.7+3.6*fract(iF*17.4))+fase;
  float cerca=1.-smoothstep(9.,27.+11.*fract(iF*6.9),ds);
  float susto=uSu*(1.-smoothstep(15.,60.,ds));
  float animo=max(cerca,uEx*(1.-smoothstep(20.,90.,ds)))*(1.-susto);
  float pausa=.5+.5*sin(uT*(1.+fract(iF*8.3))+fase);
  float activo=animo*(.53+.47*smoothstep(.1,.73,pausa));
  // Observar con los brazos bajos, saludar, alentar con ambos brazos,
  // señalar hacia la pista o agitar un solo puño a media altura.
  float descanso=2.64+.13*sin(fase+brazo);
  float alto=descanso,frente=.05;
  if(modo==1.&&brazo==mano)alto=.34+.46*sin(pulso);
  if(modo==2.)alto=.26+.26*sin(pulso+brazo*.77);
  if(modo==3.&&brazo==mano){alto=2.82;frente=1.49+.12*sin(pulso*.63);}
  if(modo==4.&&brazo==mano){alto=1.95+.34*sin(pulso);frente=.91;}
  float abduccion=mix(descanso,alto,activo);
  float avance=mix(.12+.07*sin(fase+uT*1.5),frente,activo);
  avance+=susto*(.4+.5*fract(iF*23.));
  mat2 lateral=giro(-brazo*abduccion),adelante=giro(avance);
`
const mover=`
  #include <begin_vertex>
  if(abs(brazo)>.5){
    vec3 hombro=vec3(0.,1.42,-.19*brazo);
    transformed-=hombro;
    transformed.yz=lateral*transformed.yz;
    transformed.xy=adelante*transformed.xy;
    transformed+=hombro;
  }
  if(abs(brazo)<.5){
    // Seguir el paso de la moto sin girar los pies ni la base del cuello.
    vec3 alPiloto=uHe-instanceMatrix[3].xyz;
    float giroCabeza=clamp(dot(alPiloto,instanceMatrix[2].xyz)/max(2.8,ds),-1.,1.)*cerca*.86;
    giroCabeza+=sin(uT*1.73+fase)*.14;
    transformed.xz=giro(-giroCabeza*smoothstep(1.33,1.62,position.y))*transformed.xz;
  }
  float torso=smoothstep(.75,1.5,position.y);
  transformed.x+=torso*(.035*sin(uT*1.4+fase)+.065*activo-.14*susto);
  transformed.z+=torso*.053*sin(uT*1.8+fase);
  transformed.y+=modo==2.?activo*max(0.,sin(pulso))*.105:0.;
`

export function animarTribuna(mt){
  brumar(mt,{clave:'pub',previo:s=>{
    s.vertexShader=atributos+`
      attribute vec4 aC;
      attribute vec3 i1,i2,i3,i4;
      varying vec3 vK;
      varying float vA;
    `+s.vertexShader.replace('#include <beginnormal_vertex>',gesto+`
      #include <beginnormal_vertex>
      if(abs(brazo)>.5){
        objectNormal.yz=lateral*objectNormal.yz;
        objectNormal.xy=adelante*objectNormal.xy;
      }
    `).replace('#include <begin_vertex>',mover+`
      float k=floor(aC.a*255./60.+.5);
      vK=(k<.5?vec3(.1):k<1.5?i1:k<2.5?i2:k<3.5?i3:i4)*aC.rgb*1.5;
      if(k==1.){
        float ribete=fract(position.y*6.+iF);
        if(iF>.68&&ribete<.31)vK=mix(vK,i4,.46);
        else if(iF<.32&&abs(position.z)<.027)vK*=.72;
      }
      vA=aM.r;
    `)
    s.fragmentShader='varying vec3 vK;varying float vA;\n'+s.fragmentShader
      .replace('#include <color_fragment>','diffuseColor.rgb=vK;gAo*=vA;')
  }})
  // La sombra acompaña al brazo, incluso cuando el espectador lo baja.
  const sombra=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  sombra.onBeforeCompile=s=>{
    Object.assign(s.uniforms,mt.userData.u,{uT:U.uT})
    s.vertexShader=atributos+s.vertexShader.replace('#include <begin_vertex>',gesto+mover)
  }
  return sombra
}
