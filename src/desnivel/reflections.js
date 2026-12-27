// Reflejo de la escena lineal antes de comprimir altas luces. Solo hay
// búsqueda en materiales húmedos que miran hacia arriba, cerca del jugador.
export const reflections=`
vec2 projectRay(vec3 p){return .5-.5*p.xy/(frustum*p.z);}
vec3 reflectedStreet(vec3 c,vec3 p,vec3 n,float alpha){
  if(alpha<1.012||p.z< -43.)return c;
  if(traceEnabled&&alpha>1.75){
    vec4 hit=tracedLight(p,true);
    float rim=pow(1.-clamp(-dot(n,normalize(p)),0.,1.),3.);
    float fade=hit.a*(1.-smoothstep(22.,43.,-p.z));
    if(alpha>3.5){
      vec3 bronze=vec3(.94,.64,.32);
      float polish=clamp(alpha-4.,0.,1.);
      return c+fade*(.17+.36*polish)*(bronze*hit.rgb-.3*min(c,vec3(.8)));
    }
    float glass=clamp(alpha-2.,0.,1.);
    return mix(c,hit.rgb*vec3(.79,.89,1.),glass*fade*(.31+.46*rim));
  }
  vec3 nw=mat3(eyeToWorld)*n;
  if(nw.y<.61)return c;
  vec3 pos=(eyeToWorld*vec4(p,1.)).xyz;
  float film=clamp((alpha-1.)/.54,0.,1.);
  // La distorsión queda anclada a la calle, incluso en una repetición.
  n=wetNormalWS(nw,pos,film)*mat3(eyeToWorld);
  vec3 view=normalize(p);
  float facing=clamp(-dot(n,view),0.,1.);
  vec3 dir=reflect(view,n);
  vec3 rayWS=mat3(eyeToWorld)*dir;
  float radiance=pow(max(dot(sunlight,rayWS),0.),64.);
  vec3 sky=mix(vec3(.47,.57,.69),vec3(.22,.39,.67),clamp(rayWS.y,0.,1.))
    +vec3(1.7,1.08,.52)*radiance;
  float fresnel=.056+.75*pow(1.-facing,4.);
  float k=(.016+.79*film*film)*(.14+fresnel)*(1.-smoothstep(19.,43.,-p.z));
  vec3 result=sky*.46;
  vec4 world=tracedLight(p,false);
  result=mix(result,world.rgb,world.a);
  // Los pasos se abren con la distancia. Retroceder en el primer cruce
  // permite leer también los bordes de la bóveda y las fachadas delgadas.
  vec3 start=p+n*.039;
  float t=.114;
  float prev=0.;
  for(int i=0;i<17;i++){
    vec3 q=start+t*dir;
    if(q.z>-.08)break;
    vec2 uv=projectRay(q);
    vec2 border=min(uv,1.-uv);
    if(min(border.x,border.y)<=0.)break;
    float delta=eye(uv).z-q.z;
    if(delta>0.){
      float lo=prev,hi=t;
      for(int j=0;j<4;j++){
        float mid=(lo+hi)*.5;
        vec3 test=start+mid*dir;
        if(eye(projectRay(test)).z>test.z)hi=mid;else lo=mid;
      }
      q=start+hi*dir;
      uv=projectRay(q);
      float gap=abs(eye(uv).z-q.z);
      float hit=1.-smoothstep(.11-.008*q.z,.35-.043*q.z,gap);
      border=min(uv,1.-uv);
      hit*=smoothstep(0.,.062,min(border.x,border.y))*smoothstep(.085,.38,hi);
      vec4 sample0=texture2D(beauty,uv);
      hit*=smoothstep(.24,.51,sample0.a);
      vec2 offset=px*vec2(1.3,2.25)*(1.23-.84*film);
      vec3 soft=.5*sample0.rgb+.25*(texture2D(beauty,uv+offset).rgb+texture2D(beauty,uv-offset).rgb);
      result=mix(result,min(soft,vec3(3.5)),hit*(1.-.22*world.a));
      break;
    }
    prev=t;
    t=t*1.335+.055;
  }
  return mix(c,result,min(.76,k));
}
`
