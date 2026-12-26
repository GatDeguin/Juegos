import * as T from 'three'
import {Sculpt,TAU,tint} from './geometry.js'
import {medium} from './water.js'

const {sin,cos,min,PI}=Math
// Colour and surface type are baked per patch. Only independently moving
// parts need a draw call, even for the nails, shell growth and coin engraving.
export const wood=(hex,k)=>[...tint(hex,k),0],bronze=(hex,k)=>[...tint(hex,k),1],
  rust=(hex,k)=>[...tint(hex,k),2],steel=(hex,k)=>[...tint(hex,k),3],
  gold=(hex,k)=>[...tint(hex,k),4],gem=(hex,k)=>[...tint(hex,k),5],
  matte=(hex,k)=>[...tint(hex,k),6]

export class Metalwork extends Sculpt{
  surface=[]
  point(x,y,z,c){
    this.surface.push(c[3])
    return super.point(x,y,z,c.slice(0,3))
  }
  // Extrude a rounded rectangle. Two tightly spaced rings keep flat faces
  // planar at the edge of the rolled bevel. Front faces the diver (+Z).
  plate(x,y,z,w,h,d,r,c,bevel=.008){
    const b=min(bevel,d*.42,r*.85,w*.18,h*.18)
    const perimeter=(inset,z0)=>{
      const row=[]
      for(let j=0;j<4;j++){
        const x0=x+(j===0||j===3?1:-1)*(w/2-r),y0=y+(j<2?1:-1)*(h/2-r)
        const steps=r>.022?6:2
        for(let k=0;k<=steps;k++){
          const a=(j+k/steps)*PI/2
          row.push([x0+cos(a)*(r-inset),y0+sin(a)*(r-inset),z+z0])
        }
      }
      return row
    }
    const f=d*.5,rows=[perimeter(b,f),perimeter(.26*b,f-.28*b),perimeter(0,f-b),
      perimeter(0,b-f),perimeter(b,-f)]
    this.patch(rows[0].length,4,(u,v,i,j)=>[...rows[j][i],c])
    this.face(rows[0],c)
    this.face(rows[4].reverse(),c)
  }
  // A turned profile along Z. Useful for boss plates, collars and rivets.
  disc(x,y,z,r,d,c,n=24){
    const b=min(.19*r,d*.44)
    this.tube([[x,y,z-d*.5,.0001],[x,y,z-d*.5,r-b],[x,y,z-d*.5+b,r],
      [x,y,z+d*.5-b,r],[x,y,z+d*.5-.21*b,r-.28*b],[x,y,z+d*.5,r-b],
      [x,y,z+d*.5,.0001]],c,n,[0,1,0])
  }
  rim(x,y,z,r,w,c,n=32){
    this.patch(n,8,(u,v)=>{
      const a=u*TAU,t=v*TAU,rho=r+w*cos(t)
      return [x+rho*cos(a),y+rho*sin(a),z+w*sin(t),c]
    })
  }
  // Work in a local frame without attaching a separate object per detail.
  at(x,y,z,rx,ry,rz,draw,scale=1){
    const start=this.pos.length
    draw()
    const rot=new T.Euler(rx,ry,rz,'YXZ'),p=new T.Vector3()
    for(let i=start;i<this.pos.length;i+=3){
      p.fromArray(this.pos,i).multiplyScalar(scale).applyEuler(rot)
      this.pos[i]=p.x+x;this.pos[i+1]=p.y+y;this.pos[i+2]=p.z+z
    }
  }
  build(){
    const geometry=super.build()
    geometry.setAttribute('surface',new T.Float32BufferAttribute(this.surface,1))
    return geometry
  }
  mesh(parent,material){
    const mesh=new T.Mesh(this.build(),material)
    parent.add(mesh)
    return mesh
  }
}

const vertex=`
  attribute float surface;
  varying float kind;
  varying vec3 P,Q,N,C;
  void main(){
    kind=surface;
    C=color;
    Q=position;
    vec4 p=vec4(position,1.);
    vec3 n=normal;
    #ifdef USE_INSTANCING
      p=instanceMatrix*p;
      n=mat3(instanceMatrix)*n;
      C*=instanceColor;
    #endif
    N=mat3(modelMatrix)*n;
    P=(modelMatrix*p).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`

