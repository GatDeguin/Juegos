import * as T from 'three';import RAPIER from '@dimforge/rapier3d-compat';
import {crearMaquina,moverMaquina,CICLO} from './maquina.js'
import {Motor,CALIDAD} from './motor.js';import {Brazo,Persona} from './cuerpo.js';import {brazo,ojo,mirada} from './tiro.js';import {DT,LW,GW,HP,RB,RC,LUGARES,BOLAS,Aceite,Mesa,apuntar,entrega,lanzar,pasoBola,trayectoria,ALTO} from './fisica.js';
import * as Rg from './reglas.js';import {Rival,RIVALES} from './ia.js';import {Gesto} from './gesto.js';import {Camara,silueta} from './camara.js';import {Sonido} from './sonido.js';import SIL from './siluetas.json';import {G as GL,mat} from './pintura.js';
const $=(s,r=document)=>r.querySelector(s),cl=(v,a,b)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t,sm=(a,b,t)=>{t=cl((t-a)/(b-a),0,1);return t*t*(3-2*t)},V=(x,y,z)=>new T.Vector3(x,y,z),esp=s=>new Promise(r=>setTimeout(r,s*1000));
const fovL=l=>2*Math.atan(36/l/2/(16/9))*180/Math.PI,coma=(v,d=1)=>v.toFixed(d).replace('.',',');
const CAMP=[['#175B58',[.012,.13,.135]],['#B7281B',[.48,.02,.012]],['#E8D9B5',[.80,.69,.46]],['#1C2B52',[.012,.024,.085]],['#17181A',[.008,.009,.010]]],PUNO=[[[.70,.045,.03],[.93,.87,.74]],[[.93,.87,.74],[.93,.87,.74]],[[.90,.40,.02],[.90,.40,.02]]],PIEL=[['#E9BFA4',[.62,.36,.25]],['#D09A78',[.47,.245,.155]],['#A66C48',[.30,.135,.070]],['#74452B',[.145,.060,.032]],['#432618',[.055,.022,.012]]];
const SEDES={subsuelo:{n:'Subsuelo',d:'El centro patina, los costados frenan. Perdona y enseña.',ac:'social'},estacion:{n:'Estación Pleno',d:'Aceite parejo. Elegí una línea y repetila.',ac:'deporte'},salina:{n:'La Salina',d:'Una pista sola, viento de costado y ninguna máquina.',ac:'salina'}};
const HIST=[{sede:'subsuelo',rival:'zurda',t:'La última noche',d:'El Subsuelo cierra al amanecer. La Zurda no piensa irse sin una partida más.',fin:'Aldo guarda la planilla. «Quedan dos. En la estación te esperan.»'},{sede:'estacion',rival:'inspector',t:'Último servicio',d:'En el andén que ya no figura en el mapa, El Inspector juega a horario.',fin:'El Inspector te sella el boleto. «Fin del recorrido: la salina.»'},{sede:'salina',rival:'aldo',t:'Donde no hay máquinas',d:'Aldo paró palos cuarenta años. Esta pista la armó él, tabla por tabla.',fin:'Aldo para los diez una vez más, por gusto. Nadie apaga las lámparas.'}];
const REM=[[6],[9],[0],[4,8],[1,4,7],[2,4,8],[2,9],[1,6],[1,3,9],[5,9],[3,6,7],[0,2,9],[1,3,4,7],[2,5,8,9],[4,6],[4,9],[1,9],[2,6],[3,9],[4,5],[0,1,3,9],[3,5],[6,7],[3,5,6,9],[6,9]];
const nomR=r=>r.map(i=>i+1).join('-'),FLE=['Tercera a la izquierda','Segunda a la izquierda','Primera a la izquierda','Flecha del centro','Tercera flecha','Segunda flecha','Primera flecha'];
const TACTIL=matchMedia('(pointer:coarse)').matches;
const guardado=(()=>{let d={};try{d=JSON.parse(localStorage.getItem('chuza')||'{}')}catch(e){}return Object.assign({pref:{},yo:{},rec:{},des:{},est:{},cap:0},d)})();const guardar=()=>{try{localStorage.setItem('chuza',JSON.stringify(guardado))}catch(e){}};
export class Juego{
  constructor(){this.pref=Object.assign({calidad:'auto',vol:.9,mus:.5,cam:'ojos',estable:matchMedia('(prefers-reduced-motion: reduce)').matches,ayuda:'normal',dif:'parejo',auto:true,sentado:false},guardado.pref);if(!(this.pref.vol>0))this.pref.vol=.9;this.yo=Object.assign({n:'Vos',mano:'R',bola:'corrientes',campera:0,puno:0,piel:1,control:'mouse',efecto:1},guardado.yo);this.snd=new Sonido;this.snd.vol=this.pref.vol;this.snd.volMus=this.pref.mus;this.cam=new Camara;this.est='carga';this.vt=1;this.ac=0;this.t=0;this.camP=V(0,-3.7,1.66);this.camO=V(0,4,.6);this.lente=25;this.modoCam=this.pref.cam;this.mejor=null;this.keys={}}
  async cargar(cv){this.cv=cv;const a=v=>{$('#barra').style.setProperty('--p',v)};await Promise.all([RAPIER.init(),document.fonts.load('700 40px "Familjen Grotesk"'),document.fonts.load('400 40px "Climate Crisis"')]);a(.1);const m=this.m=new Motor(cv);this.calidad();await m.preparar(a);const s=await m.sede('subsuelo');a(.7);
    this.R=new Brazo(m.B,m.D,'R');this.L=new Brazo(m.B,m.D,'L');m.esc.add(this.R.malla,this.L.malla);for(const o of[this.R,this.L]){o.malla.matrixAutoUpdate=false;o.malla.visible=false}this.lampara=V(0,0,0);for(const o of[this.R.mat,this.L.mat])o.uniforms.uLuzP={value:this.lampara};this.luzB=m.bola.material.uniforms.uLuzP={value:V(0,17.75,.74)};
    this.gente={};const P=(id,r)=>{const p=new Persona(m.B,m.D,id,r);p.grupo.visible=false;p.grupo.matrixAutoUpdate=false;m.esc.add(p.grupo);this.gente[id]=p};
    P('gaston',{});P('zurda',{uCam:[.52,.022,.012],uPiel:[.30,.135,.070],uPelo:[.012,.007,.005],largo:.085});P('inspector',{uCam:[.045,.052,.075],uBanda:[.75,.52,.10],uPan:[.018,.02,.03],uZap:[.01,.01,.012],uPelo:[.05,.03,.015],largo:.02});P('aldo',{uCam:[.72,.62,.42],uBanda:[.012,.13,.135],uPan:[.055,.035,.02],uZap:[.05,.02,.01],uPelo:[.42,.40,.37],largo:.018});a(.85);
    this.barra();this.estante();this.lineas=[];this.mesa=new Mesa(RAPIER);this.mesa.armar();this.aceite=new Aceite('social');m.tablero.alGirar=()=>this.snd.flap();this.snd.temblor=()=>{this.tiembla=9};this.pa=new Float32Array(70);this.pb=new Float32Array(70);this.mesa.poses(this.pb);this.pa.set(this.pb);this.vestir(this.yo);this.controles();this.cam.alLlegar=(l,t,ar)=>this.pose(l,t,ar);this.cam.alPerder=x=>this.sinCamara(x);
    // compilar todo antes del primer tiro
    const vis=[];m.esc.traverse(o=>{if(!o.visible){vis.push(o);o.visible=true}});this.escenaMenu();m.r.compile(m.esc,m.cam);m.dibujar(0);for(const o of vis)o.visible=false;this.menu();a(1);$('#carga').classList.add('ido');this.ult=performance.now();requestAnimationFrame(t=>this.lazo(t))}
  calidad(){const q=this.pref.calidad;this.m.adap=1;this.m.calidad(q==='auto'?'alto':q);this.med=[]}
  simple(col,r=.35,met=0){return mat(`varying vec3 vP,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,`varying vec3 vP,vN;uniform vec3 uCol;uniform vec2 uRM;void main(){if(uRef>.5&&vP.z<0.)discard;vec3 V=normalize(uOjo-vP),n=normalize(vN);float nv=max(dot(n,V),.02),F=fres(nv,.05,uRM.x);float g=.8+.4*n3(vP*vec3(9.,9.,60.));vec3 e=envS(vP,reflect(-V,n),uRM.x);gl_FragColor=sale(uCol*g*amb(n)*(1.-uRM.y)+e*mix(vec3(F),uCol,uRM.y),vP);}`,{uCol:{value:V(...col)},uRM:{value:new T.Vector2(r,met)}})}
  barra(){this.maquina=crearMaquina(this);this.brr=this.maquina.grupo}
  estante(){const g=this.est3=new T.Group;const a=new T.Mesh(new T.BoxGeometry(3.4,.34,.06),this.simple([.085,.036,.016],.3)),b=new T.Mesh(new T.BoxGeometry(3.44,.02,.085),this.simple([.62,.38,.14],.25,1));a.position.set(0,-1,.73);b.position.set(0,-1.18,.732);g.add(a,b);this.ebolas=Object.keys(BOLAS).filter(k=>k!=='chica');this.eb=this.ebolas.map((k,i)=>{const o=this.m.nuevaBola(k);g.add(o);const r=new T.Mesh(new T.TorusGeometry(.055,.006,10,40),this.simple([.62,.38,.14],.2,1));r.position.set((i-2)*.37,-1,.766);g.add(r);o.material.uniforms.uLuzP={value:V(-.6,-2.2,2.2)};return o});g.visible=false;this.m.esc.add(g)}
  vestir(j){const u=this.R.mat.uniforms,w=this.L.mat.uniforms,g=this.gente.gaston.mat.uniforms;for(const q of[u,w]){q.uPiel.value.set(...PIEL[j.piel][1]);q.uManga.value.set(...CAMP[j.campera][1]);q.uRaya1.value.set(...PUNO[j.puno][0]);q.uRaya2.value.set(...PUNO[j.puno][1])}g.uPiel.value.set(...PIEL[j.piel][1]);g.uCam.value.set(...CAMP[j.campera][1]);g.uBanda.value.set(...PUNO[j.puno][1])}
  // ---------- escenas de menú
  limpiarEscena(){this.R.malla.visible=this.L.malla.visible=false;this.est3.visible=false;this.brr.visible=false;for(const k in this.gente)this.gente[k].grupo.visible=false;this.m.bola.visible=false;this.m.tablero.obj.visible=false;this.lin(false);const u=this.m.act.uP;u.uVerAceite.value=0;u.uGuia.value=0;u.uFlecha.value=99;for(const p of u.uPies.value)p.w=0;this.luz(1)}
  luz(d){const m=this.m,s=m.act;m.dim=d;m.dimG=mix(.35,1,d);s.sala.material.uniforms.uR.value=s.J.R*d;s.piso.material.uniforms.uR.value=s.J.R*d;s.mural.material.uniforms.uDim.value=mix(.25,1,d);if(s.sal)s.sal.material.uniforms.uDim.value=mix(.35,1,d)}
  bolaEn(p,q,mano=false){const b=this.m.bola;b.scale.x=1;b.visible=true;b.matrixAutoUpdate=true;b.position.copy(p);if(q)b.quaternion.copy(q);b.material.uniforms.uMano.value=mano?1:0;b.material.uniforms.uGiro.value.set(0,0,0)}
  escenaMenu(){this.limpiarEscena();this.m.vestirBola(this.m.bola,this.yo.bola);this.bolaEn(V(.27,-.50,RB),new T.Quaternion().setFromEuler(new T.Euler(-.62,.18,.3)));this.luzB.value=V(1.2,-1.5,1.7);this.esc='menu'}
  async menu(){this.est='menu';this.partida=null;this.cam.cerrar();this.hud();this.modoCam=this.pref.cam;this.snd.musica=1;this.snd.menu=true;if(this.m.act.n!=='subsuelo'){await this.telon();await this.irSede('subsuelo');this.escenaMenu();this.telon(false)}else this.escenaMenu();this.mesa.chico&&(this.mesa=new Mesa(RAPIER));this.palosNuevos();
    this.pantalla('menu',`<div class="logo">chuza</div><nav class="fila">${[['jugar','Jugar'],['turnos','Por turnos'],['chico','Palo chico'],['remates','Remates'],['practica','Práctica'],['vestuario','Vestuario'],['ajustes','Ajustes']].map(([k,n])=>`<button data-a="${k}">${ANI}${n}</button>`).join('')}</nav>`,'bajo ini')}
  pantalla(id,html,cls=''){const p=$('#pant');p.className='pant '+cls;p.dataset.id=id;p.innerHTML=html;p.hidden=!html;const b=p.querySelector('[data-foco]')||p.querySelector('button:not([disabled])');b?.focus({preventScroll:true});$('#pausaB').hidden=!this.partida;document.body.dataset.p=id||''}
  async telon(on=true,d=.32){const t=$('#telon');t.style.transitionDuration=d+'s';t.classList.toggle('on',on);await esp(d+.03)}
  async irSede(n){const m=this.m;if(!m.sedes[n])$('#cargaS').hidden=false;await new Promise(r=>setTimeout(r,30));await m.sede(n);$('#cargaS').hidden=true;this.sede=n;this.snd.lugar(n);if(n==='salina')m.tablero.ubicar({w:1.8,x:0,y:20.02,z:2.64,salina:true});else m.tablero.ubicar({w:1.5,x:0,y:5.2,z:n==='estacion'?2.05:2.02});this.luz(1)}
  accion(a,b){this.snd.iniciar();this.snd.ui();const P=this;const f={jugar:()=>P.elegirModo(),turnos:()=>P.armarTurnos(),chico:()=>P.previo({modo:'chico',chico:true,sede:'subsuelo'}),remates:()=>P.previo({modo:'remates',sede:'subsuelo'}),practica:()=>P.previo({modo:'practica',sede:P.pSede||'subsuelo'}),vestuario:()=>P.vestuario(),ajustes:()=>P.ajustes(),menu:()=>P.menu(),historia:()=>P.previo({modo:'historia',cap:+b.dataset.i,...HIST[+b.dataset.i]}),libre:()=>P.elegirSede(),sede:()=>P.elegirRival(b.dataset.s),rival:()=>P.previo({modo:'libre',sede:P.eSede,rival:b.dataset.r||null})}[a];f&&f()}
  elegirModo(){const c=guardado.cap;this.pantalla('modo',`<h2>La última noche</h2><div class="caps">${HIST.map((h,i)=>`<button data-a="historia" data-i="${i}" ${i>c?'disabled':''} ${i===Math.min(c,2)?'data-foco':''}><b>${h.t}</b><span>${SEDES[h.sede].n} · ${RIVALES[h.rival].n}</span><em>${i<c?'Ganada':i>c?'Ganá la anterior':'Tu próxima partida'}</em></button>`).join('')}</div><nav class="fila"><button data-a="libre">${ANI}Partida libre</button><button data-a="menu">${ANI}Volver</button></nav>`,'bajo')}
  elegirSede(){this.pantalla('sede',`<div class="tiras">${['subsuelo','salina','estacion'].map(s=>{const no=s==='salina'&&guardado.cap<2;return `<button data-a="sede" data-s="${s}" ${no?'disabled':''} class="t-${s}"><b>${SEDES[s].n}</b><span>${no?'Se abre después de dos victorias en La última noche.':SEDES[s].d}</span></button>`}).join('')}</div><button class="volver" data-a="menu">Volver</button>`,'llena')}
  elegirRival(s){this.eSede=s;this.pantalla('rival',`<h2>¿Contra quién?</h2><nav class="fila">${Object.entries(RIVALES).map(([k,r])=>`<button data-a="rival" data-r="${k}">${ANI}${r.n}</button>`).join('')}<button data-a="rival">${ANI}Solo contra la pista</button><button data-a="menu">${ANI}Volver</button></nav>`,'bajo')}
  // antes de jugar: bola y control
  previo(o){this.pend=o;this.elegirBola(()=>this.elegirControl(()=>this.comenzar(this.pend)),o.chico)}
  elegirBola(sig,chico){if(chico)return sig();this.sig=sig;this.esc='estante';this.limpiarEscena();this.est3.visible=true;this.sel=Math.max(0,this.ebolas.indexOf(this.yo.bola));const act=()=>{const k=this.ebolas[this.sel],b=BOLAS[k];this.yo.bola=k;$('#bn').textContent=b.n.toLowerCase();$('#bd').textContent=b.d;$('#bk').textContent=coma(b.m)+' kg'};this.pantalla('bola',`<div class="bolaT"><div class="cc" id="bn"></div><p id="bd"></p><p class="act" id="bk"></p><nav class="fila centro"><button data-b="-1" aria-label="Bola anterior">Anterior</button><button data-b="0" data-foco>${ANI}Elegir</button><button data-b="1" aria-label="Bola siguiente">Siguiente</button></nav></div>`,'medio');act();this.bolaMueve=d=>{this.snd.ui(1.2);this.sel=(this.sel+d+this.ebolas.length)%this.ebolas.length;act()}}
  elegirControl(sig){this.guardarYo();this.sig=sig;this.pantalla('control',`<h2>¿Cómo tirás?</h2><div class="caps dos"><button data-c="camara" ${this.yo.control==='camara'?'data-foco':''}><b>Con el brazo</b><span>De pie frente a la cámara, con la mano vacía. Se procesa en este equipo y tu imagen no se muestra ni se guarda.</span></button><button data-c="mouse" ${this.yo.control!=='camara'?'data-foco':''}><b>Mouse, dedo o teclado</b><span>Llevá la bola atrás y soltala hacia adelante.</span></button></div>`,'bajo')}
  guardarYo(){guardado.yo=this.yo;guardar()}
  vestuario(){this.limpiarEscena();this.esc='vestuario';const y=this.yo,ch=(n,L,i,c)=>`<div class="op"><span>${n}</span><div>${L.map((q,k)=>`<button class="chip" data-v="${c}" data-i="${k}" aria-pressed="${k===i}" aria-label="${n} ${k+1}" style="background:${q}"></button>`).join('')}</div></div>`;
    this.pantalla('vest',`<div class="lado"><h2>Vestuario</h2><label class="op"><span>Nombre</span><input id="nom" maxlength="10" value="${esc(y.n)}"></label><div class="op"><span>Mano que tira</span><div><button data-v="mano" data-i="R" class="txt" aria-pressed="${y.mano==='R'}">Derecha</button><button data-v="mano" data-i="L" class="txt" aria-pressed="${y.mano==='L'}">Izquierda</button></div></div>${ch('Campera',CAMP.map(c=>c[0]),y.campera,'campera')}${ch('Puño',['linear-gradient(#175B58 25%,#F0E4C8 25% 42%,#175B58 42% 56%,#C5301F 56% 73%,#175B58 73%)','linear-gradient(#17181A 35%,#F0E4C8 35% 65%,#17181A 65%)','linear-gradient(#17181A 35%,#F5A623 35% 65%,#17181A 65%)'],y.puno,'puno')}${ch('Piel',PIEL.map(p=>p[0]),y.piel,'piel')}<button class="sal" data-a="menu" data-foco>${ANI}Listo</button></div>`,'derecha')}
  ajustes(desde){this.deAj=desde;if(!this.partida)this.escenaMenu();const p=this.pref,op=(n,k,L)=>`<div class="op"><span>${n}</span><div>${L.map(([v,t])=>`<button class="txt" data-j="${k}" data-i="${v}" aria-pressed="${String(p[k])===String(v)}">${t}</button>`).join('')}</div></div>`;
    this.pantalla('ajustes',`<div class="lado ancho"><h2>Ajustes</h2>${op('Ayuda al tirar','ayuda',[['generosa','Generosa'],['normal','Normal'],['libre','Sin ayuda']])}${op('Rivales','dif',[['tranquilo','Tranquilos'],['parejo','Parejos'],['bravo','Bravos']])}${op('Cámara estable','estable',[[true,'Sí'],[false,'No']])}${op('Repetir las chuzas','auto',[[true,'Sí'],[false,'No']])}${op('Con cámara','sentado',[[false,'De pie'],[true,'Sentado o gesto corto']])}${op('Imagen','calidad',[['auto','Automática'],['eco','Eco'],['medio','Media'],['alto','Alta'],['ultra','Ultra']])}<label class="op"><span>Sonido</span><input type="range" min="0" max="1" step=".05" value="${p.vol}" data-r="vol"></label><label class="op"><span>Radio</span><input type="range" min="0" max="1" step=".05" value="${p.mus}" data-r="mus"></label><button class="sal" data-a2="cerrarAj" data-foco>${ANI}Listo</button></div>`,'derecha')}
  armarTurnos(){if(this.esc!=='menu')this.escenaMenu();this.nt=this.nt||[{...this.yo,n:this.yo.n},{...this.yo,n:'Malena',campera:1,bola:'marea'}];this.pantalla('turnos',`<h2>Por turnos</h2><div class="gente">${this.nt.map((j,i)=>`<div><input maxlength="10" data-tn="${i}" value="${esc(j.n)}" aria-label="Nombre del jugador ${i+1}"><button class="txt" data-tm="${i}">${j.mano==='R'?'Diestro':'Zurdo'}</button><button class="txt" data-tc="${i}">${j.control==='camara'?'Con el brazo':'Mouse o dedo'}</button>${this.nt.length>1?`<button class="txt" data-tx="${i}" aria-label="Quitar a ${esc(j.n)}">Quitar</button>`:''}</div>`).join('')}</div><nav class="fila">${this.nt.length<6?`<button data-t="mas">${ANI}Sumar jugador</button>`:''}<button data-t="ya" data-foco>${ANI}Empezar</button><button data-t="chico">${ANI}A palo chico</button><button data-a="menu">${ANI}Volver</button></nav>`,'bajo')}
  // ---------- partida
  async comenzar(o){this.pantalla('','');this.snd.menu=false;this.snd.musica=.55;const yo={...this.yo};let J=o.jug?o.jug.map(j=>({...j})):[yo];if(o.rival)J.push({ia:new Rival(o.rival,SEDES[o.sede].ac,this.pref.dif),n:RIVALES[o.rival].n});
    for(const j of J){j.pl=Rg.nuevaPlanilla(!!o.chico);j.seg=0;j.maxseg=0;j.ch=0;j.rem=0}this.partida={...o,J,i:0,tiros:0,rem:0,hechos:0};this.chico=!!o.chico;this.porTirar=false;this.mejor=this.previa=null;await this.telon();this.aceite=new Aceite(SEDES[o.sede].ac);if(o.sede==='salina')this.viento??=(Math.random()<.5?-1:1)*(.03+Math.random()*.05);this.mesa=new Mesa(RAPIER,this.chico);await this.irSede(o.sede);this.m.chico=this.chico;for(const p of this.m.palos)p.geometry=this.chico?this.m.gPalo.c:this.m.gPalo.g,p.material.uniforms.uK.value=this.chico?.63:1;if(this.m.act.otros)this.m.act.otros.visible=!this.chico||true;this.palosNuevos(o.modo==='remates'?[...Array(10).keys()].filter(q=>!REM[0].includes(q)):[]);this.limpiarEscena();this.m.tablero.obj.visible=true;this.m.tablero.sede(o.sede);this.planilla();this.lineas=[];this.lin(false);
    if(o.modo==='historia'||o.modo==='libre'&&o.rival){this.esc='intro';this.introT=0;const r=J[1].ia,g=this.gente[r.id];this.colocar(g,.62,-1.5,r.mano<0?200:160);g.clipA='espera';this.telon(false,.6);this.pantalla('intro',`<h2 class="gr">${o.modo==='historia'?o.t:SEDES[o.sede].n}</h2><p>${o.modo==='historia'?o.d:'«'+r.frase[0]+'»'}</p><nav class="fila"><button data-g="seguir">${ANI}A la pista</button></nav>`,'bajo');await new Promise(r=>this.seguir=r);this.pantalla('','');await this.telon()}
    this.turno(true)}
  jug(){const p=this.partida;return p.J[p.i]}
  planilla(){const p=this.partida;if(!p)return;const T_=this.m.tablero;if(p.modo==='practica'){T_.poner([{n:'PRÁCTICA',c:['','','','','','','','','',''],t:String(p.tiros||0),act:1}]);return}if(p.modo==='remates'){T_.poner([{n:'REMATES',c:['','','','','','','','','',''],t:String(p.hechos),act:1}]);return}
    const f=p.J.map((j,i)=>{const pr=Rg.parciales(j.pl);return {n:j.n.toUpperCase(),c:j.pl.cuadros.map((_,k)=>Rg.signos(j.pl,k).join(k===9?'':' ').trim()),t:String(Rg.total(j.pl)||''),act:i===p.i}});const n=f.length,a=n>2?[f[p.i],f[(p.i+1)%n]]:f;T_.poner(a)}
  palosNuevos(f=[],pos){this.mesa.quitarBola();this.mesa.armar(f,pos);this.mesa.poses(this.pb);this.pa.set(this.pb);this.verPalos()}
  verPalos(k=1){const P=this.m.palos,a=this.pa,b=this.pb;for(let i=0;i<10;i++){const o=i*7,p=P[i];if(b[o+2]<-5){p.visible=false;continue}p.visible=true;p.position.set(mix(a[o],b[o],k),mix(a[o+1],b[o+1],k),mix(a[o+2],b[o+2],k));let s=a[o+3]*b[o+3]+a[o+4]*b[o+4]+a[o+5]*b[o+5]+a[o+6]*b[o+6]<0?-1:1;p.quaternion.set(mix(a[o+3]*s,b[o+3],k),mix(a[o+4]*s,b[o+4],k),mix(a[o+5]*s,b[o+5],k),mix(a[o+6]*s,b[o+6],k)).normalize()}}
  colocar(g,x,y,yaw,esp=false){g.grupo.visible=true;g.grupo.matrix.makeRotationZ(yaw*Math.PI/180);if(esp)g.grupo.matrix.scale(V(-1,1,1));g.grupo.matrix.setPosition(x,y,0);g.grupo.matrixWorldNeedsUpdate=true;g.grupo.quaternion.setFromRotationMatrix(new T.Matrix4().makeRotationZ(yaw*Math.PI/180))}
  async turno(nuevo){const p=this.partida;if(!p)return;const j=this.jug();this.limpiarEscena();this.m.tablero.obj.visible=true;this.planilla();this.vt=1;this.snd.musica=.4;this.guia=null;this.pie=this.mesa.enPie();this.modoCam=this.pref.cam;
    if(p.modo==='practica')this.verAceite(true);if(j.ia)return this.turnoRival(j);
    this.vestir(j);this.sg=j.mano==='L'?-1:1;const cambia=p.J.length>1&&!p.rival&&nuevo;this.m.vestirBola(this.m.bola,this.chico?'chica':j.bola);j.x??=0;this.p=0;this.pm=0;this.px=j.x;this.esc='pov';
    if(cambia){this.est='cambio';this.telon(false);let n=8;this.pantalla('cambio',`<h2>${esc(j.n)}, te toca.</h2><p>${j.control==='camara'?j.cal?'Parate en el centro. Ya tengo tu calibración.':'Parate frente a la cámara.':'Agarrá el mouse o el teclado.'}</p><div class="cuenta" id="cu">8</div><nav class="fila"><button data-g="seguir">${ANI}Listo</button></nav>`,'bajo');const f=new Promise(r=>this.seguir=r);const id=setInterval(()=>{n--;const c=$('#cu');if(c)c.textContent=n;if(n<=0)this.seguir()},1000);await f;clearInterval(id);if(this.partida!==p)return;this.pantalla('','')}
    if(j.control==='camara'){this.telon(false);if(!await this.alistarCamara(j))j.control='mouse';if(this.partida!==p)return}else this.cam.cerrar();
    this.telon(false);this.apuntar()}
  apuntar(){const p=this.partida,j=this.jug();this.est='apuntar';$('#pausaB').hidden=false;this.corte=true;this.zo=0;this.esc='pov';this.p=0;this.pm=0;this.sw=null;this.ef=j.efecto??1;const sug=this.sugerir(j);if(!j.ap||this.pref.ayuda!=='libre'&&(this.pie.length<10||this.pref.ayuda==='generosa'||p.tiros<2)){this.px=sug.x;this.ang=sug.ang}else{this.px=j.ap.x;this.ang=j.ap.ang}this.ang0=this.ang;this.px0=this.px;this.gx=0;j.gesto?.reset();this.tut=!guardado.des.tut&&p.tiros<2;this.textoApuntar()}
  efectos(j){const L=this.chico?[{n:'Recto',rpm:120,eje:0},{n:'Con efecto',rpm:200,eje:30}]:[{n:'Recto',rpm:140,eje:0},{n:'Gancho',rpm:270,eje:40},{n:'Gancho abierto',rpm:360,eje:60},{n:'Inverso',rpm:230,eje:-34}];return L}
  vientoPista(){return this.sede==='salina'?this.viento||0:0}
  objetivo(){const pie=this.pie;if(pie.length>=9)return this.sg*.078;if(!pie.length)return 0;const f=pie.map(i=>{const p=this.mesa.p[i]?.translation();return p?[p.x,p.y]:LUGARES[i]}).sort((a,b)=>a[1]-b[1]),fr=f[0];const lejos=f.find(q=>Math.abs(q[0]-fr[0])>.5);let x=fr[0];if(f.length>1){const m=f.reduce((s,q)=>s+q[0],0)/f.length;x+=Math.sign(m-fr[0]||this.sg)*.045*(lejos?-1.6:1)}return cl(x,-.47,.47)}
  sugerir(j){const e=this.efectos()[cl(this.ef,0,this.efectos().length-1)],o=this.objetivo(),x=this.pie.length>=9?this.sg*(e.eje<20?.02:.17):cl(-o*.45,-.36,.36);return apuntar(x,o,{...entrega({...e,eje:e.eje*this.sg,bola:j.bola,chico:this.chico}),viento:this.vientoPista()},this.aceite,true)}
  flecha(){const x=this.px+Math.tan(this.ang*Math.PI/180)*4.5;return {x,i:cl(Math.round(x/(5*LW/39)),-3,3)}}
  textoApuntar(){const j=this.jug(),f=this.flecha(),e=this.efectos()[cl(this.ef,0,9)]||this.efectos()[0],cam=j.control==='camara',p=this.partida;const nom=FLE[f.i+3];const tit=this.pie.length<10&&p.modo!=='practica'?(this.pie.length<5?nomR(this.pie):this.pie.length+' en pie'):nom;
    if(this.tut)this.hud(`<div class="figs">${['s1','s2','s3','s4'].map((k,i)=>`<svg viewBox="130 95 760 810" class="${i===this.figA?'on':''}"><path fill-rule="evenodd" d="${SIL[k]}"/></svg>`).join('')}</div><h3>${cam?'Mano al pecho. Dejá caer el brazo.':TACTIL?'Apoyá el dedo y llevá la bola atrás.':'Mantené el clic y llevá la bola atrás.'}</h3><p>${cam?'No empujes: la bola hace el péndulo sola.':TACTIL?'Después, un envión hacia adelante.':'Después, un envión hacia adelante. Con teclado, mantené Espacio y soltá.'}</p>`);
    else this.hud(`<h3>${tit}</h3><p>${cam?'Corré los hombros para cambiar de tabla.':TACTIL?`${e.n}. Deslizá al costado para apuntar; después, atrás y adelante.`:`${e.n}. Con ↑ ↓ cambiás el efecto y con ← → la tabla.`}</p>`)}
  verAceite(v){this.m.act.uP.uVerAceite.value=v?1:0;this.lin(v)}
  // ---------- tiro del jugador
  tirar(t){
    if(this.porTirar||this.est!=='balanceo'&&this.est!=='apuntar')return
    const j=this.jug(),k={generosa:.72,normal:.38,libre:0}[this.pref.ayuda]
    const salida=entrega({...t,eje:t.eje*this.sg,bola:j.bola,chico:this.chico})
    const x=cl(this.px+(t.dx||0),-.47,.47)
    let ang=this.ang+(t.err||0)
    if(k){
      const raw=trayectoria({...salida,x,ang,viento:this.vientoPista()},this.aceite,999)
      const o=this.objetivo(),fx=raw.canaleta?Math.sign(raw.fin.canaleta)*.6:raw.x
      if(Math.abs(fx-o)<(this.pref.ayuda==='generosa'?.75:.42))ang=mix(ang,apuntar(x,o,{...salida,viento:this.vientoPista()},this.aceite).ang,k)
    }
    if(this.pie.length===10)j.ap={x:this.px,ang:this.ang}
    this.ult_={...t,x,ang};this.tr={...salida,x,ang}
    this.porTirar=true;this.est='balanceo';this.pm=.93
  }
  suelta(){const j=this.jug();this.porTirar=false;this.s=lanzar({...this.tr,viento:this.vientoPista()});this.dq=this.m.bola.quaternion.clone();this.est='rodando';this.trod=0;this.enMesa=false;
    // Al reiniciar desde pausa se puede omitir resultado() del tiro anterior.
    this.pego=this.cayo=false;this.golpeT=0
    this.ac=0;this.xEnt=null;this.sinBola=false
    this.grab=[];this.grab.inicio=this.t;this.grab.tiro={...this.tr};this.grab.choques=[];this.grab.viento=this.s.viento;this.grab.bola=this.m.bola.userData.k;this.grab.espejo=this.m.bola.scale.x
    this.grab.aceite={version:this.aceite.version,g:this.aceite.g.slice()}
    this.grabarPaso()
    this.puntos=[];this.pt=0;this.partida.tiros++;this.snd.tela();this.snd.musica=0;this.lentoHasta=0;this.contac=0;if(this.tut){guardado.des.tut=1;guardar()}this.quien=j;
    if(!j.ia){const g=this.ult_;let m='';if(g.err>1.1||g.err<-1.1)m='Se te cruzó el brazo';else if(this.tr.v>9.3)m='Muy fuerte: casi no dobla';else if(this.tr.v<6.1)m='Suave. Le va a costar llegar';else if((g.alto||0)>.12)m='Soltaste tarde';else m='Soltaste a tiempo';this.hud(`<h3>${m}</h3><p>${coma(this.tr.v*3.6)} km/h · ${Math.round(this.tr.rpm)} rpm</p>`);this.figA=3}}
  grabarPaso(){
    if(this.grab.length>=3000)return
    const s=this.s,q=this.dq,f=new Float32Array(77)
    f.set([s.x,s.y,s.z,q.x,q.y,q.z,q.w])
    f.set(this.pb,7)
    this.grab.push(f)
  }
  pasoFisico(){
    const s=this.s
    this.trod+=DT
    if(!this.enMesa){
      pasoBola(s,this.aceite)
      const w=V(s.wx,s.wy,s.wz),a=w.length()*DT
      if(a>0)this.dq.premultiply(new T.Quaternion().setFromAxisAngle(w.normalize(),a))
      if(s.golpe)this.snd.apoyo(s.golpe,s.x,s.y,s.b.m)
      if((this.pt=(this.pt+1)%6)===0)this.puntos.push([s.x,s.y,s.fase])
      if(s.y>=17.75){
        this.hud()
        if(s.canaleta){
          if(s.y>19.9){
            this.snd.pozo(s.x);this.m.bola.visible=false
            this.enMesa=this.sinBola=true;this.mesa.t=1
          }
        }else{
          this.mesa.t=0;this.mesa.bola(s,this.dq);this.enMesa=true
          this.vEnt=Math.hypot(s.vx,s.vy);this.aEnt=Math.atan2(-s.vx,s.vy)*180/Math.PI
        }
      }
    }else{
      this.pa.set(this.pb);this.mesa.paso();this.mesa.poses(this.pb)
      for(const c of this.mesa.contactos){
        if(++this.contac<90)this.snd.choque(c,this.chico)
        if(c.tipo!=='madera'&&c.f>1.3&&this.grab.choques.length<32){
          const evento={...c,t:this.trod}
          this.grab.choques.push(evento)
          if(c.tipo==='bola'&&c.f>3&&!this.pego){
            this.pego=true;this.golpeT=.12;this.grab.contacto=evento
          }
        }
      }
      if(!this.sinBola&&this.mesa.b){
        const b=this.mesa.b,t=b.translation(),q=b.rotation(),v=b.linvel(),w=b.angvel()
        if(this.xEnt==null&&t.y>=17.9)this.xEnt=mix(s.x,t.x,(17.9-s.y)/(t.y-s.y))
        s.x=t.x;s.y=t.y;s.z=t.z;s.vx=v.x;s.vy=v.y;s.vz=v.z;s.wx=w.x;s.wy=w.y;s.wz=w.z
        s.desl=Math.hypot(v.x-w.y*s.R,v.y+w.x*s.R)
        this.dq.set(q.x,q.y,q.z,q.w)
        if(t.y>19.55&&t.z<-.05&&!this.cayo){this.cayo=true;this.snd.pozo(t.x)}
      }
    }
    this.grabarPaso()
    if(this.enMesa&&(this.mesa.t>1.7&&this.mesa.quietos()||this.mesa.t>6.5))this.resultado()}
  resultado(){if(this.est!=='rodando')return;this.est='resultado';this.vt=1;this.pego=this.cayo=false;this.snd.rodar(null);const p=this.partida,j=this.quien,ahora=this.mesa.enPie(),k=this.pie.length-ahora.length,s=this.s;const llena=this.pie.length===10;this.aceite.gastar(this.puntos.concat(),1);if(j.ia)j.ia.aprender(s.canaleta?Math.sign(s.canaleta)*.55:this.xEnt??s.x);
    if(p.modo==='practica'||!j.ia){this.lineas.push(this.puntos);if(this.lineas.length>4)this.lineas.shift();this.lin(p.modo==='practica')}
    let tit='',sub='',cel=0;const strike=llena&&k===10,rem=!llena&&ahora.length===0&&k>0;let i=-1;
    if(p.modo==='practica'){tit=strike?'¡Chuza!':k+(k===1?' palo':' palos');sub=s.canaleta?'Se fue a la canaleta.':`Entró a ${coma(this.aEnt||0)}° y ${Math.round(Math.abs(this.xm0())*100)} cm del centro.`}
    else if(p.modo==='remates'){if(ahora.length===0){p.hechos++;tit='¡Adentro!';cel=.7;const r=guardado.rec;r.remates=Math.max(r.remates||0,p.hechos);r.lista=r.lista||{};r.lista[nomR(REM[p.rem])]=1;p.rem=(p.rem+1)%REM.length;p.fallos=0}else{p.fallos=(p.fallos||0)+1;tit=`${ahora.length===1?'Quedó':'Quedaron'} ${nomR(ahora)}`;sub=p.fallos>=3?'Pasamos al siguiente.':`Intento ${p.fallos} de 3`;if(p.fallos>=3){p.rem=(p.rem+1)%REM.length;p.fallos=0;p.errados=(p.errados||0)+1}}this.planilla()}
    else{i=Rg.anotar(j.pl,k);this.planilla();if(strike){j.seg++;j.ch++;j.maxseg=Math.max(j.maxseg,j.seg);tit=j.seg>=3?['','','','Tres al hilo','Cuatro al hilo','Cinco al hilo','Seis al hilo'][j.seg]||j.seg+' al hilo':'¡Chuza!';cel=Math.min(1,.55+.15*j.seg);if(!j.ia&&j.seg>=3)this.logro('hueso')}else{if(llena)j.seg=0;if(rem){tit='Remate';j.rem++;cel=.4}else if(k===0)tit=s.canaleta?'Canaleta':'Nada';else tit=k+(k===1?' palo':' palos');const l=nomR(ahora);if(ahora.length===2&&l==='7-10')sub='7-10. El peor de todos.';else if(ahora.length&&ahora.length<4&&llena)sub='Quedan '+l}
      const h=(p.maxK=Math.max(p.maxK||0,0));if(!j.ia&&(!this.mejor||k*10+(strike?20:0)+this.contac*.05>this.mejor.v))this.mejor={v:k*10+(strike?20:0)+this.contac*.05,g:this.grab,j,chico:this.chico}}
    if(cel){this.snd.publico(cel,j.ia?0:1)}else if(k===0||ahora.length===2&&nomR(ahora)==='7-10')this.snd.publico(.12,-1);this.hud(`<h3 class="${strike||rem?'gran':''}">${tit}</h3>${sub?`<p>${sub}</p>`:''}`);if(j.ia){const g=this.gente[j.ia.id];g.reac={c:cel?'festejo':k<4&&llena?'bronca':'espera',t:0}}
    this.previa={g:this.grab,j,chico:this.chico};this.tRes=0;this.verRep=strike&&this.pref.auto&&!j.ia&&!(p.modo==='practica')&&(j.ch===1||j.seg>=2&&j.seg%2===0||Math.random()<.35);this.hechoI=i}
  xm0(){return this.xEnt??this.puntos.at(-1)?.[0]??0}
  async despues(){this.est='barrida';const p=this.partida,j=this.quien;if(this.verRep){this.verRep=false;await this.repetir(this.previa,{auto:true});if(this.partida!==p)return}
    let nuevo=true,cambio=true,faltan=null;if(p.modo==='practica'||p.modo==='remates')cambio=false;else{const i=this.hechoI;if(Rg.completo(j.pl,i)){cambio=true}else{cambio=false;nuevo=Rg.enPie(j.pl)===10}}
    if(p.modo==='practica'){nuevo=true}if(p.modo==='remates'){if(p.errados>=3){return this.finRemates()}faltan=[...Array(10).keys()].filter(q=>!REM[p.rem].includes(q))}
    const fin=cambio&&p.J.every(q=>Rg.terminada(q.pl));const parados=this.mesa.enPie(),pos=[];for(const q of parados){const t=this.mesa.p[q].translation();pos[q]=[t.x,t.y]}
    await this.barrer(parados,nuevo,faltan);if(this.partida!==p)return;const f=nuevo?(faltan||[]):[...Array(10).keys()].filter(q=>!parados.includes(q));this.palosNuevos(f,nuevo?null:pos);this.sinBola=false;
    if(fin)return this.final();if(cambio){p.i=(p.i+1)%p.J.length;let g=0;while(Rg.terminada(p.J[p.i].pl)&&g++<7)p.i=(p.i+1)%p.J.length}
    await this.telon(true,.22);if(this.partida===p)this.turno(cambio)}
  barrer(parados,nuevo,faltan){if(this.sede==='salina')return (async()=>{await this.telon(true,.25);for(let i=0;i<4;i++)this.snd.toca(this.snd.uno?.('madera'),{g:.4,r:.9+i*.08,x:0,y:18,t:i*.16});await esp(.5)})();
    this.snd.motor(CICLO)
    return new Promise(r=>{
      this.bar={t:0,parados,nuevo,faltan:faltan||[],r}
      this.brr.visible=true
      for(const m of this.maquina.materiales)this.m.ambiente(V(0,17.8,.5),m.uniforms.uAC.value)
      moverMaquina(this)
    })
  }
  pasoBarra(dt){
    const b=this.bar
    if(!b)return
    b.t+=dt
    moverMaquina(this)
    if(b.t>=CICLO){this.brr.visible=false;this.bar=null;b.r()}
  }
  // ---------- rival
  async turnoRival(j){this.est='rival';this.esc='rival';const R=j.ia,g=this.gente[R.id];this.vestido=g;this.m.vestirBola(this.m.bola,R.bola);const riv=this.partida.J[0],dif=Rg.maximo(riv.pl)-Rg.maximo(j.pl),q=Rg.cuadroActual(j.pl);const t=R.decidir(this.pie,{presion:q>7?.5+(dif>0?.4:0):0});this.m.vestirBola(this.m.bola,t.bola);this.tr=t;this.rt=0;this.variacion=(q*1.7+(10-this.pie.length)*1.21);this.colocar(g,t.x-R.mano*.20,0,0);this.quien=j;this.hud(`<h3>Tira ${esc(j.n)}</h3><p>${this.vaDicho?'':this.marcador()}</p>`);this.telon(false);this.saltar=false}
  marcador(){const [a,b]=this.partida.J,x=Rg.total(a.pl),y=Rg.total(b.pl);return x===y?`Van iguales en ${x}.`:y>x?`Va ${y} a ${x}.`:`Vas ganando ${x} a ${y}.`}
  // ---------- webcam
  async alistarCamara(j){try{if(!this.cam.lista){this.pantalla('aviso',`<h2>Preparando la cámara</h2><p id="av">Abriendo la cámara…</p><nav class="fila"><button data-g="mouse">${ANI}Mejor con el mouse</button></nav>`,'bajo');this.seguir=()=>{this.cam.cerrar()};await this.cam.abrir(x=>{const e=$('#av');if(e)e.textContent=x});if(!this.cam.lista)return false}}catch(e){this.pantalla('aviso',`<h2>Seguimos sin cámara</h2><p>${esc(e.message)}</p><nav class="fila"><button data-g="seguir">${ANI}Jugar con mouse o teclado</button></nav>`,'bajo');await new Promise(r=>this.seguir=r);this.pantalla('','');return false}
    j.gesto=j.gesto||new Gesto({mano:j.mano,corto:this.pref.sentado});j.gesto.corto=this.pref.sentado;if(!j.cal)return this.calibrar(j);this.pantalla('','');return true}
  async calibrar(j){const g=j.gesto;this.est='calibrar';this.esc='calibrar';this.limpiarEscena();this.cp={paso:0,ms:[],t0:0};this.pantalla('cal',`<canvas id="sil" width="680" height="900"></canvas><div class="calI"><h2 id="ct">Soltá los brazos.</h2><p id="cs">Buscando tu silueta…</p></div><div class="calD"><p><b class="act">Postura</b> <b>Alcance</b> <b>Péndulo</b></p><p>Tu imagen no se muestra ni se guarda.</p></div><button class="volver" data-g="mouse">Mejor con el mouse</button>`,'llena cal');const ok=await new Promise(r=>{this.finCal=r;this.seguir=()=>r(false)});this.pantalla('','');this.esc='pov';if(ok){j.cal=g.cal;this.yo.cal=null}else this.cam.cerrar();return ok}
  pose(l,t,ar){if(this.est==='calibrar')return this.poseCal(l,t,ar);const j=this.partida&&this.jug();if(!j||j.ia||j.control!=='camara'||!j.gesto)return;if(this.pausado)return;const g=j.gesto;
    if(this.est==='apuntar'||this.est==='balanceo'&&!this.porTirar){const r=g.cuadro(l,t,ar);this.visto=l;const c=$('#mini');if(c)silueta(c.getContext('2d'),l,c.width,c.height,{ar,mano:j.mano});
      if(!r.ok&&(r.perdida||0)>1600&&this.est==='apuntar')this.aviso('No te veo. Volvé al centro del cuadro.');else if(r.ok)this.aviso('');
      if(this.est==='apuntar'){const base=this.px0;this.px=mix(this.px,cl(base+r.x,-.45,.45),.35);this.ang=mix(this.ang,this.ang0+(r.listo?r.ang:0)*.9,.3);this.figA=r.listo?1:0;if(['baja','atras'].includes(r.fase)){this.est='balanceo';this.pm=.4;this.figA=2;this.snd.tela(.6)}}
      else if(r.fase==='baja')this.pm=.42;else if(r.fase==='atras')this.pm=.60;else if(r.fase==='vuelve')this.pm=.80;
      if(r.cancelado||this.est==='balanceo'&&r.fase==='nada'&&!r.tiro){this.est='apuntar';this.pm=0}
      if(r.tiro){const q=r.tiro;this.tirar({v:q.v,rpm:this.chico?q.rpm*.6:q.rpm,eje:q.eje,err:cl(q.desvio*(this.pref.ayuda==='generosa'?1.2:2.4),-1.8,1.8),alto:0})}}
    else if(this.est==='cambio'){const r=g.cal?g.cuadro(l,t,ar):null;if(r?.listo)this.seguir?.()}}
  poseCal(l,t,ar){const c=this.cp,j=this.jug(),g=j.gesto;const cv=$('#sil');if(!cv)return;silueta(cv.getContext('2d'),l,cv.width,cv.height,{ar,mano:j.mano});const T_=(a,b)=>{$('#ct').textContent=a;$('#cs').textContent=b},pas=k=>document.querySelectorAll('.calD b').forEach((e,i)=>e.classList.toggle('act',i===k));const m=l&&g.medir(l,ar);
    if(!m||!m.okTorso){if(c.paso===0){c.ms=[];T_('Soltá los brazos.','No te veo entero. Alejate un paso y que entren los hombros y la cadera.')}return}
    if(c.paso===0){const cuelga=m.M[2]>.45&&m.M[1]-m.H[1]>m.sw*.95;if(m.sw>.62){T_('Alejate un paso.','Estás muy cerca de la cámara.');c.ms=[];return}if(!m.okMano||!cuelga){T_('Soltá los brazos.',m.okMano?'Dejalos colgando a los costados.':'No veo tu mano '+(j.mano==='R'?'derecha':'izquierda')+'. Alejate o bajá la cámara.');c.ms=[];return}const a=c.ms[c.ms.length-1];if(a&&Math.hypot(a.M[0]-m.M[0],a.M[1]-m.M[1])>.03)c.ms=[];c.ms.push(m);c.t0=c.ms.length===1?t:c.t0;T_('Quedate así.','Te veo bien.');if(c.ms.length>8&&t-c.t0>1100){g.calibrar(c.ms);g.enCal=true;g.reset();c.paso=1;pas(1);this.snd.ui(1.4);T_('Mano al pecho.','Como si sostuvieras la bola con la palma hacia arriba.')}}
    else{const r=g.cuadro(l,t,ar);if(c.paso===1&&r.fase==='listo'){c.paso=2;pas(2);this.snd.ui(1.6);T_('Ahora un péndulo.','Dejá caer el brazo, que vaya atrás y vuelva adelante.')}if(r.tiro){g.enCal=false;g.reset();this.snd.ui(1.9);this.snd.publico(.2);this.finCal(true)}else if(c.paso===2&&r.fase==='nada'&&t-(c.tn||t)>2500){T_('Otra vez.','Mano al pecho, abajo, atrás y adelante, sin frenar.');c.tn=t}else if(r.fase!=='nada')c.tn=t}}
  sinCamara(x){const j=this.partida&&this.jug();if(j&&!j.ia&&j.control==='camara'){j.control='mouse';this.aviso(x+' Seguís con mouse o teclado.',4);if(this.est==='balanceo'){this.est='apuntar';this.pm=0}if(this.est==='calibrar')this.finCal(false);else this.textoApuntar()}}
  // ---------- repetición
  async repetir(q,{auto=false}={}){if(!q?.g?.length)return;const prev=this.est;this.rep={q,t:auto?Math.max(0,this.golpeEn(q.g)-.32):0,v:auto?.22:.5,auto,cam:auto?'foso':'foso',yaw:.6,alt:.35,zoom:1,pausa:false,fin:(q.g.length-1)*DT};this.est='repe';this.m.vestirBola(this.m.bola,q.g.bola);this.R.malla.visible=this.L.malla.visible=false;this.m.bola.visible=true;const g=this.gente.gaston;this.vestir(q.j.ia?this.yo:q.j);const P=q.j.ia?this.gente[q.j.ia.id]:g;for(const k in this.gente)this.gente[k].grupo.visible=false;const mano=q.j.ia?q.j.ia.mano:q.j.mano==='L'?-1:1;const f0=q.g[0];this.colocar(P,f0[0]-mano*.20,0,0,!q.j.ia&&mano<0);this.rep.P=P;this.lin(false);this.hud();
    if(auto){this.hud('<p>Repetición. Tocá para seguir.</p>');await new Promise(r=>this.rep.r=r)}else{this.pantalla('repe',`<div class="linea"><input type="range" id="rt" min="0" max="1" step=".001" value="0" aria-label="Momento"></div><nav class="fila"><button data-q="pausa">Pausa</button><button data-q="vel">½ de velocidad</button><button data-q="foso" class="on">Foso</button><button data-q="bola">Bola</button><button data-q="orbita">Órbita</button><button data-q="tele">Lateral</button><span class="esp"></span><button data-q="foto">Foto</button><button data-q="clip">Guardar clip</button><button data-q="salir">Seguir</button></nav>`,'repe');await new Promise(r=>this.rep.r=r)}
    this.rep=null;this.mesa.poses(this.pb);this.pa.set(this.pb);this.verPalos()
    this.m.bola.material.uniforms.uGiro.value.set(0,0,0);this.hud();if(!auto)this.pantalla('','');this.est=prev;P.grupo.visible=false}
  golpeEn(g){
    if(g.contacto)return g.contacto.t
    for(let i=1;i<g.length;i++)if(g[i][1]>18)return i*DT
    return Math.max(0,g.length*DT-1)
  }
  pasoRep(dt){const r=this.rep,G=r.q.g;if(!r.pausa)r.t+=dt*r.v;if(r.t>=r.fin-.02){if(r.auto||r.graba){r.t=r.fin-.02;if(r.graba)this.pararClip();if(r.auto){r.r();return}}else r.t=0}if(r.auto&&r.t>this.golpeEn(G)+.62){r.r();return}
    const f=cl(r.t/DT,0,G.length-1.01),i=f|0,u=f-i,a=G[i],b=G[i+1],m=this.m;this.pa.set(a.subarray(7));this.pb.set(b.subarray(7));this.verPalos(u);const B=m.bola;B.scale.x=G.espejo;B.visible=b[2]>-.3&&b[1]<19.9;B.matrixAutoUpdate=true;B.position.set(mix(a[0],b[0],u),mix(a[1],b[1],u),mix(a[2],b[2],u));const qa=new T.Quaternion(a[3],a[4],a[5],a[6]),qb=new T.Quaternion(b[3],b[4],b[5],b[6]);B.quaternion.copy(qa).slerp(qb,u);const d=qa.clone().invert().multiply(qb);if(d.w<0)d.set(-d.x,-d.y,-d.z,-d.w);const an=2*Math.acos(cl(d.w,-1,1)),ax=V(d.x,d.y,d.z).normalize();B.material.uniforms.uGiro.value.copy(ax.multiplyScalar(an/DT/60*.5*(r.pausa?.3:Math.max(.25,r.v))));B.material.uniforms.uMano.value=0;this.luzB.value=GL.uLuzP.value;r.P.poner('tiro',2+r.t,{seguir:B.position.x,tiro:G.tiro});const e=$('#rt');if(e&&document.activeElement!==e)e.value=r.t/r.fin;
    const by=B.position.y,bx=B.position.x;if(r.cam==='foso')this.camA(V(.10,19.62,.30),V(-.02,12,.42),22);else if(r.cam==='bola')this.camA(V(bx+.07,Math.min(by-.85,16.7),.25),V(bx*.4,Math.min(by,16.7)+4.5,.24),24);else if(r.cam==='tele'){
      const mano=r.q.j.ia?.mano??G.espejo,k=sm(0,3,by)
      this.camA(V(mano*mix(2.87,3.4,k),cl(by-mix(.18,1.6,k),-2.5,15.4),mix(.74,1.15,k)),
        V(bx,by-.39*(1-k),mix(.66,.35,k)),mix(32,34,k))
    }else{const c=V(bx*.4,cl(by,0,18.6),.25),R=1.9*r.zoom;this.camA(V(c.x+Math.sin(r.yaw)*R*Math.cos(r.alt),c.y-Math.cos(r.yaw)*R*Math.cos(r.alt),Math.max(.06,.2+Math.sin(r.alt)*R)),c,28)}this.camYa=true}
  foto(){this.m.dibujar(0);this.cv.toBlob(b=>this.baja(b,'chuza-foto.png'),'image/png')}
  baja(b,n){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9e3)}
  clip(){const r=this.rep;if(r.graba)return this.pararClip();if(!self.MediaRecorder||!this.cv.captureStream)return this.aviso('Este navegador no graba clips. Probá con Foto.',3);const st=this.cv.captureStream(60);if(this.snd.c){const d=this.snd.c.createMediaStreamDestination();this.snd.sal.connect(d);d.stream.getAudioTracks().forEach(t=>st.addTrack(t))}const ty=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));const M=this.mr=new MediaRecorder(st,{mimeType:ty,videoBitsPerSecond:12e6}),ch=[];M.ondataavailable=e=>ch.push(e.data);M.onstop=()=>this.baja(new Blob(ch,{type:ty}),'chuza-clip.'+(ty.includes('mp4')?'mp4':'webm'));M.start();r.graba=true;r.t=Math.max(0,this.golpeEn(r.q.g)-1.4);r.v=.4;r.pausa=false;this.aviso('Grabando…',2)}
  pararClip(){this.rep.graba=false;this.mr?.state==='recording'&&this.mr.stop();this.aviso('Clip guardado',2);this.rep.t=0}
  // ---------- líneas de tiro
  lin(v){this.gl?.traverse(o=>o.geometry?.dispose());if(this.gl)this.m.esc.remove(this.gl);this.gl=null;if(!v||!this.lineas?.length)return;const g=this.gl=new T.Group;this.lineas.forEach((L,k)=>{const n=L.length;if(n<4)return;const w=k===this.lineas.length-1?.012:.006,P=[],I=[];L.forEach(([x,y],i)=>{P.push(x-w,y,.003,x+w,y,.003);if(i)I.push(i*2-2,i*2-1,i*2+1,i*2-2,i*2+1,i*2)});const ge=new T.BufferGeometry;ge.setAttribute('position',new T.Float32BufferAttribute(P,3));ge.setIndex(I);const c=k===this.lineas.length-1?[2.4,1.0,.10]:[1.,.9,.7];const m=new T.Mesh(ge,mat(`varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,`varying vec3 vP;uniform vec3 uCol;void main(){if(uRef>.5)discard;gl_FragColor=sale(uCol,vP);}`,{uCol:{value:V(...c)}},{m:{side:T.DoubleSide}}));m.frustumCulled=false;g.add(m)});this.m.esc.add(g)}
  // ---------- final
  async final(){const p=this.partida;this.est='final';const [a,b]=p.J,x=Rg.total(a.pl),r=guardado.rec;let tit,sub='';if(p.rival){const y=Rg.total(b.pl),g=x>y;tit=x===y?'Empate':g?(p.modo==='historia'&&p.cap===2?'Ganaste la última noche':'Ganaste'):`Ganó ${b.n}`;sub=`${x} a ${y}. `;if(p.modo==='historia'&&g){if(guardado.cap<=p.cap)guardado.cap=Math.min(3,p.cap+1);sub+=p.fin}else if(!g)sub+='«'+b.ia.frase[1+(Math.random()*2|0)]+'»';this.perdio=!g}
      else if(p.J.length>1){const o=[...p.J].sort((q,w)=>Rg.total(w.pl)-Rg.total(q.pl));tit=`Ganó ${esc(o[0].n)}`;sub=o.map(q=>`${esc(q.n)} ${Rg.total(q.pl)}`).join(' · ')}else{tit=`${x} puntos`;sub=x>(r[p.modo+p.sede]||0)?'Tu mejor marca en esta pista.':`Tu mejor marca es ${r[p.modo+p.sede]||x}.`}
    if(!p.J[0].ia){r[p.modo+p.sede]=Math.max(r[p.modo+p.sede]||0,x);const e=guardado.est;e.partidas=(e.partidas||0)+1;e.chuzas=(e.chuzas||0)+a.ch;e.remates=(e.remates||0)+a.rem;if(x>=180)this.logro('mandarina')}guardar();
    await this.telon(true,.3);this.limpiarEscena();this.m.tablero.obj.visible=true;this.m.tablero.ubicar(this.sede==='salina'?{w:1.8,x:0,y:20.02,z:2.64,salina:true}:{w:2.7,x:.3,y:2.6,z:1.95});this.planilla();this.esc='final';this.finT=0;this.vestir(p.J[0]);const G=this.gente.gaston;this.colocar(G,-1.25,-1.5,-14,p.J[0].mano==='L');G.reac={c:this.perdio?'espera':'festejo',t:0};if(b?.ia){const R=this.gente[b.ia.id];this.colocar(R,-2.15,-1.1,-24);R.reac={c:this.perdio?'festejo':'cruzado',t:0}}this.palosNuevos(this.sede==='salina'?[]:[...Array(10).keys()]);this.hud();this.telon(false,.5);this.snd.publico(.8,this.perdio?0:1);this.cam.cerrar();
    this.pantalla('final',`<h2 class="gr">${tit}</h2><p>${sub}</p><nav class="fila">${p.modo==='historia'&&!this.perdio&&p.cap<2?`<button data-f="sig">${ANI}Próxima parada</button>`:''}<button data-f="rev">${ANI}Revancha</button>${this.mejor?`<button data-f="mejor">${ANI}Ver la mejor bola</button>`:''}<button data-f="fin">${ANI}Apagar las luces</button></nav>`,'bajo')}
  finRemates(){const p=this.partida,r=guardado.rec;this.est='final';this.limpiarEscena();this.esc='final';this.finT=0;this.hud();const G=this.gente.gaston;this.colocar(G,-1.25,-1.5,-14);guardar();this.pantalla('final',`<h2 class="gr">${p.hechos} ${p.hechos===1?'remate':'remates'}</h2><p>Tu mejor serie es de ${r.remates||0}. Ya sacaste ${Object.keys(r.lista||{}).length} de ${REM.length}.</p><nav class="fila"><button data-f="rev">${ANI}Otra serie</button><button data-f="fin">${ANI}Apagar las luces</button></nav>`,'bajo')}
  logro(k){if(guardado.des[k])return;guardado.des[k]=1;guardar();this.aviso({hueso:'Tres chuzas al hilo. Quedó en tus estadísticas.',mandarina:'Más de 180. Partida grande.'}[k],4)}
  async apagar(){this.pantalla('','');for(let i=0;i<24;i++){this.luz(mix(.42,.03,i/23));if(i%6===0)this.snd.ui(.6);await esp(.05)}await this.telon();this.partida=null;await this.irSede('subsuelo');this.menu();this.telon(false,.6)}
  // ---------- pausa
  pausar(v=!this.pausado){if(!this.partida||this.est==='final'||this.est==='menu')return;if(v===this.pausado)return;this.pausado=v;if(v){this.antes={h:$('#pant').innerHTML,c:$('#pant').className,id:$('#pant').dataset.id};this.snd.c?.suspend();this.pt0=setTimeout(()=>{if(this.pausado&&this.cam.lista){this.cam.cerrar();this.camPausa=true}},20000);this.pantalla('pausa',`<h2>Pausa</h2><nav class="fila"><button data-p="seguir">${ANI}Seguir</button><button data-p="recal" ${this.jug()?.control==='camara'?'':'hidden'}>${ANI}Calibrar de nuevo</button><button data-p="ajustes">${ANI}Ajustes</button><button data-p="reiniciar">${ANI}Empezar de cero</button><button data-p="salir">${ANI}Dejar la partida</button></nav>`,'bajo osc')}else{clearTimeout(this.pt0);this.snd.c?.resume();const a=this.antes;this.pantalla(a.id,a.h,(a.c||'').replace('pant','').trim());if(this.camPausa){this.camPausa=false;this.cam.abrir().catch(e=>this.sinCamara(e.message))}this.ult=performance.now()}}
  // ---------- cámara de juego
  camA(p,o,l,k=1){if(k>=1){this.camP.copy(p);this.camO.copy(o);this.lente=l}else{this.camP.lerp(p,k);this.camO.lerp(o,k);this.lente=mix(this.lente,l,k)}}
  // ---------- cuadro
  lazo(t){requestAnimationFrame(q=>this.lazo(q));const dt=Math.min(.1,(t-this.ult)/1000);this.ult=t;if(dt<=0)return;if(document.hidden)return;this.medir(dt);this.cuadro(this.pausado?0:dt);this.m.tam();this.m.dibujar(this.pausado?0:dt)}
  medir(dt){if(this.pref.calidad!=='auto'||this.pausado)return;const M=this.med;M.push(dt);if(M.length<90)return;const s=[...M].sort((a,b)=>a-b)[60];this.med=[];const m=this.m;if(s>.0235&&(m.adap||1)>.5){m.adap=Math.max(.5,(m.adap||1)*(s>.04?.72:.86));if(m.adap<.72&&m.nq!=='medio'&&m.nq!=='eco')m.calidad('medio');else if(m.adap<.58&&m.nq==='medio')m.calidad('eco')}else if(s<.0125&&(m.adap||1)<1)m.adap=Math.min(1,(m.adap||1)*1.07)}
  cuadro(dt){this.t+=dt;const m=this.m,c=m.cam;m.aceite(this.rep?.q.g.aceite??this.aceite);this.camYa=false;this.snd.paso_(dt);m.tablero.paso(dt);if(this.pausado)return;
    for(const k in this.gente){const g=this.gente[k];if(g.grupo.visible&&!(this.rep&&g===this.rep.P)&&!(this.est==='rival'&&g===this.vestido&&!g.reac)&&!(g===this.vestido&&this.est==='rodando')){const r=g.reac;if(r){r.t+=dt;g.poner(r.c==='festejo'||r.c==='bronca'?r.c:r.c,r.c==='espera'||r.c==='cruzado'?r.t:Math.min(1.95,r.t))}else g.poner(g.clipA||'espera',this.t)}}
    if(this.esc==='menu'){const a=this.t*.12;this.camA(V(-.12+Math.sin(a)*.10,-1.55,.33+Math.sin(a*.7)*.03),V(-.12+Math.sin(a)*.03,6,.66),27)}
    else if(this.esc==='estante'){this.eb.forEach((o,i)=>{const s=i===this.sel;o.userData.k2=mix(o.userData.k2||0,s?1:0,1-Math.exp(-dt*9));o.position.set((i-2)*.37,-1-.06*o.userData.k2,.874+.055*o.userData.k2);o.userData.g=(o.userData.g||0)+dt*(s?.7:0);o.quaternion.setFromEuler(new T.Euler(.95,0,-.3+.2*i+(s?o.userData.g:0)));m.ambiente(o.position,o.material.uniforms.uAC.value)});for(const o of this.est3.children)if(o.material.uniforms.uCol)m.ambiente(V(0,-1.2,.8),o.material.uniforms.uAC.value);this.camA(V(0,-3.05,1.16),V(0,-1,.80),35,1-Math.exp(-dt*5))}
    else if(this.esc==='vestuario'){const C=V(.12,-2.9,1.28+Math.sin(this.t*1.3)*.004),R=this.R,G=R.orientar(V(-.30,.70,.62),V(-.55,.55,-.60));this.sg=this.yo.mano==='L'?-1:1;R.malla.visible=true;R.poner(C.clone().sub(R.Cw.bola.clone().applyQuaternion(G)),G,V(1,-.6,-1),V(.19,-3.5,1.38),{bola:1},.96);this.espejo(0);m.vestirBola(m.bola,this.yo.bola);this.bolaMano(C,G,0);this.lampara.set(-.32,-3.27,2.67);this.luzB.value=this.lampara;m.ambiente(V(0,-3,1.4),R.mat.uniforms.uAC.value);this.camA(V(.183*this.sg,-3.07,1.873),V(.20*this.sg+.0,-2.9,1.28),30)}
    else if(this.esc==='intro'){this.introT+=dt;const s=this.introT;this.camA(V(-.55+s*.02,-4.6+s*.05,1.35),V(.35,-1.2,1.08),34)}
    else if(this.esc==='calibrar')this.camA(V(0,11.4,1.62),V(0,17.4,1.62),30)
    else if(this.esc==='final'){this.finT+=dt;this.luz(mix(1,this.sede==='salina'?.7:.45,sm(0,4,this.finT)));this.camA(V(.55+Math.sin(this.t*.1)*.08,-5.3+Math.min(.5,this.finT*.05),1.08),V(0,2,1.42),27)}
    this.restoTiro=dt
    if(this.est==='rival')this.pasoRival(dt);if(this.partida&&['apuntar','balanceo','cambio'].includes(this.est))this.pasoPov(dt);
    if(this.est==='rodando'||this.est==='resultado'||this.est==='barrida')this.pasoRodar(this.restoTiro);if(this.est==='repe')this.pasoRep(dt);this.pasoBarra(dt);
    if(this.m.act.sal){const p=this.partida,k=p&&p.J?Math.min(1,p.tiros/36):0;this.tarde=mix(this.tarde||0,k,.02);m.act.cielo.material.uniforms.uTarde.value=this.tarde;}
    const o=this.snd.oido;o.x=this.camP.x;o.y=this.camP.y;o.z=this.camP.z;let tx=0,tz=0;if(this.tiembla>0){this.tiembla-=dt;const k=Math.min(1,this.tiembla/3)*.0011;tx=Math.sin(this.t*61)*k;tz=Math.sin(this.t*73)*k}if(this.golpeT>0&&!this.pref.estable){this.golpeT-=dt;tz+=Math.sin(this.t*140)*.006*this.golpeT/.12}
    // Las repeticiones y las fotos muestrean los efectos con el reloj del tiro.
    const toma=this.rep?.q.g??(['rodando','resultado'].includes(this.est)?this.grab:null);
    const tiempo=this.rep?.t??(this.trod+(this.est==='resultado'?this.tRes:0));
    m.reloj=toma?toma.inicio+tiempo:this.t;
    m.contacto=toma?.contacto
    m.choques=toma?.choques
    m.tiroT=tiempo
    m.viento=toma?.viento??this.vientoPista()
    m.impacto=m.contacto?tiempo-m.contacto.t:-1;
    m.desenfoque=0;
    if(!this.pref.estable){
      if(this.est==='repe'){
        const vista=this.rep.cam;
        m.foco=vista==='foso'?.94:vista==='bola'?.91:this.camP.distanceTo(this.camO);
        m.desenfoque=vista==='foso'?2.65:1.85;
      }else if(this.esc==='menu'||this.esc==='vestuario'||this.esc==='estante'){
        m.foco=this.esc==='estante'?2.04:this.camP.distanceTo(m.bola.position);
        m.desenfoque=this.esc==='menu'?2.65:1.9;
      }else if(this.est==='rival'||this.esc==='intro'){
        m.foco=this.camP.distanceTo(this.camO);
        m.desenfoque=1.35;
      }
    }
    if(this.R.malla.visible||this.L.malla.visible){
      const b=m.bola,u=b.material.uniforms,radio=b.visible&&u.uMano.value>0?(this.chico?RC:RB):0;
      let k=0;
      for(const o of [this.R,this.L]){
        o.mat.uniforms.uAgarre.value.set(b.position.x,b.position.y,b.position.z,radio);
        for(const dedo of ['Thumb2','Thumb3','Index3','Middle3','Ring3','Pinky3']){
          const d=u.uDedos.value[k++];
          if(o.malla.visible&&radio)d.copy(o.H.p[o.H.ix[o.s+'Hand'+dedo]]).applyMatrix4(o.malla.matrix);
          else d.set(0,0,-9);
        }
      }
    }
    c.position.copy(this.camP)
    // Desplazar sólo el ojo en formato vertical. Mantener centro de mira y suelta.
    if(this.esc==='pov'&&['apuntar','balanceo','cambio'].includes(this.est)){
      const vertical=1-sm(.46,1.08,c.aspect)
      c.position.x+=this.sg*vertical*(1-sm(0,.28,this.p))*(this.chico?.122:.143)
    }
    c.position.x+=tx;c.position.z+=tz;c.fov=cl(fovL(this.lente)*(c.aspect<1.4?mix(1.32,1,cl((c.aspect-.5)/.9,0,1)):1),12,95);c.up.set(0,0,1);c.lookAt(this.camO)}
  espejo(x){const M=new T.Matrix4().makeScale(this.sg,1,1);M.setPosition(x,0,0);this.MM=M;for(const o of[this.R,this.L]){o.malla.matrix.copy(M);o.malla.matrixWorldNeedsUpdate=true}}
  bolaMano(C,G,x){
    const b=this.m.bola
    b.visible=true;b.matrixAutoUpdate=true
    b.material.uniforms.uMano.value=1;b.material.uniforms.uGiro.value.set(0,0,0)
    b.position.set(x+this.sg*C.x,C.y,C.z)
    // Reflejar los agujeros junto con la mano. Conservar la misma escala
    // al integrar la orientación ya libre y al volver a verla en la repetición.
    b.scale.x=this.sg
    b.quaternion.set(G.x,G.y*this.sg,G.z*this.sg,G.w)
  }
  pasoPov(dt){const m=this.m,j=this.jug(),u=m.act.uP;
    if(this.est==='apuntar'){const k=this.keys;const d=(k.ArrowRight||k.KeyD?1:0)-(k.ArrowLeft||k.KeyA?1:0);if(d){this.px=cl(this.px+d*dt*.32,-.45,.45);this.ang0=this.ang;this.textoCada()}}
    if(this.sw)this.pasoSwing(dt);if(this.tut&&this.est==='apuntar'){const c=j.control==='camara'?this.figA||0:Math.floor(this.t/.75)%4;if(c!==this.fv){this.fv=c;document.querySelectorAll('.figs svg').forEach((e,i)=>e.classList.toggle('on',i===c))}}
    // Distancia temporal hasta el fondo del péndulo. Consumir sólo la
    // fracción de cuadro posterior a la separación en la simulación libre.
    if(this.porTirar){
      let resto=dt
      if(this.p<.6){
        const usado=Math.min(resto,(.6-this.p)/1.68)
        this.p+=usado*1.68;resto-=usado
      }
      const duracion=this.tr.tiempo
      const hasta=Math.max(0,(.93-this.p)*duracion/.33)
      if(resto>=hasta){this.p=.93;this.restoTiro=resto-hasta}
      else this.p+=resto*.33/duracion
    }else{
      const dp=this.pm-this.p,vel=dp>0?1.07:1.42
      this.p+=Math.sign(dp)*Math.min(Math.abs(dp),dt*vel*(.35+Math.min(1,Math.abs(dp)*4)))
    }
    const paso=Math.floor(ojoPaso(this.p)*4);if(paso!==this.paAnt){if(paso>(this.paAnt||0)&&this.est!=='apuntar')this.snd.paso(.6+.15*paso);this.paAnt=paso}
    if(this.corte)this.ex=this.px-this.sg*.143;this.ex=mix(this.ex??this.px,this.px-this.sg*(.143+.087*sm(.3,.84,this.p)),1-Math.exp(-dt*10));this.pov(this.p,0,dt);const f=this.flecha(),vis=this.est==='apuntar'?1:0;u.uFlecha.value=vis?f.i:99;u.uGuia.value=mix(u.uGuia.value,vis*(this.pref.ayuda==='libre'?0:1),.15);u.uGX.value=this.px;u.uGA.value=this.ang*Math.PI/180;
    if(this.porTirar&&this.p>=.93)this.suelta()}
  pov(p,seguimiento,dt){
    const m=this.m,e=ojo(p,1.66,this.pref.estable),x=this.ex
    const libre=this.est==='rodando'
    const tiro=this.porTirar||libre?this.tr:null
    this.R.malla.visible=true
    const r=brazo(this,p,e,{chico:this.chico,tiro,t:this.t,
      destino:tiro?(tiro.x-x)*this.sg:.235,mano:this.sg,estable:this.pref.estable,
      carga:BOLAS[this.chico?'chica':this.jug().bola].m})
    this.espejo(x)
    if(!libre)this.bolaMano(r.C,r.G,x)
    this.lampara.set(-.35,e.y-.05,e.z+.45);this.luzB.value=V(x-.35*this.sg,e.y-.05,e.z+.45);for(const o of[this.R,this.L]){m.ambiente(V(x,e.y+.4,1.35),o.mat.uniforms.uAC.value)}
    const q=mirada(p,e);const L=this.pref.estable?V(x,e.y+7,.5):V(x+q.o.x*this.sg,q.o.y,q.o.z);if(this.est==='apuntar')L.x+=Math.tan(this.ang*Math.PI/180)*3;let l=this.pref.estable?22:q.lente;if(this.est==='apuntar'&&this.pie.length<8&&!this.pref.estable){this.zo=mix(this.zo||0,1,1-Math.exp(-dt*1.1));}else this.zo=mix(this.zo||0,0,1-Math.exp(-dt*7));l*=1+.5*this.zo;L.z+=.25*this.zo;this.camA(V(x,e.y,e.z),L,l,this.corte?1:1-Math.exp(-dt*(seguimiento?23:16)));this.corte=false;if(p>.5)this.camP.y=e.y}
  textoCada(){if(this.tt&&this.t-this.tt<.25)return;this.tt=this.t;if(!this.tut)this.textoApuntar()}
  pasoRodar(dt){const m=this.m,b=m.bola;if(this.est==='rodando'){const pie=this.enMesa&&this.mesa.t>.9?this.mesa.enPie().length:9,tam=this.enMesa&&pie&&pie<=2?this.mesa.tambalean():0;const vt=tam>.35&&!this.pref.estable?.38:this.lentoQ?1:1;this.vt=mix(this.vt,this.rapido?4:vt,.12);this.ac+=dt*this.vt;let n=0;while(this.ac>=DT&&n++<60&&this.est==='rodando'){this.ac-=DT;this.pasoFisico()}if(n>=60)this.ac=0}
    const s=this.s;if(!s)return;if(this.est==='rodando'){this.verPalos(1);if(!this.sinBola){b.visible=s.z>-.32&&s.y<19.92;b.matrixAutoUpdate=true;b.position.set(s.x,s.y,s.z);b.quaternion.copy(this.dq);b.material.uniforms.uMano.value=this.trod<.2&&!this.quien.ia?1-this.trod/.2:0;if(this.trod>.25)this.luzB.value=GL.uLuzP.value;const w=V(s.wx,s.wy,s.wz).applyQuaternion(this.dq.clone().invert());b.material.uniforms.uGiro.value.copy(w.multiplyScalar(.5/60*this.vt))}this.snd.rodar(this.enMesa&&s.y>19.4?null:s)}
    const ia=this.quien.ia;if(ia){const g=this.vestido;if(this.est==='rodando')g.poner('tiro',2+this.trod,{seguir:this.m.bola.position.x,tiro:this.tr})}else if(this.modoCam!=='ojos'){const g=this.gente.gaston;if(!g.grupo.visible)this.colocar(g,this.tr.x-this.sg*.2,0,0,this.sg<0);g.reac=null;this.vestido=g;g.poner('tiro',Math.min(3.55,2+this.trod),{tiro:this.tr})}
    // POV: el brazo termina el gesto y la mirada sigue a la bola
    const tr=this.trod;if(!ia){const p=.93+Math.min(.6,tr*1.25);if(tr<.9&&this.modoCam==='ojos'){this.pov(p,true,dt)}else this.R.malla.visible=this.L.malla.visible=false}
    if(this.est==='barrida'&&this.bar||this.est==='resultado'||this.est==='rodando'){const by=s.y,bx=s.x;let P,O,l,k=1-Math.exp(-dt*4.2);const fin=this.enMesa;
      if(this.modoCam==='foso'){P=V(.10,19.62,.30);O=V(-.02,12,.42);l=22;k=1;if(tr<.5)P=null}else if(this.modoCam==='bola'&&!ia){P=V(bx+.07,Math.min(by-.85,16.6),.27);O=V(bx*.4,Math.min(by,16.6)+4.5,.24);l=24;k=1-Math.exp(-dt*14);if(tr<.25)P=null}
      else if(this.pref.estable){P=V(this.ex||0,-.4,1.5);O=V(0,mix(6,18.2,sm(.3,1.4,tr)),.35);l=mix(20,46,sm(.4,2,tr))}
      else{const w=sm(.35,1.5,tr);if(tr<(ia?1.1:.55))P=null;else{P=V(bx*.25*(1-sm(10,17,by)),cl(by-5.2,-.4,14.35),mix(1.30,.92,sm(4,16,by)));O=V(bx*.45,mix(Math.min(by+3,18.4),18.4,sm(9,17,by)),mix(.18,.26,w));l=mix(23,36,sm(5,17,by))}}
      if(this.bar&&!this.pref.estable){
        // Bajar la mirada hasta la boca de la máquina para que las mordazas
        // y las bases de los palos sigan visibles durante todo el barrido.
        P=V(.12,15.28,.45);O=V(0,18.54,.29);l=40;k=1-Math.exp(-dt*7)
      }
      if(P)this.camA(P,O,l,k)}
    if(this.est==='resultado'){this.tRes+=dt;if(this.tRes>(this.rapido?.5:1.35)){this.rapido=false;this.despues()}}}
  pasoRival(dt){const g=this.vestido,R=this.quien.ia;this.rt+=dt*(this.rapido?3:1);const t0=1.1+(R.id==='zurda'?.167*Math.sin(this.variacion):0);let t=this.rt-t0;if(this.rt<t0){g.reac=null;g.poner('tiro',0,{preparar:this.rt/t0,variante:this.variacion})}else g.poner('tiro',Math.min(2,t),{tiro:this.tr});const b=this.m.bola;b.scale.x=1;b.visible=true;b.matrixAutoUpdate=true;b.material.uniforms.uMano.value=0;b.material.uniforms.uGiro.value.set(0,0,0);this.luzB.value=GL.uLuzP.value;g.bola(b.position,b.quaternion);const pf=g.pies(),u=this.m.act.uP.uPies.value;pf.forEach((p,i)=>u[i].set(p.x,p.y+.08,.07,.095));const kk=sm(0,2,Math.max(0,t)),cp=V(mix(-1.75,-1.55,kk),mix(-5.9,-3.9,kk),1.18),co=V(.05,mix(-2.6,.9,kk),.86);this.camA(cp,co,29,this.rt<.06?1:1-Math.exp(-dt*6));const pas=t<.38?0:t<.7?1:t<1.1?2:t<1.5?3:4;if(pas!==this.rp){if(t>0&&pas)this.snd.paso(.5);this.rp=pas}if(t>=2.0){this.restoTiro=(t-2)/(this.rapido?3:1);this.tr={...this.tr,eje:this.tr.eje,chico:this.chico};this.ult_={};this.suelta();this.trod=0}}
  // ---------- entradas
  pasoSwing(dt){const s=this.sw;if(s.tecla){s.pull=Math.min(1,s.pull+dt/.85);this.pm=.4+.2*sm(0,1,s.pull);if(s.pull>.05&&this.est==='apuntar'){this.est='balanceo';this.figA=2;this.hud('')}}}
  lanzarTecla(){const s=this.sw;this.sw=null;if(!s)return;if(s.pull<.25){this.est='apuntar';this.pm=0;this.textoApuntar();return}const e=this.efectos()[this.ef]||this.efectos()[0],h=.5+.5*Math.random();this.tirar({v:6.3+2.3*s.pull,rpm:e.rpm*(.92+.16*h),eje:e.eje,err:(Math.random()+Math.random()-1)*{generosa:.25,normal:.8,libre:.8}[this.pref.ayuda],alto:0})}
  flick(){const s=this.sw;this.sw=null;const e=this.efectos()[this.ef]||this.efectos()[0],H=innerHeight,q=s.h,n=q[q.length-1],a=q.find(p=>n.t-p.t<110)||q[0],vy=(a.y-n.y)/H/Math.max(.012,(n.t-a.t)/1000),inc=(n.x-s.bx)/Math.max(30,s.by-n.y);const v=cl(5.9+1.05*Math.sqrt(Math.max(0,vy))*1.35+.7*s.pull,5.6,10);const g=-inc*this.sg;this.tirar({v,rpm:cl(e.rpm+Math.max(0,g)*180,90,430),eje:cl(e.eje+g*55,-45,75),err:cl(inc*1.1,-1.5,1.5),alto:0})}
  controles(){const c=this.cv,P=this;const inicio=()=>P.snd.iniciar();addEventListener('pointerdown',inicio,{once:true});addEventListener('keydown',inicio,{once:true});
    c.addEventListener('pointerdown',e=>{if(P.pausado)return;if(P.est==='repe'){if(P.rep.auto)return P.rep.r();P.arr={x:e.clientX,y:e.clientY};c.setPointerCapture(e.pointerId);return}if(P.est==='rival'||P.est==='rodando'&&P.quien.ia||P.est==='resultado'){P.rapido=true;return}if(P.est!=='apuntar'||P.jug().control==='camara')return;c.setPointerCapture(e.pointerId);P.sw={x:e.clientX,y:e.clientY,pull:0,by:e.clientY,bx:e.clientX,h:[{x:e.clientX,y:e.clientY,t:e.timeStamp}],tac:e.pointerType==='touch',a0:P.ang,px0:P.px}});
    c.addEventListener('pointermove',e=>{if(P.est==='repe'&&P.arr){P.rep.cam='orbita';P.rep.yaw-=(e.clientX-P.arr.x)*.006;P.rep.alt=cl(P.rep.alt+(e.clientY-P.arr.y)*.004,.02,1.3);P.arr={x:e.clientX,y:e.clientY};return}
      if(!P.sw){if(P.est==='apuntar'&&P.jug()?.control!=='camara'&&e.pointerType!=='touch'&&!P.pausado){const u=e.clientX/innerWidth-.5;if(P.mu!=null&&Math.abs(u-P.mu)<.4){P.ang=cl(P.ang+(u-P.mu)*9,-5,5);P.textoCada()}P.mu=u}return}
      const s=P.sw;if(s.tecla)return;for(const q of e.getCoalescedEvents?.()||[e])s.h.push({x:q.clientX,y:q.clientY,t:q.timeStamp});if(s.h.length>80)s.h.splice(0,40);const dy=(e.clientY-s.y)/innerHeight,dx=(e.clientX-s.x)/innerWidth;
      if(P.est==='apuntar'&&s.tac&&Math.abs(dx)>.02&&Math.abs(dx)>Math.abs(dy)*1.6){s.lat=true}if(s.lat){P.ang=cl(s.a0+dx*9,-5,5);P.textoCada();return}
      if(e.clientY>s.by){s.by=e.clientY;s.bx=e.clientX}s.pull=Math.max(s.pull,cl((s.by-s.y)/innerHeight/.24,0,1));if(s.pull>.12&&P.est==='apuntar'){P.est='balanceo';P.figA=2;P.hud('');P.snd.tela(.6)}if(P.est==='balanceo'&&!P.porTirar){P.pm=.4+.2*s.pull;const sube=(s.by-e.clientY)/innerHeight;if(s.pull>.3&&sube>Math.min(.10,.5*s.pull*.24))P.flick()}});
    const fin=e=>{P.arr=null;const s=P.sw;if(!s||s.tecla)return;if(P.est==='balanceo'&&!P.porTirar){if(s.pull>.3)P.flick();else{P.sw=null;P.est='apuntar';P.pm=0;P.textoApuntar()}}else P.sw=null};c.addEventListener('pointerup',fin);c.addEventListener('pointercancel',fin);
    c.addEventListener('wheel',e=>{if(P.est==='apuntar'){P.cambiaEfecto(e.deltaY<0?1:-1)}else if(P.est==='repe'&&P.rep)P.rep.zoom=cl(P.rep.zoom*(1+e.deltaY*.001),.35,3)},{passive:true});
    addEventListener('keydown',e=>{if(e.target.matches?.('input')&&e.target.type!=='range'){return}P.keys[e.code]=true;const pa=$('#pant'),men=!pa.hidden;if(e.code==='Escape'){if(P.est==='repe'&&!P.rep.auto){P.rep.r();return}if(P.pausado){P.pausar(false);return}if(P.partida)P.pausar(true);else if(P.est==='menu'&&pa.dataset.id!=='menu')P.accion('menu');return}
      if(men){if(pa.dataset.id==='bola'&&(e.code==='ArrowLeft'||e.code==='ArrowRight')){P.bolaMueve(e.code==='ArrowLeft'?-1:1);e.preventDefault();return}if(/^Arrow/.test(e.code)&&e.target.type!=='range'){const B=[...pa.querySelectorAll('button:not([disabled]):not([hidden]),input')],i=B.indexOf(document.activeElement),d=/Right|Down/.test(e.code)?1:-1;B[(i+d+B.length)%B.length]?.focus();e.preventDefault()}return}
      if(e.repeat)return;if(e.code==='Space'||e.code==='Enter'){e.preventDefault();if(P.est==='apuntar'&&P.jug().control!=='camara'&&!P.sw)P.sw={tecla:true,pull:0};else if(P.est==='repe'&&P.rep.auto)P.rep.r();else if(['rival','rodando','resultado'].includes(P.est))P.rapido=true}
      else if(P.est==='apuntar'&&(e.code==='ArrowUp'||e.code==='KeyW'))P.cambiaEfecto(1);else if(P.est==='apuntar'&&(e.code==='ArrowDown'||e.code==='KeyS'))P.cambiaEfecto(-1);else if(e.code==='KeyC'){const L=['ojos','bola','foso'];P.pref.cam=P.modoCam=L[(L.indexOf(P.modoCam)+1)%3];P.prefG();P.aviso({ojos:'Cámara: tus ojos',bola:'Cámara: detrás de la bola',foso:'Cámara: desde el foso'}[P.modoCam],1.6)}else if(e.code==='KeyR'&&P.est==='apuntar'&&P.previa){P.verPrevia()}else if(e.code==='KeyM'){P.pref.vol=P.pref.vol>0?0:.9;P.snd.volumen(P.pref.vol);P.prefG();P.aviso(P.pref.vol?'Sonido encendido':'Sonido apagado',1.4)}else if(e.code==='KeyP')P.pausar(true)});
    addEventListener('keyup',e=>{P.keys[e.code]=false;if((e.code==='Space'||e.code==='Enter')&&P.sw?.tecla)P.lanzarTecla()});
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&P.partida&&!P.pausado&&P.est!=='final')P.pausar(true);P.ult=performance.now()});addEventListener('resize',()=>P.m.tam());addEventListener('pagehide',()=>P.cam.cerrar());
    $('#pausaB').onclick=()=>P.pausar(true);$('#repB').onclick=()=>P.verPrevia();$('#efB').onclick=e=>{const n=P.efectos().length;P.ef=(P.ef+1)%n;P.cambiaEfecto(0);e.currentTarget.blur()};
    $('#pant').addEventListener('click',e=>P.click(e.target.closest('button')));$('#pant').addEventListener('input',e=>{const t=e.target;if(t.dataset.r){P.pref[t.dataset.r]=+t.value;if(t.dataset.r==='vol')P.snd.volumen(+t.value);else P.snd.volMus=+t.value;P.prefG()}else if(t.id==='nom'){P.yo.n=t.value.trim()||'Vos';P.guardarYo()}else if(t.dataset.tn)P.nt[+t.dataset.tn].n=t.value.trim()||'Jugador '+(+t.dataset.tn+1);else if(t.id==='rt'){P.rep.t=+t.value*P.rep.fin;P.rep.pausa=true}})}
  async verPrevia(){if(this.est!=='apuntar'||!this.previa)return;await this.repetir(this.previa);this.limpiarEscena();this.m.tablero.obj.visible=true;if(this.partida.modo==='practica')this.verAceite(true);this.vestir(this.jug());this.m.vestirBola(this.m.bola,this.chico?'chica':this.jug().bola);this.apuntar()}
  prefG(){guardado.pref=this.pref;guardar()}
  cambiaEfecto(d){const L=this.efectos();this.ef=cl(this.ef+d,0,L.length-1);this.jug().efecto=this.ef;this.snd.ui(1.2);if(this.pref.ayuda!=='libre'){const s=this.sugerir(this.jug());this.px=s.x;this.ang=s.ang;this.ang0=s.ang}this.textoApuntar()}
  click(b){if(!b||b.disabled)return;const d=b.dataset;this.snd.iniciar();if(d.a)return this.accion(d.a,b);this.snd.ui();
    if(d.b!=null){if(+d.b)this.bolaMueve(+d.b);else this.sig()}else if(d.c){this.yo.control=d.c;this.guardarYo();this.sig()}else if(d.g==='seguir'||d.g==='mouse')this.seguir?.();
    else if(d.v){const y=this.yo;y[d.v]=d.v==='mano'?d.i:+d.i;this.guardarYo();this.vestir(y);b.parentElement.querySelectorAll('button').forEach(q=>q.setAttribute('aria-pressed',q===b))}
    else if(d.j){const v=d.i==='true'?true:d.i==='false'?false:d.i;this.pref[d.j]=v;this.prefG();if(d.j==='calidad')this.calidad();b.parentElement.querySelectorAll('button').forEach(q=>q.setAttribute('aria-pressed',q===b))}
    else if(d.a2){if(this.deAj==='pausa'){this.pausado=false;this.pantalla(this.antes.id,this.antes.h,(this.antes.c||'').replace('pant','').trim());this.pausar(true)}else this.menu()}
    else if(d.tm!=null){const j=this.nt[+d.tm];j.mano=j.mano==='R'?'L':'R';this.armarTurnos()}else if(d.tc!=null){const j=this.nt[+d.tc];j.control=j.control==='camara'?'mouse':'camara';this.armarTurnos()}else if(d.tx!=null){this.nt.splice(+d.tx,1);this.armarTurnos()}
    else if(d.t){if(d.t==='mas'){const n=['Tomás','Inés','Lucho','Vera'][this.nt.length-2]||'Jugador '+(this.nt.length+1);this.nt.push({...this.yo,n,campera:this.nt.length%5,bola:this.ebolas[this.nt.length%5]});this.armarTurnos()}else this.comenzar({modo:'turnos',sede:'subsuelo',jug:this.nt,chico:d.t==='chico'})}
    else if(d.f){if(d.f==='rev')this.comenzar(this.limpioDe(this.partida));else if(d.f==='sig'){const i=this.partida.cap+1;this.comenzar({modo:'historia',cap:i,...HIST[i]})}else if(d.f==='mejor'){const h=$('#pant').innerHTML;this.repetir({...this.mejor}).then(()=>{this.limpiarEscena();this.m.tablero.obj.visible=true;this.esc='final';this.est='final';this.colocar(this.gente.gaston,-1.25,-1.5,-14);this.palosNuevos(this.sede==='salina'?[]:[...Array(10).keys()]);this.pantalla('final',h,'bajo')})}else this.apagar()}
    else if(d.p){if(d.p==='seguir')this.pausar(false);else if(d.p==='ajustes')this.ajustes('pausa');else if(d.p==='recal'){this.pausar(false);const j=this.jug();if(['apuntar','balanceo'].includes(this.est)){j.cal=null;if(j.gesto)j.gesto.cal=null;this.pantalla('','');this.turno(false)}}else{const o=this.limpioDe(this.partida);this.pausado=false;this.snd.c?.resume();this.snd.rodar(null);this.bar=null;this.rep=null;this.partida=null;if(d.p==='reiniciar')this.comenzar(o);else this.menu()}}
    else if(d.q){const r=this.rep;if(!r)return;if(d.q==='pausa'){r.pausa=!r.pausa;b.textContent=r.pausa?'Seguir':'Pausa'}else if(d.q==='vel'){r.v=r.v===.5?.12:r.v===.12?1:.5;b.textContent=r.v===1?'Velocidad real':r.v===.5?'½ de velocidad':'⅛ de velocidad'}else if(d.q==='foto')this.foto();else if(d.q==='clip')this.clip();else if(d.q==='salir')r.r();else{r.cam=d.q;b.parentElement.querySelectorAll('[data-q]').forEach(q=>q.classList.toggle('on',q===b))}}}
  limpioDe(p){const o={...p};for(const k of['J','i','tiros','rem','hechos','fallos','errados','maxK'])delete o[k];if(o.jug)o.jug=p.J.map(j=>({n:j.n,mano:j.mano,bola:j.bola,campera:j.campera,puno:j.puno,piel:j.piel,control:j.control,cal:j.cal,gesto:j.gesto,efecto:j.efecto}));return o}
  hud(h=''){const e=$('#hud');if(e.dataset.h===h)return;e.dataset.h=h;e.innerHTML=h;e.classList.toggle('on',!!h);const j=this.partida&&this.jug();$('#mini').hidden=!(h&&j&&!j.ia&&j.control==='camara'&&this.est==='apuntar'&&!this.tut);$('#repB').hidden=!(this.est==='apuntar'&&this.previa);const eb=$('#efB');eb.hidden=!(this.est==='apuntar'&&j&&!j.ia&&j.control!=='camara');if(!eb.hidden)eb.textContent=(this.efectos()[this.ef]||this.efectos()[0]).n}
  aviso(t,s=0){const e=$('#aviso');if(e.textContent!==t)e.textContent=t;e.classList.toggle('on',!!t);clearTimeout(this.avT);if(s)this.avT=setTimeout(()=>this.aviso(''),s*1000)}
}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ojoPaso=p=>cl((ojo(p,1.66,false).y+3.7)/3.3,0,.999);
const ANI='<svg class="ani" viewBox="0 0 40 40" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="5"><path d="M3 20a17 17 0 0 1 34 0M11 20a9 9 0 0 1 18 0"/><path d="M0 20a17 17 0 0 0 34 0M8 20a9 9 0 0 0 18 0"/></g></svg>';
const J=self.CHUZA=new Juego;J.cargar($('#lienzo')).catch(e=>{console.error(e);$('#cargaT').textContent='No se pudo abrir el juego: '+(e.message||e)+'. Probá con Chrome o Edge y la aceleración gráfica activada.'});
