import {Partido,hyp,DT,clamp} from '../../src/tercer-toque/src/logica.js';
// jugador simulado: error de tiempo y de puntería normales
export function bot(P,sk,r){ const a=P.acc; if(!a) return; const g=()=>(r()+r()+r()-1.5)/1.5;
  if(a._d===undefined){a._d=g()*sk.t; a._x=a.k==='rem'?(r()-.5)*1.9:a.k==='arm'?(r()-.5)*2:g()*sk.x; a._y=(r()-.5)*1.6; a._no=r()<sk.no}
  if(a.k==='saq'){ if(P.t>P.tf+1){P.humano({ax:(r()-.5)*1.5,ay:r()*.8,f:.75+g()*.2,q:clamp(1-Math.abs(a._d)*3,.2,1),tipo:(r()*3)|0,dt:a._d,ok:true})} return}
  if(a._no) return;
  if(a.k==='blo'){ if(P.t>a.t-.33+a._d&&!P.yo.salto){P.yo.salto=.6;P.yo.tc=P.t+.34;} return}
  if(P.t>=a.t+a._d) P.humano({ok:true,dt:a._d,ax:a._x,ay:a._y,f:.6+r()*.4,suave:r()<.12}) }
import {azar} from '../../src/tercer-toque/src/logica.js';
export function juega(o,sk,max=4000){ const P=new Partido(o), r=azar((o.semilla||1)*77+5); let c={}, dur=[],t0=0, por={}, err=0; P.sacar();
  const fps=o.fps||60; let guard=0; while(!P.fin&&guard++<fps*max){ P.paso(1/fps); bot(P,sk,r); for(const e of P.ev.splice(0)){ if(e.k==='punto'){por[e.e+e.por+(e.m||'')]=(por[e.e+e.por+(e.m||'')]||0)+1; dur.push(e.t-P._t0)} if(e.k==='toque'){c[(e.j===P.yo?'yo_':e.j.e?'r_':'c_')+e.kind]=(c[(e.j===P.yo?'yo_':e.j.e?'r_':'c_')+e.kind]||0)+1; if(e.kind==='saque')P._t0=e.t} }
    if(!P.B.p.every(Number.isFinite)) {err=1;break} if(P.fase==='punto'&&P.t>P.tf+1.2) P.sacar(); if(P.fase==='espera')P.sacar(); if(P.fase==='juego'&&P.t-P._t0>150){err='colgado';break} }
  return {P,c,por,dur,err,guard} }
if(process.argv[1]?.endsWith('equilibrio.mjs')) for(const sede of ['galpon','playa','terraza','estadio']) for(const nivel of [0,1,2]) for(const [n,sk] of [['nuevo',{t:.22,x:.5,no:.2}],['bueno',{t:.08,x:.2,no:.03}]]){ let g=0,a=0,b=0,D=[],C={},Q={},E=0; const M=24; for(let s=1;s<=M;s++){const q=juega({sede,nivel,hasta:15,semilla:s*31+nivel},sk); if(q.err)E++; g+=q.P.sets[0]>q.P.sets[1]; a+=q.P.pts[0];b+=q.P.pts[1]; D.push(...q.dur); for(const k in q.c)C[k]=(C[k]||0)+q.c[k]; for(const k in q.por)Q[k]=(Q[k]||0)+q.por[k]} D.sort((x,y)=>x-y); console.log(sede,nivel,n,'gana',g+'/'+M,'pts',(a/M).toFixed(1),(b/M).toFixed(1),'dur med',D[D.length>>1]?.toFixed(1),'p95',D[D.length*.95|0]?.toFixed(1),'err',E); if(n==='bueno'&&nivel===1) console.log('  ',JSON.stringify(C),JSON.stringify(Q)) }
