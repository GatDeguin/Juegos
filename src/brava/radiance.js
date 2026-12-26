import * as T from 'three'

// The light's angular position is tied to the solar disk in horizonte.webp.
// The two weather states use the same projection, including the mirror pass.
export const sunAxis=new T.Vector3(-.2782,.0172,-1).normalize()
export function illumination(){
 return {hdr:{value:false},storm:{value:0},enclosure:{value:0}}
}

// The custom water and foam shaders author colours in display space.
// Convert before alpha compositing, retaining luminance above diffuse white.
export const radiance=`
 uniform bool hdr;
 uniform float storm;
 uniform float enclosure;
 const vec3 solar=vec3(-.267985,.01657,-.963273);
 vec3 linearLight(vec3 c){
   c=max(c,vec3(0.));
   return c*c*(.76+.24*min(vec3(1.),c));
 }
 vec3 sprayLight(vec3 c,float facing){
   if(!hdr)return c;
   vec3 shadow=mix(vec3(.62,.81,.96),vec3(.33,.67,.78),enclosure);
   vec3 rim=mix(vec3(1.89,1.01,.49),vec3(.43,.54,.69),storm);
   return linearLight(c)*(shadow+rim*pow(facing,3.)*(1.-.59*enclosure));
 }`

// Depth is sampled from this frame only. No previous camera pose or replay
// cursor is ever needed to reconstruct the light shafts or the contact shade.
const viewport=`varying vec2 filmUV;
 void main(){filmUV=.5+.5*position.xy;gl_Position=vec4(position,1.);}`
function pass(renderer,uniforms,fragmentShader){
 const scene=new T.Scene(),cam=new T.Camera(),geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
 const m=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
   vertexShader:viewport,fragmentShader:'varying vec2 filmUV;\n'+fragmentShader})
 const quad=new T.Mesh(geo,m)
 quad.frustumCulled=false;scene.add(quad)
 return target=>{renderer.setRenderTarget(target);renderer.render(scene,cam)}
}
const depthRead=`
 uniform sampler2D zBuffer;
 uniform vec2 clipRange;
 float distanceAt(vec2 p){
   float z=texture2D(zBuffer,p).r;
   return clipRange.x/mix(1.,clipRange.x/clipRange.y,z);
 }`
const shafts=depthRead+`
 uniform sampler2D source;
 uniform vec2 sun;
 uniform vec2 texel;
 uniform float storm;
 void main(){
   vec2 p=filmUV;
   vec2 a=texel*vec2(1.,1.),b=texel*vec2(1.,-1.);
   vec3 avg=.25*(texture2D(source,p+a).rgb+texture2D(source,p-a).rgb+
                texture2D(source,p+b).rgb+texture2D(source,p-b).rgb);
   float luma=dot(avg,vec3(.22,.695,.085));
   vec3 light=avg*smoothstep(.34,1.43,luma);
   // Integrate incident radiance through gaps between spray, roof and rider.
   // The alpha channel holds the proportion of the sun path open to the sky.
   vec2 ray=sun-p;
   float energy=0.;
   float r=length(ray*vec2(texel.y/texel.x,1.));
   if(r<.88&&storm<.99){
     for(int i=0;i<16;i++){
       float f=(float(i)+.5)/16.;
       vec2 q=p+ray*(.065+.91*f);
       float sky=smoothstep(6.,34.,distanceAt(q));
       energy+=sky*smoothstep(.13,.86,texture2D(source,q).r)*(1.2-.4*f);
     }
   }
   energy*=.0625*(1.-smoothstep(.26,.88,r));
   gl_FragColor=vec4(min(light,vec3(7.)),energy);
 }`
