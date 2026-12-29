import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mat} from './pintura.js'
import {enVertical} from './fisica.js'

// Máscara de emisión lineal. Un casillero por pista, con el número calado
// en rojo, los dos pilotos en verde y la fileta de latón en azul.
function mascara(n){
  const cv=document.createElement('canvas')
  cv.width=1024;cv.height=n*128
  const ctx=cv.getContext('2d')
  ctx.fillStyle='#000';ctx.fillRect(0,0,1024,cv.height)
  ctx.font='700 94px "Familjen Grotesk"'
  ctx.textAlign='center'
  for(let i=0;i<n;i++){
    ctx.save();ctx.translate(512,64+128*i)
    ctx.fillStyle='#f00';ctx.fillText(String(i+1).padStart(2,'0'),0,32)
    for(const lado of [-1,1]){
      ctx.save();ctx.scale(lado,1)
      ctx.fillStyle='#00f'
      for(const y of [-14,-2,10]){
        ctx.fillRect(153,y,76,4)
        ctx.fillRect(344,y,87,4)
      }
      ctx.beginPath();ctx.arc(450,0,10,0,2*Math.PI);ctx.fill()
      ctx.fillStyle='#0f0'
      ctx.beginPath();ctx.arc(450,0,7,0,2*Math.PI);ctx.fill()
      for(let k=0;k<3;k++){
        ctx.beginPath()
        const x=82+k*19
        ctx.moveTo(x,0);ctx.lineTo(x+16,-28);ctx.lineTo(x+26,-28)
        ctx.lineTo(x+10,0);ctx.lineTo(x+26,28);ctx.lineTo(x+16,28);ctx.fill()
      }
      ctx.restore()
    }
    ctx.restore()
  }
  const tex=new T.CanvasTexture(cv)
  tex.anisotropy=4
  return tex
}

export function marquesina(s){
  const count=s.uP.uN.value*2+1
  const pie=s.pilotos=new Float32Array(10).fill(1)
  s.contar=palos=>{
    let total=0
    for(let i=0;i<10;i++){
      const p=palos[i]
      pie[i]=+(p.visible&&enVertical(p.position,p.quaternion))
      total+=pie[i]
    }
    return total
  }
  const material=mat(`
    varying vec3 P,N,Q;
    void main(){
      Q=position;N=normal;
      vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);
      P=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;
    }`,`
    varying vec3 P,N,Q;
    uniform sampler2D uMapa;
    uniform float uTotal,uPie[10];
    void main(){
      vec3 n=normalize(N),v=normalize(uOjo-P);
      float lado=floor(P.x/1.8+.5);
      float activa=1.-step(.5,abs(lado));
      vec2 uv=vec2(.5+Q.x/1.797,.5+(Q.z/.225-lado)/uTotal);
      vec3 mask=texture2D(uMapa,uv).rgb*step(.85,-n.y);
      float desgaste=n2(P.xz*vec2(31.,380.));
      float metal=max(mask.b,smoothstep(.087,.091,abs(Q.z)));
      float nv=abs(dot(n,v));
      vec3 e=envS(P,reflect(-v,n),mix(.32,.16,metal));
      vec3 c=mix(vec3(.004,.018,.023)+.024*e,vec3(.20,.098,.027)+e*vec3(.53,.32,.12),metal);
      c*=.72+.39*desgaste;
      vec3 color=mix(vec3(.22,.73,.76),vec3(1.,.33,.067),activa);
      float led=1.-smoothstep(.002,.006+fwidth(Q.z),abs(Q.z+.078));
      float ancho=1.-smoothstep(.65,.67,abs(Q.x));
      c+=color*(mask.g*(.42+2.2*activa)+led*ancho*(.91+1.7*activa));
      // Dos lectores del mismo triángulo, orientados desde la línea de tiro.
      float u=Q.x-sign(Q.x)*.503;
      float aa=clamp(fwidth(u),.0004,.015);
      if(abs(u)<.105&&abs(Q.z)<.074&&n.y<-.86){
        float fila=clamp(floor((Q.z+.045)/.032+.5),0.,3.);
        float j=clamp(floor(u/.044+fila*.5+.5),0.,fila);
        float d=length(vec2(u-(j-.5*fila)*.044,Q.z+.045-fila*.032));
        int id=int(.5+fila*(fila+1.)*.5+j);
        float encendido=mix(.16,uPie[id],activa);
        float lente=1.-smoothstep(.010,.013+aa,d);
        float aro=1.-smoothstep(.014,.015+aa,d);
        c=mix(c,vec3(.16,.078,.024),aro);
        c=mix(c,vec3(.006,.014,.019)+encendido*vec3(1.,.68,.27)*2.6,lente);
        c+=encendido*color*exp(-d*134.)*.47*(1.-smoothstep(.010,.016,d));
      }
      c+=mask.r*mix(vec3(.81,.76,.58),vec3(1.,.64,.25)*2.1,activa);
      gl_FragColor=sale((c+e*fres(nv,.04,.32)*.23)*uPotencia,P);
    }`,{uMapa:{value:mascara(count)},uPie:{value:pie},uTotal:{value:count}},{m:{side:T.DoubleSide}})
  const panel=new T.InstancedMesh(new RoundedBoxGeometry(1.796,.13,.225,2,.026),material,count)
  for(let i=0;i<count;i++)panel.setMatrixAt(i,new T.Matrix4().makeTranslation((i-(count-1)/2)*1.8,17.336,.756))
  s.grupo.add(panel)
}

// Aros de bronce torneado. Una sola malla para las lámparas de cada sede.
export function aros(s){
  const perfil=[[.976,.081],[1.011,.076],[1.02,.044],[1.015,-.016],[1.024,-.022],[1.017,-.045],[.97,-.05]]
  const g=new T.LatheGeometry(perfil.map(p=>new T.Vector2(...p)),40)
  g.rotateX(Math.PI/2)
  const m=mat(`
    varying vec3 P,N;
    void main(){
      vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);
      P=w.xyz;N=normal;gl_Position=projectionMatrix*viewMatrix*w;
    }`,`
    varying vec3 P,N;
    void main(){
      vec3 n=normalize(N),v=normalize(uOjo-P);
      vec3 e=envS(P,reflect(-v,n),.21);
      gl_FragColor=sale((e+vec3(.124,.09,.04)+.55*abs(n.z))*vec3(.74,.44,.17)*uPotencia,P);
    }`,{},{m:{side:T.DoubleSide}})
  const a=new T.InstancedMesh(g,m,s.J.globes.length)
  s.J.globes.forEach(([x,y,z,r],i)=>a.setMatrixAt(i,new T.Matrix4().makeScale(r,r,r).setPosition(x,y,z)))
  s.grupo.add(a)
}
