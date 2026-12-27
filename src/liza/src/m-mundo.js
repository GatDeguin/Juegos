/* ---------- El mundo: cielos fotográficos, barro, público, clima ---------- */
const RING = 5.4;
const AMBIENTES = {
  manana:  { cielo: 'manana',  giro: 2.45, k: .60, sol: [1, .87, .68], solK: 4.0, el: .52, hemi: .25, env: 1.15, niebla: [.46, .51, .56], dens: .0075, moja: .12, rayo: .35, look: { tinte: [1.02, 1, .96], sombra: [.0, .004, .012], sat: 1.08, con: 1.19 }, fuego: .7, barro: [1.0, .93, .84] },
  nublado: { cielo: 'nublado', giro: 1.2, k: .86, sol: [.86, .92, 1], solK: 1.15, el: .8, hemi: .25, env: 1.1, niebla: [.42, .455, .49], dens: .013, moja: .35, rayo: 0, look: { tinte: [1, 1, 1], sombra: [0, .003, .010], sat: 1.0, con: 1.19 }, fuego: 1, barro: [1, .95, .88] },
  niebla:  { cielo: 'niebla',  giro: .4, k: .92, sol: [1, .93, .84], solK: 1.5, el: .5, hemi: .3, env: 1.05, niebla: [.56, .58, .59], dens: .052, moja: .42, rayo: .25, look: { tinte: [1.0, .995, .97], sombra: [.004, .008, .016], sat: .95, con: 1.19 }, fuego: 1.3, barro: [1, .94, .87], vaho: 1 },
  lluvia:  { cielo: 'nublado', giro: 3.4, k: .47, sol: [.72, .82, 1], solK: 1.36, el: .75, hemi: .49, env: 1.20, niebla: [.30, .345, .40], dens: .030, moja: 1, rayo: 0, lluvia: 1, look: { tinte: [.96, 1, 1.05], sombra: [0, .004, .014], sat: .95, con: 1.22 }, fuego: 1.6, barro: [.92, .92, .92], exp: 1.065 },
  nieve:   { cielo: 'nieve',   giro: 2.75, k: .72, sol: [1, .80, .62], solK: 2.7, el: .30, hemi: .3, env: .95, niebla: [.46, .50, .57], dens: .014, moja: .18, rayo: .3, nieve: 1, look: { tinte: [1.0, .99, .99], sombra: [0, .004, .010], sat: .98, con: 1.19 }, fuego: 1.1, barro: [1, .96, .92], vaho: 1 },
  noche:   { cielo: 'ocaso',   giro: 5.6, k: .075, sol: [.42, .56, 1], solK: 3.2, el: .62, hemi: .3, env: 1.0, niebla: [.018, .026, .045], dens: .020, moja: .5, rayo: 0, look: { tinte: [1.03, 1, .96], sombra: [0, .003, .014], sat: .92, con: 1.17 }, fuego: 4.4, tono: [.55, .75, 1.25], barro: [1, .95, .9], exp: 1.15, vaho: 1, estrellas: 1 },
  ocaso:   { cielo: 'ocaso',   giro: 2.62, k: .30, sol: [1, .60, .32], solK: 4.8, el: .17, hemi: .2, env: 1.9, niebla: [.30, .225, .185], dens: .0125, moja: .30, rayo: .9, look: { tinte: [1.045, .995, .93], sombra: [.004, .004, .018], sat: 1.12, con: 1.19 }, fuego: 1.9, barro: [1, .92, .82] },
};
const DECODE = `vec3 cielo(sampler2D t,vec3 d,float g){float c=cos(g),s=sin(g);d=vec3(c*d.x+s*d.z,d.y,-s*d.x+c*d.z);vec2 q=vec2(atan(d.z,d.x)*.15915494+.5,.5-asin(clamp(d.y,-1.,1.))*.31830989);vec3 e=pow(texture2D(t,q).rgb,vec3(2.2));return e/max(vec3(.012),1.-e);}`;
const _o = new THREE.Object3D();
const Mundo = {
  uT: { value: 0 }, uMoja: { value: .2 }, uLluvia: { value: 0 }, am: AMBIENTES.manana, hypeA: 0, hypeB: 0, foco: V(), fires: [], flags: [], t: 0, props: new THREE.Group(),
  init() {
    // cúpula: la foto del cielo se proyecta también sobre el suelo lejano
    this.rayo=relampago()
    this.sinDestellos=matchMedia('(prefers-reduced-motion: reduce)')
    this.uS = { tNoise:{value:grano3D},pasosCielo:{value:8},tormenta:{value:0},destello:{value:0},cubierta:{value:.38}, t: { value: null }, g: { value: 0 }, k: { value: 1 }, ton: { value: V(1, 1, 1) }, est: { value: 0 }, fog: { value: new THREE.Color() }, fd: { value: .01 }, uT: this.uT, sd: { value: V(0, 1, 0) }, sc: { value: V(1, 1, 1) } };
    this.skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.uS, vertexShader: 'varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
      fragmentShader: `varying vec3 w;uniform sampler2D t;uniform float g,k,est,fd,uT;uniform vec3 ton,fog,sd,sc;${DECODE}${field}${estratosGLSL}
      void main(){vec3 o=vec3(0.,1.55,0.),p=w;if(p.y<0.)p=vec3(p.xz.x,0.,p.xz.y);vec3 d=normalize(p-o);vec3 c=cielo(t,d,g);if(est>0.&&d.y>.06){vec3 a=normalize(cross(d,vec3(0.,1.,0.))),b=cross(a,d);c*=.12;for(float i=1.;i<16.;i++){float r=sqrt(i/16.)*.035;c+=cielo(t,normalize(d+(a*cos(i*2.4)+b*sin(i*2.4))*r),g)*.0587;}}c*=k*ton;c=min(c,vec3(40.)*k);
      c=boveda(d,c);float l=length(p.xz);float hz=exp(-abs(d.y)*9.);float f=1.-exp(-pow(min(l,75.)*fd,2.));c=mix(c,fog,clamp(f*mix(hz,1.,step(d.y,0.))*.9+hz*min(fd*9.,.55),0.,1.));
      if(est>0.&&d.y>.05){vec3 q=floor(d*190.);float s=step(.9972,h31(q));vec3 r=fract(d*190.)-.5;c+=est*s*smoothstep(.42,.0,length(r))*(.4+.6*h31(q+3.))*(.7+.3*sin(uT*3.+h31(q)*40.))*vec3(.9,.95,1.1)*.55*smoothstep(.05,.3,d.y);float mo=dot(d,sd);c+=est*(smoothstep(.99955,.9997,mo)*vec3(3.2,3.3,3.4)*(.75+.35*fb(d*60.))+pow(max(mo,0.),300.)*vec3(.10,.13,.18));}
      gl_FragColor=vec4(c,1.);}` });
    const dg = new THREE.SphereGeometry(95, 64, 40), dp = dg.attributes.position; for (let i = 0; i < dp.count; i++) if (dp.getY(i) < 0) { const x = dp.getX(i), z = dp.getZ(i), y = dp.getY(i), l = Math.hypot(x, z) || 1, k = Math.min(1, (Math.acos(-y / 95) / (Math.PI / 2))); dp.setXYZ(i, x / l * 95 * k, -.02, z / l * 95 * k); }
    this.sky = new THREE.Mesh(dg, this.skyMat); this.sky.renderOrder = 900; scene.add(this.sky);
    this.envS = new THREE.Scene(); this.envS.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), this.skyMat)); this.pm = new THREE.PMREMGenerator(renderer);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x5a4a3c, .3); scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; Object.assign(this.sun.shadow.camera, { left: -9.5, right: 9.5, top: 9.5, bottom: -9.5, near: 1, far: 60 }); this.sun.shadow.bias = -.00014; this.sun.shadow.normalBias = .004; this.sun.shadow.radius = 3; scene.add(this.sun);
    this.huellas(); this.suelo(); this.valla(); this.utileria(); this.tribuna(); this.carpas(); this.castillo(); this.fuegos(); this.publico(); this.clima(); this.cuervos(); scene.add(this.props); this.fundir();
  },
  /* une todo lo que no se mueve por material: de cientos de dibujos a unas decenas */
  fundir() {
    scene.updateMatrixWorld(true); const fl = new Set(this.flags.map(f => f.f)), G = new Map(), out = []; scene.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || fl.has(o) || o === this.sky || o === this.ground || !o.visible || o.material.isShaderMaterial || !o.geometry.attributes.normal || o.layers.mask !== 1) return; const k = o.material.uuid + (o.castShadow ? 1 : 0); if (!G.has(k)) G.set(k, []); G.get(k).push(o); });
    const p = V(), n = V(), N3 = new THREE.Matrix3(); for (const L of G.values()) { if (L.length < 2) continue; let v = 0, ix = 0; for (const o of L) { v += o.geometry.attributes.position.count; ix += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; } const P = new Float32Array(v * 3), Q = new Float32Array(v * 3), U = new Float32Array(v * 2), I = new Uint32Array(ix); let a = 0, b = 0;
      for (const o of L) { const g = o.geometry, gp = g.attributes.position, gn = g.attributes.normal, gu = g.attributes.uv, m = o.matrixWorld; N3.getNormalMatrix(m); for (let i = 0; i < gp.count; i++) { p.fromBufferAttribute(gp, i).applyMatrix4(m); n.fromBufferAttribute(gn, i).applyMatrix3(N3).normalize(); const j = (a + i) * 3; P[j] = p.x; P[j + 1] = p.y; P[j + 2] = p.z; Q[j] = n.x; Q[j + 1] = n.y; Q[j + 2] = n.z; if (gu) { U[(a + i) * 2] = gu.getX(i); U[(a + i) * 2 + 1] = gu.getY(i); } } const c = g.index ? g.index.count : gp.count, inv = m.determinant() < 0; for (let i = 0; i < c; i++) I[b + i] = a + (g.index ? g.index.getX(i) : i); if (inv) for (let i = 0; i < c; i += 3) { const t = I[b + i]; I[b + i] = I[b + i + 1]; I[b + i + 1] = t; } a += gp.count; b += c; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); const q = new THREE.Mesh(g, L[0].material); q.castShadow = L[0].castShadow; q.receiveShadow = true; q.matrixAutoUpdate = false; out.push(q); for (const o of L) o.removeFromParent(); } out.forEach(q => scene.add(q));
  },
  /* ---- huellas y sangre: se estampan en una textura que persiste todo el duelo ---- */
  huellas() {
    this.hr = RT(1024, 1024, { type: THREE.UnsignedByteType });
    this.rojo=RT(1024,1024,{type:THREE.UnsignedByteType,format:THREE.RedFormat}); this.hS = new THREE.Scene(); this.hC = new THREE.OrthographicCamera ? null : null; this.pend = [];
    const m = this.hM = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { k: { value: 0 }, a: { value: 1 }, s: { value: 0 } }, vertexShader: 'varying vec2 u;uniform vec4 P;uniform vec2 R;void main(){u=position.xy;vec2 q=position.xy*P.zw;q=vec2(q.x*R.x-q.y*R.y,q.x*R.y+q.y*R.x)+P.xy;gl_Position=vec4(q/6.5,0.,1.);}',
      fragmentShader: `varying vec2 u;uniform float k,a,s;${NOISE}void main(){vec4 o=vec4(0.);float n=n3(vec3(u*3.,s));if(k<.5){vec2 q=u;float w=.62+.16*smoothstep(-.2,.6,q.y)-.10*smoothstep(-.05,-.35,-abs(q.y+.15));float d=max(abs(q.x)/w,length(vec2(q.x*1.1,(abs(q.y)-.30)/.70*step(.30,abs(q.y)))));float in_=smoothstep(1.,.82,d);float tr=step(.5,fract(q.y*7.))*.18;o.r=in_*(.72+tr)*a;o.b=smoothstep(1.35,1.02,d)*(1.-in_)*.6*a;}
      else if(k>2.5){float d=length(u)+.44*(n-.5)+.31*(n3(vec3(u*10.,s))-.5);float cola=length((u-vec2(.38,.14))*vec2(1.3,1.9));o.r=max(1.-smoothstep(.46,.71,d),1.-smoothstep(.10,.24,cola));}
      else{float r=length(u)+ (n-.5)*.55+(n3(vec3(u*8.,s+3.))-.5)*.3;o.r=smoothstep(.8,.3,r)*a*.8;}gl_FragColor=o;}` });
    m.uniforms.P = { value: new THREE.Vector4() }; m.uniforms.R = { value: new THREE.Vector2(1, 0) }; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); this.hq = new THREE.Mesh(g, m); this.hq.frustumCulled = false; this.hS.add(this.hq); this.limpiar();
  },
  limpiar() { this.pend.length = 0; this.uG?.uOnda.value.forEach(o=>o.set(0,0,-2,0)); const c = renderer.getClearColor(new THREE.Color()), a = renderer.getClearAlpha(); renderer.setRenderTarget(this.hr); renderer.setClearColor(0, 0); renderer.clear(); renderer.setRenderTarget(null); renderer.setClearColor(c, a); },
  pisar(x, z, r, a = 1) { this.uG.uOnda.value[this.pasoAgua++%6].set(x,z,this.uT.value,a); this.pend.push([0, x, z, .062, .152, r, a]); }, hundir(x, z, s) { this.pend.push([2, x, z, s, s, rand(6), 1]); },
  estampar() { if (!this.pend.length) return; const ac = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(this.hr); const u = this.hM.uniforms; for (const [k, x, z, w, h, r, a] of this.pend.splice(0, 24)) { u.k.value = k; u.a.value = a; u.s.value = rand(50); u.P.value.set(x, z, w, h); u.R.value.set(Math.cos(r), Math.sin(r)); renderer.render(this.hS, quad.c); } renderer.setRenderTarget(null); renderer.autoClear = ac; },
  suelo() {
    this.pasoAgua=0
    this.flotantes=new HojasFlotantes()
    const g = new THREE.PlaneGeometry(36,36,210,210)
    // Concentrar los vértices cerca de la pista, conservando el borde del terreno.
    const suelo=g.attributes.position
    const punto=x=>x*(.44+.56*(x/18)**2)
    for(let i=0;i<suelo.count;i++)suelo.setXY(i,punto(suelo.getX(i)),punto(suelo.getY(i)))
     g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); p.setY(i, (vnoise(x * .9 + 40, z * .9 + 40, 512) - .5) * .05 * smooth((r - RING) / 2) + (vnoise(x * .35 + 9, z * .35 + 9, 512) - .5) * .16 * smooth((r - 7) / 5) - .012 * smooth((r - 13) / 4)); } g.computeVertexNormals();
    this.uG = { tRojo:{value:this.rojo.texture},uRojo:{value:0},uOnda:{value:Array.from({length:6},()=>new THREE.Vector4(0,0,-2,0))},tB: { value: Pack.tex('hierba_c') }, tBn: { value: Pack.tex('hierba_n', false) }, tN2: { value: Pack.tex('nieve_n', false) }, tH: { value: this.hr.texture }, tRef: { value: null }, uRef: { value: 0 }, uNie: { value: 0 }, uLl: this.uLluvia, rsz: { value: new THREE.Vector2(1, 1) }, uCh: { value: .5 }, bt: { value: V(1, 1, 1) }, uBoot: {value: Array.from({length:4},()=>new THREE.Vector4(0,9,0,0))}, uCo: { value: Array.from({ length: 9 }, () => new THREE.Vector4(0, 9, 0, .1)) } };
    const m = pbr({ t: 'barro', esc: 1, un: this.uG, key: 'suelo', tipo: 'piedra', vert:desplazarBarro, frag: f => f.replace('uniform sampler2D tC,tN;', 'uniform sampler2D tC,tN,tB,tBn,tN2,tH,tRef,tRojo;uniform float uRojo,uRef,uNie,uLl,uCh;uniform vec4 uCo[9],uBoot[4];uniform vec2 rsz;uniform vec3 bt;float gPud;uniform vec4 uOnda[6];float gEspuma=0.;'+aguaGLSL)
      .replace('vec2 uvt=vU*esc;', 'vec2 W=vWp.xz;vec2 uvt=W*.42;').replace('vec4 cT=texture2D(tC,uvt);vec3 nT=texture2D(tN,uvt).xyz;', `
      float rr=length(W);float mz=smoothstep(.35,.65,fb(vec3(W*.55,1.)));vec2 uv2=mat2(.8,.6,-.6,.8)*W*.31+.37;
      vec4 cT=mix(texture2D(tC,uvt),texture2D(tC,uv2),mz);vec3 nT=mix(texture2D(tN,uvt).xyz,texture2D(tN,uv2).xyz,mz);cT.rgb*=bt;
      float gm=smoothstep(5.2,7.8,rr+(fb(vec3(W*1.3,4.))-.5)*3.4);vec2 ug=W*.36;cT.rgb=mix(cT.rgb,texture2D(tB,ug).rgb*vec3(.92,.95,.85),gm);nT=mix(nT,texture2D(tBn,ug).xyz,gm);
      vec4 hu=vec4(0.);vec2 hv=W/13.+.5;float hin=step(max(abs(W.x),abs(W.y)),6.45);if(hin>.5){hu=texture2D(tH,hv);hu.g=uRojo>.5?texture2D(tRojo,hv).r:0.;}`)
      .replace('diffuseColor.rgb*=cT.rgb*gan;', `
      float lu=dot(cT.rgb,vec3(.33));float lo=fb(vec3(W*.42,7.))*.75+fb(vec3(W*1.7,2.))*.35;float pud=smoothstep(.0,.055,uCh-lo+(.16-lu)*.35-hu.b*.05+hu.r*.05);pud*=1.-smoothstep(5.6,8.6,rr)*.75;pud=max(pud,smoothstep(.08,.52,cuenca(W)*smoothstep(.16,1.,uMoja)+.085*(lo-.5)));pud*=1.-uNie*.8;
      // Fragmentar la película húmeda en los bloques de barro que sobresalen.
      float terron=smoothstep(.42,.82,nT.z*.64+.36*n3(vec3(W*17.,4.)));
      pud*=1.-.39*terron*(1.-.76*uMoja);
      gPud=pud;
      float sn=0.;if(uNie>0.){float cov=smoothstep(.30,.52,fb(vec3(W*.8,3.))+smoothstep(1.2,5.6,rr)*.42-lu*.15);sn=cov*uNie*(1.-smoothstep(.35,1.,hu.r)*.30);vec3 sN=texture2D(tN2,W*.33).xyz;nT=mix(nT,vec3(sN.xy,.62),sn);cT.rgb=mix(cT.rgb,vec3(.70,.74,.80)*(.86+.2*fb(vec3(W*6.,1.))),sn);}
      diffuseColor.rgb*=cT.rgb;`)
      .replace('gRug=nT.z;', `gRug=nT.z;float ex=1./1024.;if(hin>.5){float hx=texture2D(tH,hv+vec2(ex,0.)).r-texture2D(tH,hv-vec2(ex,0.)).r-(texture2D(tH,hv+vec2(ex,0.)).b-texture2D(tH,hv-vec2(ex,0.)).b);float hy=texture2D(tH,hv+vec2(0.,ex)).r-texture2D(tH,hv-vec2(0.,ex)).r-(texture2D(tH,hv+vec2(0.,ex)).b-texture2D(tH,hv-vec2(0.,ex)).b);tn.xy=tn.xy*.9+vec2(hx,hy)*.8;tn=normalize(tn);}`)
      .replace('float moj=', `
      {float so=1.;for(int i=0;i<9;i++){vec2 q=W-uCo[i].xz;so*=1.-.86*exp(-dot(q,q)/(uCo[i].w*uCo[i].w))*exp(-uCo[i].y*7.);}
       for(int i=0;i<4;i++){
         vec4 b=uBoot[i];vec2 q=W-b.xz;vec2 dir=vec2(sin(b.w),cos(b.w));
         vec2 local=vec2(dot(q,vec2(-dir.y,dir.x)),dot(q,dir)-.055);
         vec2 boot=local/vec2(.065,.154);
         float h=exp(-max(b.y,0.)*26.);
         so*=1.-.84*h*exp(-dot(boot,boot)*.91);
       }
       cav=so;}diffuseColor.rgb*=1.-hu.r*mix(.34,.20,sn);float wet=clamp(uMoja*.85+pud*.7+hu.r*.25,0.,1.)*(1.-sn);diffuseColor.rgb*=1.-.50*wet;gRug=mix(gRug,gRug*.68,wet);
      if(hu.g>.001){
        float grano=n3(vec3(W*84.,4.));
        float fresco=smoothstep(.48,.98,hu.g);
        // La nieve absorbe parte de la mancha. El borde conserva el grano del sustrato.
        float borde=hu.g*(1.-hu.g)*4.;
        float absorbe=sn*(.23+.47*borde);
        vec2 desnivel=vec2(texture2D(tRojo,hv+vec2(ex,0.)).r-texture2D(tRojo,hv-vec2(ex,0.)).r,
                           texture2D(tRojo,hv+vec2(0.,ex)).r-texture2D(tRojo,hv-vec2(0.,ex)).r);
        tn.xy+=desnivel*mix(-.074,.126,sn);
        vec3 carmin=mix(vec3(.056,.001,.002),vec3(.128,.001,.002),fresco);
        diffuseColor.rgb=mix(diffuseColor.rgb,carmin*(.55+.73*grano),smoothstep(.0,.91,hu.g)*(1.-absorbe*grano));
        gRug=mix(gRug,.23+.42*absorbe+.095*grano,hu.g);
        tn.xy*=1.-.4*fresco*(1.-sn);
      }
      ${superficieDeAgua}
      vec2 rip=vec2(0.);
      if(uLl>0.){for(int k=0;k<3;k++){vec2 c=W*(3.1+float(k))+float(k)*7.3;vec2 id=floor(c);float hh=h31(vec3(id,float(k)));float tt=fract(uT*(1.1+hh*.5)+hh*9.);vec2 o=fract(c)-.5-(vec2(hh,fract(hh*17.))-.5)*.5;float d=length(o);rip+=normalize(o+1e-4)*sin((d-tt*.5)*46.)*exp(-abs(d-tt*.5)*17.)*(1.-tt);}rip*=uLl;}
      tn=normalize(mix(tn,vec3(aguaN.xz+rip*.135+(vec2(n3(vec3(W*9.,uT*.7)),n3(vec3(W*9.+9.,uT*.7)))-.5)*.016,1.),pud));diffuseColor.a=1.-smoothstep(12.2,16.6,rr+(fb(vec3(W*.9,8.))-.5)*4.);float moj=`)
      .replace('normal=pert(normal,vU*esc,tn);', 'normal=normalize((viewMatrix*vec4(normalize(vec3(tn.x,tn.z,tn.y)),0.)).xyz);')
      .replace('#include <opaque_fragment>', `if(rtN>0 && rr<6.4 && rtSombra(vWp,vec3(0.,1.,0.),5.75)){
        outgoingLight*=1.-.27*(1.-smoothstep(5.4,6.4,rr));
      }
      if((uRef>.5||rtN>0)&&gPud>.02){
        vec2 q=gl_FragCoord.xy/rsz+tn.xy*.057;
        vec3 rf=uRef>.5?texture2D(tRef,q).rgb:outgoingLight;
        vec3 V=normalize(cameraPosition-vWp);
        float fr=.03+.97*pow(1.-clamp(V.y,0.,1.),4.2);
        if(rtN>0&&gPud>.20){
          vec3 N=normalize(normal*mat3(viewMatrix));
          vec4 localRT=rtReflejo(vWp,N,-V,roughnessFactor);
          // Wet ground scatters small emissive highlights. Keep mirror detail
          // on rain puddles, suppress detached orange points on dry soil.
          rf=mix(rf,localRT.rgb,localRT.a*(uRef>.5?.66:1.));
          fr=mix(fr,.035+.965*pow(1.-clamp(dot(N,V),0.,1.),5.),.64);
        }
        float wetMirror=smoothstep(.16,.82,uMoja);
        rf=rf/(1.+rf*mix(.83,.12,wetMirror));
        outgoingLight=mix(outgoingLight,rf,mix(.14,1.,wetMirror)*clamp(fr*1.25,0.,1.)*smoothstep(.2,.9,gPud)*(1.-gEspuma));
      }
      // Evitar que el brillo puntual de las brasas blanquee el relieve de la pista.
      outgoingLight-=reflectedLight.directSpecular*mix(.06,.37,gPud)*(1.-.49*wet)*cav;
      outgoingLight=max(vec3(0.),outgoingLight)*mix(.25,1.,cav);
      #include <opaque_fragment>`) });
    m.transparent = true; this.ground = new THREE.Mesh(g, m); this.ground.receiveShadow = true; this.ground.renderOrder = -2; scene.add(this.ground);
    this.rc = new THREE.PerspectiveCamera(); this.rc.layers.set(0); this.clip = [new THREE.Plane(V(0, 1, 0), -.005)];
  },
  reflejosDelCampo(){
    // Una captura HDR por ambiente, a la altura del peto y sin los combatientes.
    // El entorno de cielo ya ilumina esta captura. Nunca leemos el mapa que escribimos.
    if(!this.probe){
      const target=new THREE.WebGLCubeRenderTarget(128,{type:THREE.HalfFloatType})
      this.probe=new THREE.CubeCamera(.14,150,target)
      this.probe.position.set(0,1.42,0)
    }
    const omit=[Game.pl?.group,Game.en?.group,Game.av?.e.group,this.wx,Game.en?.loose?.model].filter(o=>o?.visible)
    const shadows=renderer.shadowMap.autoUpdate,ref=this.uG.uRef.value
    try{
      for(const o of omit)o.visible=false
      this.uG.uRef.value=0
      renderer.shadowMap.autoUpdate=false
      this.probe.update(renderer,scene)
      const env=this.pm.fromCubemap(this.probe.renderTarget.texture)
      const prev=this.envT
      this.envT=env;scene.environment=env.texture
      prev.dispose()
      this.probePending=false
    }finally{
      for(const o of omit)o.visible=true
      renderer.shadowMap.autoUpdate=shadows
      this.uG.uRef.value=ref
    }
  },
  preRender() { // reflejo plano para los charcos
    this.uS.pasosCielo.value=Post.q===PERFILES.ultra?12:Post.q.ao>=9?6:Post.q.ao?4:0
    if(this.probePending&&Post.q.ao>=9)this.reflejosDelCampo()
    Sangre.actualizar();this.estampar(); const q = Post.q, R = this.uG; const on = q.charco > 0 && this.uG.uCh.value > .3; R.uRef.value = on ? 1 : 0; renderer.shadowMap.autoUpdate = true; if (!on) return;
    const w = Math.round(Post.w * q.charco), h = Math.round(Post.h * q.charco); if (!this.rr || this.rr.width !== w || this.rr.height !== h) { if (this.rr) this.rr.dispose(); this.rr = RT(w, h, { depthBuffer: true }); R.tRef.value = this.rr.texture; } R.rsz.value.set(Post.w, Post.h);
    const c = this.rc; c.copy(camera, false); c.layers.set(0); c.matrixAutoUpdate = false; camera.updateMatrixWorld(); const S = _m.makeScale(1, -1, 1); c.matrixWorld.copy(S).multiply(camera.matrixWorld); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.projectionMatrix.copy(camera.projectionMatrix); c.matrixWorldAutoUpdate = false;
    // Menos muestras de nube en la copia reducida del cielo.
    const cielo=this.uS.pasosCielo
    const muestras=cielo.value
    cielo.value=Math.max(3,muestras>>1)
    this.ground.visible = false; const cr = this.crowd.g.visible; this.pasto.visible = this.pasto2.visible = false; if (q.charco < .5) this.crowd.g.visible = false; const wx = this.wx.visible; this.wx.visible = false; renderer.clippingPlanes = this.clip;
    renderer.setRenderTarget(this.rr); const gl = renderer.getContext(); const ff = renderer.state.setFlipSided; this.flip = true; renderer.render(scene, c); cielo.value=muestras; renderer.clippingPlanes = []; this.ground.visible = this.pasto.visible = this.pasto2.visible = true; this.crowd.g.visible = cr; this.wx.visible = wx; renderer.shadowMap.autoUpdate = false;
  },
  valla() {
    const post = pbr({ t: 'corteza', esc: [2, 3], tono: 0xb8a48e, tipo: '', key: 'v' }), rail = pbr({ t: 'corteza', esc: [1.5, 5], tono: 0xcab69c, key: 'v' }), N = 16, R = RING + .38, rope = pbr({ t: 'lino', esc: [10, 60], tono: 0x9c8156, key: 'v' }); this.wood = pbr({ t: 'tabla', tri: true, esc: .8, tono: 0xc9b7a2, key: 'tri' });
    const wob = (g, a) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 + (vnoise(y * 5 + a, a * 3, 999) - .5) * .28; p.setX(i, p.getX(i) * k + Math.sin(y * 3 + a) * .012); p.setZ(i, p.getZ(i) * k + Math.cos(y * 2.3 + a) * .012); } g.computeVertexNormals(); return g; };
    this.posts = []; for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2, b = (i + 1) / N * Math.PI * 2, x = Math.cos(a) * R, z = Math.sin(a) * R, x2 = Math.cos(b) * R, z2 = Math.sin(b) * R, L = Math.hypot(x2 - x, z2 - z); this.posts.push([x, z, a]);
      const q = mesh(wob(new THREE.CylinderGeometry(.072, .092, 1.42, 12, 8), i), post, x, .62, z); q.rotation.set(rand(-.05, .05), rand(3), rand(-.05, .05)); const tip = mesh(new THREE.ConeGeometry(.074, .12, 12), post, x, 1.38, z); scene.add(q, tip);
      for (const h of [.48, 1.04]) { const r = mesh(wob(new THREE.CylinderGeometry(.043, .054, L * 1.12, 9, 10), i + h * 9), rail, (x + x2) / 2, h + rand(-.03, .03), (z + z2) / 2); r.lookAt(x2, h + rand(-.05, .05), z2); r.rotateX(Math.PI / 2); scene.add(r); for (let k = 0; k < 3; k++) { const t = mesh(new THREE.TorusGeometry(.092, .010, 6, 18), rope, x, h + (k - 1) * .021, z); t.rotation.set(Math.PI / 2 + rand(-.12, .12), rand(-.1, .1), 0); scene.add(t); } }
    }
  },
  modelo(n, i = 0, tono) { // objeto escaneado del paquete
    const P = Pack.bin.objetos, d = P.h.mod[n], g = new THREE.Group(); this.mg = this.mg || {}; d.s.forEach((s, k) => { if (i >= 0 && (n === 'rocas' || n === 'pasto') && k !== i) return; const id = n + k; let e = this.mg[id]; if (!e) { const bg = new THREE.BufferGeometry(), p = Pack.arr(P, s.p), f = new Float32Array(p.length); for (let j = 0; j < p.length; j++) f[j] = p[j] / 32767 * s.e; bg.setAttribute('position', new THREE.BufferAttribute(f, 3)); const n4 = Pack.arr(P, s.nr); bg.setAttribute('normal', new THREE.BufferAttribute(n4, 4, true)); const n3_ = new Int8Array(n4.length / 4 * 3); for (let j = 0; j < n4.length / 4; j++) { n3_[j * 3] = n4[j * 4]; n3_[j * 3 + 1] = n4[j * 4 + 1]; n3_[j * 3 + 2] = n4[j * 4 + 2]; } bg.setAttribute('normal', new THREE.BufferAttribute(n3_, 3, true)); bg.setAttribute('uv', new THREE.BufferAttribute(Pack.arr(P, s.uv).slice(), 2)); bg.setIndex(new THREE.BufferAttribute(Pack.arr(P, s.i).slice(), 1)); if (n === 'pasto') { bg.translate(-(s.lo[0] + s.hi[0]) / 2, -s.lo[1], -(s.lo[2] + s.hi[2]) / 2); const q = bg.attributes.normal; for (let j = 0; j < q.count; j++) q.setXYZ(j, q.getX(j) * .25, .95, q.getZ(j) * .25); } const m = d.m[s.m]; e = this.mg[id] = { g: bg, m: pbr({ t: m.t, metal: m.metal > .3 ? .9 : m.metal, alfa: m.a, doble: m.a, tono, key: 'mod' + m.a }) }; } const o = mesh(e.g, e.m); if (s.m !== undefined && d.m[s.m].a) o.castShadow = n !== 'farol'; g.add(o); }); return g;
  },
  poner(n, x, z, s = 1, ry = rand(6), y = 0, i = 0, rx = 0) { const o = this.modelo(n, i); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.scale.setScalar(s); this.props.add(o); return o; },
  utileria() {
    const at = (a, r) => [Math.cos(a) * r, Math.sin(a) * r]; const P = (n, a, r, ...k) => this.poner(n, ...at(a, r), ...k);
    P('tonel', -2.25, 6.55, .92); P('tonel', -2.05, 6.75, .86); P('tonel', -2.16, 7.45, .9); P('cajon', -.78, 6.6, 1.1, .5); P('cajon', -.62, 6.75, 1.0, 1.4); P('balde', -.9, 6.25, 1.1); P('balde', 2.2, 6.2, 1.1); P('banco', 2.36, 6.3, 1.1); P('banco', .3, 6.3, 1.05); P('tonel', .8, 7.0, .9); P('farol', -.78, 6.6, 1.2, 1, .52);
    for (const [a, h] of [[-1.96, .74], [-1.18, .74], [.39, .74], [2.75, .74]]) { const [x, z] = at(a, RING + .28); const o = this.poner('escudo', x, z, .82, -a + Math.PI / 2 + Math.PI, h + .06, 0); o.rotation.set(-.14, Math.atan2(-x, -z), rand(-.1, .1), 'YXZ'); }
    for (let i = 0; i < 26; i++) { const a = rand(6.28), r = rand(5.9, 13), s = rand(.12, .42) * (r > 9 ? 1.5 : 1); P('rocas', a, r, s, rand(6), -.03 * s, i % 6); }
    // matas de pasto instanciadas al pie de la valla y afuera
    const t = this.modelo('pasto', 0).children[0], n = 520; for (const k of [0, 1]) { const q = this.modelo('pasto', k).children[0]; q.material = pbr({ t: Pack.bin.objetos.h.mod.pasto.m[0].t, alfa: true, doble: true, tono: 0xd8d2a0, gan: 7, key: 'pasto',frag:h=>h.replace('float moj=',`
         float punta=smoothstep(.01,.24,vR.y);
         float prado=fb(vec3(vWp.xz*.64,2.));
         float nervio=n3(vR*vec3(235.,8.,235.));
         diffuseColor.rgb*=mix(vec3(.49,.52,.34),vec3(1.,1.21,.74),punta)*
           (.76+.50*prado+.21*nervio);
         gRug=mix(.92,.59,punta*uMoja);
         float moj=`).replace('#include <opaque_fragment>',`
         float hoja=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
         outgoingLight+=diffuseColor.rgb*punta*(.12+.26*hoja);
         #include <opaque_fragment>`), vert: v => v.replace('#include <begin_vertex>', '#include <begin_vertex>\n{vec3 b=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;transformed.xz+=position.y*vec2(.07+.15*sin(2.7*uT-b.x*1.6-b.z*.44),.09*cos(uT*1.3+b.z*2.));}').replace('varying vec3 vR;', 'varying vec3 vR;uniform float uT;') }); const im = new THREE.InstancedMesh(q.geometry, q.material, k ? 34 : 430); for (let i = 0; i < im.count; i++) { const a = rand(6.28), r = i % 3 ? RING + rand(.15, .75) : rand(6.4, 14.5); _o.position.set(Math.cos(a) * r, -.012, Math.sin(a) * r); _o.rotation.set(0, rand(6.28), 0); _o.scale.setScalar(rand(1.0, 2.1) * (k ? 1.1 : 1.3)); _o.updateMatrix(); im.setMatrixAt(i, _o.matrix); } im.receiveShadow = true; im.castShadow = false; im.frustumCulled = false; this.props.add(im); if (!k) this.pasto = im; else this.pasto2 = im; }
    // paja suelta y fardos
    const paja = pbr({ t: 'paja', tri: true, esc: 1.1, tono: 0xe8c987, key: 'tri' }); for (const [a, r, y, e] of [[1.35, 7.2, .28, 0], [1.5, 7.0, .28, .3], [1.42, 7.1, .82, .1], [-2.75, 7.1, .28, 1]]) { const g = new THREE.BoxGeometry(1.05, .55, .6, 10, 6, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + rand(-.018, .018), p.getY(i) + rand(-.015, .015), p.getZ(i) + rand(-.018, .018)); g.computeVertexNormals(); const [x, z] = at(a, r), b = mesh(g, paja, x, y, z); b.rotation.y = -a + e; this.props.add(b); }
  },
  tribuna() { // gradas con dosel del lado del castillo
    const g = new THREE.Group(), w = this.wood; g.position.set(0, 0, -8.1); for (let s = 0; s < 3; s++) { for (let i = 0; i < 3; i++) g.add(box(8.4, .05, .24, w, 0, .42 + s * .42, -.2 - s * .85 - i * .26)); g.add(box(8.4, .40, .04, w, 0, .21 + s * .42, -.06 - s * .85)); }
    for (const x of [-4.2, -1.4, 1.4, 4.2]) { g.add(box(.12, 3.5, .12, w, x, 1.75, -2.75), box(.11, 3.15, .11, w, x, 1.57, .05)); }
    const cl = this.rayas([128, 34, 30], [196, 178, 140]), dg = new THREE.PlaneGeometry(8.9, 3.3, 40, 12), p = dg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, -Math.pow(Math.abs(Math.sin(x / 2.8 * Math.PI + 1.57)), .8) * 0 - (1 - Math.pow(Math.abs(Math.cos(x / 2.8 * Math.PI)), .5)) * .0 + .16 * Math.cos((x + 1.4) / 2.8 * 2 * Math.PI) * (1 - Math.pow(y / 1.65, 2))); } dg.computeVertexNormals(); const d = mesh(dg, cl, 0, 3.42, -1.35); d.rotation.x = -Math.PI / 2 - .12; g.add(d);
    const vg = new THREE.PlaneGeometry(8.9, .42, 72, 3), vp = vg.attributes.position; for (let i = 0; i < vp.count; i++) { if (vp.getY(i) < -.1) vp.setY(i, -.21 + .13 * Math.abs(Math.sin(vp.getX(i) * 4.4))); vp.setZ(i, Math.sin(vp.getX(i) * 9) * .025); } vg.computeVertexNormals(); const vv = mesh(vg, cl, 0, 3.05, .30); g.add(vv); scene.add(g); this.flags.push({ f: vv, b: vp.array.slice(), s: 1, k: .02, val: 1 });
  },
  rayas(a, b) { const c = document.createElement('canvas'); c.width = 128; c.height = 4; const x = c.getContext('2d'); for (let i = 0; i < 8; i++) { x.fillStyle = `rgb(${i % 2 ? a : b})`; x.fillRect(i * 16, 0, 16, 4); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return pbr({ t: 'lino', esc: [24, 9], doble: true, key: 'raya', un: { tS: { value: t } }, frag: f => f.replace('uniform sampler2D tC,tN;', 'uniform sampler2D tC,tN,tS;').replace('diffuseColor.rgb*=cT.rgb*gan;', 'diffuseColor.rgb*=cT.rgb*gan*1.1*texture2D(tS,vec2(vU.x*2.,.5)).rgb;diffuseColor.rgb*=.62+.55*fb(vWp*1.3);float seam=abs(fract(vU.x*16.+.5)-.5);float hem=1.-smoothstep(.021,.056+fwidth(seam),seam);diffuseColor.rgb*=1.-hem*(.36-.24*smoothstep(.3,.63,fract(vU.y*31.)));').replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=1.25;') }); },
  carpas() {
    const mk = (x, z, r, a, b, h = 1) => { const g = new THREE.Group(), n = 72, m = this.rayas(a, b), prof = [[1.0, 0], [.985, 1.1], [.97, 1.95]], top = [[1.08, 1.86], [1.03, 2.0], [.70, 2.62], [.40, 3.28], [.17, 3.95], [.03, 4.5]]; for (const pr of [prof, top]) { const geo = new THREE.LatheGeometry(pr.map(q => new THREE.Vector2(q[0] * r, q[1] * h)), n), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Z = p.getZ(i), y = p.getY(i), an = Math.atan2(Z, X), l = Math.hypot(X, Z), sc = Math.abs(Math.cos(an * 6)), k = pr === top ? 1 - .075 * (1 - sc) * Math.min(1, l / r * 1.3) : 1 + .012 * Math.sin(an * 30 + y * 3) - .03 * (1 - sc); p.setX(i, X * k); p.setZ(i, Z * k); if (pr === top && y < 1.87 * h) p.setY(i, y - .16 * h * (.4 + .6 * Math.abs(Math.sin(an * 12)))); } geo.computeVertexNormals(); g.add(mesh(geo, m)); } const pole = mesh(new THREE.CylinderGeometry(.035, .04, 5.4 * h, 8), this.wood, 0, 2.7 * h, 0); g.add(pole, ball(.07, M.brass, 0, 5.4 * h, 0)); for (let i = 0; i < 12; i++) { const an = i / 12 * 6.283, s = V(Math.cos(an) * r * 1.03, 1.95 * h, Math.sin(an) * r * 1.03), e = V(Math.cos(an) * r * 1.65, 0, Math.sin(an) * r * 1.65), l = mesh(new THREE.CylinderGeometry(.008, .008, s.distanceTo(e), 4), M.leather, (s.x + e.x) / 2, s.y / 2, (s.z + e.z) / 2); l.lookAt(e); l.rotateX(Math.PI / 2); g.add(l); } g.position.set(x, -.05, z); g.rotation.y = rand(6); scene.add(g); this.bandera(x, 5.3 * h, z, a, 1.1); };
    mk(-13.5, -12, 2.7, [120, 38, 32], [198, 182, 146]); mk(13.6, -13.5, 3.0, [44, 70, 96], [198, 182, 146], 1.05); mk(18, 1.5, 2.4, [70, 78, 52], [188, 176, 142], .92); mk(-18, 4.5, 2.8, [150, 110, 44], [80, 40, 34], .96); mk(-9, 17, 2.6, [44, 70, 96], [170, 60, 40]); mk(11, 17.5, 2.7, [120, 38, 32], [200, 186, 150]);
    for (let i = 0; i < 8; i++) { const [x, z] = this.posts[i * 2 + (i > 3 ? 1 : 0)]; this.bandera(x * 1.02, .95, z * 1.02, [[128, 36, 30], [42, 68, 96], [168, 132, 58]][i % 3], 1.25, i % 3); }
  },
  bandera(x, y, z, c, s, em) { const H = 2.1 * s, pole = mesh(new THREE.CylinderGeometry(.018, .024, H, 7), this.wood, x, y + H / 2, z); const g = new THREE.PlaneGeometry(1.15 * s, .62 * s, 18, 6); g.translate(.575 * s, 0, 0); const cv = document.createElement('canvas'); cv.width = 256; cv.height = 140; const q = cv.getContext('2d'); q.fillStyle = `rgb(${c})`; q.fillRect(0, 0, 256, 140); q.fillStyle = '#cdbb8c'; if (em === 0) { q.fillRect(52, 0, 22, 140); q.fillRect(0, 59, 256, 22); } if (em === 1) { q.beginPath(); q.moveTo(20, 118); q.lineTo(70, 22); q.lineTo(120, 118); q.lineTo(98, 118); q.lineTo(70, 62); q.lineTo(42, 118); q.fill(); } if (em === 2) { q.beginPath(); q.arc(72, 70, 34, 0, 7); q.fill(); q.fillStyle = `rgb(${c})`; q.beginPath(); q.arc(84, 62, 28, 0, 7); q.fill(); } q.fillStyle = 'rgba(205,187,140,.9)'; q.fillRect(0, 0, 256, 5); q.fillRect(0, 135, 256, 5);
    q.strokeStyle='rgba(40,24,14,.75)';q.setLineDash([3,2]);q.lineWidth=1.6
    q.strokeRect(6,7,247,126)
    q.fillStyle='rgba(40,24,14,.35)';q.fillRect(6,0,3,140)
    q.globalCompositeOperation = 'destination-out'; q.beginPath(); q.moveTo(256, 20); q.lineTo(176, 70); q.lineTo(256, 120); q.fill(); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = pbr({ t: 'lino', esc: [9, 5], doble: true, key: 'ban', un: { tS: { value: t } }, frag: f => f.replace('uniform sampler2D tC,tN;', 'uniform sampler2D tC,tN,tS;').replace('diffuseColor.rgb*=cT.rgb*gan;', 'vec4 bs=texture2D(tS,vU);if(bs.a<.5)discard;diffuseColor.rgb*=cT.rgb*gan*1.1*bs.rgb;').replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=1.35;') }); const f = mesh(g, m, x, y + H - .36 * s, z); scene.add(pole, f); this.flags.push({ f, b: g.attributes.position.array.slice(), s: rand(6), k: .13 * s }); },
  castillo() {
    const st = pbr({ t: 'piedra', tri: true, esc: .22, tono: 0xb3aa9b, key: 'tri', nor: .55, rug: 1.5 }), roof = pbr({ t: 'paja', tri: true, esc: .35, tono: 0x6f7886, key: 'tri' }), dk = new THREE.MeshBasicMaterial({ color: 0x050505 }), g = new THREE.Group(); g.position.set(-15, 2.4, -60); g.scale.setScalar(1.08);
    const hill = new THREE.SphereGeometry(44, 40, 20, 0, 6.283, 0, 1.2), hp = hill.attributes.position; for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), z = hp.getZ(i), y = hp.getY(i); hp.setY(i, (y - 16) * .30 + (vnoise(x * .2 + 60, z * .2 + 60, 512) - .5) * 2.6); } hill.computeVertexNormals(); const hm = mesh(hill, pbr({ t: 'hierba', tri: true, esc: .16, tono: 0xa9ab86, key: 'tri' }), 0, -9.2, -4, false); g.add(hm);
    const add = (o, c = false) => { o.castShadow = c; g.add(o); return o; };
    const tower = (x, z, r, h, con) => { add(mesh(new THREE.CylinderGeometry(r, r * 1.1, h, 28, 6), st, x, h / 2 - 3, z)); add(mesh(new THREE.CylinderGeometry(r * 1.14, r * 1.04, 1.2, 28), st, x, h - 2.4, z)); const n = Math.round(r * 4); for (let i = 0; i < n; i++) { const a = i / n * 6.283, b = add(box(r * .72, 1.15, .42, st, x + Math.cos(a) * r * 1.09, h - 1.3, z + Math.sin(a) * r * 1.09)); b.rotation.y = -a + Math.PI / 2; } if (con) { add(mesh(new THREE.ConeGeometry(r * 1.02, r * 2.5, 28), roof, x, h - 1.6 + r * 1.25, z)); } for (let i = 0; i < 5; i++) { const a = 1.0 + i * .38 - .3, y = h * (.3 + (i * .37 % 1) * .5); const w = add(mesh(new THREE.PlaneGeometry(.26, 1.25), dk, x + Math.cos(a) * r * 1.075, y - 1.5, z + Math.sin(a) * r * 1.075)); w.rotation.y = Math.PI / 2 - a; } };
    const wall = (x, z, w, h, ry = 0) => { const q = new THREE.Group(); q.position.set(x, 0, z); q.rotation.y = ry; q.add(box(w, h, 1.6, st, 0, h / 2 - 3, 0)); for (let i = 0; i < w / 1.7; i++) q.add(box(.95, .95, .5, st, -w / 2 + i * 1.7 + .8, h - 2.55, .6)); for (let i = 0; i < w / 5; i++) q.add(box(.2, 1.1, .1, dk, -w / 2 + i * 5 + 2.5, h * .45 - 1.5, .78)); q.children.forEach(o => o.castShadow = false); g.add(q); };
    tower(-17, 0, 2.7, 13.5, 1); tower(-3.2, 1, 2.2, 14.5); tower(3.2, 1, 2.2, 14.5); tower(18, 0, 3, 13, 1); tower(9, -11, 4.2, 23); tower(-9, -13, 2.6, 19, 1); wall(-10, 0, 12, 9.5); wall(10.5, 0, 13, 9.5); wall(0, .6, 5, 11); wall(1, -14, 20, 13); const gate = add(mesh(new THREE.PlaneGeometry(2.7, 4), dk, 0, -.6, 1.45)); add(mesh(new THREE.CircleGeometry(1.35, 20, 0, Math.PI), dk, 0, 1.4, 1.45)); scene.add(g); this.cas = g;
    for (const [x, z] of [[-17, 0], [18, 0], [9, -11]]) { const p = V(x, 0, z).multiplyScalar(1.08).add(g.position); this.bandera(p.x, p.y + (z ? 21 : 17), p.z, [128, 36, 30], 2.6, 0); }
    // árboles desnudos con ramas verdaderas
    const bark = pbr({ t: 'corteza', esc: [1, 4], tono: 0x8d8378, key: 'v' }), parts = []; const br = (m, l, r, d) => { parts.push([m.clone().multiply(new THREE.Matrix4().makeScale(r, l, r)), d]); if (!d) return; const n = d > 3 ? 3 : 3; for (let k = 0; k < n; k++) { const q = m.clone().multiply(new THREE.Matrix4().makeTranslation(0, l * (k ? rand(.55, .95) : 1), 0)).multiply(new THREE.Matrix4().makeRotationY(rand(6.28))).multiply(new THREE.Matrix4().makeRotationZ(k ? rand(.45, .95) : rand(.05, .3))); br(q, l * rand(.62, .82), r * (k ? .5 : .68), d - 1); } };
    const spots = []; for (let i = 0; i < 9; i++) { const a = rand(6.28), r = rand(21, 36); if (Math.sin(a) < -.75) continue; spots.push([Math.cos(a) * r, Math.sin(a) * r]); } for (const [x, z] of spots) br(new THREE.Matrix4().makeTranslation(x, -.3, z), rand(1.6, 2.4), rand(.16, .24), 5);
    const cg = new THREE.CylinderGeometry(.62, 1, 1, 6, 1); cg.translate(0, .5, 0); const im = new THREE.InstancedMesh(cg, bark, parts.length); parts.forEach((q, i) => im.setMatrixAt(i, q[0])); im.frustumCulled = false; im.castShadow = false; scene.add(im);
  },
  fuegos() {
    const iron = pbr({ tipo: 'acero', tono: 0x4a4542, metal: .9, key: 'ac' }), fm = this.fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: this.uT, k: { value: 1 } }, vertexShader: 'attribute float s;varying vec2 u;varying float S;uniform float uT;void main(){u=uv;S=s;vec4 c=viewMatrix*modelMatrix*vec4(0.,0.,0.,1.);vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);vec3 r=normalize(cross(up,vec3(0.,0.,1.)));c.xyz+=r*position.x+up*position.y;gl_Position=projectionMatrix*c;}',
      fragmentShader: `varying vec2 u;varying float S;uniform float uT,k;${NOISE}void main(){vec2 p=vec2(u.x*2.-1.,u.y);float t=uT*1.0+S*9.;p.x+=p.y*p.y*(.23*sin(uT*1.3)+.135*sin(4.1*t)+.18);float n=fb(vec3(p.x*2.2,p.y*2.4-t*2.3,S*7.+t*.35));float n2=fb(vec3(p.x*5.,p.y*5.-t*4.2,S*3.));p.x+=(n-.5)*1.1*p.y;float w=mix(.42,.04,pow(p.y,.75))*(.8+.5*n2);float b=smoothstep(w,w*.12,abs(p.x))*smoothstep(1.,.25,p.y+(n-.45)*1.1)*smoothstep(0.,.07,u.y);b*=.45+1.1*n2;vec3 c=mix(vec3(1.,.13,.012),vec3(1.,.50,.11),smoothstep(.12,.55,b));c=mix(c,vec3(1.,.86,.52),smoothstep(.55,1.05,b));gl_FragColor=vec4(c*b*5.2*k,1.);}` });
    const g = new THREE.PlaneGeometry(1, 1); g.translate(0, .5, 0);
    const mk = (x, z, y, s, li) => { const f = new THREE.Group(); f.position.set(x, y, z); for (let i = 0; i < 2; i++) { const q = g.clone(); q.setAttribute('s', new THREE.Float32BufferAttribute(new Float32Array(4).fill(rand(5)), 1)); const m = new THREE.Mesh(q, fm); m.scale.set(s * .8, s * 1.35, 1); m.position.y = -.05 * s; m.frustumCulled = false; m.renderOrder = 6; f.add(m); m.geometry.scale(s * .8, s * 1.35, 1); m.scale.set(1, 1, 1); if (i) break; } let l = null; if (li) { l = new THREE.PointLight(0xffb06e, 6, 19, 1.5); l.position.y = .35; f.add(l); } scene.add(f); this.fires.push({ f, l, s: rand(9), b: li || 0 }); };
    [2, 6, 10, 14].forEach((i, k) => { const [x, z, a] = this.posts[i], r = 1.03, X = x * r, Z = z * r; scene.add(mesh(new THREE.CylinderGeometry(.028, .036, 2.5, 8), this.wood, X, 1.25, Z)); const c = mesh(new THREE.CylinderGeometry(.13, .07, .20, 10, 1, true), iron, X, 2.5, Z); iron.side = THREE.DoubleSide; scene.add(c); for (let j = 0; j < 6; j++) { const an = j / 6 * 6.283, b = mesh(new THREE.CylinderGeometry(.008, .008, .3, 5), iron, X + Math.cos(an) * .125, 2.58, Z + Math.sin(an) * .125); scene.add(b); } mk(X, Z, 2.52, .52, 1); });
    for (const [x, z] of [[-6.7, -3.4], [6.9, 2.6]]) { const b = new THREE.Group(); b.add(lathe([[.0, .55], [.22, .57], [.36, .72], [.40, .86], [.37, .86], [.33, .74], [.2, .62], [0, .6]], iron, 20)); for (let j = 0; j < 3; j++) { const l = mesh(new THREE.CylinderGeometry(.018, .022, 1.0, 6), iron, Math.cos(j * 2.09) * .26, .42, Math.sin(j * 2.09) * .26); l.rotation.set(Math.sin(j * 2.09) * .28, 0, -Math.cos(j * 2.09) * -.28); b.add(l); } for (let j = 0; j < 7; j++) { const lg = mesh(new THREE.CylinderGeometry(.035, .045, .5, 7), M.black, rand(-.1, .1), .84 + j * .015, rand(-.1, .1)); lg.rotation.set(Math.PI / 2 + rand(-.3, .3), 0, rand(6)); b.add(lg); } b.position.set(x, 0, z); scene.add(b); mk(x, z, .86, .92, 1.5); }
    // Una sola tanda para las seis columnas de humo. El viento desvía el
    // eje en el mundo, para que no cambie de dirección al girar la cabeza.
    const humo=new THREE.BufferGeometry(),centros=[],param=[],uv=[],indices=[]
    for(const {f,s,b} of this.fires){
      const v=centros.length/3
      for(const [u,h] of [[0,0],[1,0],[0,1],[1,1]]){
        centros.push(...f.position.toArray())
        param.push(s,b);uv.push(u,h)
      }
      indices.push(v,v+1,v+2,v+1,v+3,v+2)
    }
    humo.setAttribute('position',new THREE.Float32BufferAttribute(centros,3))
    humo.setAttribute('aFuego',new THREE.Float32BufferAttribute(param,2))
    humo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
    humo.setIndex(indices)
    const velo=new THREE.ShaderMaterial({uniforms:fm.uniforms,transparent:true,depthWrite:false,
      vertexShader:`attribute vec2 aFuego;
        uniform float uT;
        varying vec2 v;
        varying float sem;
        void main(){
          v=uv;sem=aFuego.x;
          float tam=aFuego.y;
          vec3 w=position+vec3(.56+.15*sin(uT*.84),2.23,-.24)*uv.y*tam;
          w.y+=.16*tam;
          vec4 c=modelViewMatrix*vec4(w,1.);
          c.x+=(uv.x-.5)*1.28*tam;
          gl_Position=projectionMatrix*c;
        }`,
      fragmentShader:`uniform float uT,k;
        varying vec2 v;
        varying float sem;
        ${NOISE}
        void main(){
          float y=v.y, t=uT*.64+sem*2.7;
          float x=v.x-.5+.064*sin(y*7.-t*2.)*y;
          float a=n3(vec3(x*5.,y*4.-t,sem+t*.16));
          x+=(a-.5)*(.093+y*.34);
          float w=.072+.31*y;
          float dens=1.-smoothstep(w*.16,w,abs(x));
          float n=fb(vec3(x*8.,y*6.-t*1.5,sem+a*.8));
          float mask=smoothstep(.0,.13,y)*(1.-smoothstep(.28,1.,y));
          float d=mask*dens*smoothstep(.16,.68,n)*.36;
          vec3 col=vec3(.095,.105,.125)+vec3(2.9,.76,.12)*exp(-y*8.)*k;
          gl_FragColor=vec4(col,d);
        }`})
    const penachos=new THREE.Mesh(humo,velo)
    penachos.frustumCulled=false;penachos.renderOrder=5;scene.add(penachos)
  },
  publico() {
    const P = Pack.bin.publico, L = P.h.gente, g = new THREE.Group(), all = [], pal = [0x7d6a4f, 0x74483c, 0x4c5a6a, 0x626a50, 0x87764f, 0x574c40, 0x9a8d76, 0x6a5b5e, 0x4a5650, 0x80604c, 0xa39a86, 0x4a3a30, 0x6e6250, 0x8a7a66], nT = 170; this.uP = { hA: { value: 0 }, hB: { value: 0 }, foc: { value: V() }, ten: { value: 0 } };
    for (let i = 0; i < nT; i++) { let x, y = 0, z, a; if (i < 34) { const f = i % 3; x = -3.95 + (i / 3 | 0) * .72 + rand(-.12, .12); z = -8.62 - f * .85; y = .47 + f * .42; a = Math.atan2(-x, -z); } else { let ok = 0; for (let k = 0; k < 40 && !ok; k++) { const an = rand(6.283), r = RING + .92 + Math.pow(Math.random(), 1.4) * 4.2; x = Math.cos(an) * r; z = Math.sin(an) * r; ok = !(z < -7 && Math.abs(x) < 5) && all.every(q => Math.hypot(q.x - x, q.z - z) > .46); } a = Math.atan2(-x, -z); y = 0; } all.push({ x, y, z, a: a + rand(-.22, .22), s: rand(.93, 1.06), sp: i % 10, near: Math.hypot(x, z) }); }
    // Ordenar sólo el público de pie, sin alterar las posiciones de tribuna.
    all.splice(34,all.length-34,...all.slice(34).sort((a,b)=>a.near-b.near))
    // Punta nasal medida en cada una de las diez mallas compactas de la grada.
    const nariz=[[1584,173],[1569,180],[1468,168],[1554,180],[1461,185],
                 [1598,176],[1470,162],[1632,179],[1587,175],[1452,194]]
    const frag = f => f.replace('#include <color_fragment>', `vec3 vc=vColor.rgb*vColor.rgb;float kd=vColor.a;vec3 tA=vTa,tB=vTb;diffuseColor.rgb=diffuse*(kd<.25?vc:kd<.75?vc*tA:vc*tB)*(kd<.25?.72:(.45+.62*pow(n3(vR*vec3(17.,5.,17.)+vTa*20.),1.4))*(.8+.6*fb(vR*7.)));gRug=kd<.25?.62:.75+.21*fract(5.3*vTb.r+4.9*vTa.b);
    vec3 mm=vR*1000.-vec3(0.,uNariz);
    if(kd<.25&&mm.z>-75.&&abs(mm.x)<86.&&abs(mm.y)<115.&&vColor.r>vColor.b+.06){
      // Las facciones ocupan pocos píxeles. Conservar sus volúmenes a distancia.
      float id=fract(18.7*vTa.x+4.4*vTb.z);
      float edad=smoothstep(.34,.93,fract(5.8*vTa.z+13.7*vTb.y));
      float x=abs(mm.x), y=mm.y, dx=x-(29.+4.*(id-.5));
      float mascara=smoothstep(-70.,-40.,mm.z);
      float ojo=exp(-.0033*dx*dx-.008*(y-33.)*(y-33.));
      float ceja=exp(-.0018*dx*dx-.035*(y-46.-.11*dx)*(y-46.-.11*dx));
      float pupila=exp(-.02*dx*dx-.036*(y-33.)*(y-33.));
      float labio=y+31.+3.*edad-.13*x*vGrito;
      float boca=exp(-.0016*x*x-mix(.037,.009,vGrito)*labio*labio);
      float base=exp(-.003*x*x-.022*(y+6.)*(y+6.));
      float sombra=1.-.46*ojo-.52*ceja-.44*pupila-.62*boca-.51*base;
      vec3 faz=diffuseColor.rgb*vec3(.96,.82,.77)*(.71+.42*id)*max(.17,sombra);
      faz*=1.-.35*smoothstep(.48,.83,id)*(1.-smoothstep(-44.,-8.,y-.42*x));
      float surco=exp(-.0019*(x-33.)*(x-33.)-.025*(y-19.)*(y-19.));
      faz*=1.-.29*surco*edad;
      faz=mix(faz,vec3(.19,.138,.112),edad*.46*(1.-smoothstep(-52.,-20.,y-.37*x)));
      diffuseColor.rgb=mix(diffuseColor.rgb,faz,mascara);
    }
    {float al=smoothstep(.45,.0,vR.y+(fb(vR*9.)-.5)*.4);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.08,.057,.04),al*.8);}`).replace('varying vec2 vU;', 'varying vec2 vU;varying vec3 vTa,vTb;varying float vGrito;uniform vec2 uNariz;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(vColor.a>.25)normal=bmp(normal,(pow(n3(vR*vec3(17.,5.,17.)+vTa*20.),1.6)+.4*n3(vR*vec3(38.,13.,38.)))*.030);');
    const vert = v => v.replace('varying vec3 vR;', `varying vec3 vR;varying vec3 vTa,vTb;varying float vGrito;attribute float respuesta;uniform float uT,hA,hB,ten;uniform vec3 foc;uniform vec3 sh,el;attribute vec3 aw;attribute vec4 is;attribute vec3 ia,ib;
      mat3 rA(vec3 a,float t){float c=cos(t),s=sin(t),o=1.-c;return mat3(c+a.x*a.x*o,a.y*a.x*o+a.z*s,a.z*a.x*o-a.y*s,a.x*a.y*o-a.z*s,c+a.y*a.y*o,a.z*a.y*o+a.x*s,a.x*a.z*o+a.y*s,a.y*a.z*o-a.x*s,c+a.z*a.z*o);}
      void vive(inout vec3 p,inout vec3 n){float sd=is.x,ph=is.y,bd=is.z;float hy=smoothstep(.16+sd*.36,.56+sd*.32,respuesta);
       vGrito=hy*(.7+.3*sin(uT*9.+ph));float ab=clamp((bd>.5?hB:hA)-.35-sd*.5,0.,1.);float w=abs(aw.x),sg=sign(aw.x+1e-5),f=abs(aw.y);vec3 S=vec3(sh.x*sg,sh.yz),E=vec3(el.x*sg,el.yz);
       float cl=step(.55,fract(sd*7.7)),sp=uT*(4.+sd*5.)+ph;float up=hy*(1.-cl)*smoothstep(.1,.9,hy),pal=hy*cl;
       vec3 ax=normalize(vec3(-.74*sg,-.67,0.));// Brazos en reposo asimétricos. Algunos espectadores levantan una mano al tensarse el duelo.
       float mano=fract(sd*13.+sg*.29);
       float espera=.32+.92*mano+.68*smoothstep(.78,.94,mano)*(.6+.4*sin(ph+uT*.91));
       float fl=mix(espera,.35,up)+pal*(1.35)+ab*1.5+ten*.5*step(.6,fract(sd*3.3));mat3 Rf=rA(ax,-fl*-1.*f);p=mix(p,E+Rf*(p-E),step(.02,f));n=mix(n,Rf*n,step(.02,f));
       float rz=mix(-.73+.085*sin(uT*.7+ph+sg)+.28*(mano-.5),1.75+.24*sin(sp+sg),up);rz=mix(rz,-.52,pal);rz=mix(rz,.35,ab);mat3 Rz=rA(vec3(0.,0.,1.),rz*sg*w);p=mix(p,S+Rz*(p-S),step(.02,w));n=mix(n,Rz*n,step(.02,w));
       if(pal>0.){float c=.22+.16*abs(sin(sp*1.3));mat3 Rx=rA(vec3(1.,0.,0.),-.75*pal*w);p=mix(p,S+Rx*(p-S),step(.02,w));p.x-=sg*w*f*(.13-c*.3)*pal;}
       // Cabeceos breves con una fase distinta para cada espectador.
       float ritmo=uT*(1.15+sd*.85)+ph;
       // Cambio de apoyo con los pies quietos. La grada se inclina para seguir el duelo.
       float peso=smoothstep(.12,1.28,p.y);
       float curio=smoothstep(.36,.94,sd)*ten+ab*.55;
       float edad=smoothstep(.34,.93,fract(5.8*ia.z+13.7*ib.y));
       float torso=smoothstep(.67,sh.y,p.y);
       p.z+=torso*edad*.081;
       p.y-=torso*(.051*edad+.033*ab);
       p.x*=1.+(.16*fract(sd*7.91)-.085)*torso;
       p.z+=peso*curio*.076;
       p.x+=peso*(.063*sin(ritmo*.43)+.035*(bd-.5));
       p.y-=peso*(.018*curio+.006*(1.+sin(ritmo*1.34)));
       p.z+=sin(p.x*32.+ph+ritmo)*.007*(1.-smoothstep(.45,1.,p.y))*peso;
       float gesto=.12*(sd-.5)+sin(ritmo)*.053+(.046+.09*hy)*sin(ritmo*3.)*pow(max(0.,sin(ritmo*.57)),4.);
       vec3 cuello=vec3(0.,sh.y+.08,sh.z);
       mat3 inclina=rA(vec3(1.,0.,0.),gesto*aw.z);
       p=cuello+inclina*(p-cuello);n=inclina*n;
       float yaw=is.w*aw.z*.9;mat3 Ry=rA(vec3(0.,1.,0.),yaw+sin(uT*.31+ph)*.12*aw.z);p=mix(p,Ry*p,step(.01,aw.z));n=mix(n,Ry*n,step(.01,aw.z));p.z+=aw.z*(.02+ten*.05);
       float sw=(sin(uT*(.5+sd*.6)+ph)*.022+(fract(sd*3.7)-.5)*.061)*p.y;p.x+=sw;p.z+=cos(uT*.43+ph*2.)*.014*p.y+ten*.05*p.y;p.y+=max(0.,sin(sp))*.075*up;}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 pv=position;vive(pv,objectNormal);vTa=ia;vTb=ib;').replace('#include <begin_vertex>', 'vec3 transformed=pv;vR=position;vRn=normal;vU=uv;').replace('#include <begin_vertex>\nvR=position;vRn=normal;vU=uv;', 'vec3 transformed=pv;vR=position;vRn=normal;vU=uv;');
    const dv = v => vert(v); this.crowd = { g, sets: [], all, n: nT };
    L.forEach((s, k) => { const me = all.filter(q => q.sp === k), bg = new THREE.BufferGeometry(), p = Pack.arr(P, s.p), f = new Float32Array(p.length); for (let j = 0; j < p.length; j++) f[j] = p[j] / 32767 * 2.4; bg.setAttribute('position', new THREE.BufferAttribute(f, 3)); const n4 = Pack.arr(P, s.nr), n3_ = new Float32Array(n4.length / 4 * 3); for (let j = 0; j < n4.length / 4; j++) for (let q = 0; q < 3; q++) n3_[j * 3 + q] = n4[j * 4 + q] / 127; bg.setAttribute('normal', new THREE.BufferAttribute(n3_, 3)); bg.setAttribute('color', new THREE.BufferAttribute(Pack.arr(P, s.c).slice(), 4, true)); const w = Pack.arr(P, s.w), aw = new Float32Array(w.length / 4 * 3); for (let j = 0; j < w.length / 4; j++) { aw[j * 3] = (w[j * 4] - 127.5) / 127.5; aw[j * 3 + 1] = (w[j * 4 + 1] - 127.5) / 127.5; aw[j * 3 + 2] = Math.max(0, (w[j * 4 + 2] - 127.5) / 127.5); for (let q = 0; q < 2; q++) if (Math.abs(aw[j * 3 + q]) < .03) aw[j * 3 + q] = 0; } bg.setAttribute('aw', new THREE.BufferAttribute(aw, 3)); bg.setIndex(new THREE.BufferAttribute(Pack.arr(P, s.i).slice(), 1));
      const N = me.length, is = new Float32Array(N * 4), ia = new Float32Array(N * 3), ib = new Float32Array(N * 3), c = new THREE.Color(); me.forEach((q, i) => { q.set = k; q.i = i; is.set([Math.random(), rand(6.28), Math.random() < .5 ? 1 : 0, 0], i * 4); c.set(pick(pal)); ia.set([c.r * 1.25, c.g * 1.25, c.b * 1.25], i * 3); c.set(pick(pal)); ib.set([c.r * 1.2, c.g * 1.2, c.b * 1.2], i * 3); }); bg.setAttribute('is', new THREE.InstancedBufferAttribute(is, 4)); bg.setAttribute('ia', new THREE.InstancedBufferAttribute(ia, 3)); bg.setAttribute('ib', new THREE.InstancedBufferAttribute(ib, 3));
      const respuesta=new THREE.InstancedBufferAttribute(new Float32Array(N),1)
      bg.setAttribute('respuesta',respuesta)
      const un = { ...this.uP, uNariz:{value:new THREE.Vector2(...nariz[k])}, sh: { value: V(...s.sh) }, el: { value: V(...s.el) } }, m = pbr({ vc: true, un, key: 'gente', frag, vert }); const im = new THREE.InstancedMesh(bg, m, N); me.forEach((q, i) => { _o.position.set(q.x, q.y, q.z); _o.rotation.set(0, q.a, 0); { const an = rand(.86, 1.15); _o.scale.set(q.s * an, q.s * rand(.95, 1.05), q.s * an); } _o.updateMatrix(); im.setMatrixAt(i, _o.matrix); }); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
      const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = sh => { Object.assign(sh.uniforms, un, { uT: this.uT }); sh.vertexShader = vert(sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;varying vec3 vRn;varying vec2 vU;')).replace('#include <begin_vertex>', '').replace('vec3 pv=position;vive(pv,objectNormal);', '').replace('#include <project_vertex>', '#include <project_vertex>').replace('#include <morphtarget_vertex>', ''); if (!/vec3 transformed/.test(sh.vertexShader)) sh.vertexShader = sh.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>'); sh.vertexShader = sh.vertexShader.replace('vec3 transformed=pv;', 'vec3 pv=position,qn=normal;vive(pv,qn);vTa=ia;vTb=ib;vec3 transformed=pv;'); }; d.customProgramCacheKey = () => 'gd'; im.customDepthMaterial = d; g.add(im); this.crowd.sets.push({ im, is, me, N, respuesta }); });
    scene.add(g);
  },
  apoyo(i, p, y, h) {
    this.uG.uBoot.value[i].set(p.x, p.y-h, p.z, y)
    this.contacto(i<2 ? i : i+5, p, .176, h-.046)
  },
  contacto(i, p, r, h = 0) { const c = this.uG.uCo.value[i]; if (p) c.set(p.x, Math.max(0, p.y - h), p.z, r); else c.y = 9; },
  cuantos(n) { const k = n / this.crowd.n; this.pasto.count = Math.round(430 * Math.min(1, k * 1.3)); this.pasto2.count = Math.round(34 * Math.min(1, k * 1.3)); for (const s of this.crowd.sets) s.im.count = Math.max(1, Math.round(s.N * k)); },
  vitorea(a, quien) { if (quien !== 1) this.hypeA = Math.min(1, this.hypeA + a); if (quien !== 0) this.hypeB = Math.min(1, this.hypeB + a); },
  clima() {
    this.wx = new THREE.Group(); scene.add(this.wx); const N = 2600, g = new THREE.BufferGeometry(), p = new Float32Array(N * 2 * 4); for (let i = 0; i < N; i++) { const x = rand(-1, 1), y = Math.random(), z = rand(-1, 1), s = Math.random(); p.set([x, y, z, s, x, y, z, s + 2], i * 8); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3)); g.setAttribute('q', new THREE.BufferAttribute(p, 4));
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: this.uT, c: { value: V() }, col: { value: V(.5, .56, .64) } }, vertexShader: 'attribute vec4 q;uniform float uT;uniform vec3 c;varying float a;void main(){float s=fract(q.w);float e=step(1.5,q.w);vec3 b=vec3(9.,7.,9.);vec3 p=q.xyz*vec3(9.,7.,9.);p.y=mod(q.y*7.-uT*(8.5+s*3.)+s*20.,7.);p.xz=mod(p.xz-c.xz+9.,18.)-9.+c.xz;p.y-=.1;float gust=.095+.064*sin(uT*1.3-.31*p.z);p.x-=gust*(7.-p.y);p+=vec3(gust,1.,.034)*e*(.13+.135*s);vec4 v=viewMatrix*vec4(p,1.);a=(1.-e*.85)*smoothstep(.65,2.6,-v.z)*(1.-smoothstep(5.,11.,-v.z));gl_Position=projectionMatrix*v;}', fragmentShader: 'varying float a;uniform vec3 col;void main(){gl_FragColor=vec4(col,a*.34);}' })); this.rain.frustumCulled = false; this.rain.layers.set(1); this.wx.add(this.rain);
    const M_ = 1500, h = new THREE.BufferGeometry(), r = new Float32Array(M_ * 4); for (let i = 0; i < M_; i++) r.set([rand(-1, 1), Math.random(), rand(-1, 1), Math.random()], i * 4); h.setAttribute('position', new THREE.BufferAttribute(new Float32Array(M_ * 3), 3)); h.setAttribute('q', new THREE.BufferAttribute(r, 4));
    this.uF = { uT: this.uT, c: { value: V() }, col: { value: V(1, 1, 1) }, m: { value: 0 }, px: { value: 700 } }; this.flakes = new THREE.Points(h, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.uF, vertexShader: 'attribute vec4 q;uniform float uT,m,px;uniform vec3 c;varying float a;void main(){float s=q.w;float vy=mix(.75+s*.5,.03,m);vec3 p=vec3(q.x*8.,0.,q.z*8.);p.y=mod(q.y*5.5-uT*vy+s*9.,5.5);p.x+=sin(uT*(.6+s)+s*40.)*.35+uT*mix(.35,.05,m);p.z+=cos(uT*(.5+s*.7)+s*30.)*.3;p.xz=mod(p.xz-c.xz+8.,16.)-8.+c.xz;vec4 v=viewMatrix*vec4(p,1.);a=smoothstep(.25,.9,-v.z)*smoothstep(9.,4.,-v.z)*mix(1.,.35+.65*step(.5,s),m);gl_PointSize=px*mix(.010+.014*s,.0045+.004*s,m)/max(.3,-v.z);gl_Position=projectionMatrix*v;}', fragmentShader: 'varying float a;uniform vec3 col;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(col,a*smoothstep(1.,.2,d));}' })); this.flakes.frustumCulled = false; this.flakes.layers.set(1); this.wx.add(this.flakes);
  },
  cuervos() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .16, 0, 0, -.18, -.5, 0, .02, 0, 0, .16, .5, 0, .02, 0, 0, -.18], 3)); const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uT: this.uT, fog: { value: V(.1, .1, .1) } }, vertexShader: 'attribute vec4 s;uniform float uT;void main(){float t=uT*(.10+s.x*.05)+s.y*6.283;float r=16.+s.z*20.;vec3 c=vec3(cos(t)*r+6.,30.+s.w*14.+sin(t*2.)*1.5,sin(t)*r*.6-66.);vec3 f=normalize(vec3(-sin(t),0.,cos(t)*.7)),x=normalize(cross(vec3(0.,1.,0.),f));float fl=sin(uT*(7.+s.x*3.)+s.y*50.)*smoothstep(-.2,.6,sin(uT*.6+s.y*30.));vec3 p=c+x*position.x*(1.-abs(fl)*.25)+f*position.z*1.2+vec3(0.,abs(position.x)*fl*.7,0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'uniform vec3 fog;void main(){gl_FragColor=vec4(vec3(.012)+fog*.10,1.);}' }), n = 11, im = new THREE.InstancedMesh(g, m, n), s = new Float32Array(n * 4).map(() => Math.random()); g.setAttribute('s', new THREE.InstancedBufferAttribute(s, 4)); im.frustumCulled = false; scene.add(im); this.crows = im; },
  /* ---- cambio de ambiente ---- */
  ambiente(n) {
    this.prepararPBR=true
    const a = this.am = AMBIENTES[n]; this.nom = n; const H = Pack.bin.objetos.h.cielo[a.cielo]; const t = Pack.tx['cielo_' + a.cielo] || (() => { const x = new THREE.Texture(Pack.im['cielo_' + a.cielo]); x.wrapS = THREE.RepeatWrapping; x.generateMipmaps = false; x.minFilter = x.magFilter = THREE.LinearFilter; x.colorSpace = THREE.NoColorSpace; x.flipY = false; x.needsUpdate = true; return Pack.tx['cielo_' + a.cielo] = x; })();
    const u = this.uS
    u.cubierta.value=({manana:.25,nublado:.73,niebla:.64,lluvia:.95,nieve:.51,noche:.24,ocaso:.32})[n]
    u.tormenta.value=a.lluvia||0
    u.destello.value=0
    this.rayo.visible=false
    u.pasosCielo.value=Post.q===PERFILES.ultra?12:Post.q.ao>=9?6:Post.q.ao?4:0
    u.t.value = t; u.g.value = a.giro; u.k.value = a.k; u.ton.value.set(...(a.tono || [1, 1, 1])); u.est.value = a.estrellas ? 1 : 0; const f = V(...a.niebla); u.fog.value.setRGB(f.x, f.y, f.z); u.fd.value = a.dens; scene.fog.color.setRGB(f.x, f.y, f.z); scene.fog.density = a.dens;
    const s = H.sol, c = Math.cos(a.giro), q = Math.sin(a.giro); const d = V(c * s[0] - q * s[2], 0, q * s[0] + c * s[2]).normalize().multiplyScalar(Math.cos(a.el)); d.y = Math.sin(a.el); this.sd = d; u.sd.value.copy(d); this.sun.position.copy(d).multiplyScalar(26); this.sun.color.setRGB(...a.sol); this.sun.intensity = a.solK*(a.lluvia?1.14:1.085); this.hemi.intensity = a.hemi*.86; this.hemi.color.setRGB(f.x * 1.3, f.y * 1.3, f.z * 1.3);
    if (this.envT) this.envT.dispose(); this.envT = this.pm.fromScene(this.envS, 0, .1, 100); scene.environment = this.envT.texture; scene.environmentIntensity = a.env*(a.lluvia?.91:.84); this.probePending=true;
    this.uMoja.value = a.moja; this.uLluvia.value = a.lluvia || 0; this.uG.uNie.value = a.nieve || 0; this.uG.uCh.value = .36 + a.moja * .20; this.uG.bt.value.set(...a.barro); this.rain.visible = !!a.lluvia; this.flakes.visible = !a.lluvia; this.uF.m.value = a.nieve ? 0 : 1; this.uF.col.value.set(...(a.nieve ? [.85, .9, 1] : n === 'noche' ? [1.6, .7, .2] : [f.x * 1.2, f.y * 1.1, f.z])); FX.pm.material.uniforms.c0.value.set(f.x, f.y, f.z).multiplyScalar(n === 'noche' ? 5 : 1.15); this.fm.uniforms.k.value = clamp(a.fuego * .5, .21, 1.25); this.crows.visible = n !== 'noche' && n !== 'lluvia'; this.pasto.visible = this.pasto2.visible = true; const pt = a.nieve ? 0xb8b8b4 : 0xd8d2a0; this.pasto.material.color.set(pt); this.pasto2.material.color.set(pt);
    Post.look = a.look; Post.exp = a.exp || 1; Post.sunDir.copy(d); Post.sunK = a.rayo; Post.mOut.uniforms.rc.value.set(...a.sol); Post.warm = 1; this.limpiar(); if (Snd.ambiente) Snd.ambiente(n);
  },
  update(t, dt, foco) {
    this.t = t; this.uT.value = t % 3000; climaDelCielo(this,this.uT.value); this.flotantes.update(this.uT.value,dt,this.uMoja.value); const k = Math.exp(-dt * .55); this.hypeA *= k; this.hypeB *= k; const P = this.uP; P.hA.value = damp(P.hA.value, this.hypeA, 7, dt); P.hB.value = damp(P.hB.value, this.hypeB, 7, dt); P.ten.value = damp(P.ten.value, this.tension || 0, 3, dt); if (foco) this.foco.lerp(foco, Math.min(1, dt * 3));
    this.fc=(this.fc||0)+1
    for(const {me,is,im,respuesta} of this.crowd.sets){
      // Cada simpatizante sigue el duelo y reacciona a su ritmo, incluidas las sombras.
      for(let i=0;i<im.count;i++){
        const q=me[i],j=i*4,vel=3.4+9.2*is[j]
        const y=Math.atan2(this.foco.x-q.x,this.foco.z-q.z)-q.a
        const atencion=clamp(Math.atan2(Math.sin(y),Math.cos(y)),-1,1)
        is[j+3]=damp(is[j+3],atencion,vel,dt)
        const grupo=is[j+2]>.5?P.hA.value:P.hB.value
        const r=respuesta.array[i]
        respuesta.array[i]=damp(r,grupo,grupo>r?vel:vel*.47,dt)
      }
      im.geometry.attributes.is.needsUpdate=respuesta.needsUpdate=true
    }
    const F = this.am.fuego; for (const f of this.fires) if (f.l) { const j = .82 + .18 * Math.sin(t * 13 + f.s) * Math.sin(t * 7.3 + f.s * 2) + .1 * Math.sin(t * 29 + f.s * 3); f.l.intensity = F * (this.nom==='noche'?2.94:2.45) * f.b * j; f.l.position.x = Math.sin(t * 9 + f.s) * .03; }
    for(const f of this.flags){
      if(!f.val){ondear(f,t,dt,this.am.lluvia);continue}
      const p=f.f.geometry.attributes.position
      for(let i=0;i<p.count;i++){
        const j=i*3
        p.setZ(i,f.b[j+2]+Math.sin(f.b[j]*3-t*3)*f.k*(.3-f.b[j+1]))
      }
      p.needsUpdate=true
      if(this.fc%2===0)f.f.geometry.computeVertexNormals()
    }
    this.rain.material.uniforms.c.value.copy(camera.position); this.uF.c.value.copy(camera.position); this.uF.px.value = Post.h || 700;
  }
};
