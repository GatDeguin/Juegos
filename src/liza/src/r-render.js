/* ---------- Render: HDR, oclusión, reflejos, rayos de luz, resplandor, color ---------- */
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.info.autoReset = false;
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x9aa0a0, .012);
const camera = new THREE.PerspectiveCamera(70, 1, .05, 220); camera.rotation.order = 'YXZ'; camera.layers.enable(1);
/* capas: 0 todo · 1 sólo cámara (brazos en primera persona, lluvia) · 2 no aparece en los charcos */
const PERFILES = {
  eco:   { nombre: 'Eco',   px: .85, max: 1.0, msaa: 0, sombra: 1024, ao: 0, charco: 0,   gente: 60,  rayos: 0, fps: 30 },
  medio: { nombre: 'Medio', px: 1,   max: 1.0, msaa: 2, sombra: 1536, ao: 6, charco: 0,   gente: 90,  rayos: 10, fps: 60 },
  alto:  { nombre: 'Alto',  px: 1,   max: 1.35, msaa: 4, sombra: 2048, ao: 9, charco: .4,  gente: 130, rayos: 16, fps: 60 },
  ultra: { nombre: 'Ultra', px: 1,   max: 2,   msaa: 4, sombra: 4096, ao: 14, charco: .6, gente: 170, rayos: 24, fps: 60 },
};
const quad = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const m = new THREE.Mesh(g); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); return { m, s, c: new THREE.Camera() }; })();
const VS = 'varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (fs, un) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 u;\n' + fs, uniforms: Object.fromEntries(Object.entries(un).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false });
const RT = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
// Se ajustan contra una integración subpíxel en tools/liza-optica.mjs.
const opticaLiza = {"detalle":-0.16,"suavizado":0.37,"radio":0.81}
const Post = {
  q: PERFILES.alto, scale: 1, foco: 0, fdist: 2, grano: 1, golpe: 0, exp: 1, look: { tinte: [1, 1, 1], sombra: [0, 0, 0], sat: 1, con: 1.06 }, sunDir: V(0, 1, 0), sunK: 0, bn: 5,
  init() {
    this.mAO = pass(`uniform sampler2D tD;uniform vec2 px;uniform mat4 pI;uniform vec3 sunView;uniform float n;uniform float asp;
      float H(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      vec3 P(vec2 q){float d=texture2D(tD,q).x;vec4 v=pI*vec4(q*2.-1.,d*2.-1.,1.);return v.xyz/v.w;}
      void main(){vec3 p=P(u);if(-p.z>40.){gl_FragColor=vec4(1.);return;}
      vec3 a=P(u+vec2(px.x,0.))-p,b=p-P(u-vec2(px.x,0.)),c=P(u+vec2(0.,px.y))-p,d=p-P(u-vec2(0.,px.y));vec3 dx=abs(a.z)<abs(b.z)?a:b,dy=abs(c.z)<abs(d.z)?c:d;vec3 N=normalize(cross(dx,dy));
      float R=.31,o=0.,r0=H(gl_FragCoord.xy)*6.2832,s=R/max(.25,-p.z)*.5/pI[1][1];s=min(s,.16);
      for(float i=0.;i<16.;i++){if(i>=n)break;float k=(i+.5)/n,an=r0+i*2.39996;vec2 q=u+vec2(cos(an)/asp,sin(an))*s*k*k*1.+vec2(cos(an),sin(an))*px*1.2;vec3 v=P(q)-p;float l=dot(v,v);o+=max(0.,dot(v,N)-.012+.0025*p.z)/(l+.006)*(1.-smoothstep(.002,R*R,l));}
      // Marcha corta hacia la luz. Descartar siluetas remotas y la propia superficie.
      float block=0.;
      if(n>=9. && p.z> -9. && dot(N,sunView)>.02){
        vec2 invFov=.5/vec2(pI[0][0],pI[1][1]);
        vec3 start=p+N*(.002-.00055*p.z);
        for(int j=0;j<6;j++){
          float k=(float(j)+.65+fract(r0)*.6)/6.;
          vec3 v=start+sunView*(.16*k*k+.006);
          vec2 uv=.5+v.xy/(-v.z)*invFov;
          vec3 occ=P(uv);
          float dz=occ.z-v.z;
          float crossEdge=step(.002,dz)*(1.-smoothstep(.025,.083,dz));
          block=max(block,crossEdge*(1.-.42*k)*step(max(abs(uv.x-.5),abs(uv.y-.5)),.496));
        }
      }
      float ao=pow(clamp(1.-o*.39/n,.18,1.),1.27);
      gl_FragColor=vec4(ao*(1.-.41*block),-p.z/60.,0.,1.);}`, { tD: null, px: new THREE.Vector2(), pI: new THREE.Matrix4(), sunView:V(), n: 9, asp: 1 });
    this.mBlur = pass(`uniform sampler2D t;uniform vec2 px;void main(){vec2 c=texture2D(t,u).xy;float s=0.,w=0.;for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){vec2 q=texture2D(t,u+vec2(float(i),float(j))*px).xy;float k=exp(-abs(q.y-c.y)*495./(c.y*8.+1.)-.27*float(i*i+j*j));s+=q.x*k;w+=k;}gl_FragColor=vec4(s/w,c.y,0.,1.);}`, { t: null, px: new THREE.Vector2() });
    this.mDown = pass(`uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 c=min(texture2D(t,u).rgb,vec3(60.))*.5;c+=(texture2D(t,u+px*vec2(1,1)).rgb+texture2D(t,u+px*vec2(-1,1)).rgb+texture2D(t,u+px*vec2(1,-1)).rgb+texture2D(t,u-px).rgb)*.125;if(th>0.){c=min(c,vec3(18.));float l=max(c.r,max(c.g,c.b));float ancho=.43*th;float r=clamp(l-th+ancho,0.,2.*ancho);c*=max(l-th,r*r/(4.*ancho))/max(l,1e-4);}gl_FragColor=vec4(c,1.);}`, { t: null, px: new THREE.Vector2(), th: 0 });
    this.mUp = pass(`uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0.);c+=texture2D(t,u).rgb*4.;c+=(texture2D(t,u+vec2(px.x,0.)).rgb+texture2D(t,u-vec2(px.x,0.)).rgb+texture2D(t,u+vec2(0.,px.y)).rgb+texture2D(t,u-vec2(0.,px.y)).rgb)*2.;c+=texture2D(t,u+px).rgb+texture2D(t,u-px).rgb+texture2D(t,u+px*vec2(1,-1)).rgb+texture2D(t,u+px*vec2(-1,1)).rgb;gl_FragColor=vec4(texture2D(b,u).rgb+c/16.*k,1.);}`, { t: null, b: null, px: new THREE.Vector2(), k: .8 });
    this.mRay = pass(`uniform sampler2D tC,tD;uniform vec2 s;uniform float n,asp;float H(vec2 p){return fract(52.98*fract(dot(p,vec2(.0671,.00584))));}void main(){vec2 d=(s-u)/n*.82,q=u+d*H(gl_FragCoord.xy);float w=1.,o=0.;for(float i=0.;i<24.;i++){if(i>=n)break;float z=texture2D(tD,q).x;vec2 e=(q-s)*vec2(asp,1.);o+=step(.9994,z)*w*exp(-dot(e,e)*7.);w*=.94;q+=d;}gl_FragColor=vec4(vec3(o/n),1.);}`, { tC: null, tD: null, s: new THREE.Vector2(), n: 16, asp: 1 });
    this.mLum = pass(`uniform sampler2D t,p;uniform float k;void main(){float l=0.;for(int i=0;i<5;i++)for(int j=0;j<5;j++){vec2 q=vec2(float(i),float(j))/4.*.7+.15;l+=log(max(dot(texture2D(t,q).rgb,vec3(.2126,.7152,.0722)),.004));}l=exp(l/25.);float a=texture2D(p,vec2(.5)).x;gl_FragColor=vec4(k>=1.||!(a>0.)?l:mix(a,l,k));}`, { t: null, p: null, k: 1 });
    // Campo enfocado desde la empuñadura hasta la espalda del rival.
    // El disco sólo recibe luz de muestras que también están fuera de foco.
    this.fondo = pass(`uniform sampler2D tC,tD;uniform vec2 px;uniform float foco;uniform mat4 pI;
      float disco(vec2 uv){
        vec4 v=pI*vec4(uv*2.-1.,texture2D(tD,uv).x*2.-1.,1.);
        float z=-v.z/v.w;
        // El círculo de confusión depende de la diferencia de dioptrías.
        // Conservar la hoja entera al acercarse el rival.
        float fin=max(1.72,foco+.59);
        return clamp(1.45*(1.-fin/max(z,fin)),0.,1.);
      }
      void main(){
        vec3 rgb=texture2D(tC,u).rgb;float coc=disco(u);
        if(coc>.025){
          float sum=1.;
          vec2 dir=vec2(1.,0.);
          for(int i=0;i<16;i++){
            dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
            float r=sqrt((float(i)+.5)/16.);
            vec2 q=u+px*dir*r*coc;
            float w=smoothstep(r*coc*.55,r*coc,disco(q));
            // Dar algo más de peso al borde del disco en puntos de luz.
            vec3 muestra=texture2D(tC,q).rgb;
            float borde=smoothstep(.8,4.,max(muestra.r,max(muestra.g,muestra.b)));
            w*=1.+.29*borde*r*r;
            rgb+=muestra*w;sum+=w;
          }
          rgb/=sum;
        }
        gl_FragColor=vec4(rgb,1.);
      }`,{tC:null,tD:null,px:new THREE.Vector2(),foco:2,pI:new THREE.Matrix4()});
    this.mDof = pass(`uniform sampler2D tC,tD;uniform mat4 pI;uniform vec2 px;uniform float f,k;float Z(vec2 q){float d=texture2D(tD,q).x;vec4 v=pI*vec4(q*2.-1.,d*2.-1.,1.);return -v.z/v.w;}float C(float z){return clamp(abs(z-f)/z*k,0.,1.);}void main(){float z=Z(u),c=C(z);vec3 s=texture2D(tC,u).rgb;float w=1.;float j0=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));for(float i=0.;i<44.;i++){float r=sqrt((i+j0)/44.),a=(i+j0)*2.39996+j0*6.283;vec2 q=u+vec2(cos(a),sin(a))*r*px*9.;float zq=Z(q),cq=C(zq);float m=smoothstep(r-.12,r+.05,zq>z?min(c,cq):cq);s+=min(texture2D(tC,q).rgb,vec3(9.))*m;w+=m;}gl_FragColor=vec4(s/w,1.);}`, { tC: null, tD: null, pI: new THREE.Matrix4(), px: new THREE.Vector2(), f: 2, k: 1 });
    this.mOut = pass(`uniform sampler2D tC,tA,tB,tR,tL,tDepth;
      uniform vec3 sunView,air,worldUp;
      uniform vec3 atm;uniform float focoLejano;
      uniform vec2 tangent;
      float linearZ(vec2 uv){return 11./(220.-219.95*texture2D(tDepth,uv).x);}uniform float hasA,hasR,t,gr,ex,hit,sat,con,bl,sk,aa,radio;uniform vec3 rc,ti,so;uniform vec2 rs,dir;
      float H(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      uniform sampler2D tVol;
      uniform float volumetrica;
      #include <tonemapping_pars_fragment>
      void main(){vec2 c=u-.5;float r2=dot(c,c);vec2 q=u;vec3 col;float ab=.00013+hit*.006;
        col=vec3(texture2D(tC,q+c*r2*ab*4.).r,texture2D(tC,q).g,texture2D(tC,q-c*r2*ab*4.).b);
        if(hit>.02){for(float i=1.;i<6.;i++)col+=texture2D(tC,q-c*hit*.045*i+dir*hit*.012*i).rgb;col/=6.;}
        if(sk!=0.||aa>0.){
          vec2 o=radio/rs;vec3 n=texture2D(tC,q+vec2(o.x,0.)).rgb+texture2D(tC,q-vec2(o.x,0.)).rgb+texture2D(tC,q+vec2(0.,o.y)).rgb+texture2D(tC,q-vec2(0.,o.y)).rgb;vec3 centro=col, media=n*.25;
          vec3 df=centro-media;
          // El contraste relativo separa el relieve de los brillos aislados.
          vec3 luma=vec3(.2126,.7152,.0722);
          float contraste=abs(dot(luma,df))/(.026+dot(luma,centro+media));
          float aislado=smoothstep(.038,.46,contraste);
          vec3 realce=clamp(df,-centro*.35,centro*.35);
          col=centro+realce*sk*(1.-aislado)-df*aa*aislado;
        }
        float z=linearZ(q);
        if(hasA>0.){
          vec2 ao=texture2D(tA,q).xy;
          float share=1.-smoothstep(.013,.050,abs(ao.y*60.-z)/max(.7,z));
          // Las sombras de contacto no deben perfilar la tribuna ya desenfocada.
          float fuera=smoothstep(focoLejano+.52,focoLejano+4.8,z);
          float a=mix(1.,ao.x,share*(1.-.86*fuera));
          vec3 multi=(1.-a)*clamp(col*.26,vec3(0.),vec3(.76));
          col*=a+multi;
        }
        // Bruma en altura. Las distancias de espada quedan limpias.
        vec3 rayV=vec3((q*2.-1.)*tangent,-1.);
        float altura=atm.x+z*dot(rayV,worldUp);
        float angular=clamp(dot(normalize(rayV),sunView),0.,1.);
        float capa=exp(-max(0.,altura)*.41);
        float recorre=min(max(0.,z-2.3),22.);
        float vaho=(1.-exp(-recorre*atm.y))*(.3+.7*capa);
        vec3 polvo=air*(.70+.34*angular)+rc*atm.z*(.13*pow(angular,6.)+.76*pow(angular,28.));
        col=mix(col,polvo,vaho*mix(.72,.19,volumetrica));
        if(volumetrica>.5){
          vec4 v=texture2D(tVol,q);
          col=mix(col,col*v.a+v.rgb,smoothstep(1.65,4.4,z));
        }
        col+=rc*atm.z*(.027*pow(angular,13.)+.082*pow(angular,50.))*smoothstep(2.,16.,z);
        vec3 halo=texture2D(tB,q).rgb;
        col+=halo*bl/(1.+.127*max(halo.r,max(halo.g,halo.b)));
        if(hasR>0.)col+=rc*texture2D(tR,q).x*hasR;
        float L=texture2D(tL,vec2(.5)).x;float e=ex*clamp(.30/max(L,.02),.6,2.2);col*=mix(ex,e,.7);
        col*=1.-smoothstep(.10,.62,r2)*.55;
        // Comprimir los reflejos del acero y recuperar el cuero en sombra
        // en luz lineal, antes de la transformación ACES.
        vec3 escena=max(col,vec3(0.));
        escena+=.018*(1.-exp(-escena*65.));
        // Curva de hombro en luminancia para no volver blancos los destellos ámbar.
        float pico=max(escena.r,max(escena.g,escena.b));
        escena*=(1.+.032*pico)/(1.+.285*pico);
        col=ACESFilmicToneMapping(escena*.81);
        col=pow(col,vec3(1./2.2));
        float nivel=dot(col,vec3(.2126,.7152,.0722));
        float penumbra=(1.-smoothstep(.18,.56,nivel))*smoothstep(.01,.18,nivel);
        float sombraFria=penumbra*(1.-smoothstep(.018,.21,col.r-col.b));
        col*=1.+vec3(-.094,.019,.126)*sombraFria;
        col+=vec3(.021,.014,.012)*penumbra*(1.-smoothstep(2.8,5.,z));
        col+=vec3(.012,.002,-.014)*smoothstep(.52,.91,nivel)*atm.z;
        col=mix(col,vec3(nivel),.022+.11*smoothstep(5.,23.,z));
        float l=dot(col,vec3(.2126,.7152,.0722));col=mix(vec3(l),col,sat);col=(col-.5)*con+.5;col=mix(col+so*(1.-smoothstep(0.,.5,l)),col*ti,smoothstep(.1,.9,l));
        float g=H(u*rs+fract(t*7.13)*61.)+H(u*rs*1.0+fract(t*3.7)*17.+3.)-1.;col+=g*gr*.022*(1.1-l*.7);gl_FragColor=vec4(clamp(col,0.,1.),1.);}`,
      { tC: null, tA: null, tB: null, tR: null, tL: null,tDepth:null,tVol:null,volumetrica:0,focoLejano:220,sunView:V(),worldUp:V(),air:V(),atm:V(),tangent:new THREE.Vector2(), hasA: 0, hasR: 0, t: 0, gr: 1, ex: 1, hit: 0, sat: 1, con: 1.05, bl: .06, sk: .5, aa: 0, radio:.75, rc: V(1, .8, .5), ti: V(1, 1, 1), so: V(), rs: new THREE.Vector2(), dir: new THREE.Vector2() });
    this.lum = [RT(1, 1), RT(1, 1)]; this.li = 0; this.white = null;
  },
  size() {
    const previo=this.key
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
    const ratio=Math.min(window.devicePixelRatio||1,this.q.max)*this.q.px*this.scale
    const ancho=Math.max(320,Math.round(innerWidth*ratio)),alto=Math.max(200,Math.round(innerHeight*ratio))
    if(previo===this.q.nombre+ancho+'x'+alto)return
    const q=this.q,w=ancho,h=alto
    if(renderer.getPixelRatio()!==1)renderer.setPixelRatio(1)
    if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false)
    this.w=w;this.h=h;this.key=q.nombre+w+'x'+h
    for (const k of ['main', 'aoA', 'aoB', 'ray', 'dof', 'volumen']) if (this[k]) { if (this[k].depthTexture) this[k].depthTexture.dispose(); this[k].dispose(); this[k] = null; } (this.mips || []).forEach(m => { m.d.dispose(); m.u.dispose(); });
    const dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.main = RT(w, h, { depthBuffer: true, samples: q.msaa, depthTexture: dt });
    if (q.ao) { this.aoA = RT(w / 2, h / 2, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.aoB = RT(w / 2, h / 2); } if (q.rayos) this.ray = RT(w / 4, h / 4);
    if(q.ao>=9){
      const paso=q===PERFILES.ultra?3:4
      this.volumen=RT(w/paso,h/paso)
    }
    this.mips = []; let a = w, b = h; for (let i = 0; i < this.bn; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push({ d: RT(a, b), u: RT(a, b) }); }
    this.warm=1
  },
  run(m, t) { quad.m.material = m; renderer.setRenderTarget(t); renderer.render(quad.s, quad.c); },
  prepararEfectos(){
    // La última subida de bloom no se usa en la mezcla. Dibujar allí
    // fuerza la primera vinculación sin alterar las huellas ni la exposición.
    const r=renderer,aux=this.mips[this.mips.length-1].u
    const sombra=r.shadowMap.autoUpdate,destino=r.getRenderTarget()
    const efectos=[FX.im,FX.sl,FX.pm,FX.es,FX.astillas.lotes[0],Mundo.rayo,
      Mundo.gotas,Sangre.im,Sangre.chorros,Sangre.coagulos]
    const ocultos=efectos.filter(o=>!o.visible)
    const recorte=Mundo.rayo.frustumCulled
    try{
      r.shadowMap.autoUpdate=false
      for(const o of ocultos)o.visible=true
      Mundo.rayo.frustumCulled=false
      r.setRenderTarget(aux)
      r.render(Mundo.hS,quad.c)
      r.render(scene,camera)
      if(this.q.rayos)this.run(this.mRay,aux)
      if(this.q.ao>=9)this.run(this.fondo,aux)
      this.run(this.mDof,aux)
      this.efectosListos=this.q
    }finally{
      for(const o of ocultos)o.visible=false
      Mundo.rayo.frustumCulled=recorte
      r.shadowMap.autoUpdate=sombra
      r.setRenderTarget(destino)
    }
  },
  render(dt) {
    const q = this.q, r = renderer, D = this.main.depthTexture; r.info.reset();
    // En la entrada a la arena también preparar los materiales que aún están
    // fuera del encuadre. El reflejo comparte los materiales de la cámara.
    // Así un cambio de guardia no obliga a compilarla durante el primer golpe.
    let fuera
    if(Mundo.prepararPBR){
      fuera=[]
      scene.traverseVisible(o=>{
        if(o.frustumCulled && o.material?.isMeshStandardMaterial){
          fuera.push(o)
          o.frustumCulled=false
        }
      })
      Mundo.prepararPBR=false
    }
    try{
      RayosLiza.un.rtN.value=0
      Mundo.preRender(dt)
      if(this.efectosListos!==q)this.prepararEfectos()
      RayosLiza.actualizar()
      r.setRenderTarget(this.main)
      r.render(scene,camera)
    }finally{
      if(fuera)for(const o of fuera)o.frustumCulled=true
    }
    const src0 = this.main.texture; const pI = camera.projectionMatrixInverse; let src = src0;
    if (q.ao) { const m = this.mAO.uniforms; m.sunView.value.copy(Mundo.sd).transformDirection(camera.matrixWorldInverse); m.tD.value = D; m.pI.value.copy(pI); m.px.value.set(2 / this.w, 2 / this.h); m.n.value = q.ao; m.asp.value = camera.aspect; this.run(this.mAO, this.aoA); const b = this.mBlur.uniforms; b.t.value = this.aoA.texture; b.px.value.set(2 / this.w, 2 / this.h); this.run(this.mBlur, this.aoB); }
    if (this.foco <= .01 && q.ao>=9 && Game.st==='fight' && Game.en) {
      if(!this.dof) this.dof=RT(this.w,this.h)
      const m=this.fondo.uniforms
      m.tC.value=src; m.tD.value=D; m.pI.value.copy(pI)
      // La profundidad se mide sobre el eje óptico, como en el búfer de Z.
      m.foco.value=Math.max(.35,-_a.copy(Game.en.p[1]).applyMatrix4(camera.matrixWorldInverse).z)
      const radio=clamp(2.64*camera.projectionMatrix.elements[5]/1.43*Math.sqrt(2.1/Math.max(1.1,m.foco.value)),1.48,4.2)
      m.px.value.set(radio*this.h/this.w/720,radio/720)
      this.run(this.fondo,this.dof); src=this.dof.texture
    }
    if (this.foco > .01) { if (!this.dof) this.dof = RT(this.w, this.h); const m = this.mDof.uniforms; m.tC.value = src; m.tD.value = D; m.pI.value.copy(pI); m.px.value.set(1 / this.w * this.h / 720, 1 / this.h * this.h / 720); m.f.value = this.fdist; m.k.value = this.foco * 1.6; this.run(this.mDof, this.dof); src = this.dof.texture; }
    const dn = this.mDown.uniforms, up = this.mUp.uniforms, L = this.mips; let t = src, w = this.w, h = this.h; for (let i = 0; i < L.length; i++) { dn.t.value = t; dn.px.value.set(1 / w, 1 / h); dn.th.value = i ? 0 : .9; this.run(this.mDown, L[i].d); t = L[i].d.texture; w = L[i].d.width; h = L[i].d.height; }
    let u = L[L.length - 1].d.texture; for (let i = L.length - 2; i >= 0; i--) { up.t.value = u; up.b.value = L[i].d.texture; up.px.value.set(1 / L[i + 1].d.width, 1 / L[i + 1].d.height); up.k.value = .85; this.run(this.mUp, L[i].u); u = L[i].u.texture; }
    let ray = 0; if (q.rayos && this.sunK > .01) { const s = _a.copy(this.sunDir).multiplyScalar(80).add(camera.position).project(camera); const f = s.z < 1 ? clamp(1.5 - Math.max(Math.abs(s.x), Math.abs(s.y)), 0, 1) : 0; if (f > 0) { const m = this.mRay.uniforms; m.tD.value = D; m.s.value.set(s.x * .5 + .5, s.y * .5 + .5); m.n.value = q.rayos; m.asp.value = camera.aspect; this.run(this.mRay, this.ray); ray = f * this.sunK; } }
    const l = this.mLum.uniforms, a = this.lum[this.li], b = this.lum[1 - this.li]; l.t.value = src0; l.p.value = a.texture; l.k.value = this.warm ? 1 : 1 - Math.exp(-(dt || .016) * 1.8); this.warm = 0; this.run(this.mLum, b); this.li = 1 - this.li;
    const o = this.mOut.uniforms, k = this.look; o.tC.value = src; o.tA.value = q.ao ? this.aoB.texture : null; o.hasA.value = q.ao ? 1 : 0; o.tB.value = u; o.tR.value = this.ray ? this.ray.texture : null; o.hasR.value = ray; o.tL.value = b.texture; o.t.value = (performance.now() / 1000) % 60; o.gr.value = this.grano*.65; o.ex.value = this.exp; o.hit.value = this.golpe; o.sat.value = k.sat * (this.satK || 1); o.con.value = 1+(k.con-1)*.79; o.ti.value.set(...k.tinte); o.so.value.set(...k.sombra); o.rs.value.set(this.w, this.h); o.sk.value=q.ao>=9?opticaLiza.detalle:.22
    const am=Mundo.am
    o.bl.value=am.estrellas?.074:am.lluvia?.043:.055
    o.sunView.value.copy(Mundo.sd).transformDirection(camera.matrixWorldInverse)
    o.worldUp.value.set(0,1,0).transformDirection(camera.matrixWorldInverse)
    o.air.value.set(...am.niebla)
    o.atm.value.set(camera.position.y,.014+am.dens*.72,am.rayo)
    o.tangent.value.set(pI.elements[0],pI.elements[5])
    integrarBruma(this,D,am)
    o.tVol.value=this.volumen?.texture||null
    o.volumetrica.value=this.volumen?1:0
    o.tDepth.value=D
    o.focoLejano.value=this.foco>.01 ? this.fdist : (src===this.dof?.texture ? this.fondo.uniforms.foco.value : 220)
    o.aa.value=q.ao>=9?opticaLiza.suavizado:0
    o.radio.value=q.ao>=9?opticaLiza.radio:.75
    this.run(this.mOut, null);
  }
};
Post.init();
function onResize() { camera.fov = innerWidth < innerHeight ? 84 : Opc.fov || 70; Post.size(); }
addEventListener('resize', onResize);
const dibujar = dt => Post.render(dt);
