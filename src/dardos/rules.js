// Reglamento, puntaje geométrico, salidas y estrategia (lógica pura, sin render)
export const BY=1.73,ORD=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
export const RR={bull:.00635,obull:.0159,t0:.099,t1:.107,d0:.162,d1:.170,edge:.2255};
/** x,y relativos al centro → {n,m,pts,k} */
export function hit(x,y){const r=Math.hypot(x,y);if(r<=RR.bull)return{n:25,m:2,pts:50,k:'BULL'};if(r<=RR.obull)return{n:25,m:1,pts:25,k:'25'};if(r>RR.d1)return{n:0,m:0,pts:0,k:r<=RR.edge?'AFUERA':'PARED'};
 const a=(Math.atan2(x,y)*180/Math.PI+369)%360,n=ORD[Math.floor(a/18)],m=r>RR.t0&&r<=RR.t1?3:r>RR.d0?2:1;return{n,m,pts:n*m,k:(m===3?'T':m===2?'D':'')+n}}
/** distancia al alambre más cercano y normal de escape */
export function wire(x,y){const r=Math.hypot(x,y)||1e-9;let best=1,nx=0,ny=0;for(const c of[RR.bull,RR.obull,RR.t0,RR.t1,RR.d0,RR.d1]){const d=Math.abs(r-c);if(d<best){best=d;const s=r>c?1:-1;nx=x/r*s;ny=y/r*s}}
 if(r>RR.obull&&r<RR.d1+.004){const a=Math.atan2(x,y)*180/Math.PI,q=Math.round((a-9)/18)*18+9,t=q*Math.PI/180,s=x*Math.cos(t)-y*Math.sin(t);if(Math.abs(s)<best&&r<=RR.d1+.003){best=Math.abs(s);const g=s>=0?1:-1;nx=Math.cos(t)*g;ny=-Math.sin(t)*g}}return{d:best,nx,ny}}
export function at(n,m){if(n===25)return m===2?[0,0]:[0,-.0115];const a=ORD.indexOf(n)*18*Math.PI/180,r=m===3?.103:m===2?.166:.133;return[Math.sin(a)*r,Math.cos(a)*r]}
export const name=t=>t[0]===25?(t[1]===2?'Bull':'25'):(t[1]===3?'T':t[1]===2?'D':'')+t[0];
// ---- salidas: búsqueda exhaustiva con preferencia de dobles «redondos»
const PREF=[20,16,8,12,18,10,4,6,14,2,24,17,19,15,13,11,9,7,5,3,1],ALL=[];for(const n of ORD)for(const m of[3,1,2])ALL.push([n,m,n*m]);ALL.push([25,2,50],[25,1,25]);
const cost=([n,m])=>m===3?(n===20?1:n===19?1.12:n===18?1.3:n===17?1.36:1.75):m===2?(n===25?3.1:2.3):n===25?1.9:.55;const memo={};
export function checkout(rem,darts=3,dbl=true){const k=rem+'|'+darts+'|'+dbl;if(k in memo)return memo[k];let best=null,bc=1e9;const fin=ALL.filter(t=>dbl?t[1]===2:true);
 const rec=(r,d,path,c)=>{if(c>=bc)return;for(const t of fin)if(t[2]===r){const p=dbl?(t[0]===25?2.4:PREF.indexOf(t[0])*.05):cost(t);if(c+p<bc){bc=c+p;best=[...path,[t[0],t[1]]]}}if(d>1)for(const t of ALL){const q=r-t[2];if(q>=(dbl?2:1)&&q<=(d-1)*60)rec(q,d-1,[...path,[t[0],t[1]]],c+cost(t)+(best&&0)+.35)}};
 if(rem<=(dbl?170:180))rec(rem,darts,[],0);return memo[k]=best}
