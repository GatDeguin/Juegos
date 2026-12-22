import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const root='qa/rasante/rsi13/',out='informes/rasante/RSI13/'
const copy=name=>{
 fs.copyFileSync(root+name+'.json',out+name+'.json')
 return JSON.parse(fs.readFileSync(out+name+'.json'))
}
const digest=name=>createHash('sha256').update(fs.readFileSync(name)).digest('hex')
const [a,b]=['A','B'].map(t=>copy(t+'-performance'))
assert.equal(digest(root+'base.html'),a.hash)
assert.equal(digest('Rasante-Offline.html'),b.hash)
assert.equal(a.info.gpu,b.info.gpu)
assert.equal(a.browser,b.browser)
const fmt=(n,d=1)=>n.toFixed(d).replace('.',',')
const sum=xs=>xs.reduce((s,x)=>s+x,0),mean=xs=>sum(xs)/xs.length
function q(xs,p){return xs.slice().sort((a,b)=>a-b)[Math.ceil(xs.length*p)-1]}
const doc=['# Mediciones del vuelo','',
 'Chrome '+b.browser+' · '+b.info.gpu+'. Calidad alta, 1280 × 720, sincronización a 60 Hz.',
 '','RSI 12 es la referencia local previa. RSI 13 es el paquete final. En cada tramo el juego dibujó 76 cuadros de calentamiento. Luego se midieron al menos 20 segundos de trayectoria con cambios de cámara. Los percentiles y la media se calcularon sobre los intervalos de requestAnimationFrame. El 1 % bajo se calcula como la inversa de la media del 1 % de intervalos más largos. Una pérdida es un refresco esperado que no llegó dentro de su intervalo, redondeado a 60 Hz.','',
 '| Versión | Desde (m) | Pasada | s | FPS | 1 % bajo | p50 ms | p95 ms | p99 ms | Pico ms | Pérdidas | Hilo % | JS MB |',
 '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|']
for(const [i,run] of [a,b].entries()){
 assert(run.rows.length===9&&run.info.width===1280&&run.info.height===720)
 for(const t of run.rows){
  assert(t.elapsed>=20000)
  doc.push('| '+[12+i,t.start,t.r,fmt(t.elapsed/1000,2),fmt(t.fps,2),fmt(t.low),...[t.p50,t.p95,t.p99,t.peak].map(v=>fmt(v)),t.miss,fmt(t.mainThread*100),fmt(t.heap/1e6,0)].join(' | ')+' |')
 }
}
doc.push('','240 m corresponde al granito, 1170 m incluye el Ojo de Hielo y el espejo, 2980 m cubre lengas y llegada. La ocupación del hilo principal se estima con TaskDuration de Chrome e incluye calentamiento. JS MB es el montón JavaScript aproximado, con redondeo del navegador. No hay telemetría de VRAM, tiempo de GPU ni consumo total del proceso.','')
for(const [i,run] of [a,b].entries()){
 const t=run.rows
 doc.push('RSI '+(12+i)+' produjo '+sum(t.map(x=>x.frames.length))+' cuadros en '+fmt(sum(t.map(x=>x.elapsed))/1000,2)+' s. Media de '+fmt(mean(t.map(x=>x.fps)),2)+' FPS, pico de '+fmt(Math.max(...t.map(x=>x.peak)))+' ms, hilo principal al '+fmt(mean(t.map(x=>x.mainThread))*100)+' % y hasta '+fmt(Math.max(...t.map(x=>x.heap/1e6)),0)+' MB de JS. Preparar el motor y volver al menú tardó '+fmt(run.info.load/1000,2)+' s en una carga.','')
}
doc.push('## Seguimiento corporal','','Prueba corta independiente en el mismo equipo, con una imagen de control a través de un flujo de video sintético. El modelo MediaPipe se ejecutó en el navegador. La edad representa el tiempo desde la marca de la entrada hasta el primer cuadro que consume una lectura nueva. La medición excluye sensor, pantalla y reacción humana.','',
'| Versión | Seguimiento | Cuadros | FPS | p95 ms | Lecturas/s | Edad p50 ms | Edad p95 ms |','|---|---|---:|---:|---:|---:|---:|---:|')
for(const [i,tag] of ['A','B'].entries()){
 const data=copy(tag+'-pose')
 for(const {tracking,measures} of data.rows){
  const delta=measures.map(m=>m.delta),lat=measures.flatMap(m=>m.lat==null?[]:[m.lat])
  const hz=1000/sum(delta)
  doc.push('| '+[12+i,tracking?'Activado':'Apagado',delta.length,fmt(delta.length*hz,2),fmt(q(delta,.95)),...(tracking?[fmt(hz*lat.length),fmt(q(lat,.5)),fmt(q(lat,.95))]:['—','—','—'])].join(' | ')+' |')
 }
}
doc.push('','## Identidad de los archivos','',
'| Paquete | SHA-256 |','|---|---|',...['Base local','Rasante-Offline.html','docs/Rasante.html','Antes.mp4','Ahora.mp4','Vuelo.mp4'].map((s,i)=>'| '+s+' | '+(i===0?a.hash:digest(i>2?out+s:s))+' |'),'',
'Los archivos A-performance.json y B-performance.json contienen intervalos de cuadro. Los archivos A-pose.json y B-pose.json conservan las mediciones de seguimiento. Los manifiestos de video vinculan cada secuencia con su compilación.')
fs.writeFileSync(out+'Rendimiento.md',doc.join('\n')+'\n')
