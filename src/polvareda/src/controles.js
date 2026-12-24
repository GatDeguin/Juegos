// teclado, mando, pantalla tactil y cuerpo escriben sobre la misma entrada
import {clamp} from './mate.js'
import {entrada} from './fisica.js'
export class Controles{
  constructor(){this.k={};this.n={};this.i=entrada();this.g=0;this.st=0;this.gi=0;this.fuente='teclado';this.tac={x:0,gas:0,freno:0,comp:0,truco:0,flip:0,env:0};this.cuerpo=null;this.ev=[];this.bt=[];this.aire0=0
    addEventListener('keydown',e=>{if(e.target.matches?.('input'))return;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();if(!this.k[e.code]){this.k[e.code]=performance.now();this.fuente='teclado';this.ev.push(e.code)}});addEventListener('keyup',e=>{delete this.k[e.code]});addEventListener('blur',()=>{this.k={}})}
  leer(dt,m,gatera){const k=this.k,q=(...c)=>c.some(x=>k[x]),i=this.i;const aire=m?.aire?1:0;if(aire&&!this.aire0)this.tA=performance.now();this.aire0=aire;const nueva=(...c)=>c.some(x=>k[x]&&k[x]>this.tA)
    const ar=q('ArrowUp','KeyW'),ab=q('ArrowDown','KeyS'),iz=q('ArrowLeft','KeyA'),de=q('ArrowRight','KeyD')
    this.g=clamp(this.g+(ar?dt/(gatera?1.15:.22):-dt/(gatera?.7:.16)));const x=(de?1:0)-(iz?1:0);this.gi+=clamp(x-this.gi,-dt*(x===0||x*this.gi<0?8.5:4.6),dt*(x===0||x*this.gi<0?8.5:4.6))
    i.gas=this.g;i.freno=ab&&!aire?1:0;i.giro=this.gi;i.comp=q('Space')?1:0;i.lean=aire?(nueva('ArrowDown','KeyS')?1:0)-(nueva('ArrowUp','KeyW')?1:0):0;i.whip=(q('KeyE')?1:0)-(q('KeyQ')?1:0);i.flip=q('KeyF')?1:0;i.truco=q('Digit1','Numpad1')?1:q('Digit2','Numpad2')?2:q('Digit3','Numpad3')?3:q('Digit4','Numpad4')?4:0;i.envion=q('ShiftLeft','ShiftRight')?1:0
    const p=[...(navigator.getGamepads?.()||[])].find(g=>g&&g.connected);if(p){const b=n=>p.buttons[n]?.value||0,dz=(v,d=.14)=>Math.abs(v)<d?0:(v-Math.sign(v)*d)/(1-d);const act=p.buttons.some(b=>b.pressed)||Math.abs(p.axes[0])>.3;if(act)this.fuente='mando'
      if(this.fuente==='mando'){i.gas=b(7);i.freno=aire?0:b(6);i.giro=dz(p.axes[0]);i.lean=aire?dz(p.axes[1]):0;i.whip=dz(p.axes[2]||0);i.comp=b(0);i.flip=b(1);i.truco=b(2)?1:b(3)?3:b(5)?2:b(4)?4:0;i.envion=b(10)||b(11)||b(12)?1:0}
      p.buttons.forEach((o,n)=>{if(o.pressed&&!this.bt[n])this.ev.push('b'+n);this.bt[n]=o.pressed});const ay=p.axes[1],ax=p.axes[0];if(Math.abs(ay)>.6||Math.abs(ax)>.6){if(!this.ej){this.ej=1;this.ev.push(Math.abs(ay)>Math.abs(ax)?(ay>0?'abajo':'arriba'):(ax>0?'der':'izq'))}}else this.ej=0;this.pad=p}
    const t=this.tac;if(this.fuente==='tactil'){i.gas=t.gas;i.freno=aire?0:t.freno;i.giro=t.x;i.comp=t.comp;i.flip=t.flip;i.truco=t.truco;i.lean=0;i.whip=0;i.envion=t.env}
    const c=this.cuerpo;if(c&&c.activo){this.fuente='cuerpo';c.escribir(i,m,dt)}
    return i}
  vibrar(f,ms=120){try{this.pad?.vibrationActuator?.playEffect('dual-rumble',{duration:ms,strongMagnitude:clamp(f),weakMagnitude:clamp(f*.6)});if(this.fuente==='tactil')navigator.vibrate?.(ms*f|0)}catch{}}
}
export function tactil(el,c){el.innerHTML=`<div class="tz" id="tzi"></div><button data-t="gas" class="tb g">Gas</button><button data-t="freno" class="tb f">Freno</button><button data-t="comp" class="tb c">Comprimir</button><button data-t="flip" class="tb m">Mortal</button><button data-t="truco" class="tb t">Truco</button><button data-t="env" class="tb e">Envión</button>`
  const z=el.querySelector('#tzi');let id=null,x0=0;z.addEventListener('pointerdown',e=>{c.fuente='tactil';id=e.pointerId;x0=e.clientX;z.setPointerCapture(id)});z.addEventListener('pointermove',e=>{if(e.pointerId===id)c.tac.x=clamp((e.clientX-x0)/70,-1,1)});const f=e=>{if(e.pointerId===id){id=null;c.tac.x=0}};z.addEventListener('pointerup',f);z.addEventListener('pointercancel',f)
  let tr=0;for(const b of el.querySelectorAll('.tb')){const k=b.dataset.t;b.addEventListener('pointerdown',e=>{e.preventDefault();c.fuente='tactil';b.setPointerCapture(e.pointerId);if(k==='truco'){tr=tr%4+1;c.tac.truco=tr}else c.tac[k]=1});const u=()=>c.tac[k]=0;b.addEventListener('pointerup',u);b.addEventListener('pointercancel',u)}}
