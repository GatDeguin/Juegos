import * as T from 'three'
import {medium} from './water.js'
import {lightGLSL} from './optics.js'

const vertex=`
varying vec3 P,N,shellN;
void main(){
  shellN=normal;
  P=(modelMatrix*vec4(position,1.)).xyz;
  N=mat3(modelMatrix)*normal;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`

// A polished outer surface covers the softer, iridescent layers of nacre.
const fragment=medium+lightGLSL+`
varying vec3 P,N,shellN;
uniform vec4 palm;

// A broad footprint on the reef's existing light map keeps the reflected
// sand and coral soft. Fade to the water colour off the edge of the map.
vec3 seabed(vec3 ray){
  float d=min(10.,(P.y+4.48)/max(.16,-ray.y));
  vec2 uv=(sunView*vec4(P+ray*d,1.)).xy*.5+.5;
  float valid=1.-smoothstep(.39,.48,max(abs(uv.x-.5),abs(uv.y-.5)));
  vec3 color=vec3(0.);
  for(int i=0;i<4;i++)
    color+=textureLod(flux,uv+kernel[i]*.018,0.).rgb;
  return mix(vec3(.082,.17,.21),mix(vec3(.61,.55,.47),color*.25,.26),valid);
}

void main(){
  vec3 base=normalize(N),v=normalize(cameraPosition-P);
  vec3 world=P-vec3(0.,0.,travel);
  // Anchor imperfections in the shell. Only the water moves over them.
  vec3 layer=normalize(shellN);
  vec2 shell=layer.xy+layer.z*vec2(.23,-.18);
  vec4 grain=texture2D(detail,shell*.34);
  vec4 fine=texture2D(detail,shell*1.13);
  // Slightly undulating growth fronts disturb the reflection at close range.
  vec2 front=shell*vec2(.81,1.42)+.061*grain.b;
  float nacre=texture2D(wave,front).g-.5;
  float terrace=dot(layer,vec3(.38,.62,-.24))+.29*grain.b+.137*nacre;
  float visible=1.-smoothstep(.012,.043,fwidth(terrace));
  float ridge=visible*sin(terrace*146.)*smoothstep(.22,.68,fine.b);
  vec2 slope=.067*(grain.rg-.5)+.018*(fine.rg-.5)+vec2(.0014,.0023)*ridge;
  vec3 n=normalize(base+vec3(slope,0.));
  float nv=clamp(dot(n,v),0.,1.);
  float nl=clamp(dot(n,toSun),-1.,1.);
  float rim=1.-nv;
  vec3 r=reflect(-v,n);
  float direct;
  vec3 bounce=sunlight(P,n,direct);
  float depth=max(0.,level-P.y);
  float daylight=exp(-.043*depth)*direct;

  // The light net travels with the waves that illuminate the adjacent reef.
  vec2 uv=(world.xz-world.y*toSun.xz/toSun.y)*.092;
  float shift=texture2D(wave,uv*.78+time*.014).g;
  float a=texture2D(wave,uv+.105*shift+vec2(.024,.018)*time).r;
  float b=texture2D(wave,uv*1.18-.142*shift-time*.018).r;
  float caustic=pow(a+.78*b,1.55)*(.55+.8*shift);

  // Interference depends on viewing angle and on small thickness variations.
  float thickness=1.+.24*(grain.b-.5)+.059*(fine.b-.5)+.157*nacre+.004*ridge;
  float phase=15.*(1.-thickness*sqrt(.36+.64*nv*nv));
  // Frentes de crecimiento visibles sin dibujar rayas a distancia.
  float fold=.5+.5*sin(terrace*39.+nacre*2.8);
  float layerBand=smoothstep(.69,.96,fold)*(1.-smoothstep(.024,.076,fwidth(terrace)));
  phase+=1.32*layerBand;
  vec3 orient=cos(vec3(.91,1.,1.12)*phase+vec3(.12,2.78,3.9));
  float wrap=pow(clamp((nl+.88)/1.88,0.,1.),1.52);
  vec3 milk=mix(vec3(.119,.123,.172),vec3(.526,.534,.538),.5+.5*n.y);
  milk+=vec3(1.07,.94,.8)*wrap*daylight*(.67+.32*shift+.72*caustic);
  milk+=bounce*.28;
  // Dos capas de aragonito. La capa interna mantiene un reflejo de
  // color al apartarse el brillo blanco de la superficie.
  float innerPhase=phase*1.67+.43*sin(114.*terrace)+3.2*fine.b;
  vec3 prism=.5+.5*cos(innerPhase*vec3(1.,1.17,1.32)+vec3(.49,2.35,4.1));
  float veil=(.32+.68*rim)*visible*(.39+.61*direct);
  milk*=1.+(prism-.5)*veil*.59;
  milk+=vec3(.035,.087,.126)*veil*pow(max(0.,r.y),4.);
  milk+=vec3(.203,.174,.148)*pow(nv,3.45);
  milk*=1.+orient*vec3(.159,.12,.161)+.141*nacre+.009*ridge;
  milk*=1.-.423*pow(1.-max(.0,nl),2.)*(1.-nv*nv);

  // Reflected window of sky, distorted by moving waves at the surface.
  vec2 top=world.xz+r.xz*min(depth,13.)/max(.35,r.y);
  vec2 sw=top*.072+vec2(.019,.012)*time;
  float swell=.7*texture2D(wave,sw).g+.3*texture2D(wave,sw*2.4-time*.038).g;
  float windowLight=smoothstep(.55,.78,r.y+.84*(swell-.5));
  vec3 sky=mix(vec3(.17,.46,.75),vec3(1.28,1.67,1.82),smoothstep(.4,.75,swell));
  vec3 environment=waterColor(r)*.82;
  float spot=clamp(dot(r,toSun),0.,1.);
  float wavelet=texture2D(wave,sw*3.15+swell*.085-time*.044).g;
  float patches=smoothstep(.51,.68,swell*.77+.23*wavelet);
  environment+=(sky+patches*vec3(1.95,2.48,2.54))*windowLight*(.17+.91*daylight);
  vec3 sand=seabed(r);
  float lower=smoothstep(.58,1.,-r.y+.09*(grain.b-.5));
  environment+=lower*(.92+2.36*daylight)*sand;
  float fresnel=.222+.58*pow(rim,3.5);
  vec3 c=milk*(1.-.88*fresnel)*(.81-.093*layerBand)+fresnel*environment;
  // Soft subsurface glint below a much tighter reflection of the sun.
  c+=vec3(1.,.95,.82)*daylight*(.7*pow(spot,8.)+
    (4.+4.7*swell)*pow(spot,90.));
  vec2 crest=(world.xz+depth*toSun.xz/toSun.y)*.081+time*vec2(.012,.019);
  vec2 bend=texture2D(detail,crest).rg-.5;
  vec3 windowDir=normalize(vec3(toSun.x+.27*bend.x,.79,.54+.22*bend.y));
  float glint=clamp(dot(r,windowDir),0.,1.);
  c+=vec3(.86,1.,1.05)*(.12+.88*daylight)*(.34*pow(glint,7.)+
      (.86+6.8*wavelet)*pow(glint,142.));
  c+=vec3(.188,.242,.285)*pow(rim,4.15);
  // Oclusión y reflejo del neopreno en espacio de la cámara. Sólo la
  // perla que llega a la mano recibe este término, también en zurda.
  float occlusion=palm.w*smoothstep(-.09,.84,dot(mat3(viewMatrix)*n,palm.xyz));
  float reflected=palm.w*smoothstep(.18,.57,dot(mat3(viewMatrix)*r,palm.xyz));
  c*=1.-vec3(.64,.51,.48)*occlusion;
  c=mix(c,vec3(.016,.073,.103),reflected*(.19+.55*fresnel));
  // Preserve the warm core of the objective through a long water column.
  float distant=smoothstep(6.,16.,length(cameraPosition-P));
  c+=distant*vec3(.275,.21,.149)*(.79+.33*n.y);
  gl_FragColor=vec4(mix(c,absorb(c,P),.48),1.);
}`

export function pearl(uniforms){
  return new T.Mesh(new T.SphereGeometry(.49,42,28),new T.ShaderMaterial({
    uniforms:{...uniforms,palm:{value:new T.Vector4(0,0,0,0)}},transparent:true,depthWrite:true,vertexShader:vertex,fragmentShader:fragment
  }))
}
