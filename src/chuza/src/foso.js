import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mat} from './pintura.js'
import {GW,LW} from './fisica.js'

// El foso se ve desde ambos lados. Las defensas tienen la misma separación
// que los topes de Rapier. Los difusores quedan por delante de las mordazas.
export function foso(s){
  const piezas=[],ancho=LW/2+GW
  const caja=(tipo,x,y,z,w,l,h)=>piezas.push({tipo,x,y,z,w,l,h})
  for(const lado of [-1,1]){
    const x=lado*(ancho+.006)
    caja(0,x,18.67,.325,.016,2.61,.769)
    for(const z of [.042,.24,.482,.58])caja(z===.24?1:z===.58?4:2,x-lado*.009,18.68,z,.014,2.63,.015)
    for(let i=0;i<6;i++){
      const y=17.424+i*.49
      caja(2,x-lado*.006,y,.36,.017,.035,.222)
      for(const z of [.284,.435])caja(1,x-lado*.015,y,z,.008,.017,.017)
    }
  }
  for(const lado of [-1,1])caja(2,lado*.725,18.3,.749,.086,1.48,.128)
  // Cortina de caucho sobre el tope del pozo. Dejar libre el viaje de la pala.
  for(let i=-5;i<=5;i++)caja(5,i*.139,19.94,.315,.143,.035,1.075)
  caja(2,0,17.72,.775,1.486,.28,.135)
  caja(1,0,17.726,.702,1.385,.182,.016)
  for(const y of [17.69,17.765]){
    caja(3,0,y,.682,1.119,.036,.035)
    for(const x of [-.59,.59])caja(2,x,y,.683,.075,.054,.068)
  }
  for(const y of [17.93,18.108,18.284])caja(2,0,y,.781,1.513,.055,.094)
  const g=new RoundedBoxGeometry(1,1,1,1,.12)
  const material=mat(`
    attribute float acabado;
    varying float tipo;
    varying vec3 P,N;
    void main(){
      vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);
      P=w.xyz;N=normal;tipo=acabado;
      gl_Position=projectionMatrix*viewMatrix*w;
    }`,`
    varying float tipo;
    varying vec3 P,N;
    void main(){
      if(uRef>.5&&P.z<0.)discard;
      vec3 n=normalize(N),v=normalize(uOjo-P);
      float x=P.x-1.8*floor(P.x/1.8+.5);
      vec3 L=vec3(clamp(x,-.55,.55)-x,17.73-P.y,.68-P.z);
      float at=1./(1.+dot(L,L)*1.65);
      vec3 calida=mix(vec3(1.,.77,.48),vec3(.68,.92,1.),uSede.y);
      if(tipo>4.5){
        float borde=abs(fract(x/.139+.5)-.5);
        float pliegue=(.64+.36*cos(13.*borde))*(1.-.74*smoothstep(.42,.5,borde));
        float mancha=n2(P.xz*vec2(77.,12.));
        float rebote=exp(-abs(P.z-.06)*7.);
        vec3 goma=vec3(.004,.007,.01)+.012*rebote*calida;
        goma*=.59+.41*smoothstep(-.01,.32,P.z);
        gl_FragColor=sale(goma*pliegue*(.81+.36*mancha)*uPotencia,P);
        return;
      }
      if(tipo>3.5){
        float luz=1.-smoothstep(.05,1.05,abs(P.y-18.18));
        gl_FragColor=sale(calida*uPotencia*(.055+.97*luz),P);
        return;
      }
      if(tipo>2.5){
        float borde=.49+.51*smoothstep(.02,.9,abs(dot(n,v)));
        float extremos=1.-.58*smoothstep(.457,.57,abs(x));
        gl_FragColor=sale(calida*borde*extremos*uPotencia*4.8,P);
        return;
      }
      float laca=1.-step(.5,tipo),laton=step(.5,tipo)-step(1.5,tipo);
      float grano=n2(P.yz*vec2(23.,179.));
      float caucho=laca*(1.-smoothstep(.22,.24,P.z));
      float junta=abs(fract((P.y-17.424)/.49+.5)-.5);
      float canal=1.-smoothstep(.005,.015+fwidth(P.y),junta);
      float estria=sin((P.z+.01)*385.)*(1.-smoothstep(.002,.022,fwidth(P.z)));
      n=normalize(n+vec3(0.,0.,.081*estria*caucho+.032*laca*(grano-.5)));
      float r=.34+.37*caucho+.15*grano-.17*laton;
      vec3 R=reflect(-v,n),e=envS(P,R,r);
      vec3 base=mix(vec3(.023,.032,.039),vec3(.006,.051,.061),laca);
      base=mix(base,vec3(.023,.025,.026)*(.87+.19*estria),caucho);
      base=mix(base,vec3(.46,.245,.086),laton);
      float nv=clamp(dot(n,v),.01,1.);
      vec3 luz=calida*at*(.41+.91*max(0.,dot(n,normalize(L))));
      vec3 rebote=vec3(.27,.145,.045)*max(.0,1.-P.z*1.6);
      vec3 c=base*(luz+rebote+vec3(.21,.33,.4));
      c+=mix(vec3(fres(nv,.044,r)),base,laton)*(.25*e+calida*at*min(1.6,ggx(n,v,normalize(L),r)));
      c*=1.-canal*laca*.79;
      float borde=1.-smoothstep(.012,.09,.71-P.z);
      float reflejo=exp(-10.*abs(.58-P.z)-1.35*abs(18.18-P.y));
      float quemado=.13*exp(-.93*abs(P.y-17.75));
      c*=mix(1.,.36+.49*at,laca+laton)*(.73+.22*grano);
      c*=1.-.72*borde*laca;
      c+=laca*reflejo*calida*quemado;
      gl_FragColor=sale(c*uPotencia,P);
    }`)
  const n=s.uP.uN.value
  const m=new T.InstancedMesh(g,material,piezas.length*(2*n+1))
  const acabados=new Float32Array(m.count)
  let i=0
  for(let pista=-n;pista<=n;pista++)for(const p of piezas){
    m.setMatrixAt(i,new T.Matrix4().makeScale(p.w,p.l,p.h).setPosition(pista*1.8+p.x,p.y,p.z))
    acabados[i++]=p.tipo
  }
  g.setAttribute('acabado',new T.InstancedBufferAttribute(acabados,1))
  s.grupo.add(m)
  if(s.n==='estacion')vestibulo(s)
}