// Reconstruct the finite viewing segment from the depth of the nearest
// opaque surface. Integrate a wind-driven bank from front to back.
const sprayVolume=depthRead+`
 uniform highp sampler3D vapour;
 uniform mat4 rayFrame;
 uniform vec3 eyePosition;
 uniform float gameTime,seaFog,storm,enclosure;
 void main(){
   vec3 ray=(rayFrame*vec4(2.*filmUV-1.,0.,1.)).xyz;
   float z=min(distanceAt(filmUV),57.);
   float ds=z*.125*length(ray);
   float trans=1.;
   vec3 dir=normalize(ray);
   float against=pow(max(0.,dot(dir,vec3(-.268,.01657,-.96327))),24.);
   float dilution=mix(.008,.018,storm)*seaFog;
   for(int i=0;i<8;i++){
     vec3 p=eyePosition+ray*((float(i)+.5)*z*.125);
     vec3 q=p*vec3(.023,.071,.027)+vec3(.019,0.,-.056)*gameTime;
     float haze=texture(vapour,q).r;
     float spray=exp(-max(.0,p.y)*.85)*(.22+1.13*haze*haze);
     trans*=exp(-ds*dilution*spray);
   }
   vec3 cold=mix(vec3(.21,.36,.49),vec3(.165,.236,.32),storm);
   vec3 glow=mix(vec3(.91,.43,.155),vec3(.32,.48,.63),storm);
   vec3 scatter=mix(cold,glow,against*(1.-.4*enclosure));
   gl_FragColor=vec4(scatter*(1.-trans),1.-trans);
 }`
const diffusion=`
 uniform sampler2D previous;
 uniform vec2 stepUV;
 void main(){
   vec2 p=filmUV;
   vec4 sum=texture2D(previous,p)*4.;
   sum+=2.*(texture2D(previous,p+stepUV*vec2(1,0))+texture2D(previous,p-stepUV*vec2(1,0))+
            texture2D(previous,p+stepUV*vec2(0,1))+texture2D(previous,p-stepUV*vec2(0,1)));
   sum+=texture2D(previous,p+stepUV)+texture2D(previous,p-stepUV)+
        texture2D(previous,p+stepUV*vec2(1,-1))+texture2D(previous,p-stepUV*vec2(1,-1));
   gl_FragColor=sum*.0625;
 }`
export const development=depthRead+`
 uniform sampler2D closeLight,midLight,farLight,seaMist;
 uniform float enclosure,storm;
 uniform float focal;

 float horizonPair(vec2 p,vec2 off,float centre,float radius){
   float a=centre-distanceAt(p+off);
   float b=centre-distanceAt(p-off);
   // Opposed samples cancel the first derivative on an inclined surface.
   vec2 delta=vec2(a,b);
   vec2 weight=1.-smoothstep(vec2(radius),vec2(radius*3.),abs(delta));
   vec2 slope=delta*inversesqrt(delta*delta+vec2(radius*radius*.28));
   return max(.0,dot(weight,slope)-.075);
 }
 float contactShadow(vec2 p,float z,vec2 pixel){
   if(z>7.)return 1.;
   float radius=min(.081,z*.035);
   vec2 k=pixel*clamp(radius*focal/z,2.,26.);
   float s=horizonPair(p,vec2(k.x,0.),z,radius)
          +horizonPair(p,vec2(0.,k.y),z,radius)
          +horizonPair(p,.43*k,z,radius*.62)
          +horizonPair(p,.43*k*vec2(-1,1),z,radius*.62);
   return 1.-.41*min(1.,s*.39)*(1.-smoothstep(4.4,7.,z));
 }
 vec3 develop(vec3 c,vec2 p,vec2 ray,float radius){
   float z=distanceAt(p);
   vec4 a=texture2D(closeLight,p),b=texture2D(midLight,p),d=texture2D(farLight,p);
   c*=contactShadow(p,z,texel);
   vec3 glow=.039*a.rgb+.092*b.rgb+.104*d.rgb;
   float visible=mix(a.a,b.a,.45);
   float falloff=exp(-dot(ray,ray)*8.);
   vec4 fog=texture2D(seaMist,p);
   // Limit low-resolution fog bleed onto the silhouette.
   c=mix(c,c*(1.-fog.a)+fog.rgb,smoothstep(1.2,8.,z));
   vec3 haze=vec3(1.,.296,.046)*visible*falloff*(.094+.077*enclosure)*(1.-storm);
   float veil=visible*(1.-smoothstep(.05,.65,length(ray)));
   float halo=exp(-length(ray)*12.);
   c+=glow+haze+vec3(1.,.381,.047)*halo*veil*.27*(1.-storm);
   // Sea haze is strongest along an unbroken line of sight to distant water.
   vec3 airLight=mix(vec3(.68,.384,.23),vec3(.38,.46,.56),storm);
   c+=airLight*smoothstep(14.,67.,z)*(1.-smoothstep(148.,240.,z))*.107;
   // A filmic shoulder with exposure tied to the physical roof opening.
   // This is deterministic on a seek and never pumps when a hand enters view.
   c*=.86+.095*enclosure+.078*storm;
   c*=vec3(1.035,1.,.996);
   c+=vec3(.0009,.0025,.004);
   // ACES film fit with mild highlight desaturation before display encoding.
   c=max(c,vec3(0.));
   vec3 mapped=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
   float peak=max(c.r,max(c.g,c.b));
   vec3 chroma=c/max(.00001,peak);
   mapped=mix(mapped,max(mapped.r,max(mapped.g,mapped.b))*pow(chroma,vec3(.8)),.42*smoothstep(.16,.85,peak)*(1.-smoothstep(1.,3.2,peak)));
   vec3 outColor=pow(clamp(mapped,vec3(0.),vec3(1.)),vec3(.454545));
   float y=dot(outColor,vec3(.22,.69,.09));
   outColor=mix(vec3(y),outColor,.947);
   return outColor*(1.-.136*smoothstep(.074,1.27,radius));
 }`

