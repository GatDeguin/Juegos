// Plano de la puerta que ya conecta los sectores. La boca útil está
// entre las jambas telescópicas. En el ramal la entrada pasa bajo el puente.
export function portal(m,s,roof=false){
 let x=0,z,w=4.2
 switch(m){
  case 0:x=1.59-1.53*s;z=-19.71;break
  case 1:z=s===2?-16.66:-18;w=s===2?3.46:4.6;break
  case 2:case 3:z=-15.62;w=3.93;break
  case 4:x=[2.34,1.69,0][s];z=-15.94;w=4.318;break
  case 5:z=s===1?-15.94:-15.621;if(s===1)w=4.318;break
  case 6:z=roof?-15.849:-19.71;break
  case 7:z=-15.449;break
  case 8:z=-15.17;w=s?5.85:5.43;break
  case 9:return {x,z:-14.5,w:4.4,canLock:false}
 }
 return {x,z,w:w*.72,canLock:!(m===3&&s===2||m===5&&s===1)}
}
// Topónimos físicos. Una puerta se rotula por lo que hay detrás de ella.
export function destinationName(index,roof){
 const labels=[
  'ANDÉN 07','SEÑALES','VAGONETA','PUENTE SUR','ESTRIBO','PASAJEROS',
  'FRENO','MAMPARO','CUSTODIA','CÁMARA Q‑17','DESACOPLE','CENTRAL',
  'TALLERES','COMISARÍA 04','GUARDIA 04','PLAZA','COORDINACIÓN',
  roof?'AZOTEAS':'DÁRSENA',roof?'PASARELA ALTA':'MUELLE 02',
  'REPETIDOR','LABORATORIO','BANCO DE PRUEBA','CINTA 03','OPERACIONES',
  'CONTROL','CORTAFUEGOS','NÚCLEO','ARCHIVO','ÍCARO'
 ]
 return labels[index]
}
export function opening(index,g,release){
 const open=g?.access?.open||0
 if(index!==16&&index!==11)return Math.max(open,release)
 // El cerco y el desacople terminan sellando el paso. Retirar las hojas
 // al llegar y recogerlas antes de que se forme la segunda patrulla.
 if(g?.phase==='clear')return 1-release
 if(!g?.wave)return 1-Math.min(1,Math.max(0,(g?.transition||0)/.56))
 return open
}
