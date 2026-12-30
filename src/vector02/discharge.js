// Cada instancia nace una sola vez. La animación sólo necesita el reloj.
// Las chispas usan dos muestras de la trayectoria para alargar el reflejo
// en la dirección real de salida, incluso después de tocar el suelo.
export const vertexShader=`
 uniform float clock;
 attribute vec4 originTime,motionLife,style;
 attribute vec3 tint;
 varying vec2 uvp;
 varying vec4 info;
 varying vec3 pigment;
 vec3 ballistic(vec3 p,vec3 v,float t){
   float drop=max(0.,p.y-.012);
   float impact=(v.y+sqrt(v.y*v.y+19.62*drop))/9.81;
   float h=max(t-impact,0.);
   vec3 outp=p+v*t;
   outp.y-=4.905*t*t;
   float path=min(t,impact);
   if(h>0.){
     float bounce=.36*(9.81*impact-v.y);
     float hop=2.*bounce/9.81;
     float j=max(0.,h-hop);
     outp.y=.012+max(0.,j>0.?j*(.27*bounce-4.905*j):h*(bounce-4.905*h));
     path+=.61*min(h,hop)+.24*min(j,.27*hop);
   }
   outp.xz=p.xz+v.xz*((1.-exp(-1.47*path))/1.47);
   return outp;
 }
 vec4 ribbon(vec3 a,vec3 b,float width,float taper){
   vec4 p=modelViewMatrix*vec4(a,1.),q=modelViewMatrix*vec4(b,1.);
   vec2 axis=q.xy*(-p.z)-p.xy*(-q.z);
   axis=dot(axis,axis)<1.e-10?vec2(1.,0.):normalize(axis);
   vec4 center=mix(p,q,.5+.5*position.x);
   // Mantener la brasa legible a distancia y limitarla cerca de la cámara.
   float w=clamp(width,.0018*-center.z,.021*-center.z);
   center.xy+=w*(vec2(-axis.y,axis.x)*position.y*(1.+taper*position.x)+axis*position.x*.49);
   return projectionMatrix*center;
 }
 void main(){
   float t=clock-originTime.w;
   if(t<0.||t>=motionLife.w){gl_Position=vec4(2.,2.,2.,1.);return;}
   float age=t/motionLife.w,kind=style.y,r=style.x;
   vec3 p=originTime.xyz,v=motionLife.xyz;
   uvp=position.xy;
   pigment=tint*style.w;
   info=vec4(age,kind,style.z,t);
   if(kind>4.5&&kind<7.5){
     // Aquí v es el extremo de una descarga. Para el fuego de vuelta
     // el pulso recorre el segmento durante el tiempo del contraataque.
     vec3 a=p,b=v;
     if(kind>6.5){a=mix(p,v,max(0.,age-.235));b=mix(p,v,age);}
     gl_Position=ribbon(a,b,r,kind>6.5?.32:0.);
     return;
   }
   if(kind>2.5&&kind<3.5){
     vec3 start=ballistic(p,v,max(0.,t-.023));
     vec3 end=ballistic(p,v,t);
     gl_Position=ribbon(start,end,r*(1.-age*.48),.32);
     return;
   }
   float angle=style.z+.66*age;
   if(kind>7.5){
     float travel=(1.-exp(-3.8*t))/3.8;
     p+=v*travel;
     p.y=max(.025,p.y-.18*t*t);
     float phase=style.z+age*2.34;
     p.xz+=.038*age*vec2(sin(phase),cos(phase));
     r*=.17+.87*sqrt(age);
     info.w=style.w;
     pigment=tint;
   }else if(kind<.5){
     p+=v*t*(1.-.47*age);
     p.y=max(.045,p.y+.41*t*t);
     r*=.39+.84*sqrt(age);
   }else if(kind<1.5){
     p+=v*t*(1.-.38*age);
     r*=.58+.57*sqrt(age);
   }else if(kind<2.5){
     r*=.18+1.02*sqrt(age);
   }else{
     angle=style.z;
     r*=1.-.44*age;
   }
   float c=cos(angle),s=sin(angle);
   vec4 mid=modelViewMatrix*vec4(p,1.);
   mid.xy+=mat2(c,s,-s,c)*position.xy*r;
   gl_Position=projectionMatrix*mid;
 }`

