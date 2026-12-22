// Build a local, script-free contact sheet from the exact frames seen by
// reviewers. Never import videos, personal data or filenames from ballots.
import assert from 'node:assert/strict'
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export function reviewPage(room,evidence){
 const prefix='const data=',a=room.indexOf(prefix),b=room.indexOf('\n',a)
 assert(a!==-1&&b>a)
 const data=JSON.parse(room.slice(a+prefix.length,b))
 assert.equal(data.id,evidence.id)
 assert.deepEqual(data.images,[evidence.version.base,evidence.version.build])
 const {rounds,scenes}=evidence
 const count=r=>r.current+' actual · '+r.previous+' anterior · '+r.tied+' empate'
 const sections=scenes.map(r=>{
  const {takes}=data.scenes.find(s=>s.label===r.label)
  const marks=r.marks.map(({source,station,frame,x,y,cue})=>{
   const which=source==='previous'?0:1
   assert(Number.isFinite(station)&&Number.isInteger(frame)&&Number.isInteger(x)&&Number.isInteger(y))
   const pair=takes.map((images,i)=>{
    const url=images[frame]
    assert(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(url))
    const label=i?'Actual':'Anterior'
    const pin=i===which?'<i style="left:'+100*x/640+'%;top:'+100*y/360+'%"></i>':''
    return '<figure><img src="'+url+'" alt="'+label+'"><figcaption>'+label+(pin?' · marcada':'')+'</figcaption>'+pin+'</figure>'
   })
   return '<p>'+Math.round(station).toLocaleString('es-AR')+' m · Cuadro '+(frame+1)+' de 48 · '+escape(cue||'Sin categoría')+'</p><div>'+pair.join('')+'</div>'
  }).join('')
  return '<section><h2>'+escape(r.label)+'</h2><small>'+count(r)+'</small>'+marks+'</section>'
 })
 return `<!DOCTYPE html><html lang="es-AR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<title>RASANTE · Revisión de tomas</title><style>
body{margin:3vw auto;width:min(94vw,1300px);font:16px system-ui;background:#09131e;color:#f0f6fa}
h1{font:italic 900 2rem Arial;margin-bottom:8px}b{color:#ffbe29}h2{margin:0 0 2px}
section{margin:2rem 0;border-top:1px solid #344c64;padding-top:1rem}
small,p{color:#c0d1df}div{display:grid;grid-template-columns:1fr 1fr;gap:10px}
figure{margin:0;position:relative;overflow:hidden}img{width:100%;display:block}
i,figcaption{position:absolute}i{box-sizing:border-box;width:5%;aspect-ratio:1;transform:translate(-50%,-50%);border:3px solid #ffc132;border-radius:50%;box-shadow:0 0 0 2px #0009}
figcaption{top:5%;left:3%;background:#040c18cb;padding:5px 9px;font-size:13px}
@media(max-width:700px){div{grid-template-columns:1fr}}
</style><h1>RASANTE <b>// ${escape(data.id)}</b></h1>
Rondas · ${count(rounds)}<p>Las marcas señalan detalles observados. Cada par muestra las dos versiones en el mismo instante.</p>${sections.join('')}</html>`
}
