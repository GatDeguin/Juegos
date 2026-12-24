// Reglamento. Diez palos: dos tiros por cuadro. Palo chico: tres tiros, con las mismas bonificaciones.
export function nuevaPlanilla(chico=false){return {chico,cuadros:Array.from({length:10},()=>[])}}
const N=p=>p.chico?3:2;
export function cuadroActual(p){for(let i=0;i<10;i++)if(!completo(p,i))return i;return 10}
export function completo(p,i){const c=p.cuadros[i],n=N(p),s=c.reduce((a,b)=>a+b,0);
  if(i<9)return c.length>=n||s>=10;
  if(!c.length)return false;
  // décimo: strike o remate dan tiros hasta completar tres
  if(p.chico)return c.length>=3;
  if(c[0]===10)return c.length>=3;
  if(c.length>=2&&c[0]+c[1]===10)return c.length>=3;
  return c.length>=2}
export const terminada=p=>cuadroActual(p)>=10;
// palos en pie antes del próximo tiro
export function enPie(p){const i=cuadroActual(p);if(i>9)return 10;let r=10;for(const k of p.cuadros[i]){r-=k;if(r<=0)r=10}return r}
export function anotar(p,k){const i=cuadroActual(p);if(i>9)throw Error('partida terminada');if(k<0||k>enPie(p))throw Error('tiro inválido '+k);p.cuadros[i].push(k);return i}
export function parciales(p){const t=p.cuadros.flat(),out=[];let k=0,s=0;const n=N(p);
  for(let i=0;i<10;i++){const c=p.cuadros[i];
    if(i===9){if(!completo(p,i)){out.push(null);break}s+=c.reduce((a,b)=>a+b,0);out.push(s);break}
    if(!completo(p,i)){out.push(null);break}
    let need=0,sum=c.reduce((a,b)=>a+b,0);if(c[0]===10)need=2;else if(sum===10&&c.length===2)need=1;
    const nx=t.slice(k+c.length,k+c.length+need);if(nx.length<need){out.push(null);k+=c.length;for(let j=i+1;j<10;j++)out.push(null);break}
    s+=sum+nx.reduce((a,b)=>a+b,0);out.push(s);k+=c.length}
  while(out.length<10)out.push(null);return out}
export function total(p){const q=parciales(p).filter(v=>v!=null);return q.length?q[q.length-1]:0}
// máximo todavía alcanzable: completar con plenos
export function maximo(p){const c={chico:p.chico,cuadros:p.cuadros.map(a=>a.slice())};let g=0;while(!terminada(c)&&g++<40)anotar(c,enPie(c));return total(c)}
export function signos(p,i){const c=p.cuadros[i];let r=10,out=[],f=true;for(const k of c){if(f&&k===10)out.push('X');else if(!f&&k===r)out.push('/');else out.push(k?String(k):'-');r-=k;f=false;if(r<=0){r=10;f=true}}return out}