// La bóveda horneada termina abierta detrás del jugador. Cerrar el acceso
// con una vidriera de arco rebajado, perfilería y dos puertas de andén.
function vestibulo(s){
  const piezas=[]
  const agregar=(x,z,w,h,tipo,y=-9.85)=>piezas.push([x,y,z,w,h,tipo])
  agregar(0,2.59,10.84,5.22,0,-10)
  agregar(0,.58,10.82,1.15,1)
  agregar(0,1.17,10.82,.075,2)
  for(const k of [-1,1]){
    agregar(k*.478,1.19,.95,2.38,2,-9.72)
    agregar(k*.478,1.48,.78,1.52,3,-9.62)
    agregar(k*.126,1.13,.04,.48,4,-9.52)
    for(const x of [1.52,3.65]){
      agregar(k*x,1.53,.22,3.06,1,-9.8)
      agregar(k*x,2.05,.145,.58,4,-9.67)
    }
  }
  const g=new T.BoxGeometry(1,.113,1)
  g.setAttribute('tipo',new T.InstancedBufferAttribute(new Float32Array(piezas.map(q=>q[5])),1))
  const vest=new T.InstancedMesh(g,mat(`
    attribute float tipo;
    varying float acabado;
    varying vec3 P;
    void main(){
      acabado=tipo;
      P=(instanceMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`,`
    varying float acabado;
    varying vec3 P;
    void main(){
      vec2 d=vec2(P.x,(P.z-1.27)*1.45);
      float r=length(d);
      float metal=1.-smoothstep(.03,.064,abs(r-4.54));
      float u=atan(d.y,d.x)*5.73;
      float reja=step(.052,abs(fract(u+.5)-.5))*step(.038,abs(fract(r*.879+.5)-.5));
      float luz=.57+.38*n2(P.xz*vec2(2.,.87));
      vec3 vidrio=vec3(.17,.32,.34)*luz;
      vec3 hierro=vec3(.014,.046,.039);
      vec3 c=mix(hierro,vidrio,reja*step(r,4.54));
      c+=metal*vec3(.32,.183,.063);
      if(acabado>.5)c=hierro*(.67+.56*n2(P.xz*19.));
      if(acabado>1.5)c=vec3(.09,.058,.023);
      if(acabado>2.5)c=vec3(.49,.278,.102)*(.58+.29*sin(49.*P.x))*luz;
      if(acabado>3.5)c=vec3(2.,1.24,.49);
      gl_FragColor=sale(c*uPotencia,P);
    }`),piezas.length)
  piezas.forEach(([x,y,z,w,h],i)=>vest.setMatrixAt(i,new T.Matrix4().makeScale(w,1,h).setPosition(x,y,z)))
  s.grupo.add(vest)
}
