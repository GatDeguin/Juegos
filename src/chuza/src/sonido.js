// Sonido sintetizado. Cada choque suena según masa, velocidad y lugar; la sala cambia la cola.
const cl=(v,a,b)=>Math.min(b,Math.max(a,v)),rnd=(a=0,b=1)=>a+Math.random()*(b-a);
export class Sonido{
  constructor(){this.on=false;this.vol=.9;this.volMus=.5;this.oido={x:0,y:-3.7,z:1.6};this.sede='subsuelo';this.voces=0}
  iniciar(Ctx=self.AudioContext,ctx){if(this.c)return this.c.resume?.();const c=this.c=ctx||new Ctx({latencyHint:'interactive'});const m=this.m=c.createGain();m.gain.value=this.vol;const k=c.createDynamicsCompressor();k.threshold.value=-9;k.knee.value=10;k.ratio.value=4;k.attack.value=.003;k.release.value=.18;const l2=c.createDynamicsCompressor();l2.threshold.value=-4;l2.knee.value=0;l2.ratio.value=20;l2.attack.value=.001;l2.release.value=.08;const lim=c.createGain();lim.gain.value=.70;m.connect(k).connect(l2).connect(lim).connect(c.destination);this.sal=lim;
    this.seco=c.createGain();this.seco.connect(m);this.env=c.createGain();this.env.gain.value=.5;this.rev=c.createConvolver();this.env.connect(this.rev);this.gr=c.createGain();this.rev.connect(this.gr).connect(m);this.amb=c.createGain();this.amb.gain.value=.5;this.amb.connect(m);this.mus=c.createGain();this.mus.gain.value=0;
    const am=c.createBiquadFilter();am.type='bandpass';am.frequency.value=1150;am.Q.value=.55;this.mus.connect(am);const mg=c.createGain();mg.gain.value=1.5;am.connect(mg);mg.connect(m);mg.connect(this.env);
    this.ruido=this.buf(2.5,(i,n,sr)=>rnd(-1,1));let b=0;this.marron=this.buf(4,()=>{b=(b+.02*rnd(-1,1))/1.02;return b*3.2});
    const modal=(dur,F,cl_,ru)=>this.buf(dur,(i,n,sr)=>{const t=i/sr;let s=0;for(const [f,a,d] of F)s+=a*Math.sin(2*Math.PI*f*t+f)*Math.exp(-t/d);s+=ru*rnd(-1,1)*Math.exp(-t/cl_);return s*Math.min(1,i/12)});
    this.B={palo:[],bola:[],madera:[],flap:[],paso:[]};
    for(let i=0;i<14;i++){const q=rnd(.90,1.12);this.B.palo.push(modal(.32,[[690*q,.35,.045],[1290*q*rnd(.97,1.03),.6,.050],[2140*q*rnd(.96,1.04),.42,.034],[3370*q,.25,.020],[5100*q,.12,.010]],.0035,.75))}
    for(let i=0;i<8;i++){const q=rnd(.92,1.08);this.B.bola.push(modal(.4,[[178*q,.55,.060],[415*q,.55,.055],[930*q,.65,.048],[1610*q,.42,.034],[2750*q,.22,.016]],.006,.9))}
    for(let i=0;i<8;i++){const q=rnd(.88,1.14);this.B.madera.push(modal(.35,[[145*q,.7,.055],[322*q,.45,.050],[760*q,.24,.030],[1500*q,.10,.016]],.008,.35))}
    for(let i=0;i<8;i++){const q=rnd(.85,1.2);this.B.flap.push(modal(.06,[[2300*q,.35,.006],[4100*q,.25,.004]],.003,.8))}
    for(let i=0;i<5;i++){const q=rnd(.9,1.1);this.B.paso.push(modal(.16,[[92*q,.8,.028],[210*q,.3,.02]],.012,.22))}
    // Transitorio de la chapa del pin y resonancia del tablero.
    this.B.tablero=[.93,1,1.09].map(q=>modal(.46,[[77*q,.65,.096],[126*q,.48,.071],[267*q,.23,.052],[611*q,.1,.023]],.005,.24))
    this.B.click=[.94,1.07].map(q=>modal(.09,[[1570*q,.36,.013],[2930*q,.59,.010],[4530*q,.16,.007]],.002,.89))
    // rodadura: dos capas continuas
    const lazo=(bf,f,q,tipo='bandpass')=>{const s=c.createBufferSource();s.buffer=bf;s.loop=true;const fl=c.createBiquadFilter();fl.type=tipo;fl.frequency.value=f;fl.Q.value=q;const g=c.createGain();g.gain.value=0;const p=c.createStereoPanner();s.connect(fl).connect(g).connect(p);p.connect(this.seco);p.connect(this.env);s.start();return {s,fl,g,p}};
    this.rg=lazo(this.marron,190,.7);this.rs=lazo(this.ruido,2600,.8);this.rm=lazo(this.ruido,520,1.1);
    // Aire con posiciones independientes. Tiempos de modulación y filtros
    // distintos para no centrar todo el murmullo detrás de la bola.
    this.sala=[-1,1].map(lado=>{
      const m=lazo(this.marron,lado<0?480:690,1.65)
      m.p.pan.value=lado*.71;m.s.playbackRate.value=lado<0?.94:1.08
      m.p.disconnect();m.p.connect(this.amb);m.p.connect(this.env)
      return m
    })
    // ambiente
    const a=lazo(this.marron,140,.4,'lowpass');a.p.disconnect();a.p.connect(this.amb);a.g.gain.value=.16;this.aire=a;const v=lazo(this.ruido,420,.35);v.p.disconnect();v.p.connect(this.amb);v.g.gain.value=.012;this.viento=v;const mu=lazo(this.ruido,520,1.4);mu.p.disconnect();mu.p.connect(this.amb);mu.g.gain.value=.0;this.murm=mu;
    this.lugar(this.sede);this.on=true;this.prox=c.currentTime+6;this.pm=c.currentTime+.3;this.im=0}
  buf(d,f){const c=this.c,n=Math.round(d*c.sampleRate),b=c.createBuffer(1,n,c.sampleRate),x=b.getChannelData(0);let p=0;for(let i=0;i<n;i++){x[i]=f(i,n,c.sampleRate);p=Math.max(p,Math.abs(x[i]))}for(let i=0;i<n;i++)x[i]/=p||1;return b}
  lugar(s){this.sede=s;if(!this.c)return;const c=this.c,[dur,dec,lp,g]={subsuelo:[1.1,.24,.38,.36],estacion:[3.2,.78,.55,.55],salina:[.25,.04,.3,.10]}[s],n=Math.round(dur*c.sampleRate),b=c.createBuffer(2,n,c.sampleRate);for(let k=0;k<2;k++){const x=b.getChannelData(k);let l=0;for(let i=0;i<n;i++){const t=i/c.sampleRate;const f=lp*Math.exp(-t*1.1)+.04;l+=f*(rnd(-1,1)-l);x[i]=l*Math.exp(-t/dec)*(i<200?i/200:1)}if(s==='estacion')for(const t0 of[.021,.034,.052,.077]){const o=Math.round((t0+k*.003)*c.sampleRate);for(let j=0;j<40;j++)x[o+j]+=.35*(1-j/40)*rnd(.5,1)}}this.rev.buffer=b;this.gr.gain.value=g*2.6;
    const t=c.currentTime;for(const m of this.sala)m.g.gain.setTargetAtTime(s==='salina'?0:s==='estacion'?.071:.095,t,.33);this.aire.g.gain.setTargetAtTime(s==='salina'?.03:.17,t,.4);this.viento.g.gain.setTargetAtTime(s==='salina'?.09:.01,t,.4);this.murm.g.gain.setTargetAtTime(s==='subsuelo'?.02:s==='estacion'?.008:0,t,.4)}
  volumen(v){this.vol=v;if(this.m)this.m.gain.setTargetAtTime(v,this.c.currentTime,.05)}
  lug(x,y,z=0){const o=this.oido,d=Math.hypot(x-o.x,y-o.y,z-o.z);return {pan:cl((x-o.x)/Math.max(1.6,d)*1.1,-.85,.85),g:1/(1+d*.13),lp:cl(15000/(1+d*.05),2500,16000)}}
  toca(b,{g=1,r=1,x=0,y=0,seco=1,env=1,t=0}={}){if(!this.on||!b||this.voces>42)return;const c=this.c,s=c.createBufferSource(),a=c.createGain(),p=c.createStereoPanner(),l=this.lug(x,y);s.buffer=b;s.playbackRate.value=r;a.gain.value=g*l.g;p.pan.value=l.pan;const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=l.lp;s.connect(f).connect(a).connect(p);const w=c.createGain();w.gain.value=seco;p.connect(w).connect(this.seco);const e=c.createGain();e.gain.value=env;p.connect(e).connect(this.env);this.voces++;s.onended=()=>{this.voces--};s.start(c.currentTime+t)}
  uno(k){const a=this.B?.[k];return a?a[Math.random()*a.length|0]:null}
  choque(q,chico){const f=q.f,g=cl(Math.pow(f/5.0,1.25),.02,1.6)*1.45;const k=q.tipo;
    if(f>1.7&&this.voces<26){
      if(k==='bola'||k==='madera')this.toca(this.uno('tablero'),{g:g*(k==='bola'?.42:.19),x:q.x,y:q.y,r:chico?1.34:.96,env:.76,t:.005})
      if(k==='palo'||k==='bola')this.toca(this.uno('click'),{g:g*.24,x:q.x,y:q.y,r:chico?1.26:.9+.018*f,env:.6,t:.001})
    }
    this.toca(this.uno(k),{g:g*(k==='bola'?1.25:k==='palo'?.9:.55),r:(k==='madera'?1:.95+f*.012)*(chico?1.38:1)*rnd(.97,1.03),x:q.x,y:q.y,env:1.1})}
  apoyo(f,x,y,masa=6.8){
    const carga=Math.sqrt(masa/6.8),tono=1+.55*(1-carga)
    this.toca(this.uno('madera'),{g:cl(f*.62*carga,.04,1.2),r:tono*cl(1.04-f*.11,.7,1.05),x,y,env:.8})
    if(f>.68)this.toca(this.uno('bola'),{g:Math.min(.34,(f-.5)*.26*carga),r:.68*tono,x,y})
  }
  pozo(x){this.toca(this.uno('madera'),{g:1.1,r:.52,x,y:20});this.toca(this.uno('madera'),{g:.5,r:.8,x,y:20,t:.09})}
  rodar(s){if(!this.on)return;const t=this.c.currentTime,G=(n,v)=>n.g.gain.setTargetAtTime(v,t,.035);if(!s){G(this.rg,0);G(this.rs,0);G(this.rm,0);return}
    const v=Math.hypot(s.vx,s.vy),l=this.lug(s.x,s.y),peso=Math.sqrt(s.b.m/6.8),k=cl(v/8,0,1.3)*l.g*peso,oil=s.canaleta?0:(s.aceite??0),ap=s.z<s.R+.004||s.canaleta?1:0,e=cl((s.desl||0)/3,0,1);
    G(this.rg,ap*k*(.15+(1-oil)*.34)*(s.canaleta?1.7:1));this.rg.fl.frequency.setTargetAtTime((s.canaleta?300:(105+v*13+(1-oil)*55)*(1+.55*(1-peso))),t,.05);
    G(this.rs,ap*k*(oil*.020+(1-oil)*e*.055));this.rs.fl.frequency.setTargetAtTime(1500+v*170,t,.05);G(this.rm,ap*k*(1-oil)*(.03+.09*e));this.rm.fl.frequency.setTargetAtTime(s.canaleta?760:360+v*22,t,.05);
    const rpm=v/Math.max(.035,s.R)
    this.rg.s.playbackRate.setTargetAtTime(cl(.45+rpm*.008,.45,1.7),t,.04)
    this.rm.s.playbackRate.setTargetAtTime(cl(.51+rpm*.007,.5,1.5),t,.04)
    for(const n of[this.rg,this.rs,this.rm])n.p.pan.setTargetAtTime(l.pan,t,.04)}
  flap(){this.toca(this.uno('flap'),{g:.30,r:rnd(.9,1.15),x:0,y:5,env:.7})}
  paso(f=1){this.toca(this.uno('paso'),{g:.55*f,r:rnd(.92,1.08),x:this.oido.x,y:this.oido.y,env:.5})}
  tela(f=1){this.silbo({f0:1400,f1:2600,d:.20,g:.05*f,q:.7})}
  silbo({f0=800,f1=1200,d=.3,g=.1,q=1,x=this.oido.x,y=this.oido.y,at=.3}){if(!this.on)return;const c=this.c,t=c.currentTime,s=c.createBufferSource();s.buffer=this.ruido;const f=c.createBiquadFilter();f.type='bandpass';f.Q.value=q;f.frequency.setValueAtTime(f0,t);f.frequency.linearRampToValueAtTime(f1,t+d);const a=c.createGain();a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(g,t+d*at);a.gain.linearRampToValueAtTime(0,t+d);s.connect(f).connect(a);a.connect(this.seco);a.connect(this.env);s.start(t,rnd(0,1.5),d+.05)}
  motor(d=1.8){if(!this.on)return;const c=this.c,t=c.currentTime,o=c.createOscillator(),o2=c.createOscillator(),g=c.createGain(),f=c.createBiquadFilter();o.type='sawtooth';o.frequency.setValueAtTime(46,t);o.frequency.linearRampToValueAtTime(58,t+d*.4);o.frequency.linearRampToValueAtTime(44,t+d);o2.type='square';o2.frequency.value=97;f.type='lowpass';f.frequency.value=330;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.055,t+.12);g.gain.setValueAtTime(.055,t+d-.15);g.gain.linearRampToValueAtTime(0,t+d);o.connect(f);o2.connect(f);f.connect(g);g.connect(this.seco);g.connect(this.env);o.start(t);o2.start(t);o.stop(t+d);o2.stop(t+d);this.toca(this.uno('madera'),{g:.6,r:.8,x:0,y:18});this.toca(this.uno('madera'),{g:.7,r:.7,x:0,y:18,t:d-.1})}
  // sala: aplausos y murmullos en proporción a lo que pasó
  publico(n,tono){if(!this.on||this.sede==='salina')return;const c=this.c;const N=Math.round(n*46);for(let i=0;i<N;i++){const t=rnd(0,1.3+n)*Math.pow(Math.random(),.35),k=this.uno('flap');const s=c.createBufferSource();s.buffer=k;s.playbackRate.value=rnd(.30,.5);const g=c.createGain();g.gain.value=rnd(.02,.07)*n;const p=c.createStereoPanner();p.pan.value=rnd(-.9,.9);s.connect(g).connect(p);p.connect(this.env);p.connect(this.seco);s.start(c.currentTime+.15+t)}
    if(tono)this.coro(tono,n)}
  coro(t,n){const c=this.c,t0=c.currentTime+.05;for(let i=0;i<5;i++){const o=c.createOscillator();o.type='sawtooth';const f=rnd(110,240);o.frequency.setValueAtTime(f*(t>0?.96:1.08),t0);o.frequency.linearRampToValueAtTime(f*(t>0?1.12:.82),t0+.7);const a=c.createBiquadFilter();a.type='bandpass';a.frequency.value=t>0?760:480;a.Q.value=3.2;const g=c.createGain();g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(.022*n,t0+.12+i*.02);g.gain.linearRampToValueAtTime(0,t0+.75+i*.05);const p=c.createStereoPanner();p.pan.value=rnd(-.8,.8);o.connect(a).connect(g).connect(p).connect(this.env);p.connect(this.seco);o.start(t0);o.stop(t0+1)}}
  ui(k=1){this.toca(this.uno('flap'),{g:.45,r:.55*k,x:this.oido.x,y:this.oido.y,env:.35})}
  subte(){if(!this.on)return;const c=this.c,t=c.currentTime,s=c.createBufferSource();s.buffer=this.marron;s.loop=true;const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=95;const g=c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(this.sede==='estacion'?.95:.6,t+4);g.gain.linearRampToValueAtTime(0,t+9.5);const p=c.createStereoPanner();p.pan.setValueAtTime(-.8,t);p.pan.linearRampToValueAtTime(.8,t+9);s.connect(f).connect(g).connect(p).connect(this.amb);s.start(t);s.stop(t+10);this.temblor?.()}
  paso_(dt){if(!this.on)return;const t=this.c.currentTime;if(t>this.prox){this.prox=t+rnd(7,17);const r=Math.random();if(this.sede==='salina')this.viento.g.gain.setTargetAtTime(rnd(.04,.14),t,2.5);else if(r<.22)this.subte();else if(r<.6&&this.sede==='subsuelo')this.toca(this.uno('flap'),{g:.16,r:rnd(1.4,1.9),x:rnd(-5,5),y:-8,env:1.4});else for(let i=0;i<5;i++)this.toca(this.uno('palo'),{g:.10,r:rnd(.85,1),x:rnd(3,6)*(r>.8?1:-1),y:18,t:rnd(0,.3),seco:.3,env:1.5})}
    if(this.sede!=='salina')this.sala.forEach((m,i)=>{
      const swell=.5+.5*Math.sin(t*(i?.71:1.07)+i*2.2+Math.sin(t*.39))
      m.g.gain.setTargetAtTime((this.sede==='estacion'?.064:.085)*(.62+swell*.8),t,.22)
      m.fl.frequency.setTargetAtTime(310+350*swell+120*i,t,.24)
    })
    const q=this.quiero=this.sede==='subsuelo'?(this.musica??0)*this.volMus*.34:0;this.mus.gain.setTargetAtTime(q,t,.5);if(q>0||this.menu)while(this.pm<t+.35)this.compas()}
  // radio vieja: piano eléctrico, contrabajo y escobillas
  nota(f,t,d,g,tipo){const c=this.c,o=c.createOscillator(),a=c.createGain();a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(g,t+.008);a.gain.exponentialRampToValueAtTime(.0008,t+d);if(tipo==='ep'){const m=c.createOscillator(),mg=c.createGain();m.frequency.value=f*2;mg.gain.setValueAtTime(f*1.1,t);mg.gain.exponentialRampToValueAtTime(1,t+.45);m.connect(mg).connect(o.frequency);m.start(t);m.stop(t+d)}else if(tipo==='vb'){const m=c.createOscillator(),mg=c.createGain();m.frequency.value=f*4;mg.gain.setValueAtTime(f*.8,t);mg.gain.exponentialRampToValueAtTime(.5,t+.12);m.connect(mg).connect(o.frequency);m.start(t);m.stop(t+d)}else o.type='triangle';o.frequency.value=f;o.connect(a).connect(this.mus);o.start(t);o.stop(t+d+.02)}
  compas(){const A=[[38,[60,64,65,69]],[43,[59,64,65,69]],[36,[59,62,64,67]],[45,[58,61,64,67]],[41,[57,60,64,67]],[46,[58,62,65,69]],[40,[56,62,64,67]],[45,[55,61,64,70]]],n=60/88,[b,ac]=A[this.im%8],t=this.pm,H=m=>440*Math.pow(2,(m-69)/12);this.nota(H(b),t,.9,.34);this.nota(H(b+7),t+n*2,.7,.26);if(Math.random()<.5)this.nota(H(b+(Math.random()<.5?12:10)),t+n*3.66,.3,.18);
    for(const [k,d] of [[0,1.5],[1.66,.9]])if(k===0||Math.random()<.7)ac.forEach((q,i)=>this.nota(H(q),t+n*k+i*.008,d,.065,'ep'));
    let q=ac[Math.random()*4|0]+12;for(let k=0;k<8;k++)if(Math.random()<.34){q+=[-3,-2,2,3,5,-5][Math.random()*6|0];while(q>88)q-=12;while(q<72)q+=12;const e=ac.map(v=>v+12).reduce((p,v)=>Math.abs(v-q)<Math.abs(p-q)?v:p);this.nota(H(e),t+n*(k*.5+(k&1?.16:0)),1.1,.07,'vb')}
    const c=this.c;for(let k=0;k<4;k++){const s=c.createBufferSource();s.buffer=this.ruido;const f=c.createBiquadFilter();f.type='highpass';f.frequency.value=4200;const g=c.createGain(),x=t+n*k;g.gain.setValueAtTime(0,x);g.gain.linearRampToValueAtTime(k&1?.07:.03,x+.05);g.gain.linearRampToValueAtTime(0,x+n*.8);s.connect(f).connect(g).connect(this.mus);s.start(x,Math.random(),n)}
    this.pm+=n*4;this.im++}
}
