import * as T from 'three'
import {G} from './pintura.js'

// Polvo iluminado y microgotas de aceite. Semillas locales para que los
// efectos nunca consuman el azar de la partida ni el del rival.
export function particulas(m){
  const grupos=5,porGrupo=26,inicio=grupos*porGrupo,n=inicio+808,g=new T.BufferGeometry()
  const semillas=new Float32Array(n*3)
  let semilla=7123
  for(let i=0;i<semillas.length;i++)semillas[i]=(semilla=semilla*16807%2147483647)/2147483647
  g.setAttribute('position',new T.BufferAttribute(semillas,3))
  const sh=new T.ShaderMaterial({
    uniforms:{...G,tiempo:{value:0},origen:{value:Array.from({length:grupos},()=>new T.Vector4())},salida:{value:Array.from({length:grupos},()=>new T.Vector4())},alto:{value:720}},
    transparent:true,depthWrite:false,blending:T.CustomBlending,
    blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    vertexShader:`
      uniform float tiempo,alto,uPotencia;
      uniform vec3 uSede,uOpal;
      uniform vec4 origen[${grupos}],salida[${grupos}];
      varying vec3 luz;
      void main(){
        vec3 p;
        float r;
        if(gl_VertexID<${inicio}){
          int i=gl_VertexID/${porGrupo};
          vec4 golpe=origen[i],eje=salida[i];
          float dt=golpe.w-position.z*.011;
          if(dt<0.||dt>.46){
            gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;luz=vec3(0.);return;
          }
          // La gota sale tangente a las dos superficies y recibe parte
          // del impulso normal. Las de menor tamaño frenan antes.
          vec3 ejeX=normalize(cross(eje.xyz,abs(eje.z)<.98?vec3(0.,0.,1.):vec3(0.,1.,0.)));
          vec3 ejeY=cross(eje.xyz,ejeX);
          float az=6.28318*position.x;
          float v=min(1.24,eje.w);
          vec3 impulso=(ejeX*cos(az)+ejeY*sin(az))*(.68+position.y*1.6)+.56*eje.xyz;
          impulso.z+=.78;
          float arrastre=2.9-2.2*position.y;
          p=golpe.xyz+impulso*v*(1.-exp(-arrastre*dt))/arrastre;
          p.z-=4.905*dt*dt;
          float vida=step(.002,p.z)*(1.-smoothstep(.09,.42,dt));
          luz=mix(vec3(1.,.86,.66),uOpal,.46)*vida*v*(.91+1.76*position.y);
          r=.0016+.0021*position.y;
        }else{
          float a=tiempo*.27+position.y*44.;
          p=position*vec3(11.,22.,2.7)+vec3(-5.5,-3.8,.1);
          p+=vec3(.14*sin(a),.21*cos(a*.73),.1*sin(a*1.7));
          float fuente=1.-smoothstep(.16,.98,abs(mod(p.x,1.8)-.9));
          float energia=(.03+.29*fuente)*(.4+.6*pow(abs(sin(a)),4.));
          luz=uOpal*energia*mix(1.,.58,uSede.z);
          r=.0016+.0035*position.z;
        }
        vec4 eye=viewMatrix*vec4(p,1.);
        float d=-eye.z;
        float diam=r*alto*projectionMatrix[1][1]/max(.1,d);
        luz*=uPotencia*smoothstep(.45,1.08,d)*min(1.,diam);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(diam,1.35,5.5);
      }`,
    fragmentShader:`
      varying vec3 luz;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float a=max(0.,1.-dot(q,q));
        gl_FragColor=vec4(luz*a*a,0.);
      }`
  })
  const objeto=new T.Points(g,sh)
  objeto.frustumCulled=false
  objeto.renderOrder=4
  objeto.layers.set(1)
  m.cam.layers.enable(1)
  m.esc.add(objeto)
  return (t,eco)=>{
    const u=sh.uniforms
    u.tiempo.value=t;u.alto.value=m.h
    let usados=0
    if(m.choques)for(const c of m.choques){
      const dt=m.tiroT-c.t
      if(dt<0||usados===(eco?1:grupos))break
      if(dt>.46||c.z<=.002)continue
      u.origen.value[usados].set(c.x,c.y,c.z,dt)
      u.salida.value[usados].set(c.nx,c.ny,c.nz,c.f*(c.tipo==='bola'?.18:.105))
      usados++
    }
    for(let i=usados;i<grupos;i++)u.origen.value[i].w=-1
    objeto.visible=usados>0||!eco
    const primero=usados?0:inicio
    g.setDrawRange(primero,eco?usados*porGrupo:n-primero)
  }
}
