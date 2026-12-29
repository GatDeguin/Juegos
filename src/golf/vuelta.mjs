// Un sistema de coordenadas por cancha. Las rutas, la cartelería, el relieve y
// los obstáculos físicos se construyen a partir de los mismos puntos en metros.
// En cada calle se reserva una entrada y se defiende el atajo o la bandera.
export function completarVuelta(course){
 const {holes,ponds}=course
 const aperturas={
  sierra:[
   ['La tranquera','Jugá por el centro. El primer búnker queda a la izquierda de la caída.'],
   ['El muelle','Para cruzar la laguna necesitás altura. El agua termina antes del green.'],
   ['La casa club','Jugá hasta la curva y dejá el segundo tiro entre los dos búnkeres.']],
  costa:[
   ['El faro','Seguí la costa por el centro de la calle. Revisá el viento al acercarte al agua.'],
   ['La caleta','El acantilado corta el recorrido. Buscá el centro del green por aire.'],
   ['La vuelta larga','En el segundo tiro, apuntá a la curva y reservá un hierro para la entrada.']],
  bosque:[
   ['Los cipreses','Abrí con un tiro al medio de la calle y evitá el búnker del primer recodo.'],
   ['El remanso','Si el tiro queda corto, la laguna atrapa la pelota. Tomá la distancia al centro.'],
   ['La cabaña','Mantenete sobre la calle hasta ver el green. Los pinos cierran la diagonal.']],
  desierto:[
   ['Las agujas','El primer tiro admite potencia. Desde el codo, dejá margen para la rodada.'],
   ['El puente','Pasá el cañón por aire. Apuntá entre las dos trampas que protegen el green.'],
   ['El molino','Seguí la curva en dos tiros. Cuidado con la arena del lado interno.']]
 }
 aperturas[course.id].forEach(([label,tip],i)=>Object.assign(holes[i],{name:holes[i].name+' · '+label,tip}))
 function hoyo(nombre,par,altura,ancho,ruta,forma,bandera,arena,tip){
  const n=holes.length+1, [x,z]=ruta.at(-1), [rx,rz,rot]=forma
  holes.push({name:'Hoyo '+n+' · '+nombre,par,tip,
   tee:{c:ruta[0],hw:5,hl:7.5,raise:altura},fairway:ruta.slice(1,-1),fwW:ancho,
   green:{c:[x,z],r:[rx,rz],rot,seed:n*1.71+rot},pin:[x+bandera[0],z+bandera[1]],
   bunkers:arena.map(([u,v,a,b,angle,depth=1],i)=>({c:[u,v],r:[a,b],rot:angle,depth,seed:n*.93+i*2.41}))})
 }
 if(course.id==='sierra'){
  ponds.push({c:[2,181],r:[23,15],rot:.2,seed:1.5})
  hoyo('El espejo',3,2.3,10,[[54,177],[-20,155],[-38,154],[-56,159]],
   [14,10,-.35],[-3,3],[[-46,173,7,3.4,.6],[-72,154,5,3,1.4]],
   'El agua protege la bandera. Tenés más pasto a la derecha.')
  hoyo('El atajo',4,1.4,14,[[-71,114],[-70,75],[-63,8],[-42,-43],[3,-88],[24,-104]],
   [15,11,-.6],[4,-2],[[-30,-23,9,4,-.9,.85],[9,-115,7,4,-.8],[33,-90,6,4,-.2]],
   'Podés cortar por arriba de la arena o jugar al codo y entrar con un wedge.')
  hoyo('Los robles',3,2,11,[[70,-72],[71,29],[69,60],[67,89]],
   [11,16,.14],[-2,5],[[53,80,7,3.4,1.25],[81,95,6,3.8,1.25]],
   'Hay espacio para rodar. Buscá el frente del green.')
  hoyo('La herradura',4,2.7,16,[[227,125],[236,84],[244,-39],[216,-139],[186,-219],[177,-238]],
   [16,11,.55],[-4,-1],[[218,-29,10,4,1.55,.85],[232,-107,8,4,1.15],[161,-233,7,3,1.4],[185,-222,6,3,.2]],
   'En la curva, quedate por fuera del primer búnker para abrir el segundo tiro.')
  hoyo('El regreso',5,2,17,[[111,-247],[62,-252],[-92,-251],[-183,-223],[-226,-157],[-238,-42],[-237,-6]],
   [12,16,-.35],[1,4],[[-88,-232,10,4,-.12],[-196,-232,8,4,-.7],[-213,-137,11,5,-1.2],[-250,-17,7,4,1.1],[-223,1,6,3,1.3]],
   'Guardá distancia para doblar. Después de la curva queda una entrada recta.')
 }else if(course.id==='costa'){
  ponds.push({c:[-174,45],r:[18,36],rot:.1,seed:2.9},{c:[56,-73],r:[16,25],rot:.15,seed:4.8})
  hoyo('Sotavento',3,1.3,10,[[-121,-189],[-207,-148],[-224,-136],[-242,-120]],
   [16,10,-.8],[-4,1],[[-225,-115,7,4,-1],[-250,-134,7,3.5,-.45]],
   'Mirá el viento antes de elegir palo. El green corre en diagonal.')
  hoyo('La marisma',4,1.7,15,[[-236,-66],[-242,-24],[-231,56],[-196,137],[-149,185],[-126,203]],
   [15,12,.52],[-3,3],[[-211,79,10,5,1.05],[-213,134,7,4,1],[-109,205,6,4,1.4]],
   'La orilla acorta el hoyo. Por fuera de la curva hay un descanso ancho.')
  hoyo('Entre dunas',4,2.1,13,[[-72,208],[-91,169],[-118,95],[-130,28],[-135,-59],[-145,-100]],
   [11,17,-.38],[2,-4],[[-114,10,10,4,1.4,.9],[-159,-89,7,4,1.25],[-131,-111,7,4,1.2]],
   'La calle se angosta junto a la laguna. Dejá la pelota antes del embudo.')
  hoyo('La aguja',3,2,11,[[-47,-115],[16,9],[28,38],[43,59]],
   [16,11,1.07],[2,3],[[25,63,6,3.7,1.3],[56,49,6.5,4,.9]],
   'Con viento en contra, usá la calle corta para llegar rodando.')
  hoyo('El farallón',4,1.6,15,[[87,85],[95,43],[94,-66],[76,-142],[1,-220],[-43,-242]],
   [15,12,.23],[-4,-2],[[113,-83,10,4,1.42],[49,-145,9,4,.7],[-39,-225,8,4,.17],[-49,-257,7,3.5,.33]],
   'Seguí el borde de la costa. El atajo en diagonal exige volar la laguna.')
 }else if(course.id==='bosque'){
  hoyo('La bahía',3,2.8,10,[[-134,58],[-15,82],[4,83],[26,79]],
   [15,11,-.27],[3,2],[[23,64,7.5,4,-.2],[39,90,6,3,-.9]],
   'La costa se abre por la derecha. Evitá quedar corto sobre el lago.')
  hoyo('El aserradero',4,2,15,[[79,103],[73,65],[56,-7],[-29,-39],[-147,-73],[-184,-88]],
   [16,12,.18],[-3,-4],[[34,5,8,4,1.3],[-71,-35,9,4,.3],[-174,-102,7,4,.4],[-192,-73,8,3,.3]],
   'Primero rodeá el lago. Desde la otra orilla se abre la calle entre los pinos.')
  hoyo('El claro',4,1.8,13,[[-245,-96],[-244,-53],[-229,34],[-229,105],[-235,146]],
   [11,16,.25],[2,5],[[-211,65,9,4,1.42],[-248,129,7,4,1.4],[-226,163,7,4,.1]],
   'Un hierro al claro te deja el green de frente. Si atacás, cuidá el fondo.')
  hoyo('La umbría',3,1.4,11,[[-190,179],[-104,235],[-83,247],[-56,261]],
   [16,10,.55],[-3,-2],[[-59,245,6,3.4,.35],[-44,276,7,4,.4]],
   'Bandera corta. Dejá que el primer pique ocurra antes del green.')
  hoyo('El guardabosque',5,2.6,17,[[255,196],[262,147],[261,-17],[239,-134],[177,-208],[111,-233],[77,-243]],
   [17,11,.47],[-5,1],[[246,9,10,4,1.4],[254,-123,10,4,1.31],[174,-189,8,4,.6],[88,-254,7,4,.1],[68,-229,7,3,.37]],
   'Dos tiros por el corredor y uno al green. No cortes la curva entre los pinos.')
 }else if(course.id==='desierto'){
  hoyo('La grieta',3,2.3,10,[[-220,38],[-191,-48],[-181,-67],[-174,-81]],
   [13,12,-.4],[3,1],[[-190,-87,7,4,-1.2],[-160,-71,7,4,-1.1]],
   'Pasá el río por aire. El frente del green recibe los tiros cortos.')
  hoyo('El filo',3,1.4,11,[[-124,-77],[-19,-73],[15,-66],[52,-54]],
   [16,11,.46],[-1,3],[[37,-44,7,4,.2],[61,-69,7,4,.5]],
   'El margen hacia el barranco es escaso. Jugá al centro y dejá rodar.')
  hoyo('El oasis',4,1.9,14,[[72,98],[38,111],[-37,101],[-119,78],[-171,65]],
   [15,11,.42],[-4,-2],[[-76,74,10,4,.1],[-167,49,8,4,.3],[-182,79,6,4,.45]],
   'La línea directa pasa por la arena. Un tiro al centro deja un approach corto.')
  hoyo('La cornisa',4,2.1,15,[[-123,265],[-73,265],[42,261],[133,228],[211,181],[243,139]],
   [13,16,.52],[0,-5],[[76,228,10,4,-.25],[150,235,9,4,-.55],[227,136,7,4,-1.1],[257,148,7,4,-1.2]],
   'El segundo tiro cambia de dirección. Volvé a mirar el viento en la curva.')
  hoyo('La mesa roja',5,2.7,17,[[233,78],[229,-53],[212,-138],[156,-206],[56,-235],[-22,-238],[-61,-232]],
   [17,11,-.18],[-4,-1],[[212,-89,10,4,1.35],[172,-167,9,5,.75],[48,-251,8,4,.23],[-54,-217,8,4,-.2],[-73,-244,6,4,-.35]],
   'Cruzá el cañón con el primer tiro. Entre los dos últimos búnkeres queda la entrada.')
 }
}
