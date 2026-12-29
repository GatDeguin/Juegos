// Dibujo: escena, reflejo plano, brillo y revelado AgX.
import {particulas} from './particulas.js'
import {crearLona} from './lona.js'
import {platea} from './platea.js'
import {volumen,optica} from './optica.js'
import {foso} from './foso.js'
import {marquesina,aros} from './luces.js'
import * as T from 'three';import {bytes,json,textura,panorama,ver,geoQ} from './recursos.js';import {G,mat,mSala,mPiso,mMural,mGlobo,mPalo,mBola,mSal,mCielo} from './pintura.js';
import {radioPalo,LUGARES,ALTO,NT,NF,LW,RB,RC} from './fisica.js';import {Tablero} from './tablero.js';
T.Object3D.DEFAULT_UP.set(0,0,1);
const PANT=`varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export const CALIDAD={eco:{esc:.7,ref:.3,ms:0,bl:3},medio:{esc:.85,ref:.4,ms:2,bl:4},alto:{esc:1,ref:.5,ms:4,bl:5},ultra:{esc:1.35,ref:.65,ms:4,bl:5}};
export class Motor{
  constructor(canvas){const r=this.r=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:false});r.autoClear=false;r.outputColorSpace=T.LinearSRGBColorSpace;r.toneMapping=T.NoToneMapping;r.info.autoReset=false;this.cam=new T.PerspectiveCamera(44,16/9,.03,4000);this.cam.up.set(0,0,1);this.cr=new T.PerspectiveCamera;this.cr.matrixAutoUpdate=false;this.cr.matrixWorldAutoUpdate=false;
    this.esc=new T.Scene;this.esc.matrixWorldAutoUpdate=true;this.sedes={};this.expo=1.32;this.dim=1;this.desenfoque=0;this.q=CALIDAD.alto;this.quad=new T.Mesh(new T.PlaneGeometry(2,2));this.quad.frustumCulled=false;this.eq=new T.Scene;this.eq.add(this.quad);this.oc=new T.OrthographicCamera(-1,1,1,-1,0,1);
    const pm=(f,u)=>new T.ShaderMaterial({vertexShader:PANT,fragmentShader:'varying vec2 u;'+f,uniforms:u,depthTest:false,depthWrite:false});
    this.mBaja=pm(`uniform sampler2D t;uniform vec2 p;uniform float k;void main(){vec3 c=texture2D(t,u).rgb*4.;c+=texture2D(t,u+p*vec2(-1,-1)).rgb+texture2D(t,u+p*vec2(1,-1)).rgb+texture2D(t,u+p*vec2(-1,1)).rgb+texture2D(t,u+p).rgb;c/=8.;if(k>.5){c=min(c,vec3(14.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(.9,2.6,l);}gl_FragColor=vec4(c,1.);}`,{t:{value:null},p:{value:new T.Vector2},k:{value:0}});
    this.mSube=pm(`uniform sampler2D t;uniform vec2 p;void main(){vec3 c=vec3(0);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){float w=(i==0?2.:1.)*(j==0?2.:1.);c+=texture2D(t,u+p*vec2(i,j)).rgb*w;}gl_FragColor=vec4(c/16.,1.);}`,{t:{value:null},p:{value:new T.Vector2}});this.mSube.blending=T.AdditiveBlending;this.mSube.transparent=true;
    this.mVol=volumen()
    this.mFin=pm(`uniform sampler2D t,b;uniform float e,g,vi,tt,fu;uniform vec2 px;
vec3 agxC(vec3 x){vec3 x2=x*x,x4=x2*x2;return 15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;}
vec3 agx(vec3 c){const mat3 a=mat3(vec3(.6274,.0691,.0164),vec3(.3293,.9195,.0880),vec3(.0433,.0113,.8956));const mat3 ai=mat3(vec3(1.6605,-.1246,-.0182),vec3(-.5876,1.1329,-.1006),vec3(-.0728,-.0083,1.1187));const mat3 m=mat3(vec3(.856627153315983,.137318972929847,.11189821299995),vec3(.0951212405381588,.761241990602591,.0767994186031903),vec3(.0482516061458583,.101439036467562,.811302368396859));const mat3 mi=mat3(vec3(1.1271005818144368,-.1413297634984383,-.14132976349843826),vec3(-.11060664309660323,1.157823702216272,-.11060664309660294),vec3(-.016493938717834573,-.016493938717834257,1.2519364065950405));
 c=m*(a*c);c=max(c,1e-10);c=clamp((log2(c)+12.47393)/(4.026069+12.47393),0.,1.);
 c=clamp((c-.435)*1.17+.435,0.,1.); // contraste medio-alto
 c=agxC(c);c=mi*c;c=pow(max(vec3(0),c),vec3(2.2));c=ai*c;return clamp(c,0.,1.);}
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
${optica}
void main(){vec3 c=revelar();vec2 d=u-.5;c*=1.-vi*dot(d,d)*1.15;c*=e;c=agx(c);float l=dot(c,vec3(.2126,.7152,.0722));c=max(vec3(0.),mix(vec3(l),c,1.07));c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c+=(h(gl_FragCoord.xy+tt*37.)-.5)*g;c*=fu;gl_FragColor=vec4(c,1.);}`,{t:{value:null},b:{value:null},e:{value:1},g:{value:.022},vi:{value:.55},tt:{value:0},fu:{value:1},uSede:G.uSede,aire:{value:null},niebla:{value:0},abertura:{value:0},foco:{value:1},px:{value:new T.Vector2}});
    this.polvo=particulas(this);this.t=0;this.bolasTex={}}
  async preparar(aviso=()=>{}){const [D,B]=[await json('mallas.json'),await bytes('mallas.bin')];this.D=D;this.B=B;aviso(.2);
    this.tPista=await textura('madera-lane.webp',{rep:true,an:16});this.tPista.wrapS=T.ClampToEdgeWrapping;this.tCar=await textura('madera-app.webp',{rep:true,an:16});aviso(.3);
    for(const k of['corrientes','caucho','marea','granate','hueso','mandarina','jade'])this.bolasTex[k]=await textura(`bola-${k}.webp`,{rep:true,an:4});aviso(.4);
    this.dAce=new Uint8Array(NT*NF*4);this.tAce=new T.DataTexture(this.dAce,NT,NF);this.tAce.minFilter=this.tAce.magFilter=T.LinearFilter;this.tAce.needsUpdate=true;
    const gb=this.gBola=new T.BufferGeometry;gb.setAttribute('pi',new T.BufferAttribute(ver(B,D.bola.pos),4));gb.setAttribute('nb',new T.BufferAttribute(ver(B,D.bola.nor),4,true));const p3=new Float32Array(D.bola.n*3),p4=ver(B,D.bola.pos);for(let i=0;i<D.bola.n;i++)for(let k=0;k<3;k++)p3[i*3+k]=p4[i*4+k];gb.setAttribute('position',new T.BufferAttribute(p3,3));gb.setIndex(new T.BufferAttribute(ver(B,D.bola.idx),1));
    this.gPalo={g:this.torno(false,40),c:this.torno(true,40),gl:this.torno(false,16)};
    this.palos=[];for(let i=0;i<10;i++){const m=new T.Mesh(this.gPalo.g,mPalo(false));m.material.uniforms.uSem.value=i*3.7+1;m.frustumCulled=false;m.material.side=T.DoubleSide;this.palos.push(m);this.esc.add(m)}
    this.bola=this.nuevaBola('corrientes');this.esc.add(this.bola);this.tablero=new Tablero();this.esc.add(this.tablero.obj)}
  nuevaBola(k){const m=new T.Mesh(this.gBola,mBola(this.bolasTex[k]));m.frustumCulled=false;m.material.side=T.DoubleSide;m.userData.k=k;m.material.uniforms.uMate.value=k==='caucho'?1:k==='granate'?.12:0;return m}
  gLisa(){if(this.gl_)return this.gl_;const e=new T.SphereGeometry(RB,36,22),p=e.attributes.position,n=p.count,a=new Float32Array(n*4),b=new Float32Array(n*4);for(let i=0;i<n;i++){a.set([p.getX(i),p.getY(i),p.getZ(i),0],i*4);b.set([p.getX(i)/RB,p.getY(i)/RB,p.getZ(i)/RB,0],i*4)}e.setAttribute('pi',new T.BufferAttribute(a,4));e.setAttribute('nb',new T.BufferAttribute(b,4));return this.gl_=e}
  vestirBola(m,k){if(m.userData.k===k)return;m.userData.k=k;const t=k==='chica'?'granate':k;m.material.uniforms.uTex.value=this.bolasTex[t];m.material.uniforms.uMate.value=k==='caucho'?1:.0;m.material.uniforms.uEsc.value=k==='chica'?RC/RB:1;m.material.uniforms.uLisa.value=k==='chica'?1:0}
  torno(ch,seg){const n=seg>20?44:22,H=ALTO(ch),P=[],N=[],I=[];const zs=[];for(let j=0;j<=n;j++){const t=j/n;zs.push(H*(t<.86?t/.86*.9:.9+.1*Math.sin((t-.86)/.14*Math.PI/2)))}
    for(const z of zs){const r=Math.max(1e-5,radioPalo(Math.min(z,H*.99999),ch)),e=1e-4,dr=(radioPalo(Math.min(z+e,H),ch)-radioPalo(Math.max(z-e,0),ch))/(Math.min(z+e,H)-Math.max(z-e,0));for(let i=0;i<=seg;i++){const a=i/seg*2*Math.PI,c=Math.cos(a),s=Math.sin(a),l=Math.hypot(1,dr);P.push(r*c,r*s,z);if(z>=H*.9999)N.push(0,0,1);else N.push(c/l,s/l,-dr/l)}}
    for(let j=0;j<n;j++)for(let i=0;i<seg;i++){const a=j*(seg+1)+i,b=a+seg+1;I.push(a,a+1,b+1,a,b+1,b)}const c0=P.length/3;P.push(0,0,0);N.push(0,0,-1);for(let i=0;i<=seg;i++){P.push(P[i*3],P[i*3+1],0);N.push(0,0,-1)}for(let i=0;i<seg;i++)I.push(c0,c0+2+i,c0+1+i);
    const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setIndex(I);return g}
  async sede(n){if(!this.sedes[n])this.sedes[n]=await this.armarSede(n);if(this.act)this.act.grupo.visible=false;const s=this.act=this.sedes[n];s.grupo.visible=true;
    for(const p of this.palos){
      p.material.uniforms.uVecinos=s.uP.uPal
      p.material.uniforms.uEsfera=s.uP.uBola
    }
    G.uSede.value.set(+(n==='subsuelo'),+(n==='estacion'),+(n==='salina'));
    G.uOpal.value.set(...(n==='estacion'?[.72,.93,1]:n==='salina'?[1,.49,.20]:[1,.64,.34]));
    G.uEnv.value=s.env;G.uEnvP.value.set(...s.envP);G.uBox0.value.set(...s.box[0]);G.uBox1.value.set(...s.box[1]);G.uCaja.value=n==='salina'?0:1;this.tablero.sede(n);G.uLuzC.value.set(...(n==='salina'?[.9,.62,.38]:n==='estacion'?[1,1.05,.95]:[1.1,.95,.78]));return s}
  async armarSede(n){const J=await json(n+'.json'),B=await bytes(n+'.bin'),g=new T.Group;const s={n,J,grupo:g,box:n==='estacion'?[[-5.4,-10,0],[5.4,17.42,5.2]]:[[-6.85,-9,0],[6.85,17.42,3.05]],envP:[0,-1.4,1.2]};s.env=await panorama(n+'-env.webp',8);
    const m=J.malla,geo=geoQ(B,m);geo.setAttribute('nc',new T.BufferAttribute(ver(B,m.nor),4,true));geo.setAttribute('lm',new T.BufferAttribute(ver(B,m.uv),2,true));s.sala=new T.Mesh(geo,mSala(await textura(n+'-sala.webp',{an:4}),J.R));s.sala.frustumCulled=false;g.add(s.sala);
    const pu=this.uPiso={uPista:{value:this.tPista},uCarrera:{value:this.tCar},uLuz:{value:await textura(n+'-piso.webp',{mip:false})},uRefl:{value:null},uAceite:{value:this.tAce},uZona:{value:new T.Vector4(...J.piso)},uR:{value:J.R},uN:{value:n==='subsuelo'?3:n==='estacion'?1:0},uVerAceite:{value:0},uAlto:{value:900},uFocal:{value:900},uDim:{value:1},uSal:{value:n==='salina'?1:0},uGuia:{value:0},uGX:{value:0},uGA:{value:0},uFlecha:{value:99},uPal:{value:Array.from({length:20},()=>new T.Vector3(0,0,-9))},uBola:{value:new T.Vector4(0,0,-9,0)},uPies:{value:Array.from({length:4},()=>new T.Vector4(0,0,0,0))}};s.uP=pu;
    const [x0,x1,y0,y1]=J.piso,Q=[],Ix=[],re=(a,b,c,d)=>{const k=Q.length/3;Q.push(a,c,0,b,c,0,b,d,0,a,d,0);Ix.push(k,k+1,k+2,k,k+2,k+3)},ax=n==='salina'?.78:x1;re(-ax,ax,n==='salina'?-4.7:y0,0);for(let i=-pu.uN.value;i<=pu.uN.value;i++)re(i*1.8-LW/2,i*1.8+LW/2,0,19.25);const pg=new T.BufferGeometry;pg.setAttribute('position',new T.Float32BufferAttribute(Q,3));pg.setIndex(Ix);s.piso=new T.Mesh(pg,mPiso(pu));s.piso.frustumCulled=false;g.add(s.piso);
    const mv=J.mural[0],X=mv.map(p=>p[0]),Z=mv.map(p=>p[2]),mg=new T.PlaneGeometry(Math.max(...X)-Math.min(...X),Math.max(...Z)-Math.min(...Z));mg.rotateX(Math.PI/2);s.mural=new T.Mesh(mg,mMural({uTex:{value:await textura(`mural-${n}.webp`,{an:8})},uLuz:{value:await textura(n+'-mural.webp',{mip:false})},uR:{value:J.R},uEm:{value:n==='subsuelo'?.33:n==='estacion'?.35:.12},uDim:{value:1}}));s.mural.position.set(0,mv[0][1],(Math.max(...Z)+Math.min(...Z))/2);s.mural.frustumCulled=false;g.add(s.mural);
    if(n!=='salina'){
      marquesina(s);foso(s)
      s.platea=platea(this,s)
    }
    if(J.globes.length)aros(s)
    if(J.globes.length){const ig=new T.SphereGeometry(1,28,18);const im=new T.InstancedMesh(ig,mGlobo(),J.globes.length),ib=new Float32Array(J.globes.length);J.globes.forEach((q,i)=>{im.setMatrixAt(i,new T.Matrix4().makeScale(q[3],q[3],q[3]).setPosition(q[0],q[1],q[2]));ib[i]=q[4]});ig.setAttribute('ib',new T.InstancedBufferAttribute(ib,1));im.frustumCulled=false;s.globos=im;g.add(im)}
    if(J.pins.length){const im=new T.InstancedMesh(this.gPalo.gl,mPalo(false,true),J.pins.length);im.material.side=T.DoubleSide;J.pins.forEach((p,i)=>im.setMatrixAt(i,new T.Matrix4().makeTranslation(p[0],p[1],0)));im.frustumCulled=false;s.otros=im;g.add(im)}
    s.bolas=J.balls.map(b=>{const o=this.nuevaBola(b[0]);o.geometry=this.gLisa();o.frustumCulled=true;o.position.set(b[1],b[2],b[3]);o.quaternion.set(b[5],b[6],b[7],b[4]);g.add(o);return o});
    if(n==='salina'){s.lona=crearLona(s.mural);s.sal=new T.Mesh(new T.PlaneGeometry(7000,7000),mSal({uRefl:{value:null},uBrisa:{value:0},uDim:{value:1}}));s.sal.position.z=-.14;s.sal.frustumCulled=false;g.add(s.sal);s.cielo=new T.Mesh(new T.SphereGeometry(10,48,24),mCielo({uTex:{value:await textura('salina-cielo.webp',{mip:false,rep:true})},uDim:{value:1},uTarde:{value:0}}));s.cielo.frustumCulled=false;s.cielo.renderOrder=-5;g.add(s.cielo)}
    s.sondas=J.probes;s.ys=J.ys;s.zs=J.zs;for(const o of s.bolas)this.ambiente2(s,o.position,o.material.uniforms.uAC.value);if(s.otros)this.ambiente2(s,new T.Vector3(0,18.4,.2),s.otros.material.uniforms.uAC.value);this.esc.add(g);return s}
  ambiente(p,out){return this.ambiente2(this.act,p,out)}
  ambiente2(s,p,out){if(!s)return;const f=(a,v)=>{let i=0;while(i<a.length-2&&v>a[i+1])i++;return [i,Math.min(1,Math.max(0,(v-a[i])/(a[i+1]-a[i])))]},[i,u]=f(s.ys,p.y),[k,w]=f(s.zs,p.z);for(let d=0;d<6;d++)for(let c=0;c<3;c++){const q=(a,b)=>s.sondas[a][b][d][c];out[d].setComponent(c,((q(k,i)*(1-u)+q(k,i+1)*u)*(1-w)+(q(k+1,i)*(1-u)+q(k+1,i+1)*u)*w)*this.dim)}return out}
  calidad(k){this.q=CALIDAD[k]||CALIDAD.alto;this.nq=k;this.w=0;this.tam()}
  tam(W=innerWidth,H=innerHeight){const pr=Math.min(devicePixelRatio||1,this.q===CALIDAD.ultra?2:1.25),w=Math.max(2,Math.round(W*pr*this.q.esc*(this.adap||1))),h=Math.max(2,Math.round(H*pr*this.q.esc*(this.adap||1)));if(w===this.w&&h===this.h)return;this.w=w;this.h=h;this.r.setPixelRatio(1);this.r.setSize(w,h,false);this.cam.aspect=W/H;for(const k of['rA','rR','rV','rSal'])this[k]?.dispose();this.rSal=null;this.rB?.forEach(r=>r.dispose());
    const HF={type:T.HalfFloatType,format:T.RGBAFormat,colorSpace:T.LinearSRGBColorSpace};const escala=this.q===CALIDAD.medio?5:3;
    this.rV=this.q===CALIDAD.eco?null:new T.WebGLRenderTarget(Math.ceil(w/escala),Math.ceil(h/escala),{...HF,depthBuffer:false});
    this.rA=new T.WebGLRenderTarget(w,h,{...HF,samples:this.q.ms,minFilter:T.LinearFilter});this.rR=new T.WebGLRenderTarget(Math.max(1,Math.round(w*this.q.ref)),Math.max(1,Math.round(h*this.q.ref)),{...HF,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter});this.rB=[];let a=w>>1,b=h>>1;for(let i=0;i<this.q.bl;i++){this.rB.push(new T.WebGLRenderTarget(Math.max(1,a),Math.max(1,b),{...HF,depthBuffer:false,minFilter:T.LinearFilter}));a>>=1;b>>=1}}
  pase(m,rt){this.quad.material=m;this.r.setRenderTarget(rt);this.r.render(this.eq,this.oc)}
  aceite(a){if(this.va===a.version&&this.ra===a)return;this.va=a.version;this.ra=a;for(let i=0;i<a.g.length;i++)this.dAce[i*4]=Math.min(255,a.g[i]*255);this.tAce.needsUpdate=true}
  dibujar(dt=0,destino=null){const r=this.r,c=this.cam,s=this.act;this.t+=dt;if(!s)return;const h=this.h;c.updateProjectionMatrix();c.updateMatrixWorld(true);this.polvo(this.reloj??this.t,this.q===CALIDAD.eco)
    s.lona?.(this.reloj??this.t,this.viento)
    const enPie=s.contar?.(this.palos)
    s.platea?.(this.reloj??this.t,this.impacto??-1,this.bola.visible?this.bola.position:null,this.q===CALIDAD.eco,enPie)
    this.esc.updateMatrixWorld(true);G.uT.value=(this.reloj??this.t)%1000;G.uPotencia.value=this.dim;G.uOjo.value.setFromMatrixPosition(c.matrixWorld);
    const u=s.uP;for(let i=0;i<10;i++){const p=this.palos[i],A=u.uPal.value[i*2],B=u.uPal.value[i*2+1];if(!p.visible){A.z=B.z=-9;continue}const k=this.chico?.63:1;A.set(0,0,.115*k).applyMatrix4(p.matrixWorld);B.set(0,0,.33*k).applyMatrix4(p.matrixWorld);this.ambiente(A,p.material.uniforms.uAC.value)}
    const b=this.bola;if(b.visible){const rr=b.userData.k==='chica'?RC:RB;u.uBola.value.set(b.position.x,b.position.y,b.position.z,rr);this.ambiente(b.position,b.material.uniforms.uAC.value)}else u.uBola.value.w=0;
    s.sala.material.uniforms.uDim.value=this.dim;if(s.globos)s.globos.material.uniforms.uDim.value=this.dimG??1;u.uAlto.value=h*this.q.ref;u.uFocal.value=h*this.q.ref/(2*Math.tan(c.fov*Math.PI/360));r.info.reset();
    // En el barrido, la carcasa del mural tapa la parte alta del elevador.
    // Usar el mismo límite en ambos pases evita palos suspendidos en el barniz.
    G.uCorte.value=this.maquina?.visible?.6:-9
    // El agua de la salina está 14 cm por debajo de la pista. Cada plano
    // tiene su propio ojo reflejado. En Eco se comparte el pase de la pista.
    const R=this.cr, S=new T.Matrix4().makeScale(1,1,-1)
    R.projectionMatrix.copy(c.projectionMatrix)
    R.projectionMatrixInverse.copy(c.projectionMatrixInverse)
    const ojo=G.uOjo.value.clone()
    const reflejar=(altura,destino)=>{
      G.uPlano.value=altura
      S.elements[14]=2*altura
      R.matrixWorld.copy(S).multiply(c.matrixWorld)
      R.matrixWorldInverse.copy(c.matrixWorldInverse).multiply(S)
      G.uOjo.value.z=2*altura-ojo.z
      r.setRenderTarget(destino);r.clear();r.render(this.esc,R)
    }
    G.uRef.value=1;s.piso.visible=false
    r.setClearColor(0,1)
    if(s.sal)s.sal.visible=false
    reflejar(0,this.rR)
    if(s.sal){
      const sal=s.sal.material.uniforms
      sal.uBrisa.value=this.viento||0
      this.ambiente(new T.Vector3(0,4,.5),sal.uAC.value)
      if(this.q!==CALIDAD.eco){
        this.rSal??=this.rR.clone()
        reflejar(s.sal.position.z,this.rSal)
      }
      s.sal.visible=true;sal.uRefl.value=(this.rSal??this.rR).texture
    }
    G.uPlano.value=0;G.uRef.value=0;G.uOjo.value.copy(ojo);s.piso.visible=true
    u.uRefl.value=this.rR.texture
    r.setRenderTarget(this.rA);r.clear();r.render(this.esc,c);u.uRefl.value=null;if(s.sal)s.sal.material.uniforms.uRefl.value=null;
    let a=this.rA.texture,aw=this.w,ah=this.h;this.rB.forEach((t,i)=>{this.mBaja.uniforms.t.value=a;this.mBaja.uniforms.p.value.set(1/aw,1/ah);this.mBaja.uniforms.k.value=i?0:1;this.pase(this.mBaja,t);a=t.texture;aw=t.width;ah=t.height});
    for(let i=this.rB.length-1;i>0;i--){const f=this.rB[i];this.mSube.uniforms.t.value=f.texture;this.mSube.uniforms.p.value.set(1/f.width,1/f.height);this.pase(this.mSube,this.rB[i-1])}
    const F=this.mFin.uniforms;
    if(this.rV){
      const v=this.mVol.uniforms;
      v.escena.value=this.rA.texture;
      v.rayos.value.extractRotation(c.matrixWorld).multiply(c.projectionMatrixInverse);
      this.pase(this.mVol,this.rV)
    }
    F.niebla.value=this.rV?1:0;
    F.aire.value=this.rV?.texture??null;
    F.abertura.value=(this.q===CALIDAD.alto||this.q===CALIDAD.ultra)?this.desenfoque*this.h/720:0;
    F.foco.value=this.foco??1;
    F.px.value.set(1/this.w,1/this.h);
    F.t.value=this.rA.texture;F.b.value=this.rB[0].texture;F.e.value=this.expo*(s.n==='estacion'?.80:s.n==='salina'?.82:1);F.tt.value=(this.reloj??this.t)%7;this.pase(this.mFin,destino);r.setRenderTarget(null)}
}