class Base{constructor(P){this.P=P.map(p=>({...p,darts:0,pts:0,hist:[],best:0,n180:0,tres:0,dbl:0,dblTry:0}));this.cur=0;this.turn=[];this.round=1;this.win=-1}get me(){return this.P[this.cur]}get left(){return 3-this.turn.length}next(){this.turn=[];this.cur=(this.cur+1)%this.P.length;if(!this.cur)this.round++;this.start()}start(){}
 stat(h){const p=this.me;p.darts++;p.pts+=h.pts;if(h.m===3)p.tres++}
 endTurn(sum){const p=this.me;p.hist.push(sum);p.best=Math.max(p.best,sum);if(sum===180)p.n180++}}
export class X01 extends Base{constructor(P,{start=501,dbl=true}={}){super(P);this.t='x01';this.s0=start;this.dbl=dbl;this.P.forEach(p=>p.rem=start);this.start()}
 start(){this.r0=this.me.rem;this.sum=0}
 throw(h){const p=this.me;if(this.dbl&&p.rem<=40&&p.rem%2===0||p.rem===50)p.dblTry++;this.stat(h);this.turn.push(h);const q=p.rem-h.pts;const e={h};
  if(q===0&&(!this.dbl||h.m===2)){p.rem=0;this.sum+=h.pts;this.win=this.cur;this.endTurn(this.sum);p.out=this.r0;return{...e,win:true,end:true}}
  if(q<(this.dbl?2:1)){p.pts-=this.sum+h.pts;p.rem=this.r0;this.endTurn(0);return{...e,bust:true,end:true}}
  p.rem=q;this.sum+=h.pts;if(this.turn.length===3){this.endTurn(this.sum);return{...e,end:true,sum:this.sum}}return e}
 plan(p=this.me,d=this.left||3){return checkout(p.rem,d,this.dbl)}
 target(){const c=this.plan();if(c)return c[0];const r=this.me.rem;if(this.dbl&&r<=180){for(const t of[[20,3],[19,3],[18,3],[20,1],[19,1],[18,1],[17,1]]){const q=r-t[0]*t[1];if(q>=2&&(checkout(q,3,true)))return t}for(let n=1;n<20;n++)if(r-n>=2&&checkout(r-n,3,true))return[n,1]}if(!this.dbl&&r<60){for(let n=20;n;n--)if(n<=r)return[n,1]}return[20,3]}
 pressure(){const c=this.plan();const o=Math.min(...this.P.filter((_,i)=>i!==this.cur).map(p=>p.rem),999);return(c&&c.length<=this.left?(c.length===1?1:.55):0)+(o<=60?.25:0)}
 rows(){return this.P.map(p=>({name:p.name,big:p.rem,h:p.hist}))}}
const CN=[20,19,18,17,16,15,25];
export class Cricket extends Base{constructor(P){super(P);this.t='cricket';this.P.forEach(p=>{p.mk=Object.fromEntries(CN.map(n=>[n,0]));p.sc=0;p.rem=0})}
 throw(h){const p=this.me;this.stat(h);this.turn.push(h);const e={h,marks:0,pts:0};if(h.n in p.mk){let k=h.m;while(k--){if(p.mk[h.n]<3){p.mk[h.n]++;e.marks++;if(p.mk[h.n]===3)e.closed=h.n}else if(this.P.some((q,i)=>i!==this.cur&&q.mk[h.n]<3)){p.sc+=h.n;e.pts+=h.n}}}
  if(CN.every(n=>p.mk[n]>=3)&&this.P.every(q=>q.sc<=p.sc)){this.win=this.cur;e.win=e.end=true}if(this.turn.length===3){e.end=true}if(e.end)this.endTurn(this.turn.reduce((a,q)=>a+(q.n in p.mk?q.m:0),0));return e}
 target(){const p=this.me,o=Math.max(0,...this.P.filter((_,i)=>i!==this.cur).map(q=>q.sc));const op=CN.filter(n=>p.mk[n]<3);if(p.sc<o){const c=CN.find(n=>p.mk[n]>=3&&this.P.some((q,i)=>i!==this.cur&&q.mk[n]<3));if(c)return[c,c===25?2:3]}const n=op[0]??CN.find(n=>this.P.some((q,i)=>i!==this.cur&&q.mk[n]<3))??20;return[n,n===25?2:3]}
 plan(){return null}pressure(){return CN.filter(n=>this.me.mk[n]<3).length<=1?.7:0}
 rows(){return this.P.map(p=>({name:p.name,big:p.sc,mk:p.mk}))}}
