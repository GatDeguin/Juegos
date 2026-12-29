import RAPIER from '@dimforge/rapier3d-compat';import * as R from '../src/reglas.js';import * as F from '../src/fisica.js';
let ok=0,mal=0;const T=(n,c,x='')=>{c?ok++:mal++;console.log(c?'  bien':'  MAL ',n,x)};
const jugar=(a,ch)=>{const p=R.nuevaPlanilla(ch);for(const k of a)R.anotar(p,k);return p};
console.log('REGLAS');T('300',R.total(jugar(Array(12).fill(10)))===300);T('190',R.total(jugar(Array(21).fill(0).map((_,i)=>i%2?1:9)))===190,R.total(jugar(Array(21).fill(0).map((_,i)=>i%2?1:9))));T('canaletas',R.total(jugar(Array(20).fill(0)))===0);
T('235 de la captura',R.total(jugar([10,9,1,8,1,10,10,10,9,1,10,10,10,10,9]))===235);T('181 de la captura',R.total(jugar([9,1,10,7,2,9,1,8,2,10,10,9,0,10,9,1,8]))===181);
T('décimo termina',R.terminada(jugar([...Array(18).fill(0),3,4]))&&!R.terminada(jugar([...Array(18).fill(0),3,7])));T('pendiente',R.parciales(jugar([10,5]))[0]===null);T('máximo inicial 300',R.maximo(R.nuevaPlanilla())===300);
T('palo chico: tres tiros y diez sin bono',R.total(jugar([3,3,4,...Array(27).fill(1)],true))===10+27);T('palo chico remate',R.total(jugar([6,4,5,1,1,...Array(24).fill(0)],true))===10+5+7);
await RAPIER.init();console.log('PALOS');
for(const ch of[false,true]){const m=new F.Mesa(RAPIER,ch);m.armar();const M=m.p[0].mass();T((ch?'chico':'grande')+' masa',ch?M>.55&&M<1.:M>1.4&&M<1.66,M.toFixed(3)+' kg, centro '+m.p[0].localCom().z.toFixed(3));for(let i=0;i<960;i++)m.paso();T('diez quietos 4 s',m.enPie().length===10)}
const ac=new F.Aceite('social');const tb=[];
console.log('ENTRADA → palos (promedio de 24 y % de strike)');
for(const an of[0,2,4,6]){const l=[];for(const off of[-.02,.0,.03,.06,.09,.12,.16]){let s=0,st=0,n=24;for(let k=0;k<n;k++){const m=new F.Mesa(RAPIER);m.armar();const v=7.4+.04*k,a=an*Math.PI/180,x=off+(k%6-2.5)*.0016+.5*Math.tan(a);const b=F.lanzar({x,v});Object.assign(b,{y:17.72,x,z:F.RB,vx:-v*Math.sin(a),vy:v*Math.cos(a),vz:0,wx:-v/F.RB,wy:-v*Math.sin(a)/F.RB});m.bola(b);for(let i=0;i<240*6;i++){m.paso();if(m.t>1.4&&m.quietos())break}const c=10-m.enPie().length;s+=c;st+=c===10;m.w.free()}l.push((s/n).toFixed(1)+' '+String(Math.round(st/n*100)).padStart(3)+'%');tb.push([an,off,st/n])}console.log('  '+an+'°',l.join(' | '))}
const g=(a,o)=>tb.find(q=>q[0]===a&&q[1]===o)[2];T('pocket con 6° supera al centro recto',Math.max(g(6,.06),g(6,.09))>g(0,0)+.2);
console.log('GANCHO');for(const t of[{x:.18,ang:.5,v:8,rpm:300,eje:45},{x:.14,ang:1.4,v:8.2,rpm:330,eje:55},{x:0,ang:0,v:7.5,rpm:120,eje:0},{x:.1,ang:2,v:8.4,rpm:420,eje:65}]){const q=F.trayectoria(t,ac);console.log('  ',JSON.stringify(t),'llega x',q.x.toFixed(3),'entrada',q.entrada.toFixed(2)+'°',q.canaleta?'CANALETA':'','máx',Math.max(...q.puntos.map(p=>p[0])).toFixed(2),'v',Math.hypot(q.fin.vx,q.fin.vy).toFixed(2))}
{const a=F.trayectoria({x:.14,ang:1.4,rpm:330,eje:55},ac).x;const b2=new F.Aceite('social');for(let i=0;i<14;i++)b2.gastar(F.trayectoria({x:.14,ang:1.4,rpm:330,eje:55},b2).puntos);const c=F.trayectoria({x:.14,ang:1.4,rpm:330,eje:55},b2).x;T('la pista cambia tras 14 tiros',Math.abs(a-c)>.03,(a-c).toFixed(3)+' m')}
{// determinismo por ritmo de pantalla
 const corr=hz=>{const m=new F.Mesa(RAPIER);m.armar();const s=F.lanzar({x:.14,ang:1.4,rpm:330,eje:55});let ac2=0,en=false;for(let f=0;f<hz*6;f++){ac2+=1/hz;while(ac2>=F.DT-1e-9){ac2-=F.DT;if(!en){F.pasoBola(s,ac);if(s.y>=17.75){m.bola(s);en=true}}else if(m.t<3)m.paso()}}return m.poses(new Float32Array(70)).join()};const a=corr(60);T('idéntico a 30, 60 y 120 Hz',a===corr(30)&&a===corr(120))}
console.log(ok,'bien',mal,'mal');
if(mal)process.exitCode=1
