import * as T from 'three'
import {G} from './pintura.js'

// Radiancia del aire hasta la primera superficie. La escena HDR conserva
// en alfa la distancia en metros, también con MSAA o cámara de repetición.
export function volumen(){
  return new T.ShaderMaterial({
    depthTest:false,depthWrite:false,
    uniforms:{...G,escena:{value:null},rayos:{value:new T.Matrix4}},
    vertexShader:`
      uniform mat4 rayos;
      varying vec3 dir;
      varying vec2 tex;
      void main(){
        tex=uv;
        dir=(rayos*vec4(position.xy,1.,1.)).xyz;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader:`
      uniform sampler2D escena;
      uniform vec3 uOjo,uSede,uOpal;
      uniform float uPotencia;
      varying vec2 tex;
      varying vec3 dir;
      void main(){
        vec3 ray=normalize(dir);
        float limite=min(28.,texture2D(escena,tex).a);
        float paso=limite/18.;
        vec3 sum=vec3(0.);
        bool tubo=uSede.y>.5,aire=uSede.z>.5;
        float sol=pow(max(0.,dot(ray,normalize(vec3(-.16,1.,.085)))),16.);
        for(int i=0;i<18;i++){
          vec3 p=uOjo+ray*((float(i)+.5)*paso);
          float h=(tubo?4.03:aire?1.2:2.42)-p.z;
          vec2 d;
          if(tubo)d=vec2(abs(p.x)-3.25,max(0.,abs(p.y-clamp(floor(p.y*.5+.5),-3.,8.)*2.)-.7));
          else if(aire)d=vec2(abs(p.x)-1.25,p.y-.6-clamp(floor((p.y-.6)/3.1+.5),0.,6.)*3.1);
          else d=vec2(mod(p.x,1.8)-.9,p.y-1.1-clamp(floor((p.y-1.1)/2.75+.5),0.,5.)*2.75);
          float r2=dot(d,d);
          float cono=exp(-r2/(.065+.34*h*h))*smoothstep(-.22,.25,h);
          float densidad=(.058+.29*cono)/(.18+r2+h*h);
          sum+=uOpal*densidad;
          if(aire)sum+=vec3(1.,.49,.18)*exp(-abs(p.z)*1.19)*(.07+.44*sol);
          else{
            sum+=mix(vec3(.022,.045,.068),vec3(.046,.085,.088),uSede.y);
            if(p.y>17.&&p.z<.71){
              float boca=max(.0,abs(mod(p.x+.9,1.8)-.9)-.55);
              vec3 delta=vec3(boca,p.y-17.73,(p.z-.69)*.57);
              sum+=uOpal*.154/(.014+dot(delta,delta)*3.8);
            }
          }
        }
        gl_FragColor=vec4(sum*paso*.008*uPotencia,limite);
      }`
  })
}

export const optica=/*glsl*/`
 uniform vec3 uSede;
 uniform sampler2D aire;
 uniform float foco,abertura,niebla;
 // Radio del círculo de confusión en píxeles. Rechazar muestras más
 // cercanas para que una silueta enfocada no se extienda al fondo.
 vec3 lente(vec4 centro){
   if(abertura<=0.)return centro.rgb;
   float radio=min(4.8,abs(1.-foco/max(.08,centro.a))*abertura);
   if(radio<.48)return centro.rgb;
   vec3 c=centro.rgb;
   float w=1.;
   vec2 d=vec2(.92,.38);
   for(int i=0;i<12;i++){
     vec4 q=textureLod(t,u+d*px*radio*sqrt((float(i)+.5)/12.),0.);
     float k=smoothstep(.72,.94,q.a/max(.01,centro.a));
     c+=k*q.rgb;
     w+=k;
     d=mat2(-.73737,.67549,-.67549,-.73737)*d;
   }
   return c/w;
 }
 vec3 revelar(){
   vec4 centro=texture2D(t,u);
   vec3 c=lente(centro);
   if(niebla>.5){
     vec4 luz=texture2D(aire,u);
     float d=min(centro.a,28.);
     c=c*exp(-d*dot(uSede,vec3(.0046,.0035,.002)))+luz.rgb*min(1.,d/max(.01,luz.a));
   }
   // Halación antes de AgX. Teñir la sombra y preservar los blancos de la mesa.
   c+=texture2D(b,u).rgb*dot(uSede,vec3(.032,.019,.022));
   float y=dot(c,vec3(.2126,.7152,.0722));
   float sombra=1.-smoothstep(.02,.38,y);
   c*=mix(vec3(1.),vec3(.88,1.03,1.16),sombra*uSede.x);
   c*=1.+uSede.y*vec3(-.065,.005,.04)+uSede.z*vec3(.08,.0,-.02);
   c+=vec3(.32,.15,.47)*.013*sombra*uSede.z;
   return c;
 }
`

