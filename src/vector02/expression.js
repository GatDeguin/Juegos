import * as T from 'three'

// En la malla de grada, el origen es el centro entre los ojos. Pintar
// sobre la piel evita que párpados, cejas o labios floten al girar el perfil.
export function complexion(){
 const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.61})
 const pose=skin.userData.pose=new T.Vector4(0,1,0,0)
 skin.onBeforeCompile=s=>{
   s.uniforms.expression={value:pose}
   const v='varying vec3 cranium;varying float habit;\n'
   s.vertexShader=v+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     cranium=position*1000.;
     habit=0.;
     #ifdef USE_INSTANCING
       habit=fract(float(gl_InstanceID)*.61803);
     #endif`)
   s.fragmentShader=v+'uniform vec4 expression;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 mm=vec2(abs(cranium.x),cranium.y);
     float side=sign(cranium.x);
     float aa=clamp(length(fwidth(mm))*.42,.52,5.5);
     float front=smoothstep(-8.,5.,cranium.z);
     vec3 flesh=diffuseColor.rgb;
     vec2 lids=mm-vec2(32.+habit*2.,.5);
     float focus=expression.x*side;
     float openEye=expression.y;
     #ifdef USE_INSTANCING
       openEye=1.-.91*(1.-smoothstep(0.,.027,abs(fract(expression.w*.254+habit)-.52)));
       focus=habit*3.-1.5;
     #endif
     float brow=14.8+3.6*cos(lids.x*.105)-.064*lids.x-.25*expression.z*min(lids.x,6.);
     float eyebrow=length(vec2(lids.x*.131,lids.y-brow));
     float edge=abs(lids.x)/16.;
     float span=sqrt(max(0.,1.-edge*edge));
     float cut=lids.y-.082*lids.x;
     float upper=4.85*span*openEye-1.92*(1.-openEye);
     float lower=-3.75*span*openEye-1.92*(1.-openEye);
     float aperture=max(max(cut-upper,lower-cut),abs(lids.x)-15.8);
     float white=front*openEye*(1.-smoothstep(-aa,aa,aperture));
     float line=front*(1.-smoothstep(.61,1.03+aa,abs(cut-upper)))*(1.-smoothstep(13.,18.,abs(lids.x)));
     float iris=length(vec2(lids.x-focus,cut-1.3));
     float shine=length(vec2(lids.x-focus+1.51*side,cut-2.6));
     float socket=exp(-.0016*dot(lids,lids));
     diffuseColor.rgb*=1.-.32*front*socket;
     diffuseColor.rgb=mix(diffuseColor.rgb,flesh*.18,front*(1.-smoothstep(1.46,2.66+aa,eyebrow)));
     vec3 eye=mix(vec3(.034,.017,.011),vec3(.351,.297,.253),smoothstep(5.34-aa,5.34+aa,iris));
     eye*=(.28+.72*smoothstep(1.7,3.6,iris))*(.57+.43*smoothstep(.3,3.1,upper-cut));
     diffuseColor.rgb=mix(diffuseColor.rgb,eye,white);
     diffuseColor.rgb*=1.-.72*line;
     float lip=mm.y+72.+3.*expression.z-.093*mm.x;
     float mask=front*(1.-smoothstep(14.,23.,mm.x));
     float gap=1.-smoothstep(-aa,aa,abs(lip)-1.15-2.93*expression.z);
     diffuseColor.rgb=mix(diffuseColor.rgb,flesh*vec3(.86,.49,.56),mask*(1.-smoothstep(2.,7.+aa,abs(lip))));
     diffuseColor.rgb*=1.-.84*mask*gap;
   `).replace('#include <opaque_fragment>',`
     // Transmisión en contraluz, oclusión sobre los ojos y reflejo húmedo.
     float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
     vec3 scatter=vec3(0.);
     #if NUM_DIR_LIGHTS > 0
       for(int i=0;i<NUM_DIR_LIGHTS;i++){
         vec3 ld=directionalLights[i].direction;
         float through=max(0.,dot(-ld,normal)*.55+.45)*rim;
         scatter+=directionalLights[i].color*through;
       }
     #endif
     outgoingLight+=diffuseColor.rgb*vec3(.27,.096,.061)*(scatter+rim*.34);
     outgoingLight+=sqrt(max(vec3(0.),diffuseColor.rgb))*vec3(.067,.052,.045)*(.67+.33*normal.z);
     outgoingLight+=vec3(.68,.74,.78)*white*(1.-smoothstep(.15,.89+aa,shine))*.58/max(1.,aa);
     #include <opaque_fragment>`)
 }
 return skin
}

export function expression(mat,id,t,looking,guard,cry){
 const pulse=Math.abs(((.267*t+.1793*id+.22)%1)-.53)
 const blink=1-T.MathUtils.smoothstep(pulse,.005,.029)
 mat.userData.pose.set(T.MathUtils.clamp(looking*3.2,-3.3,3.3),Math.max(.03,1-.42*guard-blink),cry,t)
}
