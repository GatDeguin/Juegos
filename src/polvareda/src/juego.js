import * as T from 'three'
import {Pista,Terreno} from './pista.js'
import {CIRCUITOS} from './circuitos.js'
import {Moto,DT,entrada,TRUCOS} from './fisica.js'
import {perfilVel,velEn,Piloto,RIVALES,choques,ayudaGas} from './ia.js'
import {textura,mallas,BRUTO} from './recursos.js'
import {U,brumar} from './luz.js'
import {Mundo,AMB} from './mundo3d.js'
import {Rig,materialMoto,discoRueda,P0} from './moto3d.js'
import {Polvo} from './polvo.js'
import {Post} from './post.js'
import {Camara,CAMS} from './camara.js'
import {reincorporar} from './peloton.js'
import {confirmar,recibir,cruce} from './carrera.js'
import {sacar,mezclar,Cinta} from './estado.js'
import {clamp,mix,rng,perlin,sstep} from './mate.js'
export const CAL={eco:{esc:.6,msaa:0,bloom:3,an:2,som:1024,lod:7,lod0:1,dist:.55,veg:.45,pub:.4,polvo:260,terr:140,riv:4,lodR:1,mot:0},medio:{esc:.8,msaa:0,bloom:4,an:4,som:1536,lod:12,lod0:0,dist:.75,veg:.7,pub:.65,polvo:480,terr:260,riv:6,lodR:1,mot:.55},alto:{esc:1,msaa:4,bloom:5,an:8,som:2048,lod:18,lod0:0,dist:1,veg:1,pub:1,polvo:800,terr:420,riv:6,lodR:0,mot:.7},ultra:{esc:1.25,msaa:4,bloom:6,an:16,som:4096,lod:30,lod0:0,dist:1.4,veg:1.35,pub:1.4,polvo:1200,terr:700,riv:6,lodR:0,mot:.7}}
const LIV={h:['#ff5a36','#00a5a8','#c98a2b','#14171c'],r1:['#14171c','#f2b705','#30343c','#1a1a1e'],r2:['#c8f03c','#6b3fa0','#30343c','#17131f'],r3:['#f6d8c0','#d81f3c','#30343c','#1b1416'],r4:['#1c2c4a','#e8772e','#30343c','#1a1a1e'],r5:['#f2b705','#3f8f4f','#30343c','#141a16'],r6:['#f1eee6','#2c62b8','#30343c','#14171f']}
export const DIF={cachorro:{asist:.95,gas:1,tol:1.35,ia:.80,n:'Cachorro'},zonal:{asist:.55,gas:0,tol:1.12,ia:.92,n:'Zonal'},nacional:{asist:.14,gas:0,tol:.95,ia:1.02,n:'Nacional'}}
const espera=()=>new Promise(r=>{let d=0;const f=()=>{if(!d){d=1;r()}};requestAnimationFrame(f);setTimeout(f,60)})
export class Juego{
  constructor(lienzo,op){this.op=op;this.lz=lienzo;this.t=0;this.modo='nada';this.ui=null;this.snd=null;this.cor=[];this.inp=entrada();this.viento={x:.6,z:.3};this.esT=1;this.raf=0;this.pausa=false}
  async iniciar(prog){
    const r=this.r=new T.WebGLRenderer({canvas:this.lz,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:false,stencil:false});r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.toneMapping=T.NoToneMapping;r.outputColorSpace=T.LinearSRGBColorSpace;r.info.autoReset=false
    this.maxAn=r.capabilities.getMaxAnisotropy();const cal=this.cal=CAL[this.op.calidad]||CAL.alto;cal.an=Math.min(cal.an,this.maxAn)
    prog(.05,'Moto y piloto');const [mt,pr]=await Promise.all([mallas('moto.bin'),mallas('props.bin')]);prog(.3,'Texturas')
    const R=this.res={moto:mt,props:pr};const tx=(k,o)=>textura(k+'.webp',{an:cal.an,...o});[R.suelo,R.roca,R.humo,R.ban,R.arcos]=await Promise.all([tx('suelo',{rep:true}),tx('roca',{rep:true}),tx('humo',{rep:true}),tx('ban',{srgb:true}),tx('arcos',{srgb:true})]);await Promise.all(Object.keys(LIV).map(async k=>{R['tx_'+k]=await tx('tx_'+k,{srgb:true})}));prog(.5,'Cielos')
    for(const c of CIRCUITOS)R['cielo_'+c.id]=await textura('cielo_'+c.id+'.webp',{an:2,mip:false});for(const c of CIRCUITOS)R['cielo_'+c.id].wrapS=T.RepeatWrapping
    U.tDet.value=R.suelo;this.disco=discoRueda();this.mats={};for(const k in LIV){const m=this.mats[k]=materialMoto(R['tx_'+k],LIV[k]);m.userData.u.tDe.value=R.suelo}
    this.esc=new T.Scene();this.sol=new T.DirectionalLight(0xffffff,4);this.sol.castShadow=true;this.sol.shadow.mapSize.set(cal.som,cal.som);const s=this.sol.shadow.camera;s.left=s.bottom=-13;s.right=s.top=13;s.near=1;s.far=80;this.sol.shadow.bias=-.0006;this.sol.shadow.normalBias=.025;this.sol.shadow.radius=2.2;this.esc.add(this.sol,this.sol.target)
    this.post=new Post(r,cal);this.rigs={};this.medir()
  }
  color(k,v,i){LIV.h[i]=v;this.mats.h.userData.u.uPal.value[i].set(v)}
  rig(k){if(this.rigs[k])return this.rigs[k];const g=new Rig(this.res.moto,this.mats[k],this.disco);if(k==='h')g.equipar();return this.rigs[k]=g}
  medir(){const w=this.lz.clientWidth||innerWidth,h=this.lz.clientHeight||innerHeight,d=Math.min(devicePixelRatio||1,1.75)*this.cal.esc*(this.din||1),W=Math.max(320,Math.round(w*d)),H=Math.max(200,Math.round(h*d));if(this.W!==W||this.H!==H){this.W=W;this.H=H;this.r.setSize(W,H,false);this.post.tam(W,H)}this.asp=w/h;for(const c of[this.cam?.c,this.camM])if(c&&c.aspect!==this.asp){c.aspect=this.asp;c.updateProjectionMatrix()}}
  async calidad(q){this.op.calidad=q;const c=this.cal=CAL[q];c.an=Math.min(c.an,this.maxAn);this.sol.shadow.mapSize.set(c.som,c.som);this.sol.shadow.map?.dispose();this.sol.shadow.map=null;this.post.cal=c;this.post.w=0;this.din=1;this.W=0;this.medir();const id=this.def?.id;if(id){this.def=null;await this.pista(id,()=>{})}}
  async pista(id,prog=()=>{}){
    if(this.def?.id===id)return;const d=CIRCUITOS.find(c=>c.id===id);this.cargando=true;if(this.mundo){this.mundo.soltar();this.polvo.soltar(this.esc)}
    const p=this.p=new Pista(d),t=this.ter=new Terreno(p);let a=performance.now();for(const x of t.generar())if(performance.now()-a>40){prog(x*.7,'Terreno');await espera();a=performance.now()}
    perfilVel(p,t);prog(.72,'Luz');await espera();const w=this.mundo=new Mundo(this.esc,t,this.res,this.cal);w.armar(this.r);prog(.85,'Cielo');await espera();w.entorno(this.r);const A=this.amb=w.a;this.def=d
    this.sol.intensity=A.solI;this.sol.color.setRGB(...A.solC);this.dirSol=d.noche?new T.Vector3(.45,.8,-.4).normalize():w.sol.clone()
    this.polvo=new Polvo(this.esc,this.res.humo,t,this.cal,{col:d.sal?'#e6cdb8':'#d2925f',terron:d.sal?'#a58a76':'#8a4024',solC:A.solC,solI:d.noche?.35:A.solI,amb:d.sal?[.42,.42,.46]:d.noche?[.012,.009,.007]:[.34,.33,.36]})
    this.cam=new Camara(t);this.cam.c.aspect=this.asp;this.cam.c.updateProjectionMatrix();this.cam.est=this.op.estable;this.cor.forEach(c=>c.rig.raiz.removeFromParent());this.cor=[]
    prog(.92,'Sombreadores');await espera();this.cargando=false}
  // precompila todo antes de largar para evitar tirones
  async calentar(){const c=this.cam.c;for(const k of['h','r1']){this.esc.add(this.rig(k).raiz)}try{await this.r.compileAsync(this.esc,c)}catch{this.r.compile(this.esc,c)}}
  // ------- corredores
  limpiar(){for(const c of this.cor)c.rig.raiz.removeFromParent();for(const k in this.rigs)this.rigs[k].raiz.removeFromParent();this.cor=[];this.polvo?.limpiar();if(this.fan){this.fan=null}}
  corredor(k,datos,s,d,v,ia){const D=DIF[this.op.dif],m=new Moto(this.ter,ia?{tol:1.25,asist:1,mu:1}:{asist:D.asist,tol:D.tol,susp:[.82,1,1.25][this.op.susp],rel:this.op.rel});m.envT=0;m.env=0;m.poner(s,d,v);const rig=this.rig(k);this.esc.add(rig.raiz);rig.nuevo();const c={m,rig,k,...datos,ia:null,pv:sacar(m),st:{},fin:0,pts:0,vs:[],tv:0,sucio:.12};if(ia)c.ia=new Piloto(m,datos,D.ia,(Math.random()*1e5)|0);this.cor.push(c);return c}
  preparar(tipo,op={}){this.limpiar();this.tipo=tipo;this.meta=36;this.vueltas=op.vueltas||(this.def.id==='salina'?2:3);this.tC=0;this.hT=0;this.esT=1;this.lenta=0;this.fun=1;this.pap?.removeFromParent();this.cinta=null;this.envSeg=0;this.usados={};this.cadena=0;this.mejorSalto=0;this.fan=null;this.fanN=[];this.eventos=[];this.res_=null;this.clasificacion=null;this.recepcion=null;this.vol=0;this.lt=0
    const yo={n:this.op.nombre,num:this.op.num};const s0=8
    if(tipo==='carrera'){const n=Math.min(this.cal.riv,6),pu=[...Array(n+1).keys()].map(i=>(i-n/2)*(this.p.w-1.7)/n),mio=Math.floor(n/2);let j=0;this.yo=this.corredor('h',yo,s0,pu[mio],0,false);for(let i=0;i<=n;i++){if(i===mio)continue;const q=RIVALES[j++];this.corredor(q.id,q,s0,pu[i],0,true)}this.fase='gatera';this.tG=2.6+Math.random()*1.6;this.gatera(true)}
    else if(tipo==='salto'){const a=this.p.saltos.reduce((x,y)=>y.vi>x.vi?y:x);this.rampa=a;this.yo=this.corredor('h',yo,a.s-50,0,9,false);this.fase='corre';this.resta=90}
    else{this.yo=this.corredor('h',yo,tipo==='escuela'?2:s0,0,tipo==='escuela'?0:0,false);this.fase=tipo==='escuela'?'corre':'gatera';if(this.fase==='gatera'){this.tG=2.4;this.gatera(true)}else this.gatera(false);if(op.fantasma){this.fan=op.fantasma;const r=this.rig('r5');this.fr=r;this.esc.add(r.raiz)}}
    this.cinta=new Cinta(this.cor.length,60*22);this.grT=0;this.fanT=[];this.cam.nuevo=true;this.modo='juego';this.pausa=false;this.ac=0;this.yo.m.envT=0}
  gatera(si){if(!this.gt){const g=new T.BufferGeometry(),P=[],q=(x0,y0,z0,x1,y1,z1)=>{const b=new T.BoxGeometry(x1-x0,y1-y0,z1-z0).toNonIndexed();b.translate((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);P.push(b)};for(let i=-4;i<=4;i++){const z=i*1.12;for(const y of[.2,.42])q(-.02,y,z-.5,.02,y+.045,z+.5);for(const s of[-.49,0,.49])q(-.02,-.1,z+s-.018,.02,.45,z+s+.018)}
      let n=0;P.forEach(b=>n+=b.attributes.position.count);const p=new Float32Array(n*3),o=new Float32Array(n*3);let k=0;for(const b of P){p.set(b.attributes.position.array,k*3);o.set(b.attributes.normal.array,k*3);k+=b.attributes.position.count}g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(o,3));this.gt=new T.Mesh(g,brumar(new T.MeshStandardMaterial({color:0xff5a36,roughness:.45}),{clave:'gat'}));this.gt.castShadow=true;this.gt.frustumCulled=false}
    this.esc.add(this.gt);const e=this.p.en(9.55,0);this.gt.position.set(e.x,this.ter.alt(e.x,e.z),e.z);this.gt.rotation.set(0,-Math.atan2(e.tz,e.tx),0);this.gt.visible=si;this.gtA=0}
  // ------- un paso de simulacion
  paso(){
    const C=this.cor,yo=this.yo,I=this.inp;if(this.fase==='gatera'){this.tG-=DT;for(const c of C){c.m.gx+=((c===yo?I.gas:.45+.15*Math.sin(this.t*9+c.num))-c.m.gx)*DT*12;c.m.rpm+=((.16+c.m.gx*.55)-c.m.rpm)*DT*9}
      if(this.tG<=0){this.fase='corre';this.gtB=true;const g=I.gas;this.larg=this.op.dif==='cachorro'?1.05:g>.3&&g<.78?1.16:g>=.78?.80:.95;this.emit('largo',{l:this.larg});for(const c of C)c.pL=c===yo?this.larg:mix(.86,1.1,c.larga*(.8+.2*Math.random()))}
      return}
    this.tC+=DT;if(this.gtB&&this.gt)this.gtA=Math.min(1.5,this.gtA+DT*7)
    const V=[];for(const c of C)V.push(c.m)
    const w=this.def.viento?this.rafaga():0
    for(const c of C){const m=c.m;let i;m.op.pot=c.pL&&this.tC<1.6?c.pL:1;m.viento=w
      if(c===yo&&!c.fin&&!this.auto){i=this.ent||(this.ent=entrada());i.gas=I.gas;i.freno=I.freno;i.giro=I.giro;i.comp=I.comp;i.lean=I.lean;i.whip=I.whip;i.flip=I.flip;i.truco=I.truco;i.envion=I.envion&&this.envSeg>0?1:0;if(m.aire&&this.op.dif==='cachorro'&&m.pred&&m.pred.t<.34){i.truco=0;i.flip=0;i.whip=0}ayudaGas(m,i,Math.max(DIF[this.op.dif].gas,this.op.ayudaGas?.85:0,this.ui?.B?.activo?.6:0));m.envT=this.envSeg*.55;m.op.linea=undefined;this.uso=i}
      else if(c===yo&&c.fin){if(!c.ia)c.ia=new Piloto(m,{hab:.9,riesgo:.5,larga:1,fatiga:0,truco:0,agr:.1,num:41},1,3);i=c.ia.paso(DT,V,0);i.truco=i.whip=i.flip=0;const L=this.p.L,q=((m.s%L)+L)%L,a=this.p.saltos[0];if(q>a.fin+3&&q<a.fin+200&&!m.aire){i.gas=0;i.comp=0;i.freno=m.vel>.7?.75:0;if(m.vel<=.7){m.vx*=.98;m.vz*=.98}}}
      else if(c===yo){if(!c.ia)c.ia=new Piloto(m,{hab:.9,riesgo:.6,larga:1,fatiga:0,truco:this.auto==='show'?1:.2,agr:.2,num:41},1,3);i=c.ia.paso(DT,V,0);if(c.fin&&!this.auto){i.gas=Math.min(i.gas,.35)}}
      else{i=c.ia.paso(DT,V,m.s/(this.p.L*this.vueltas));if(c.fin)i.gas=Math.min(i.gas,.4)}
      const antes=m.s
      m.paso(i);if(c===yo){if(m.env)this.envSeg=Math.max(0,m.envT/.55)}
      // Al quedar clavado contra una protección conservar el retroceso
      // manual con R. En Cachorro también ayudar si se insiste con gas.
      m.trabado=!m.cai&&!c.fin&&!m.aire&&m.vel<1.5&&i.gas>.55?(m.trabado||0)+DT:0
      if((c.ia||this.op.dif==='cachorro')&&m.trabado>(c.ia?1.55:2.65)){
        reincorporar(m,V,4)
        c.pv=sacar(m)
        if(c===yo){this.recepcion=null;this.cadena=0;this.fun=.9;this.cam.nuevo=true;this.emit('asistencia',{})}
      }else if(m.ev.some(e=>e.t==='vuelve')&&V.some(a=>a!==m&&Math.hypot(a.x-m.x,a.z-m.z)<2.55)){
        reincorporar(m,V,7)
        c.pv=sacar(m)
      }
      if(m.ev.length){for(const e of m.ev)this.suceso(c,e);m.ev.length=0}
      if(!this.clasificacion&&this.tipo!=='salto'&&this.tipo!=='escuela'){
        const vuelta=cruce(c,antes,this.meta,this.p.L,this.vueltas,this.tC,DT)
        if(vuelta&&c===yo)this.emit('vuelta',vuelta)
      }
    }
    confirmar(this)
    // Comparar a todos en el mismo paso, independientemente del índice en la parrilla.
    if(yo.fin&&!this.clasificacion)this.terminar()
    choques(V,DT)
    this.hT+=DT;if(this.hT>=1/60){this.hT-=1/60;this.cinta.grabar(V);if((this.grT=(this.grT+1)%2)===0&&!yo.fin){const m=yo.m;this.fanT.push(+m.x.toFixed(2),+m.y.toFixed(2),+m.z.toFixed(2),+m.yaw.toFixed(2),+m.pit.toFixed(2),+(m.roll+m.ro).toFixed(2))}}
    if(this.tipo==='salto'){this.resta-=DT;const m=yo.m;if(this.resta<=0&&!m.aire&&!yo.fin&&!this.recepcion){yo.fin=this.tC;this.terminar()}const L=this.p.L,u=m.s-(this.rampa.s-50);if(!yo.fin&&!this.recepcion&&u>(this.rampa.fin-this.rampa.s)+50+26&&!m.aire&&!m.cai&&!this.vol){this.vol=.4}if(this.vol){this.vol-=DT;if(this.vol<=0){this.vol=0;const d=m.d;m.poner(this.rampa.s-50,clamp(d,-2,2),10);yo.pv=sacar(m);this.cam.nuevo=true;this.fun=1}}}
    if(this.op.marcas!==false)for(const c of C){const m=c.m;if(!m.aire&&!m.cai&&m.vel>2){c.md=(c.md||0)+m.vel*DT;if(c.md>.3){c.md=0;if(c===yo||C.length<5||Math.random()<.4){const q=this.ter.marca(m.x+m.fx*-.72-m.ux*.95,m.z+m.fz*-.72-m.uz*.95,.0012+.0045*clamp(m.desliza+Math.abs(m.wy)*.12)+.0015*clamp(m.nr/3000),.17);if(q&&Math.hypot(m.x-yo.m.x,m.z-yo.m.z)<40)this.mundo.cola.push(q)}}}}}
  rafaga(){const t=this.tC,c=11,f=t%c,n=Math.floor(t/c),s=n%2?1:-1;this.raf=f>3&&f<7.2?sstep(3,3.6,f)*(1-sstep(6.4,7.2,f))*s:0;this.avisoR=f>1.2&&f<6.6?s:0;return this.raf*1.75*(this.op.dif==='cachorro'?.4:1)}
  suceso(c,e){const yo=c===this.yo,m=c.m,cam=this.cam,cx=cam.c.position,D=Math.hypot(cx.x-m.x,cx.z-m.z)
    if(e.t==='proteccion'){
      const f=e.f*(e.tipo==='valla'?.48:1)
      if(yo)cam.golpe(-(.4+2.45*f))
      if(yo||D<36){
        this.snd?.golpe(f,yo?0:D)
        this.polvo.impacto(m,.12+.52*f)
      }
      return
    }
    if(e.t==='aterriza'){const f=clamp(e.vn/11);if(D<60)this.polvo.impacto(m,f*(D<25?1:.5));if(e.cal<0){return}
      if(yo){cam.golpe(-(.6+f*3.2));this.snd?.golpe(f,0);if(!c.fin){this.ui?.C?.vibrar(e.fz);recibir(this,e)}}else this.snd?.golpe(f*.6,D)}
    else if(e.t==='caida'){this.polvo.impacto(m,.8);if(yo&&!c.fin){this.recepcion=null;this.cadena=0;this.emit('caida',e);cam.golpe(-3);this.snd?.caida(0)}else this.snd?.caida(D);this.publico(yo?1:.3,true)}
    else if(e.t==='vuelve'&&yo&&!c.fin){this.fun=1;c.pv=sacar(m);cam.nuevo=true;this.emit('vuelve',e)}}
  puntuar(e){const mul=[0,1,1.35,2][e.cal],L=[];let p=0;const us=this.usados,cobra=(id,n,v)=>{const k=us[id]=(us[id]||0)+1,q=v*(k===1?1:Math.max(.25,1-.18*(k-1)));p+=q;L.push(n)}
    for(const t of e.trucos||[]){const d=TRUCOS[t.id];cobra(d.id,d.n,d.v*(.7+Math.min(1.1,t.t)*.6))}if(e.giros>=1)cobra('mortal',e.giros>1?`${e.giros===2?'Doble':'Triple'} mortal`:'Mortal',1200*e.giros*(1+.35*(e.giros-1)));if(e.giros<=-1)cobra('frontal','Mortal adelante',1500);if(e.whip>17&&!L.length)cobra('whip',e.whip>38?'Whip enorme':'Whip',160+e.whip*8)
    if(L.length>1)p*=1+.3*(L.length-1);const tajo=!!e.tajo;if(tajo)p+=300
    if(p>0){this.cadena++;p=Math.round(p*mul*(1+.1*Math.min(5,this.cadena-1))/10)*10;this.yo.pts+=p;this.envSeg=Math.min(6,this.envSeg+p/420)}else if(e.cal===3){this.envSeg=Math.min(6,this.envSeg+.5);this.yo.pts+=50;p=50}
    this.publico(clamp(.3+p/1500));this.emit('salto',{...e,pts:p,trucos:L,mul,tajo})}
  publico(k,susto=false){const u=this.mundo.pubM?.userData.u;if(!u)return;if(susto){this.su=1}else this.ex=Math.max(this.ex||0,k);this.snd?.publico(k,susto)}
  emit(t,d){this.eventos.push({t,d});this.ui?.suceso?.(t,d)}
  terminar(){const O=this.orden(),yo=this.yo
    this.clasificacion=O
    this.recepcion=null
    for(const c of O)c.faltan=Math.max(1,Math.ceil(this.meta+this.vueltas*this.p.L-c.m.s))
    this.fase='fin';this.finT=0;if(O.indexOf(yo)<3)this.confeti(true);this.emit('fin',{puesto:O.indexOf(yo)+1})}
  // papel picado sobre la llegada
  confeti(nace,dt=0){if(nace){if(!this.pap){const g=new T.PlaneGeometry(.085,.055),m=brumar(new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.6}),{clave:'pap'});this.pap=new T.InstancedMesh(g,m,420);this.pap.frustumCulled=false;const c=['#00a5a8','#ff5a36','#f4f0e7','#f2b705','#6b3fa0'].map(x=>new T.Color(x));for(let i=0;i<420;i++)this.pap.setColorAt(i,c[i%5])}
    const m=this.yo.m;this.paP=Array.from({length:420},()=>{const a=2+Math.random()*26,b=(Math.random()-.5)*13;return{x:m.x+m.hx*a+m.rx*b,y:m.y+2+Math.random()*7,z:m.z+m.hz*a+m.rz*b,r:Math.random()*6,s:2+Math.random()*5,f:Math.random()*6}});this.esc.add(this.pap);return}
    if(!this.pap?.parent||!this.paP)return;const o=this._o||(this._o=new T.Object3D());this.paP.forEach((q,i)=>{q.r+=q.s*dt;q.y-=(.55+.25*Math.sin(q.f+q.r))*dt;q.x+=Math.sin(q.r*.7+q.f)*.35*dt+this.viento.x*.3*dt;q.z+=Math.cos(q.r*.5+q.f)*.35*dt;const g=this.ter.alt(q.x,q.z)+.01;if(q.y<g){if(this.fase==='fin'&&i%4){const m=this.yo.m,a=Math.random()*14-5,b=(Math.random()-.5)*12;q.x=m.x+m.hx*a+m.rx*b;q.z=m.z+m.hz*a+m.rz*b;q.y=m.y+3.5+Math.random()*3}else{q.y=g;q.s=0;q.f=0}}o.position.set(q.x,q.y,q.z);o.rotation.set(q.s?q.r:-Math.PI/2,q.f+q.r*.4,q.s?q.r*.7:0);o.updateMatrix();this.pap.setMatrixAt(i,o.matrix)});this.pap.instanceMatrix.needsUpdate=true}
  orden(){return this.clasificacion||this.cor.slice().sort((a,b)=>a.fin&&b.fin?a.fin-b.fin:a.fin?-1:b.fin?1:b.m.s-a.m.s)}
  // ------- cuadro de juego
  avanzar(dt){const yo=this.yo;if(this.lenta>0){this.lenta-=dt;this.esT+=(.36-this.esT)*(1-Math.exp(-9*dt))}else this.esT+=(1-this.esT)*(1-Math.exp(-7*dt));const q=dt*this.esT;this.ac=Math.min(this.ac+q,.12);let n=0;while(this.ac>=DT&&n<30){for(const c of this.cor)sacar(c.m,c.pv);this.paso();this.ac-=DT;n++}
    this.al=this.ac/DT;const m=yo.m;if(m.aire&&m.tAire>.3&&!this.lt&&this.op.lenta!==false&&(m.flipA>2.2||m.tr===3&&m.trP>.9||this.ter.tajo(m.x,m.z)>20&&m.pred?.t<1.3&&m.pred.t>.7)){this.lt=1;this.lenta=.75}if(!m.aire)this.lt=0
    if(m.cai>(m.causa==='tajo'?1.2:1.65))this.fun=Math.min(1,this.fun+dt*3);else this.fun=Math.max(0,this.fun-dt*3.2);if(this.vol)this.fun=1-this.vol/.4*0-(this.vol>.2?1-(.4-this.vol)*5:0)
    this.polvos(q);this.t+=dt;return q}
  polvos(q){const cx=this.cam.c.position;for(const c of this.cor){const D=Math.hypot(cx.x-c.m.x,cx.z-c.m.z);if(D<90)this.polvo.rueda(c.m,q,{q:D<14&&c===this.yo&&this.cam.modo==='pov'?.35:1,t:D<26});if(c.m.cai&&c.m.cai<.8&&c.m.vel>3&&Math.random()<q*40)this.polvo.soplo(c.m.x,c.m.y,c.m.z,c.m.vx*.3,.8,c.m.vz*.3,.5,3,.3,1.6);if(!c.m.aire)c.sucio=Math.min(.75,c.sucio+q*.0028)}
    if(this.def.noche&&this.fase!=='gatera'){const k=.25+Math.abs(this.raf)*1.6;if(Math.random()<q*13*k){const a=Math.random()*6.28,r=8+Math.random()*34,f=this.yo.m,x=f.x+f.hx*20+Math.cos(a)*r,z=f.z+f.hz*20+Math.sin(a)*r;this.polvo.soplo(x,this.ter.alt(x,z)+.5+Math.random()*3,z,0,.1,0,3,10,.10+.10*Math.abs(this.raf),4.5)}}
    this.viento.x=this.def.noche?-this.yo.m.hz*this.raf*9+.8:.7;this.viento.z=this.def.noche?this.yo.m.hx*this.raf*9+.4:.35;U.uVto.value=this.def.noche?.7+Math.abs(this.raf)*2:.6;this.polvo.paso(q,this.viento);this.confeti(false,q)}
  // dibuja las motos desde un proveedor de estado (vivo o repeticion)
  motos(dt,leer,pov){const cx=this.cam.c.position;this.cor.forEach((c,i)=>{const s=leer(c,i),yo=c===this.yo,D=Math.hypot(cx.x-s.x,cx.z-s.z),r=c.rig;r.raiz.visible=D<230&&(yo||D>(pov?.32:.58));if(!r.raiz.visible)return;const l=yo&&D<16?0:D<(this.cal.lodR?0:9)?0:1;r.nivel(l,yo&&l===0)
      if(s.cai>0&&s.cai<9){this.rodar(c,s,dt,pov&&yo);return}c.tum=null;r.sueltos=false;const fi=yo&&this.fase==='fin'&&c.fin&&this.festeja?this.festeja:0
      r.actualizar(s,dt,{pov:yo&&pov,flip:s.aire&&Math.abs(s.flipA)>.6?1:0,fiesta:fi});r.ubicar(s);r.sellar();r.mat.userData.u.uSu.value=c.sucio;r.mat.userData.u.uPov.value=yo&&pov?1:0})}
  // caida: piloto y moto se separan y conservan inercia
  rodar(c,s,dt,pov){const r=c.rig;let q=c.tum;if(!q||s.cai<q.t){q=c.tum={t:0,g:Math.random()<.5?1:-1,x:0,a:0,b:0,px:0,py:.3,vy:3.2+Math.random()*1.5,pv:2.2+Math.random()*1.5}}q.t=s.cai;const f=Math.exp(-1.5*s.cai),k=clamp(s.vel/12);q.a+=q.g*dt*7*k;q.b+=dt*5*k;r.actualizar({...s,roll:0,ro:0,aire:1,tr:0,trP:0,cf:.05,cr:.05},dt,{pose:p=>{const w=sstep(0,.35,s.cai);q.vy-=9.81*dt;q.py+=q.vy*dt;const g=.24;if(q.py<g){q.py=g;q.vy*=-.25;q.pv*=.8}q.px+=q.pv*dt*Math.max(.2,k);const ce=new T.Vector3(q.px*w+.1,q.py,q.g*.95*w),e=mix(q.b*1.3,Math.ceil(q.b*1.3/Math.PI-.2)*Math.PI,sstep(.55,1.05,s.cai)),cx=Math.cos(e),sx=Math.sin(e),R=(x,y,z)=>new T.Vector3(ce.x+x*cx+y*sx,Math.max(.12,ce.y-x*sx+y*cx),ce.z+z);const P=(o,v)=>o.lerp(v,w);P(p.pel,R(-.24,.05,.02));P(p.cue,R(.24,.1,.05));p.mira.set(cx,-sx,.3).normalize();p.ari.set(sx,cx,0);const fl=Math.sin(q.t*13)*.12;for(const[l,z]of[['L',-1],['R',1]]){p.man[l]={k:w,p:R(.38+fl*z,.34*z*.6+.12,z*.46),f:R(1,.4,z*.8).sub(ce).normalize(),u:R(-.4,1,0).sub(ce).normalize()};p.pie[l]={k:w,p:R(-.72+fl*z,-.18+.26*z,z*.26),f:R(.3,-.9,z*.2).sub(ce).normalize(),u:R(.9,.3,0).sub(ce).normalize()};p.rod[l]=R(.5,-.6,z*.4).sub(ce);p.codo[l]=R(-.3,.2,z).sub(ce)}}})
    // la moto cae de costado
    const w=sstep(0,.3,s.cai),h=this.ter.alt(s.x,s.z),M=new T.Matrix4(),B=new T.Matrix4().makeRotationX(q.g*-1.35*w).multiply(new T.Matrix4().makeRotationY(q.a*.5));for(const n of['cuerpo','frente','barra','basc','ruedaD','ruedaT','rayosD','rayosT','velD','velT']){const o=r.g[n];o.matrix.premultiply(B).premultiply(M.makeTranslation(-q.px*.25*w,(.20+.5*Math.max(0,Math.sin(Math.min(1,s.cai/.55)*Math.PI))*k)*w,-q.g*.35*w))}r.g.casco.visible=true;r.sk.cuello.visible=true
    const vis=!(pov&&s.cai<.0);r.raiz.matrix.makeTranslation(s.x,Math.max(h,s.y-.62),s.z).multiply(M.makeRotationY(-s.yaw)).multiply(new T.Matrix4().makeRotationZ(Math.atan2(this.ter.alt(s.x+s.hx,s.z+s.hz)-this.ter.alt(s.x-s.hx,s.z-s.hz),2)));r.raiz.matrixWorldNeedsUpdate=true;r.sellar()}
  dibujar(cam,dt,op={}){const m=this.mundo,r=this.r;U.uVI.value.setFromMatrix4(cam.matrixWorld);U.uT.value=this.t;const f=op.foco||this.yo?.st||cam.position;const D=op.sombra||13;
    const tx=2*13/this.cal.som,q=new T.Vector3(f.x,f.y,f.z);if(op.adel){q.x+=op.adel.x;q.z+=op.adel.z}this.sol.target.position.copy(q);this.sol.position.copy(q).addScaledVector(this.dirSol,38);this.sol.target.updateMatrixWorld()
    m.signal(this.modo==='juego'?this.fase:'',this.tC);m.cuadro(cam,dt,f);m.subir(r);const u=m.pubM.userData.u;u.uHe.value.set(f.x,f.y,f.z);this.ex=Math.max(0,(this.ex||0)-dt*.45);this.su=Math.max(0,(this.su||0)-dt*.4);u.uEx.value=this.ex;u.uSu.value=this.su
    if(this.gt?.visible){this.gt.rotation.z=-(this.gtA||0)}
    if(this.def.noche){const F=this.polvo.u.fo.value;m.sp.forEach((l,i)=>F[i].set(l.position.x,l.position.y,l.position.z,l.intensity/900*.55))}
    r.info.reset();this.post.dibujar(this.esc,cam,this.polvo,{exp:this.amb.exp,mot:this.op.estable?0:this.cal.mot*(op.mot??1),corte:op.corte,T:this.t,nit:this.cal.msaa?0:.5,fundido:op.fundido||0,bl:this.def.noche?.116:.079},op.dest||null)}
  cuadroJuego(dt){const q=this.pausa?0:this.avanzar(dt),yo=this.yo,a=this.al||0;if(yo.m.cai&&!this.cC){this.cC=this.cam.modo;if(this.cC==='pov')this.cam.poner('persecucion')}else if(!yo.m.cai&&this.cC){this.cam.poner(this.cC);this.cC=null}
    if(this.fase==='fin'){this.finT+=dt;this.festeja=sstep(.3,1.2,this.finT);if(this.finT>.05&&!this.finC){this.finC=this.cam.modo;this.cam.poner('llegada')}}else if(this.finC){this.cam.poner(this.finC);this.finC=null;this.festeja=0}
    const pov=this.cam.modo==='pov'&&!yo.m.cai
    const s=mezclar(yo.pv,yo.m,a,yo.st);s.pred=yo.m.pred;const nue=this.cam.nuevo;this.motos(q||1e-4,(c)=>c===yo?s:mezclar(c.pv,c.m,a,c.st),pov);this.fantasma(q);this.cam.paso(s,yo.rig,Math.max(q,1e-4),{lado:yo.m.d>0?-1:1});this.dibujar(this.cam.c,dt,{foco:s,adel:{x:s.hx*5,z:s.hz*5},fundido:this.fun,corte:nue,mot:this.pausa?0:1})
    this.snd?.cuadro(this,dt)}
  fantasma(dt){const F=this.fan;if(!F||!this.fr)return;const f=this.tC*30,i=f|0,n=F.length/6;if(i>=n-1){this.fr.raiz.visible=false;return}const t=f-i,g=k=>mix(F[i*6+k],F[i*6+6+k],t),s={x:g(0),y:g(1),z:g(2),yaw:F[i*6+3],pit:g(4),roll:g(5),ro:0,yo:0,cf:.1,cr:.1,hd:.66,pre:0,vel:12,aire:0,trP:0,tr:0,gx:.5,g0:0,spin:this.t*30,spinF:this.t*30,vy:0,wy:0};this.fr.raiz.visible=Math.hypot(s.x-this.yo.m.x,s.z-this.yo.m.z)>3;this.fr.nivel(1);this.fr.actualizar(s,Math.max(dt,1e-4),{});this.fr.ubicar(s);this.fr.sellar()}
}
export {CIRCUITOS,CAMS,AMB,velEn,TRUCOS}
