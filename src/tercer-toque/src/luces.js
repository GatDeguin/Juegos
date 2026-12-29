import * as THREE from 'three'

// Cada fila representa los dos focos que delimitan el sector, en metros.
// El entorno PMREM y la luz horneada siguen aportando la iluminación global.
const sedes={
  galpon:  [[4.2,5.15,5.6,2], [1,.73,.46,5.5],[.14,.21,.32],[.15,.079,.039]],
  terraza: [[9.1,7.55,18,.5],[1,.66,.36,22],[.08,.12,.24],[.13,.045,.033]],
  estadio: [[6.5,11.03,3,4],[.82,.93,1,53],[.105,.15,.24],[.046,.124,.17]],
  playa:   [[0,0,1,0],[0,0,0,0],[.12,.17,.23],[.26,.14,.07]]
}
const luces={
  uFila:{value:new THREE.Vector4()},uFoco:{value:new THREE.Vector4()},
  uRebote:{value:new THREE.Vector3()},uCielo:{value:new THREE.Vector3()}
}
export function iluminar(k){
  const [fila,foco,cielo,piso]=sedes[k]
  luces.uFila.value.set(...fila)
  luces.uFoco.value.set(...foco)
  luces.uCielo.value.set(...cielo)
  luces.uRebote.value.set(...piso)
}

const fuentes=/*glsl*/`
uniform vec4 uFila, uFoco;
uniform vec3 uRebote, uCielo;
vec3 luzLocal(vec3 p, vec3 n, vec3 v, vec3 al, float rug, float tela){
  vec3 color=vec3(0.);
  float fila=clamp(p.y/uFila.z,-uFila.w,uFila.w);
  float base=min(floor(fila+uFila.w)-uFila.w,uFila.w-1.);
  float f=smoothstep(0.,1.,fila-base);
  float borde=pow(1.-saturate(dot(n,v)),3.);
  for(int j=0;j<4;j++){
    float lado=float(j&1)*2.-1.;
    float segunda=float(j>>1);
    vec3 delta=vec3(uFila.x*lado,(base+segunda)*uFila.z,uFila.y)-p;
    float d2=max(.01,dot(delta,delta));
    vec3 l=delta*inversesqrt(d2);
    vec3 tinte=uFoco.rgb;
    if(uFila.w==.5&&lado>0.)tinte=vec3(.55,.74,1.);
    float power=mix(1.-f,f,segunda)*uFoco.w*smoothstep(-.12,.56,l.z)/(d2+2.4);
    float wrap=saturate(.84*dot(l,n)+.16);
    float brillo=pow(saturate(dot(n,normalize(l+v))),mix(62.,9.,rug));
    float fibra=borde*wrap*(.15+.34*tela);
    color+=power*tinte*(al*wrap+(.16-.11*rug)*brillo+fibra);
  }
  return color;
}
`

// La luz de las lámparas afecta a las mallas móviles. El escenario fijo ya
// incluye su contribución. La transformación a mundo vale también en el espejo.
export function luzDinamica(s,tipo){
  Object.assign(s.uniforms,luces)
  const jugador=tipo==='jugador', balon=tipo==='pelota'
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+fuentes)
  .replace('#include <opaque_fragment>',`
    vec3 Vw=normalize(vViewPosition*mat3(viewMatrix));
    vec3 Nw=normal*mat3(viewMatrix);
    vec3 Pw=cameraPosition-vViewPosition*mat3(viewMatrix);
    float fibra=${jugador?'float(id==1||id==2)':balon?'0.':'1.'};
    vec3 tinte=mix(uRebote/(1.+.16*max(Pw.z,0.)),uCielo,.5+.5*Nw.z);
    vec3 extra=diffuseColor.rgb*tinte;
    if(uFoco.w>0.)extra+=luzLocal(Pw,Nw,Vw,diffuseColor.rgb,roughnessFactor,fibra);
    outgoingLight+=extra*${jugador?'oc':balon?'1.1':'.72'};
    ${jugador?`
    #if NUM_DIR_LIGHTS > 0
      if(id==0){
        // Difusión aproximada en el terminador y transmisión a contraluz.
        vec3 L=directionalLights[0].direction, V=normalize(vViewPosition);
        float nl=dot(normal,L);
        float rasante=pow(1.-saturate(dot(Nw,Vw)),2.);
        float curva=clamp(length(fwidth(normal))/max(.001,length(fwidth(vViewPosition)))*.015,.0,1.);
        float espesor=mix(.17,1.,curva);
        float tr=pow(saturate(dot(-L,V)),4.)*saturate(-nl+.32);
        float dif=saturate((nl+.4)/1.4)-max(0.,nl);
        float cielo=saturate(dot(Nw,normalize(vec3(-.86,.22,.65))));
        outgoingLight+=oc*(diffuseColor.rgb*vec3(1.,.32,.16)*(.24*dif+.42*espesor*tr)
          +rasante*(uCielo*cielo*.45+uRebote*.18));
      }
    #endif`:''}
    ${balon?`
      // La superficie inferior pierde cielo al acercarse a la cancha.
      // Conservar el borde a contraluz y el contraste entre gajos.
      float altura=max(.0,Pw.z-uBaseBalon);
      float suelo=exp(-14.*altura)*saturate(.5-.61*Nw.z);
      float cenit=smoothstep(-.95,.86,Nw.z);
      float rasante=pow(1.-saturate(dot(Nw,Vw)),3.);
      outgoingLight*=mix(vec3(.61,.55,.52),vec3(1.06,1.035,1.),cenit);
      outgoingLight+=.22*rasante*mix(uRebote,uCielo,cenit);
      outgoingLight*=1.-.73*suelo;
    `:''}
    #include <opaque_fragment>`)
}
