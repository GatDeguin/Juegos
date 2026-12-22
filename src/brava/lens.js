import * as T from 'three'
import {clamp,smooth} from './surf.mjs'

import {captureLight,development} from './radiance.js'
export function lens(renderer,lighting){
 const quad=new T.BufferGeometry()
 quad.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
 const uniforms={...lighting,photo:{value:null},texel:{value:new T.Vector2()},water:{value:new T.Vector3()},sun:{value:new T.Vector2()}}
 const capture=renderer.extensions.has('EXT_color_buffer_float')?captureLight(renderer,uniforms):null
 const film=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms,
   vertexShader:`varying vec2 uvFilm;
   void main(){uvFilm=.5+.5*position.xy;gl_Position=vec4(position,1.);}`,
   fragmentShader:`
   varying vec2 uvFilm;
   uniform sampler2D photo;
   uniform vec2 texel;
   uniform vec3 water;
   uniform vec2 sun;
   uniform bool hdr;
   ${capture?development:''}
   vec3 bead(vec2 coords,float zoom,float t){
     vec2 p=coords*zoom;
     vec2 id=floor(p);
     vec3 r=fract(vec3(id.xyx)*vec3(.1031,.1899,.1378));
     r+=dot(r,r.yzx+33.33);
     r=fract((r.xxy+r.yzz)*r.zyx);
     vec2 q=fract(p)-.23-.54*r.xy;
     q.y+=t*.11*r.x;
     q.y*=.97-.37*r.y;
     q.x+=.064*sin(q.y*15.+r.x*38.)*q.y;
     q/=max(.018,.168*pow(r.z,4.));
     float k=(1.-smoothstep(.32,1.,dot(q,q)))*smoothstep(.43,.89,r.z);
     return vec3(q*k,k);
   }
   vec3 highlight(vec2 p){
     vec3 c=texture2D(photo,p).rgb;
     return max(vec3(0.),c-.69)*smoothstep(.5,.88,dot(c,vec3(.23,.65,.12)));
   }
   void main(){
     vec2 p=uvFilm;
     vec2 aspect=vec2(texel.y/texel.x,1.);
     vec2 axis=(p-.5)*aspect;
     float radius=dot(axis,axis);
     float mask=smoothstep(.08,.35,radius);
     float mist=water.x*mask+water.y*smoothstep(.61,.93,p.x);
     vec3 drops=vec3(0.);
     if(mist>.001){
       drops=bead(axis+.31,8.2,water.z)+.64*bead(axis-.24,19.,water.z);
       drops*=min(1.,mist);
     }
     vec2 uv=p+.031*drops.xy/aspect;
     vec3 c=texture2D(photo,uv).rgb;
     vec2 o=texel*vec2(3.,5.);
     if(!hdr){
       vec3 bloom=highlight(uv+o)+highlight(uv-o)+highlight(uv+o*vec2(-1.,1.))+highlight(uv+o*vec2(1.,-1.));
       c+=.058*bloom;
     }
     if(drops.z>.0){
       vec3 blur=texture2D(photo,uv+o).rgb+texture2D(photo,uv-o).rgb;
       c=mix(c,blur*.5,.68*drops.z);
       // Fresnel rim and inverted sky in rain beads, respecting linear output.
       float reflected=clamp(.12*drops.z+.19*drops.y-.09*drops.x,0.,.34);
       c+=vec3(.76,.93,1.)*reflected;
     }
     vec2 ray=(p-sun)*aspect;
     ${capture?'if(hdr){gl_FragColor=vec4(develop(c,uv,ray,radius),1.);return;}':''}
     c+=vec3(.132,.059,.018)*exp(-dot(ray,ray)*26.);
     float y=dot(c,vec3(.2126,.7152,.0722));
     c=mix(vec3(y),c,.855+.045*smoothstep(.15,.76,y));
     // Gentle toe in deep shadows and a film-like highlight rolloff.
     c*=.935+.102*smoothstep(.07,.52,y);
     c-=.055*pow(max(vec3(0.),c),vec3(5.));
     c+=vec3(.009,.015,.02)*(1.-smoothstep(.0,.39,y));
     c*=1.-.157*smoothstep(.057,1.23,radius);
     gl_FragColor=vec4(c,1.);
   }`
 })
 const scene=new T.Scene(),camera=new T.Camera(),surface=new T.Mesh(quad,film)
 surface.frustumCulled=false;scene.add(surface)
 const light=new T.Vector3()
 let copy
 return (world,s,view,pov,reduced,full)=>{
   lighting.hdr.value=!!capture&&full
   if(!full){renderer.render(world,view);return}
   const {width,height}=renderer.domElement
   if(!capture&&(!copy||copy.image.width!==width||copy.image.height!==height)){
     copy?.dispose()
     copy=new T.FramebufferTexture(width,height)
     copy.minFilter=copy.magFilter=T.LinearFilter
     uniforms.photo.value=copy
     uniforms.texel.value.set(1/width,1/height)
   }
   const spray=clamp(.38*smooth(.3,.92,Math.abs(s.lean))+.73*s.splash)
   const touch=pov?s.lensWet:0
   uniforms.water.value.set(reduced?0:spray,reduced?0:touch,1.65*(1.-Math.exp(-.56*s.runoff)))
   light.set(-.28,.022,-1).multiplyScalar(160).add(view.position).project(view)
   uniforms.sun.value.set(.5+.5*light.x,.5+.5*light.y)
   if(capture)uniforms.photo.value=capture(world,view)
   else{
     renderer.render(world,view)
     renderer.copyFramebufferToTexture(copy)
   }
   renderer.render(scene,camera)
 }
}