const fragment=medium+`
  varying float kind;
  varying vec3 P,Q,N,C;
  uniform float gleam;
  uniform vec4 clasp;
  uniform vec3 trim;
  uniform vec3 origin;
  float saturate(float x){return clamp(x,0.,1.);}
  float cone(vec3 v,vec3 axis,float focus){
    return pow(max(0.,dot(v,normalize(axis))),focus);
  }
  void main(){
    vec3 V=normalize(cameraPosition-P);
    vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
    vec3 p=P-origin;
    // Sample in rest space so oxidation, pits and grain stay on the moving lid.
    vec2 uv=Q.xy+Q.z*vec2(.51,.73);
    vec4 patina=texture2D(detail,uv*.82);
    vec4 grain=texture2D(detail,uv*3.71+patina.b*.026);
    vec4 pore=texture2D(detail,uv*10.3);
    float grit=texture2D(wave,uv*2.07).b;
    float scale=.46*patina.b+.36*grain.b+.13*pore.b+.05*grit;
    vec3 paint=C;
    float metal=.0,rough=.66,bump=.1;
    if(kind<.5){
      // Long fibres with tighter rings where the plank changes direction.
      float streak=Q.y+Q.z*.625;
      vec2 board=vec2(Q.x+Q.z*.61,streak);
      vec4 fibre=texture2D(detail,board*vec2(.39,3.76)+.062*patina.b);
      float vein=sin(221.*streak+fibre.b*12.+patina.b*19.);
      float split=texture2D(detail,board*vec2(.26,9.89)+patina.b*.073).b;
      paint*=.43+.47*fibre.b+.24*split+.25*scale+.052*vein;
      paint=mix(paint,paint.gbr*.43+vec3(.066,.063,.073),.17);
      paint*=.7+.3*smoothstep(.27,.42,split+.045*vein);
      paint=mix(paint,vec3(.087,.204,.146),.68*smoothstep(.54,.72,scale));
      grain.xy=mix(fibre.xy,grain.xy,.27);
      bump=.22;
      rough=.51+.25*scale;
    }else if(kind<2.5){
      float iron=step(1.5,kind);
      float oxide=smoothstep(.414-.109*iron,.622-.075*iron,scale);
      vec3 copper=mix(vec3(.078,.205,.155),vec3(.22,.55,.48),grain.b);
      vec3 orange=mix(vec3(.25,.125,.077),vec3(.83,.447,.208),smoothstep(.28,.79,grain.b+.07*grit));
      paint=mix(paint,mix(copper,orange,iron),oxide*(.93-.15*iron));
      paint*=.76+.25*patina.b+.19*grit;
      float pits=smoothstep(.54,.74,pore.b*.61+grain.b*.39+grit*.054);
      paint*=1.-.53*pits;
      bump=.14+.29*oxide+.23*pits;
      metal=.86-.75*oxide;
      rough=.32+.37*oxide+.18*pits;
    }else if(kind<4.5){
      metal=.97;
      bump=kind<3.5?.075:.039;
      rough=.124+.146*scale;
      paint*=.91+.15*scale;
    }else if(kind<5.5){
      metal=.51;
      rough=.085;
      bump=.009;
    }else{
      if(paint.r>.95&&paint.g>.52&&paint.b<.18)paint=trim;
      paint*=.76+.26*grain.b+.14*grit;
      bump=.17;
      rough=.77;
    }
    vec2 micro=mix(grain.rg,pore.rg,.49)-.5;
    vec3 T=normalize(cross(abs(n.y)>.9?vec3(0.,0.,1.):vec3(0.,1.,0.),n));
    n=normalize(n+bump*(T*micro.x+cross(n,T)*micro.y));
    vec3 R=reflect(-V,n);
    float facing=saturate(dot(n,V));
    vec3 albedo=pow(max(vec3(.001),paint),vec3(2.15));
    vec3 lamp=vec3(-.39,1.87,2.22)-p;
    float pool=1./(.67+.191*dot(lamp,lamp));
    vec3 L=normalize(lamp);
    float inc=saturate(dot(n,L));
    float up=saturate(.5+.5*n.y);
    vec2 sea=(P.xz-P.y*vec2(.37,-.35)-vec2(0.,travel))*.22;
    float wavelet=texture2D(wave,sea+time*.016).g;
    float light=texture2D(wave,sea+.09*wavelet-time*.012).r;
    vec3 blue=vec3(.26,.68,.9)*(.52+wavelet*.67+.72*light);
    vec3 key=vec3(1.52,1.27,.93)*pool;
    vec3 diffuse=blue*(.09+.49*up*up)+key*(.14+inc);
    vec3 env=mix(vec3(.082,.074,.064),blue*1.2,smoothstep(-.45,1.,R.y));
    float band=smoothstep(.59,.84,R.y+(wavelet-.5)*.36);
    env+=vec3(.48,1.21,1.69)*band;
    float gloss=1.-rough;
    env+=key*(.69*cone(R,L,6.)+4.1*gloss*cone(R,L,9.+147.*gloss));
    env+=vec3(.71,1.24,1.64)*cone(R,vec3(1.,.31,.33),25.);
    float edge=pow(1.-facing,3.);
    vec3 rgb=albedo*diffuse*(1.-.68*metal);
    rgb+=mix(vec3(.027),albedo,metal)*env*(.28+.84*gloss);
    rgb+=edge*mix(blue*.167,env*.31,metal);
    if(kind>3.5&&kind<5.5){
      float window=smoothstep(.49,.78,abs(R.y+R.x*.23)+.09*(grain.b-.5));
      float crown=cone(R,vec3(-.61,.74,.7),75.);
      rgb=albedo*(.10+.11*gleam+.18*inc+.78*window+.35*env);
      rgb+=albedo*vec3(3.9,3.4,3.1)*crown;
      if(kind>4.5){
        float cut=sin(19.*R.x+27.*R.y-9.*R.z);
        rgb=albedo*(.12+.96*cut*cut+.27*inc)+.05*env+vec3(.72,.87,1.)*(edge*.24+1.9*crown);
      }
    }
    vec3 radiance=vec3(0.,1.43,.21)-p;
    float spill=gleam*(.18+max(.0,dot(n,normalize(radiance))))/(.31+dot(radiance,radiance));
    float precious=step(3.5,kind)*(1.-step(5.5,kind));
    rgb+=(albedo+.021)*vec3(1.12,.61,.14)*spill*mix(1.,.086,precious);
    // Project the lock and lever into the diver's light. The soft footprint
    // moves with each stroke and leaves the boards when the shackle gives.
    if(p.z<.823&&p.z>.602&&p.y<1.65){
      float dz=max(.0,.926-p.z);
      vec2 wall=p.xy-vec2(.28,-.65)*dz;
      vec2 gap=abs(wall-clasp.xy+vec2(0.,.263))-vec2(.193,.142);
      float shade=1.-smoothstep(.012,.106,length(max(gap,vec2(0.))));
      vec2 tip=vec2(.065,1.013);
      vec2 line=.764*vec2(cos(clasp.z),sin(clasp.z))+.26*vec2(.28,-.62);
      float k=saturate(dot(wall-tip,line)/dot(line,line));
      float bar=length(wall-tip-line*k);
      shade=max(shade,clasp.w*(1.-smoothstep(.0,.161+.15*k,bar))*.88);
      rgb*=1.-.71*shade;
      if(kind<.5){
        float dx=min(abs(abs(p.x)-.78),abs(abs(p.x)-1.11));
        rgb*=.42+.58*smoothstep(.04,.15,dx);
        rgb*=.55+.45*smoothstep(.119,.182,length(vec2(abs(p.x)-.509,p.y-.558)));
        rgb*=.61+.39*smoothstep(.0,.092,abs(p.y-.985));
      }
    }
    rgb*=.53+.47*smoothstep(.01,.53,p.y);
    gl_FragColor=vec4(absorb(rgb,P),1.);
  }`

export function treasureMaterial(make,uniforms,base){
  const material=new T.ShaderMaterial({
    uniforms:{...uniforms,gleam:{value:0},origin:{value:base},clasp:{value:new T.Vector4()},trim:{value:new T.Vector3()}},
    side:T.DoubleSide,vertexColors:true,vertexShader:vertex,fragmentShader:fragment})
  material.sunMaterial=make().sunMaterial
  return material
}
