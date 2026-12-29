// Serigrafía de los dos brazos en un solo atlas. La tinta, el carbono y el
// barniz responden a las mismas luces que el resto de la pista.
export function framePrint(cnv,tex){
  return tex(cnv(1024,256,(p,w,h)=>{
    p.fillStyle='#121923';p.fillRect(0,0,w,h)
    p.textAlign='center';p.textBaseline='middle'
    for(let i=0;i<2;i++){
      p.save();p.translate(w/2,64+i*128)
      p.fillStyle='#eee8d7'
      if(!i){
        p.font='italic 900 82px Arial, sans-serif'
        p.scale(1.28,1);p.fillText('VÉRTICE',0,2)
      }else{
        p.font='bold 53px Arial, sans-serif'
        p.fillText('98   /   305   ·   16 × 19',-42,2)
        p.fillStyle='#ebff68'
        for(let k=0;k<3;k++){
          const x=268+25*k
          p.beginPath();p.moveTo(x-16,20);p.lineTo(x+4,-20);p.lineTo(x+19,-20);p.lineTo(x-1,20);p.fill()
        }
      }
      p.restore()
    }
  }))
}

export function coatFrame(m,print){
  const base=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>key+'.vertice'
  m.onBeforeCompile=sh=>{
    base(sh)
    sh.uniforms.frameInk={value:print}
    sh.vertexShader='varying vec4 beam;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      beam=vec4(position.x,position.y,normal.x,normal.z);
      if(uv.x>1.5)beam.y-=2.;
    `)
    sh.fragmentShader='varying vec4 beam;uniform sampler2D frameInk;\n'+sh.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float arm=step(1.,-beam.y);
        float t=(-beam.y-2.*arm-.14)/.17;
        float v=beam.z*(beam.w>0.?1.:-1.);
        vec2 uvInk=vec2(t,clamp(v,-1.,1.)*.245+(beam.x>0.?.75:.25));
        vec3 ink=texture2D(frameInk,uvInk).rgb;
        float line=t-v*.042;
        float arms=arm*smoothstep(.13,.15,line);
        float cap=smoothstep(.103,.118,beam.y);
        float rail=1.-smoothstep(.001,.003,abs(abs(beam.x)-.11));
        vec2 fiber=vec2(t*57.,v*4.);
        float weave=sin(fiber.x*4.+fiber.y*2.)*sin(fiber.x*2.-fiber.y*3.);
        float clearDetail=1.-smoothstep(.22,1.,fwidth(fiber.x));
        vec3 graphite=vec3(.014,.021,.036)*(1.+.39*clearDetail*weave);
        float accent=1.-smoothstep(.005,.011,abs(line-.796));
        accent+=1.-smoothstep(.009,.015,abs(line-.218));
        vec3 label=mix(graphite,ink,smoothstep(.3,.59,abs(beam.w)));
        label=mix(label,vec3(.79,.94,.19),min(1.,accent));
        label=mix(label,diffuseColor.rgb,1.-smoothstep(.011,.016,abs(line-.874)));
        vec3 resin=diffuseColor.rgb;
        diffuseColor.rgb=mix(resin,graphite,cap);
        diffuseColor.rgb=mix(diffuseColor.rgb,label,arms);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.88,.79),
          .9*rail*step(.08,beam.y)*step(beam.y,.105));
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor+=.08*arms+.09*cap+.032*clearDetail*weave;
      `)
  }
}
