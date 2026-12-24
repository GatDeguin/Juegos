// Rivales: misma pista y misma física. Eligen con información imperfecta, ejecutan con pulso humano y corrigen.
import {trayectoria,Aceite,LUGARES,LW} from './fisica.js';
export const RIVALES={
  zurda:{n:'La Zurda',mano:-1,x:-.17,v:8.3,rpm:350,eje:58,bola:'marea',r:{x:.011,ang:.26,v:.20,rpm:26},aprende:.75,temple:.75,riesgo:.9,frase:['Dejame la canaleta, que yo la uso.','Si dobla, dobla.','¿Viste cómo vuelve?']},
  inspector:{n:'El Inspector',mano:1,x:.12,v:8.0,rpm:250,eje:36,bola:'corrientes',r:{x:.006,ang:.15,v:.08,rpm:12},aprende:.55,temple:.35,riesgo:.2,frase:['Próxima estación: el pocket.','Horario cumplido.','La línea no se discute.']},
  aldo:{n:'Aldo',mano:1,x:.10,v:7.1,rpm:130,eje:14,bola:'granate',r:{x:.007,ang:.13,v:.10,rpm:10},aprende:.9,temple:.95,riesgo:.1,frase:['Yo los paraba de a uno. Los conozco.','Despacio, que el palo cae solo.','No me dejes ninguno parado.']}};
export const DIFICULTAD={tranquilo:1.9,parejo:1.25,bravo:.8};
const gauss=r=>{let u=0;for(let i=0;i<6;i++)u+=r();return (u-3)/.7071};
export class Rival{
  constructor(id,tipo,dif='parejo',azar=Math.random){this.id=id;Object.assign(this,RIVALES[id]);this.azar=azar;this.cree=new Aceite(tipo);this.sesgo=0;this.k=DIFICULTAD[dif];this.cansa=0;this.dif=dif}
  resolver(x0,obj,rpm,eje,v,bola){let a=-4,b=4;for(let i=0;i<17;i++){const m=(a+b)/2,q=trayectoria({x:x0,ang:m,v,rpm,eje,bola},this.cree,999);const x=q.canaleta?Math.sign(q.fin.canaleta)*2:q.x;if(x<obj)a=m;else b=m}return (a+b)/2}
  objetivo(pie){if(pie.length>=9)return {x:this.mano*.078,curva:1};
    const f=pie.map(i=>[i,...LUGARES[i]]).sort((p,q)=>p[2]-q[2]),fr=f[0],cl=f.filter(p=>p[2]<fr[2]+.3);let x=fr[1];
    const lejos=f.find(p=>Math.abs(p[1]-fr[1])>.5);
    if(f.length>1){const m=f.reduce((s,p)=>s+p[1],0)/f.length;x=fr[1]-Math.sign(m-fr[1]||this.mano)*-.045*(lejos?-1.6:1)}
    return {x,curva:f.length<4?.25:.8,imposible:!!lejos}}
  decidir(pie,{presion=0}={}){const o=this.objetivo(pie),r=this.r,k=this.k*(1+presion*(1-this.temple)*1.1+this.cansa),sg=this.mano;
    const rpm=this.rpm*(o.curva<.5?.55:1),eje=sg*this.eje*(o.curva<.5?.35:1),bola=o.curva<.5?'caucho':this.bola;let x0=this.x;if(o.curva<.5)x0=Math.max(-.4,Math.min(.4,-o.x*.55));
    const v=this.v,ang=this.resolver(x0,Math.max(-.47,Math.min(.47,o.x-this.sesgo*(o.curva<.5?.25:1))),rpm,eje,v,bola);const z=()=>gauss(this.azar);this.meta=o.x;this.meta0=o.curva;
    return {x:x0+z()*r.x*k,ang:ang+z()*r.ang*k*.62,v:v+z()*r.v*k,rpm:rpm+z()*r.rpm*k,eje:eje+z()*3*k,bola,z:.12}}
  aprender(x){if(this.meta==null||this.meta0<.5)return;const e=x-this.meta;const q=this.azar()<.18?1.5:1;this.sesgo+=Math.max(-.2,Math.min(.2,e))*this.aprende*.55*q;this.cansa=Math.min(.35,this.cansa+.008)}
}
