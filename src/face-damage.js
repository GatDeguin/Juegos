import {regions,sampleDamage} from './vision/facial-damage.mjs'

// Bind-space masks. The cut, dried track and advancing wet edge stay on
// the same patch of skin during a blink, a compression or a camera change.
const shaderHead=`
uniform vec4 trauma[9],bleed[9];
uniform float marked;
float welt(float a,float r){float b=a/r;return exp(-b*b);}
float cells(vec2 p){
  vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  h+=dot(h,h.yzx+33.33);
  return fract((h.x+h.y)*h.z);
}
float marbling(vec2 p){
  vec2 i=floor(p),a=fract(p);
  a=a*a*(3.-2.*a);
  return mix(mix(cells(i),cells(i+vec2(1,0)),a.x),
             mix(cells(i+vec2(0,1)),cells(i+1.),a.x),a.y);
}
`
const paint=`
  vec3 atlas=vBody/.159;
  vec2 site=atlas.xy;
  float woundHeight=0.,wetFleck=0.;
  vec2 pixelWidth=fwidth(site);
  float aa=clamp(.48*max(pixelWidth.x,pixelWidth.y),.002,.024);
  if(marked>.5&&atlas.z>.46&&site.y>6.86&&site.y<8.68){
    float frontMask=smoothstep(.46,1.13,atlas.z);
    float broad=marbling(site*12.7+atlas.z*3.)-.5;
    float speckle=marbling(site*58.3)-.5;
    float bloomMask=0.,redness=0.,seam=0.,rimCut=0.,stain=0.,liquid=0.;
    for(int i=0;i<9;i++){
      vec4 siteData=trauma[i],blood=bleed[i];
      if(siteData.z+siteData.w+blood.x<=0.)continue;
      vec2 r=site-siteData.xy;
      bool bridge=i==4,lip=i==5||i==6;
      vec2 spread=i<2?vec2(.249,.152):i<4?vec2(.288,.199):
        bridge?vec2(.14,.225):lip?vec2(.172,.111):vec2(.237,.20);
      vec2 uv=r/spread;
      uv.y-=blood.w*uv.x*.21;
      float bruiseArea=exp(-dot(uv,uv)*(.97+.61*broad+.31*speckle));
      // Pooled colour settles below the orbital rim.
      if(i<4){
        vec2 bag=(site-vec2(.355*blood.w,8.079))/vec2(.251,.106);
        bag.y-=.43*bag.x*bag.x;
        bruiseArea=max(bruiseArea,(i<2?.72:.87)*exp(-dot(bag,bag)));
      }
      bloomMask+=siteData.z*bruiseArea;
      redness+=siteData.w*bruiseArea;
      if(blood.x<=0.)continue;
      float signX=blood.w;
      vec2 source=siteData.xy;
      if(bridge)source=vec2(.066*signX,7.735);
      if(i<2)source.y-=.027;
      vec2 q=site-source;
      float angle=signX*(i<2?.27:i<4?-.42:lip?.68:-.24);
      vec2 tangent=normalize(vec2(1.,angle));
      float along=dot(q,tangent);
      float width=(bridge?.036:lip?.057:.11)*(.48+.72*blood.x);
      float across=dot(q,vec2(-tangent.y,tangent.x))+.014*broad+.006*speckle+.009*sin(41.*along+float(i));
      float span=max(0.,1.-pow(min(abs(along)/width,1.),2.));
      float incision=span*welt(across,.004+.011*blood.x*span+aa);
      float raised=span*welt(abs(across)-.025,.012+aa);
      float wetLine=span*welt(across,.009+.015*blood.x*span+aa);
      wetFleck=max(wetFleck,blood.z*span*welt(across+.013,.002+aa)*smoothstep(-.08,.34,speckle+broad));
      seam=max(seam,incision);
      rimCut=max(rimCut,raised);
      stain=max(stain,wetLine*(.74+.38*blood.x));
      liquid=max(liquid,wetLine*blood.z);
      float down=-q.y;
      float len=(i<2?.76:i<4?.67:bridge?.59:lip?.335:.249)*blood.y;
      if(down<-.025||down>len+.052||len<.005)continue;
      float steer=bridge?.042:i<2?.17:i<4?-.09:-.047;
      float path=q.x-signX*(steer*down+.008*sin(11.*down+float(i))+.005*sin(29.*down+float(i))*smoothstep(0.,.12,down))+.008*broad+.004*speckle;
      // One end of the split weeps more than the other. Vary the
      // starting point and secondary streak with the actual contact site.
      float shore=clamp((source.y-floor(source.y))*.86+.14,.2,.8);
      path-=signX*width*(shore-.23)*(bridge?.16:1.);
      float bead=welt(path,.009+.012*blood.x+aa)*welt(down-len,.027+aa);
      float edge=smoothstep(-.022,.015,down)*(1.-smoothstep(len-.014,len+.014,down));
      float gauge=.004+.007*blood.x+.005*broad+.004*speckle;
      float track=welt(path,gauge+aa)*edge;
      float smear=welt(path+.011*signX,.029+aa)*edge;
      float fork=welt(path+.037*signX*smoothstep(.02,.113,down),.004+aa)
                 *edge*(1.-smoothstep(.16,.48,down))*(.6+.63*speckle);
      float run=max(bead,max(track,fork));
      float flecks=smoothstep(.29,.49,speckle+.19*broad)*welt(path,.078)*edge;
      run=max(run,flecks*.64);
      // A narrow highlight breaks up over pores and accumulates at the tip.
      float glint=welt(path+.006,.002+aa)*edge*smoothstep(.015,.35,speckle+.37*broad);
      wetFleck=max(wetFleck,blood.z*(.57*glint+bead*welt(path+.006,.004+aa)));
      stain=max(stain,run*(.71+.28*broad)+smear*(.225+.13*speckle));
      liquid=max(liquid,run*min(1.,blood.z*1.18));
    }
    float pooling=clamp(bloomMask*(1.03+.45*broad+.24*speckle)*frontMask,0.,1.);
    float irritated=clamp((redness+.48*bloomMask)*frontMask,0.,1.);
    vec3 tone=mix(vec3(1.),vec3(1.02,.43,.39),irritated);
    vec3 bruise=mix(vec3(.73,.37,.36),vec3(.317,.174,.288),smoothstep(.23,.92,pooling));
    diffuseColor.rgb*=mix(tone,bruise,pooling);
    float wound=clamp(max(1.24*seam,stain*1.39)*frontMask,0.,1.);
    vec3 clot=mix(vec3(.034,.004,.002),vec3(.164,.0024,.0013),liquid);
    diffuseColor.rgb=mix(diffuseColor.rgb,clot*(1.+.21*broad-.55*seam),wound);
    wetFleck*=frontMask;
    diffuseColor.rgb*=1.-frontMask*rimCut*vec3(.04,.18,.17);
    roughnessFactor=mix(roughnessFactor,.19,frontMask*clamp(liquid+.14*pooling,0.,.98));
    woundHeight=frontMask*(.00093*rimCut-.00173*seam+.00122*liquid);
  }
`
const gradient=`
  vec3 wa=dFdx(-vViewPosition),wb=dFdy(-vViewPosition);
  vec3 wu=cross(wb,normal),wv=cross(normal,wa);
  float wd=dot(wa,wu);
  vec3 slopeW=(wu*dFdx(woundHeight)+wv*dFdy(woundHeight))*sign(wd)/max(abs(wd),1.e-8);
  normal=normalize(normal-slopeW*inversesqrt(1.+3.*dot(slopeW,slopeW)));
`

