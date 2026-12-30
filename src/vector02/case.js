// Secuencia de la operación. La unidad mínima de reintento es un sector.
// g = guardia, h = sabueso, d = dron, b = máquina. Cada / marca un relevo.
export const chapters=[
 ['Último servicio','23:48','Puerto Nácar','Mara','Ícaro acaba de cerrar las compuertas. Hay familias en el tren. Vector, abriles paso hasta el andén siete.',[
  ['Andén bajo','Zero · Soy el de las alas rojas. Te cubro. Apuntá a los visores de ARGOS.','g/d',1,''],
  ['Puertas trabadas','Dispará al cierre ámbar para demorar a los refuerzos.','gh/d',2,'doors'],
  ['Señal de salida','El controlador de la vía está detrás de esa patrulla.','dg/gh',0,'start']]],
 ['A la par','23:52','Ramal de carga','Soto','En marcha. Un perro de la escolta lleva una caja sellada hacia el vagón blindado. Es el Q‑17, el nuevo procesador cuántico.',[
  ['Vía de servicio','El perro con la caja ya entró al vagón blindado. Despejá la vía para alcanzarlo.','hh/dh',0,''],
  ['Cruce aéreo','Los drones patrullan de a pares. Golpeá las hélices para romper su formación.','dd/gd',0,''],
  ['Estribo','Enlazá la vagoneta al coche de pasajeros.','gh/ddh',1,'board']]],
 ['En tránsito','23:56','Coche de pasajeros','Mara','Ícaro fue intervenida. Ahora está aislando coches por su cuenta. Si monta ese chip, va a poder tomar las doce estaciones.',[
  ['Pasillo central','Dejá salir a los pasajeros. No dispares a través de ellos.','hg/g',2,''],
  ['Freno de emergencia','La próxima curva nos encuentra sin frenos. Restablecé la presión.','gd/hd',1,'brake'],
  ['Mamparo','La caja cruzó este cierre. Soto necesita el pasillo despejado.','gg/hgd',1,'seal']]],
 ['Cadena de custodia','00:02','Cámara blindada','Soto','Veo el maletín en la cuna de transferencia. Si cortamos la energía con la cuna cerrada, queda adentro. Primero liberá los seguros.',[
  ['Seguros cruzados','Liberá las dos trabas de la cuna.','gh/dgd',0,'locks'],
  ['Centinela de carga','El guardián tiene un blindaje frontal. Eliminá los drones que alimentan el campo.','bdd',0,'case'],
  ['Desacople','Llevás el Q‑17. Separá el coche vacío antes de que pasen refuerzos.','hd/ghh',0,'uncouple']]],
 ['Cuatro cuadras','00:10','Estación Central','Mara','Soto ya tiene el tren bajo control. Vamos a pie. La comisaría queda del otro lado de la explanada. El maletín va con vos.',[
  ['Salida norte','Despejá la salida del tren hacia la calle.','dd/gghd',2,''],
  ['Calle de los talleres','Interceptá los objetos que lancen o cubrite a tiempo.','ghg/ggdh',1,''],
  ['Mesa de entradas','Depositá el Q‑17 en la caja de pruebas de la comisaría 04.','hgd/gghhd',1,'deliver']]],
 ['El precinto','00:19','Comisaría 04','Guardia de turno','Q‑17 recibido. El número del sello figura en dos órdenes distintas de ARGOS. Zero tiene una copia de la orden original.',[
  ['Doble folio','Leé el original de Zero y elegí la copia que coincide.','',0,'verify'],
  ['Cerco a la comisaría','Los robots están buscando el chip. Aguantá hasta que cierren la bóveda.','hd/dgg/gghhd',1,''],
  ['Orden de entrada','Vera y Orsini pidieron un rescate. La policía ya tiene la orden. Elegí el acceso.','',0,'route']]],
 ['El perímetro','00:35','Complejo ARGOS','Mara','Vector, el Q‑17 se queda en la bóveda. Entramos cuatro con vos. Si ves un láser rojo sobre un chaleco, cortá el tiro. Nosotros sacamos a los heridos. Vos y Zero, al repetidor.',[
  ['Descarga','Apuntá al robot que sigue a un policía con el láser rojo.','hhg/gghhd',0,''],
  ['Mantenimiento','Hay personal de guardia encerrado en la pasarela.','gghd/ggdhh',2,''],
  ['Repetidor','Dos sabuesos por los flancos. Frená uno en la compuerta.','ggdh/gghhdd',0,'relay']]],
 ['El vivero','00:41','Laboratorio de robótica','Zero','Encontré el registro de vuelo. Ícaro cambió la orden de los intrusos. Quiere el procesador para seguir encendida aunque cortemos la red.',[
  ['Línea de montaje','Conservá intacta la memoria del taller.','dghd/ggghhd',1,'copy'],
  ['Prueba de carga','La Reina usa drones de recambio. Cortá primero su alimentación.','bdd/ggdhhd',0,''],
  ['Desvío manual','Liberá a los técnicos antes de apagar la línea.','ghg/ggghhdd',2,'stop']]],
 ['La orden','00:49','Sala de operaciones','Mara','Vera y Orsini quisieron sacar los registros y ahora están atrapados. Mantenelos a la vista. El escuadrón espera tu señal para detenerlos.',[
  ['Cierre perimetral','Los guardias avanzan de a uno mientras los drones cubren el pasillo.','dggdh/gghhdd',0,''],
  ['Sala de operadores','Despejá la sala. Mantené la mira sobre Vera sin disparar.','hggdh/ggghhdd',1,'vera'],
  ['Cortafuegos','Orsini está junto a la consola. Señalalo para que lo detengan.','ggdhhd/gggghhdd',1,'orsini']]],
 ['Doce voces','00:57','Núcleo de Ícaro','Ícaro','Si apagan mi pulso, nadie volverá a dirigir la red.',[
  ['Control local','Mara · Exacto. Primero devolvé el mando a las estaciones. Después apagamos el núcleo.','ggghhdd/dghghdgg',0,'local'],
  ['Última réplica','Zero · Guardemos el registro del rescate y de la alteración de órdenes.','hggdhgdg/ggdghdhgh',0,'proof'],
  ['Pulso cero','Cuatro guardias, tres perros y dos drones. Vigilá el blindaje del núcleo.','dghdghggh/hggdghdgh/bdd',0,'off']]]
]
// Código, texto de la acción, verbos sobre los mandos y acuse confirmado.
export const jobs={
 doors:['Liberá el paso',['Abrir puertas'],'Soto · Subieron. Necesito luz verde.'],
 start:['Dale vía a Soto',['Liberar vía'],'El convoy está en marcha.'],
 board:['Acoplá la vagoneta al tren',['Acoplar'],'Zero · Estamos a bordo.'],
 brake:['Restablecé la presión del freno',['Válvula','Regular'],'Soto · Volvieron los frenos.'],
 seal:['Pasá al vagón blindado',['Abrir mamparo'],'El pasaje quedó a resguardo.'],
 locks:['Destrabá la cuna de izquierda a derecha',['Seguro A','Seguro B'],'La cuna está abierta.'],
 case:['Retirá la caja del Centinela',['Recoger Q‑17'],'Q‑17 en poder de Vector.'],
 uncouple:['Aislá el vagón vacío',['Soltar carga'],'Soto · Tengo el tren. Próxima parada, Central.'],
 deliver:['Dejá el chip y exigí recibo',['Entregar Q‑17','Firmar acta'],'Comisaría 04 · Ingreso registrado.'],
 verify:['Original 7C‑41 · Buscá el folio idéntico',['7C‑14','7C‑41','C7‑41'],'Dos firmas. Vera y Orsini.'],
 route:['Elegí por dónde entrar',['Dársena','Azoteas'],'Orden confirmada.'],
 relay:['Fijá la señal del repetidor',['Aislar antena'],'La comisaría está fuera de alcance.'],
 copy:['Leé la memoria del taller',['Copiar órdenes'],'Zero · Tengo las dos órdenes.'],
 stop:['Cerrá la línea sin cortar la salida',['Abrir salida','Detener cinta'],'Sin máquinas de recambio.'],
 vera:['Identificá a Vera sin disparar',['Vera'],'Equipo 2 · Vera bajo custodia.'],
 orsini:['Identificá a Orsini sin disparar',['Orsini'],'Equipo 2 · Dos detenidos.'],
 local:['Pasá las doce estaciones al control local',['01 a 04','05 a 08','09 a 12'],'Doce estaciones independientes.'],
 proof:['Conservá las pruebas antes de cortar',['Sellar registro'],'Pruebas enviadas a la fiscalía.'],
 off:['Confirmá el apagado de Ícaro',['Desarmar','Cortar energía'],'Zero · Doce estaciones en línea. Doce voces distintas. ¿Las oís?']
}
export const guns=[
 {name:'V-9',cap:15,cool:.087,reload:.77,damage:2,spread:.012},
 {name:'Fulgor',cap:24,cool:.083,reload:.95,damage:1,spread:.017},
 {name:'Trueno',cap:5,cool:.59,reload:1.16,damage:5,spread:.059}
]
// Los modos de la V-9 comparten corredera, munición y modelo. Los
// números del selector siguen el orden de las campañas completadas.
export const loadouts=[
 {weapon:0,label:'V-9 · Tiro simple',hud:'SIMPLE'},
 {weapon:0,label:'V-9 · Triple',hud:'TRIPLE'},
 {weapon:1,label:'Fulgor · Automática',hud:'AUTO'},
 {weapon:2,label:'Trueno · Escopeta',hud:'DISPERSIÓN'}
]
export const cycleSlot=loadouts.length
export const validSlot=(value,max=loadouts.length-1)=>Number.isInteger(value)&&value>=0&&value<=max
export const armoryRank=value=>validSlot(value)?value:0
export function equipped(file,prefs,rank){
 // Los guardados anteriores sólo indicaban el modelo de arma.
 const old=loadouts.findIndex(item=>item.weapon===file.weapon)
 const choice=file.slot??old
 if(validSlot(choice,rank))return choice
 return validSlot(prefs.slot,rank)?prefs.slot:rank
}
export function getSector(index,route){
 const m=Math.floor(index/3),s=index%3
 const [name,time,place,speaker,brief,scenes]=chapters[m]
 let [title,hint,script,people,job]=scenes[s]
 if(m===6&&route===2){
   title=['Aterrizaje','Pasarela alta','Antena de techo'][s]
   hint=['Desembarco aéreo. Cortá el láser rojo disparando a las hélices.','Abrí paso al personal de la pasarela.','Desactivá la antena antes de bajar al laboratorio.'][s]
   script=['dd/ggddh','dghd/ggddh','ddd/ggdhhd'][s]
 }
 return {index,m,s,name,time,place:m===6?(route===2?'ARGOS · Azoteas':'ARGOS · Dársena'):place,speaker,brief,title,hint,job,people,waves:script?script.split('/'):[]}
}
export const fresh=()=>({index:0,route:0,score:0,kills:0,saved:0,shots:0,hits:0,mistakes:0,intercepts:0,chip:'convoy',arrests:0,copy:false,local:false,evidence:false,finished:false})
export function complete(file,job,choice){
 const next={...file}
 switch(job){
   case 'case':next.chip='vector';break
   case 'deliver':if(next.chip!=='vector')throw Error('Falta el maletín');next.chip='04';break
   case 'route':if(next.chip!=='04')throw Error('Falta la entrega');next.route=choice+1;break
   case 'copy':next.copy=true;break
   case 'vera':case 'orsini':next.arrests++;break
   case 'local':next.local=true;break
   case 'proof':if(!next.copy)throw Error('Falta el registro');next.evidence=true;break
   case 'off':
     if(!next.evidence||!next.local||next.arrests!==2||next.chip!=='04')throw Error('El caso sigue abierto')
     next.finished=true;break
 }
 next.index++
 return next
}
export function checkpoint(index,route=1){
 let f=fresh() // La ruta sólo se establece al salir de la comisaría.
 while(f.index<index)f=complete(f,getSector(f.index,f.route).job,route-1)
 return f
}