export const fragmentShader=`
 uniform sampler2D grit;
 varying vec2 uvp;
 varying vec4 info;
 varying vec3 pigment;
 void main(){
   vec2 p=uvp;
   float age=info.x,k=info.y,left=1.-age;
   if((k>4.5&&k<7.5)||(k>2.5&&k<3.5)){
     float h=abs(p.y),along=p.x*.5+.5;
     float core=1.-smoothstep(.043,.238,h);
     float halo=exp(-h*h*6.)*(1.-h);
     vec3 hot=vec3(1.,.91,.68);
     float power;
     if(k<3.5){
       power=(.13+along*along)*left*1.7;
       hot*=vec3(1.,.61,.21);
     }else if(k<5.5){
       // Todas las ramas de un arco se apagan juntas.
       power=left*(.85+.15*cos(info.z+age*15.));
       hot=vec3(.84,.95,1.34);
     }else if(k<6.5){
       float head=along-clamp(age*2.6,0.,1.);
       power=left*(.23+1.61*exp(-51.*head*head))*smoothstep(0.,.041,along);
     }else power=(.115+along*along)*1.77;
     gl_FragColor=vec4((pigment*halo+hot*core)*power,0.);
     return;
   }
   float r=length(p);
   if(r>=1.)discard;
   vec2 uv=p*.033+vec2(info.z,.014*age);
   float f=texture2D(grit,uv).r*.56+texture2D(grit,uv*2.73).r*.28+texture2D(grit,uv*6.8).r*.16;
   if(k>7.5){
     float edge=r+(f-.5)*.86;
     float w=(1.-smoothstep(.14,1.,edge))*left*left*smoothstep(0.,.082,age)*info.w;
     vec3 scattered=pigment*(.61+f*.65+.12*p.y);
     gl_FragColor=vec4(scattered*w*.68,w*.68);
   }else if(k<.5){
     float edge=r+(f-.48)*.66;
     float w=(1.-smoothstep(.26,1.,edge))*sin(3.141593*age);
     float scatter=.16+.65*f+.23*p.y;
     gl_FragColor=vec4((pigment*scatter+vec3(.35,.105,.016)*pow(left,5.))*w*.4,w*.43);
   }else if(k<1.5){
     float fall=max(0.,1.-r+(f-.5)*1.06)*(1.-smoothstep(.73,1.,r));
     float hot=smoothstep(.53,.97,fall)*left*left;
     vec3 lit=mix(pigment,vec3(1.6,1.32,.87),hot);
     float breakup=smoothstep(.19,.64,f+.12*left);
     gl_FragColor=vec4(lit*fall*fall*(.44+2.04*left)*left*breakup,0.);
   }else if(k<2.5){
     float d=abs(r-.76+(f-.5)*.107);
     float w=(.11*exp(-69.*d)+.15*exp(-14.*d))*left*left*smoothstep(.31,.68,f);
     gl_FragColor=vec4(pigment*w,0.);
   }else{
     // Frente dentado de gases y centro blanco de la descarga.
     float angle=atan(p.y,p.x+.00001);
     float petal=.26+.74*pow(abs(cos(angle*3.+.53*f)),6.);
     float plume=1.-smoothstep(.02,petal+.12,r+.29*(f-.5));
     vec3 flare=pigment*(plume*.84+.39*exp(-8.*r*r))+vec3(2.94,2.27,1.74)*exp(-52.*r*r);
     gl_FragColor=vec4(flare*left*left*(1.-r*r),0.);
   }
 }`