export function damageSkin(material){
  const masks=new Float32Array(36),fluids=new Float32Array(36)
  const swelling=new Float32Array(9),marked={value:0}
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey()
  material.customProgramCacheKey=()=>key+'|marks'
  material.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer)
    shader.uniforms.trauma={value:masks}
    shader.uniforms.bleed={value:fluids}
    shader.uniforms.marked=marked
    shader.fragmentShader=shaderHead+shader.fragmentShader
      .replace('#include <metalnessmap_fragment>',paint+'\n#include <metalnessmap_fragment>')
      .replace('#include <emissivemap_fragment>',gradient+'\n#include <emissivemap_fragment>')
      .replace('#include <opaque_fragment>','outgoingLight+=vec3(.226,.132,.098)*wetFleck;\n#include <opaque_fragment>')
  }
  return (history,time)=>{
    marked.value=sampleDamage(history,time,masks,fluids,swelling)
    return marked.value?swelling:null
  }
}

// Precompute sparse influence weights in anatomical space. The mobile lid
// narrows separately so that the eye does not protrude from a swollen orbit.
export function swellingField(points){
  const fields=regions.map(([cx,cy,w,h],id)=>{
    const field=[]
    const peak=id<2?.008:id<4?.013:id===4?.006:id<7?.0085:.011
    for(const v of points){
      const x=v.x/.159,y=v.y/.159+8.03
      let q=((x-cx)/w)**2+((y-cy)/h)**2
      if(id<4)q=Math.min(q,.29+((x-.347*Math.sign(cx))/.22)**2+((y-8.064)/.103)**2)
      if(q>6.5)continue
      const d=peak*Math.exp(-q)*v.soft
      field.push(v.i*3,.92*x*d,id<4?.12*d:-.097*d,d)
    }
    return new Float32Array(field)
  })
  return (pos,swelling)=>{
    for(let i=0;i<fields.length;i++){
      const strength=swelling[i]
      if(strength<.001)continue
      const a=fields[i]
      for(let k=0;k<a.length;k+=4){
        const j=a[k]
        pos[j]+=a[k+1]*strength;pos[j+1]+=a[k+2]*strength;pos[j+2]+=a[k+3]*strength
      }
    }
  }
}