export class Clock extends Base{constructor(P){super(P);this.t='clock';this.P.forEach(p=>{p.at=1;p.rem=1})}
 throw(h){const p=this.me;this.stat(h);this.turn.push(h);const e={h};const want=p.at>20?25:p.at;if(h.n===want){p.at+=want===25?1:h.m;if(p.at>21)p.at=21;e.adv=true;if(want===25){this.win=this.cur;e.win=e.end=true}}if(this.turn.length===3)e.end=true;if(e.end)this.endTurn(0);return e}
 target(){const a=this.me.at;return a>20?[25,1]:[a,1]}plan(){return null}pressure(){return this.me.at>18?.5:0}rows(){return this.P.map(p=>({name:p.name,big:p.at>20?'Bull':p.at,h:[]}))}}
/** Racha: blancos encendidos cada vez más chicos; tres tizas (vidas) */
export class Streak extends Base{constructor(P,{rnd=Math.random}={}){super(P);this.t='streak';this.rnd=rnd;this.me.lives=3;this.me.sc=0;this.me.st=0;this.me.top=0;this.lv=0;this.pick()}
 get left(){return 3-this.turn.length}
 pick(){const l=this.lv,r=this.rnd,n=ORD[Math.floor(r()*20)];const o=this.tg;do{const m=ORD[Math.floor(r()*20)];this.tg=l<4?[m,1]:l<8?(r()<.5?[m,1]:[25,1]):l<14?(r()<.55?[m,2]:[m,3]):(r()<.25?[25,2]:r()<.5?[m,3]:[m,2])}while(o&&o[0]===this.tg[0]);this.wide=l<2}
 ok(h){const[t,m]=this.tg;if(t===25)return h.n===25&&(m===1||h.m===2);if(m===1){if(h.n===t)return true;if(this.wide){const i=ORD.indexOf(t);return h.n===ORD[(i+1)%20]||h.n===ORD[(i+19)%20]}return false}return h.n===t&&h.m===m}
 throw(h){const p=this.me;this.stat(h);this.turn.push(h);const e={h};if(this.ok(h)){p.st++;p.top=Math.max(p.top,p.st);const v=(this.tg[1]===1?(this.tg[0]===25?60:20):this.tg[0]===25?150:80)*Math.min(8,1+Math.floor(p.st/3));p.sc+=v;e.ok=true;e.pts=v;e.mult=Math.min(8,1+Math.floor(p.st/3));this.lv++;this.pick()}else{p.st=0;p.lives--;e.miss=true;if(p.lives<=0){this.over=true;e.end=e.over=true}}if(this.turn.length===3)e.end=true;return e}
 target(){return this.tg}plan(){return null}pressure(){return this.me.lives===1?.6:0}next(){this.turn=[];this.round++}rows(){return[{name:'RACHA',big:this.me.sc,lives:this.me.lives,st:this.me.st,top:this.me.top}]}}
export class Practice extends Base{constructor(P){super(P);this.t='free';this.me.rem=0;this.pts=[]}throw(h){this.stat(h);this.turn.push(h);const e={h};if(this.turn.length===3){e.end=true;e.sum=this.turn.reduce((a,b)=>a+b.pts,0);this.endTurn(e.sum)}return e}target(){return[20,3]}plan(){return null}pressure(){return 0}rows(){const p=this.me;return[{name:'PRÁCTICA',big:this.turn.reduce((a,b)=>a+b.pts,0),h:p.hist,avg:p.darts?(p.pts/p.darts*3):0}]}}