export function captureLight(renderer,uniforms){
 const size=new T.Vector2(),sun=new T.Vector3()
 const target=(depthBuffer=false)=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer})
 const scene=target(true)
 // Some mobile implementations allow float attachments only without MSAA.
 const gl=renderer.getContext()
 const samples=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES)
 scene.samples=Math.min(2,samples?.[0]||0)
 scene.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
 scene.texture.name='Punta Aguja · HDR'
 const levels=[target(),target(),target()],fog=target()
 fog.texture.name='BRAVA · Bruma'
 Object.assign(uniforms,{
   seaMist:{value:fog.texture},rayFrame:{value:new T.Matrix4()},eyePosition:{value:new T.Vector3()},
   zBuffer:{value:scene.depthTexture},source:{value:scene.texture},
   clipRange:{value:new T.Vector2()},focal:{value:0},
   closeLight:{value:levels[0].texture},midLight:{value:levels[1].texture},farLight:{value:levels[2].texture}
 })
 const beam=pass(renderer,uniforms,shafts),scatter=pass(renderer,uniforms,sprayVolume)
 const blur={previous:{value:null},stepUV:{value:new T.Vector2()}}
 const filter=pass(renderer,blur,diffusion)
 return (world,camera)=>{
   renderer.getDrawingBufferSize(size)
   const {x:w,y:h}=size
   scene.setSize(w,h)
   uniforms.clipRange.value.set(camera.near,camera.far)
   uniforms.focal.value=.5*h*camera.projectionMatrix.elements[5]
   uniforms.texel.value.set(1/w,1/h)
   sun.copy(sunAxis).multiplyScalar(200).add(camera.position).project(camera)
   uniforms.sun.value.set(.5+.5*sun.x,.5+.5*sun.y)
   renderer.setRenderTarget(scene)
   renderer.render(world,camera)
   uniforms.eyePosition.value.copy(camera.position)
   uniforms.rayFrame.value.copy(camera.matrixWorld).setPosition(0,0,0).multiply(camera.projectionMatrixInverse)
   fog.setSize(Math.ceil(w/4),Math.ceil(h/4))
   scatter(fog)
   for(let i=0;i<3;i++){
     const dst=levels[i],divisor=4*3**i
     dst.setSize(Math.ceil(w/divisor),Math.ceil(h/divisor))
     if(!i){beam(dst);continue}
     const src=levels[i-1]
     blur.previous.value=src.texture
     blur.stepUV.value.set(1.32/src.width,1.32/src.height)
     filter(dst)
   }
   renderer.setRenderTarget(null)
   return scene.texture
 }
}
