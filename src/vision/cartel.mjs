// Local league. The registration card and the articulated fighter share
// one profile. Pressure and counter styles use the existing reaction clock.
const rows=[
  [179,78,0,1,1,0,0,'Argentina','Argentina','Rocco abre el puesto de diarios a las cinco. De tanto entrenar con un reloj de cocina aprendió a repetir la misma entrada sin apurarse.','Rocco opens a newsstand at five. A kitchen timer taught him to repeat an opening without rushing.'],
  [185,76,1,0,0,0,1,'Senegal','Senegal','Nael arregla bicicletas con su hermana. Cobra la primera mano en el guante y la segunda en el hueco que dejás al bajarlo.','Nael fixes bikes with his sister. The first jab meets your glove. The next finds the gap when it drops.'],
  [172,74,2,2,3,0,2,'Portugal','Portugal','En el patio de Silvo cabían cuatro baldosas y una soga. Aprendió a cerrar las salidas sin regalar un centímetro.','Silvo learned to cut off a ring in a Lisbon courtyard four tiles wide, with a rope for a boundary.'],
  [182,81,3,0,4,0,3,'Italia','Italy','Dante dejó el turno noche del frigorífico hace dos años. Todavía arma el equipo de los sábados. Si parpadeás al primer amague, te leyó.','Dante left the night shift at the packing plant two years ago. He still organizes Saturday training. Blink at the first feint and he knows.'],
  [176,75,4,1,5,0,4,'Uruguay','Uruguay','Teo hacía guantes en los descansos del ferry. Pelea pegado a la baranda y cruza la salida con el gancho de adelante.','Teo sparred during breaks on the ferry. He fights by the rail and closes the exit with a lead hook.'],
  [190,94,5,2,3,0,5,'Turquía','Türkiye','Atlas nunca entrenó con música. Le pide a su hermano que pare la bolsa entre golpe y golpe para aprender a esperar.','Atlas trains without music. His brother stops the bag between punches to teach him how to wait.'],
  [184,79,1,0,3,1,6,'Croacia','Croatia','Ivo aprendió mirando de frente a su hermano diestro. Le quedó la guardia al revés y la costumbre de ganar el pie de afuera.','Ivo learned facing his right-handed brother. He kept the southpaw stance and a habit of winning the outside foot.'],
  [188,99,5,2,4,0,7,'Argentina','Argentina','Bruno fue el primer compañero de guantes de Vega. Tiene llave del gimnasio, arregla calefones y mira al piso antes de cargar la derecha.','Bruno was Vega’s first sparring partner. He fixes heaters, has a key to the gym and looks down before loading his right.'],
  [174,72,2,2,3,1,0,'Irlanda','Ireland','Kael se cansó de que le anticiparan la mano de atrás. Empezó a repetir la de adelante y ya no tuvo que explicar el cambio.','Kael was tired of opponents reading his back hand. He started doubling the lead. That spoke for itself.'],
  [186,87,3,1,1,0,4,'Brasil','Brazil','Nilo aprendió a respirar en carreras de remo. Administra el aire, te espera en las cuerdas y trabaja abajo.','Nilo learned breath control as a rower. He saves his wind, waits on the ropes and works downstairs.'],
  [177,77,4,0,5,0,1,'Puerto Rico','Puerto Rico','Tito alquila el salón de baile de su tía por la mañana. Las marcas del piso le enseñaron a pivotear sin perder el equilibrio.','Tito rents his aunt’s dance hall in the morning. The floor markings taught him to pivot without losing balance.'],
  [187,91,5,2,5,0,6,'Italia','Italy','Volta trabaja en una imprenta. Entre dos tiradas entrena series cortas que arranca desde la cintura.','Volta works at a print shop. Between runs he practices short combinations starting at the waist.'],
  [181,78,3,0,2,1,3,'Egipto','Egypt','Omar da clases de idiomas en el club. Hace que le sigas las manos mientras los hombros se quedan quietos.','Omar teaches languages at the club. He keeps your eyes on his gloves while his shoulders stay still.'],
  [183,84,0,1,4,0,5,'Francia','France','Arno lleva las cuentas de sus compañeros. Anota qué golpe erró y cuánto tardó en volver a tirar.','Arno keeps his teammates’ books. He also records every miss and how long it took him to fire again.'],
  [175,76,2,2,2,0,7,'Colombia','Colombia','Damián entrenó años con tres compañeros por turno. Cada vez que entraba uno fresco, él tenía que terminar la serie.','Damián trained with three partners per shift for years. Each time a fresh one stepped in, he had to finish the combination.'],
  [173,71,4,0,3,1,2,'Japón','Japan','Kenzo compagina videos de la liga. Estudia el instante en que baja un codo y cambia de altura antes de que vuelva a subir.','Kenzo edits league videos. He studies the moment an elbow drops and changes levels before it comes back up.'],
  [185,85,1,1,0,0,6,'Croacia','Croatia','Dario era el que le tomaba el tiempo a Ivo. Entrena sobre las juntas de un piso de madera para medir cada paso.','Dario used to run Ivo’s clock. He trains on the seams of a wooden floor to measure each step.'],
  [191,101,5,1,4,0,5,'Alemania','Germany','Titán perdió su primera final por vaciarse en el último asalto. Desde entonces siempre se guarda una mano y la tira cuando creés que terminó.','Titán lost his first final when he ran empty in the last round. Now he keeps one punch in reserve until you think he’s done.']
]
// Torso angle, bend of the knees, lead guard, hand spacing and reach.
// Values are relative to the neutral two-handed pose in metres / radians.
const guards=[
  [.28,.007,.016,-.006,.008],[.5,.003,-.018,.013,.046],
  [.21,.035,.029,-.008,-.013],[.44,.012,-.036,.007,.029],
  [.38,.024,.009,.015,.013],[.18,.014,.022,.005,-.021]
]
// Keep the previous league in the gym, arcade and unversioned tapes.
// Each new title bout has its own build, training rhythm and opening series.
// A sequence is an intention. A counter, a clinch or fatigue can break it.
const titleRun=[
  {height:193,kg:102,build:1.17,hp:120,pace:11,force:4,flight:13,
    chains:[[4,0],[4,3],[0,4],[5,3],[1,3,1,2]],
    bio:['Arno lleva las cuentas del equipo. Anota cuánto tarda en volver al centro después de la derecha alta.',
      'Arno keeps the team’s books. He times his return down the middle after the high right.']},
  {height:198,kg:109,build:1.20,hp:125,pace:13,force:6,flight:12,
    chains:[[2,3,4,5],[4,2,3,0],[3,0,2,5],[0,5,1,2]],
    bio:['Damián se turnaba con tres compañeros frescos. Aprendió a tirar cuatro seguidas sin perder la base.',
      'Damián trained against three fresh partners in rotation. He learned to throw four in a row without losing his footing.']},
  {height:203,kg:117,build:1.236,hp:131,pace:15,force:8,flight:11,
    chains:[[3,0],[1,5],[3,4],[1,2,3,0],[3,1,5]],
    bio:['Kenzo edita los videos de la liga. Congela el cuadro en que se abre un codo y prepara la segunda mano arriba.',
      'Kenzo edits league footage. He freezes the frame where an elbow opens up and sets up his second punch upstairs.']},
  {height:209,kg:126,build:1.282,hp:138,pace:18,force:10,flight:10,
    chains:[[0,2,1],[1,5,0],[3,2,4],[4,5,3]],
    bio:['Dario le tomaba el tiempo a Ivo. Mide los pasos en las juntas del piso y mete un gancho corto entre dos largas.',
      'Dario used to run Ivo’s clock. He paces the floorboards and slips a short hook between two long punches.']},
  {height:218,kg:143,build:1.34,hp:151,pace:22,force:13,flight:9,
    chains:[[4,5,0],[3,2,4],[1,0,5],[0,1,3,4],[2,3,4,3],[5,4,0,3,1]],
    bio:['Titán perdió su primera final sin aire. Ahora frena un instante y suelta la última mano cuando creés que terminó.',
      'Titán ran out of breath in his first final. Now he pauses for a beat and fires his last punch just when you think he’s done.']}
]
export const cartel=rows.map(([height,kg,posture,style,signature,south,glove,es,en,bio,english],id)=>{
  const [turn,dip,guard,width,reach]=guards[posture]
  const card={height,kg,posture,style,signature,glove,turn,dip,guard,width,reach,
    lead:south?1:-1,stature:1+Math.max(-.04,Math.min(.04,(height-181)*.004)),
    build:Math.max(.899,Math.min(1.168,1.022+(kg-80)*.009-(height-181)*.004)),
    country:[es,en],bio:[bio,english]}
  const rank=id-13,next=titleRun[rank]
  if(next)card.campaign=Object.freeze({...card,...next,rank,stature:next.height/181,
    dip:[.009,.015,.014,.015,.014][rank],reach:reach+.006*(rank+1),
    signature:next.chains[0][0]})
  return Object.freeze(card)
})

export function titleCard(opts){
  return opts.cima===1&&opts.mode==='campaign'&&opts.cartel===1?cartel[opts.rival]?.campaign:null
}
