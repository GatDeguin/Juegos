# DESNIVEL  /  Praga

## Prompt maestro del juego

Diseñá un juego 3D original de downhill urbano para la colección Arcade en casa. Quiero sentir que la rueda delantera ya está en el vacío antes de que alcance a ver el siguiente descanso. En el primer segundo de un clip mudo debe entenderse qué hace la persona frente a la webcam y qué hace la bici. Mostrá la acción sobre una bajada cronometrada de 1,28 km desde el mirador hasta la ribera. Que cada giro tenga una pista visible y cada salto, una recepción que se pueda leer. El rival es tu mejor tiempo local.

Tomá como referencia de movimiento [el POV de Praga](https://www.youtube.com/watch?v=NrEC0_QXj_I) de Gabriel Wibmer. Mirá la transición de adoquines a escaleras cerca de 0:25–0:32, cómo se levanta la rueda entre dos tapias en 1:41 y cómo se abre la calle arbolada en 2:32. Inventá la pista, el ciclista y las maniobras. El recorrido se cierra al tránsito. En el momento central, un salto entre dos terrazas cruza por encima de un tranvía rojo de exhibición, sin cables sobre la trayectoria. Permítele al jugador tomar el desvío más lento por el arco si llega sin velocidad.

### Tu cuerpo controla la bici

1. Calibrá de frente y de cuerpo entero. Tomá una referencia breve en postura cómoda, con los dos puños separados como si sostuvieran el manubrio. Medí los gestos en proporción al cuerpo de cada persona. Mostrá de inmediato si se ven las dos manos y los pies.
2. Para girar a la derecha, acercá el puño derecho al torso y adelantá el izquierdo. Invertí el gesto para girar a la izquierda. Estimá el giro por la profundidad relativa de ambas muñecas respecto de los hombros. Calibrá cada lado y ofrecé inclinar la línea de los puños cuando la cámara no distinga bien la profundidad. El centro debe ser estable y la respuesta, progresiva.
3. Cuando me agacho ligeramente, acelero. Detectá que bajan las caderas y se flexionan las rodillas. Si echo el torso atrás respecto de la cadera, freno de forma proporcional aunque las rodillas sigan flexionadas. En postura neutra ruedo por gravedad.
4. Si salto, saltá conmigo. Reconocé el impulso ascendente de la cadera y el despegue de los pies. Diferencialo de volver a erguirse después de acelerar. Un impulso por despegue y otro solo al recuperar apoyo. Dejá probar los gestos en la calibración. Si se pierde la pose, soltá el acelerador, estabilizá el giro y pausá si la pérdida persiste.
5. Procesá la webcam localmente, previa activación explícita. Su imagen se puede ocultar. Apagala al salir. Ofrecé flechas y espacio para jugar sin cámara. Con C alterná POV y tercera persona en plena bajada sin cambiar la física ni perder tiempo.

### Cómo se siente

Desde el casco, las mangas bermellón entran por las esquinas inferiores, los índices descansan sobre las manetas y la horquilla se comprime al tocar el suelo. La rueda delantera sube en el despegue. Conservá un horizonte estable. En tercera persona, seguí el peso del cuerpo desde atrás y orientá la cámara hacia la salida de la curva. Mostrá el recorrido de la suspensión, el agarre de las cubiertas y el instante en que ambas dejan el piso. La repetición puede usar una cámara lateral.

Dale a Praga una tarde dorada, sombras azul tinta, tejas color arcilla, piedra con huellas de uso y reflejos del río. Usá el verde lima para guiar la mirada en los bordes del circuito. Reservá el centro de la pantalla para la trazada. Mantené el tiempo arriba a la izquierda y la velocidad abajo a la derecha. En los momentos de aprendizaje, una ventana opcional muestra el gesto en sincronía con la bici. Usá español rioplatense, verbos cortos y tipografía deportiva que se lea desde el sillón.

Diseñá tres sectores enlazados. En el Mirador, aprendé a ganar velocidad y leer las escaleras. En los Tejados, frená, elegí la línea y saltá sobre el tranvía. En la Ribera, encadená la salida del túnel, el peralte y el sprint. Un error devuelve al último control con el reloj en marcha. Al terminar, compará el tiempo, la velocidad máxima y el salto más largo. Permití repetir la bajada o ver la mejor maniobra sin activar otra vez la cámara.

### Criterio para la versión jugable, después de la aprobación

Aprovechá Three.js y los modelos locales de pose y manos que ya existen en el proyecto. La geometría 3D, las colisiones y el ciclista articulado deben compartir la misma simulación en ambas cámaras. Optimizá por tramos y probá en Chrome y Edge. Verificá con webcam real los giros simétricos, la diferencia entre frenada y flexión, los falsos saltos, la pérdida de seguimiento y las dos cámaras sobre el mismo instante. Usá como objetivo 60 fps con calidad adaptable y medí la latencia antes de prometer rendimiento.

## Dirección de las 20 capturas

Propuesta visual previa al desarrollo. Las imágenes de juego, la persona de la webcam, la telemetría y los resultados son simulados. La fidelidad final dependerá de la implementación y del equipo. Cada captura se compone de arte original generado con ImageGen integrado e interfaz maquetada en el navegador. La siguiente sección conserva las indicaciones de imagen en su idioma de generación. Para reproducir cada toma usá la base, la indicación de cámara cuando corresponda y la descripción de esa toma.

### Base de ciudad

Original premium 3D sports video game DESNIVEL, a closed-course urban downhill mountain bike time trial in an invented district of Prague. Produce ONE immersive full-bleed landscape 16:9 game render, maximum detail and width. Cinematic realism with art-directed real-time PBR materials, high-end immersive action sports game still. Late summer, low warm sun from camera right; crisp honey rim light, cool blue shadow detail, deep petrol blacks, saturated terracotta tiles, aging pastel stucco, patinated green copper domes, sculptural spires over the Vltava river in soft blue atmospheric layers where visible. Lived-in imperfections on physical surfaces, no artificial grime filter. Focused readable central line of travel, subtle directional speed blur limited to near edges, convincing human scale and gravity. Course language: sparse paired fluorescent yellow-lime chevrons painted on real dark barriers only where helpful. Keep it physically grounded. No lettering, UI, HUD, overlay, split screen, watermark, brand logos, borders, illustrations, sci-fi effects or floating arrows. No other cyclists or pedestrians on the course.

### Ciclista

One athletic adult downhill mountain biker, bright solid vermilion red-orange long sleeve race jersey, large plain black racing number '17' printed only on the back, matte ivory full-face downhill MTB helmet with black vents and dark goggles, plain black gloves, black pants, knee pads and black flat shoes. Matte black full suspension downhill mountain bicycle, skinny black spokes, chunky knobby black tires, gold twin crown front suspension, silver disc brakes, flat pedals. No motor, exhaust, fairings, backpack or logos. Crouched athletic stance, hands grip both ends of the bar, feet on pedals, believable mechanics.

### POV

Strict FIRST PERSON inside the helmet, looking out of the rider's own eyes and angled downhill, extremely wide 110-degree rectilinear sports camera, a little optical distortion. Only two vermilion red-orange long sleeves entering from the lower corners and two black full-finger gloved hands holding the grips of ONE matte black flat mountain bike handlebar in the lower quarter. Index fingers at brake levers, cable loops, gold fork stanchions, single knobby front tire in the middle beyond the stem. Keep full grips visible, leave view ahead clear. No screens on bike, no mirrors, no other person or vehicle in front unless specified.

### Seguimiento

Third-person playable chase camera, about 3.5 metres behind and slightly above the rider, wide 85-degree lens. See the rider's BACK and both wheels, fully in frame near lower center occupying about 48 percent frame height, plus enough open track ahead to anticipate the next move.

### Webcam simulada

Original fictional player, a 28-year-old man with olive skin, short dark curls, neatly trimmed beard, plain deep teal t-shirt, charcoal athletic shorts just above the knee and white low-top sneakers. Looking towards a laptop webcam while playing a bike game by miming holding an invisible mountain bicycle handlebar with two empty closed fists extended forward shoulder width apart, knuckles up. No equipment or objects in his hands, no bike. Realistic home webcam image, straight-on view from chest height. Modern cozy apartment, light oak parquet floor, chalk white wall, plant on left, pale sofa on the right, window light, lifelike natural proportions and expression, full body from head to feet with floor visible, no typography, logos, HUD or overlay.

### 01 · Portada

*Ciudad + ciclista*

Dramatic very low three-quarter front sports photograph from the side of a steep ancient stairway, rider carving hard toward the viewer, aggressive lean, front tire raised off one stair, flecks of sunlit gravel. Distinctive near-black shaded stone wall on the LEFT 45 percent in deep shade for future menu, ALL of the hero cyclist and helmet on the RIGHT half in direct sunlight, large in frame. A slice of bright Prague skyline behind. Strong graphic diagonal, premium sports cover art without text.

### 02 · La bajada

*Ciudad*

Oblique aerial establishing shot from very high above the hillside, diagonal sweeping panorama. High terraced castle gardens on upper right, a dense maze of terracotta rooftops and tiny cobbled alleys snaking down to a river promenade on bottom right. A stone arch bridge and tiny red tram give scale, warm glints on the water. Shadowed rooftops on the left third. This is a living 3D miniature city seen from a drone, no map graphics, no cyclist.

### 03 · Calibración

*Webcam simulada*

One single horizontal 16:9 frame of the player centered in the apartment standing upright, facing straight forward, fists LEVEL at lower chest height in a neutral handlebar position, elbows relaxed, legs shoulder width apart. Leave comfortable space above hair and below shoes. Eye contact with webcam. No borders.

### 04 · Los cuatro gestos

*Webcam simulada*

A photographic motion reference contact sheet, wide 16:9. EXACTLY FOUR side-by-side identical-width vertical photographs, edge to edge in one row, no gutters. In every quarter the very same man and identical room, lighting, outfit and camera frame. Show his entire body including feet and arms within his own quarter. All four are actively extending empty fists like a wide invisible handlebar. From left to right: (1) slight crouch, knees bent torso hinged slightly FORWARD for speed, (2) leaning torso BACKWARDS distinctly with arms extended for braking, (3) turning the imaginary handlebar by pulling his right hand in and pushing left fist forward with slightly tilted arms, (4) small vertical jump with both white shoes visibly above floor and bent knees. Same camera and scale, visually distinct actions. No overlays or numbers.

### 05 · Al borde

*Ciudad + POV*

Stationary at the lip of a steep timber start ramp on an impossibly scenic hilltop terrace with iron railings. Two narrow black feather flags with fluorescent lime slashes frame both sides, revealing the whole scale of the descent to a curving ribbon of river, old bridges, spires and red roofs hundreds of feet below. Planks drop immediately into a wide cobbled lane. Sky streaked by clouds. Breathtaking anticipation, hands ready.

### 06 · Aceleración

*Ciudad + ciclista + seguimiento*

Rushing downhill tucked VERY LOW, elbows out, back nearly horizontal, knees bent, gaining speed on a steep sunlit cobblestone street with tall salmon and butter yellow baroque apartment buildings, a white zebra crossing below and a sliver of distant city in the valley. Thin long cast shadows and edge motion make this feel fast. Rear tire kissing ground.

### 07 · La escalera infinita

*Ciudad + POV*

Plunging down an incredibly long, steep outdoor flight of broad pale limestone stairs between teal wrought iron rails toward the river far below, green trees and dark ivy streaming past on both sides, graffiti on a stone retaining wall. Three successive flights with level landings, steps coming fast under the tire, dappled shadows. Wheel lifts slightly, emphatic vertical drop, vanishing point high above center. Feel the vertigo.

### 08 · Curva del jardín

*Ciudad + ciclista + seguimiento*

Hard right-hand hairpin on a tight hillside park path. Camera slightly offset on the outside, rear wheel whipping gravel and a handful of dry glowing leaves toward the lens, rider tipping dramatically right around a big tree. Lime chevrons on the outside barrier point right. Strong streaks of light through mature trees, sloping lawn, black iron rail, tiled roofs far below. Clear track exiting right.

### 09 · Frenada

*Ciudad + POV*

Braking hard just before a sharp bend that leads left through a narrow weathered stone arched gateway. Lever fingers pulling, arms extended forward, tipped handlebar, rolling from sunlight into blue shadow on old uneven setts. Two bright lime left-pointing chevrons bolted to black padding on the right stucco wall immediately before the turn. Warm light through the arch promises the way out. No obstacle blocking the route.

### 10 · El pasadizo

*Ciudad + ciclista + seguimiento*

Rocketing down an almost impossibly narrow steep stepped alley that is only just wider than the handlebars. Chalk-white chipped plaster wall to left and deep ochre stucco to right, trailing ivy, dark handrail and weathered stone stairs; sliver of a bright green dome at the end. Close and tense, rider poised above saddle, front wheel light, scraping by with centimeters to spare. A dramatic shaft of sun on the rider.

### 11 · A la luz

*Ciudad + POV*

Bursting out of a deep shadowy barrel-vaulted short brick tunnel into an intensely luminous old courtyard, two viable paths around a central old round stone fountain, lime paint on a wooden kicker straight ahead slightly to the right, flat detour left through a small arch. White pigeons scattering into sunlight above the fountain, geranium balconies. Deep chiaroscuro, central exit fills most of frame. No vehicles.

### 12 · Por los techos

*Ciudad + ciclista + seguimiento*

High exposed rooftop course. The biker sprints along a slightly descending narrow plywood race track built across the crest of steep red terracotta tiled roofs. On either side tall brick chimneys whip by at close range, tiny paired lime edge stripes. The next rooftop ends in an obvious kicker leading toward a green copper clocktower directly ahead and the river far below to the right. Sensation of elevation and speed, no jump yet.

### 13 · El salto desde el casco

*Ciudad + POV*

Peak moment of a rooftop gap jump seen from INSIDE the airborne rider's helmet. Pitch camera sharply DOWN 45 degrees. Between the takeoff roof and the LOWER yellow-lime-edged timber landing ramp centered ahead on the other side of the street, a bright RED AND CREAM vintage Prague tram crosses horizontally directly BELOW, perpendicular to the rider in the middle distance. See the tram's roof, windows, tracks, cobbled street way down in the gap, NO wires. Both hands visible, wheel slightly raised and bar tilted 12 degrees in midair. Beyond the landing the river, green copper clocktower and skyline sparkle. Utterly visceral height, clear view of where to land.

### 14 · El salto desde atrás

*Ciudad + ciclista + seguimiento*

At the apex of a dramatic rooftop gap jump OVER a single bright RED AND CREAM vintage Prague tram crossing left to right on the street far BELOW, no wires. Rear chase camera high enough to see down the gap, slightly left of axis. Airborne rider and bike in a small stylish whip, both wheels suspended entirely in open air with clear space underneath, drifting slightly sideways. Show tram broadside beneath the bike and a lower wooden catch ramp with two yellow-lime edges on the far side of street, aligned with the trajectory. Dramatic layered skyline with a green copper clocktower and Vltava behind. A billion-dollar instant readable silhouette, do not put wheels on tram.

### 15 · Recepción

*Ciudad + ciclista + seguimiento*

Just landed at speed, wheels planted on a steep timber landing ramp with lime painted edges between two rooftops aiming downhill toward the riverfront. Low rear three-quarter tracking view from just behind the back axle, somewhat closer than normal, suspension compressed, elbows and knees absorbing impact, flecks of dust erupt from rear wheel lit like hot embers by low sunlight, strong contact shadow, the way ahead framed by old building walls. No flames.

### 16 · Bajo las bóvedas

*Ciudad + POV*

Fast sweeping left through a beautiful long stone arcaded gallery running along the river embankment. CLOSE massive dark repeated Gothic vaults sweep over the rider's head. Through the open repeated arches on the RIGHT the river and stone bridge flash by in brilliant horizontal golden sunlight. Alternating long graphic diagonal stripes of light and deep blue shadow on slightly damp cobbles, crisp reflections, tilted bars, kinetic speed.

### 17 · El peralte

*Ciudad + ciclista + seguimiento*

Racing halfway up a huge angled wooden berm built against the stone quay wall on the LEFT, following a sweeping rightward curve. Rear tracking view, cyclist and bicycle tilted dramatically relative to horizon, believable contact with the banked wooden slats. Beyond railing on right a breathtaking open view of golden sun glitter on water, boats and Prague stone bridge, spectators behind fencing in distance. Lime tape accents, high energy.

### 18 · Meta junto al río

*Ciudad + POV*

Flat-out sprint on straight riverside cobblestones, about to cross a checkered white strip beneath a graphic black finish gantry decorated ONLY with large fluorescent yellow-lime diagonal stripes, NO text. Cheering festival crowds behind course barriers lining both sides, sparse lit pieces of paper confetti and streamers blowing across the lens; visible stone bridge and sunlit water to right. Strong warm light and long shadows, sense of release after a fast run.

### 19 · Repetición

*Ciudad + ciclista*

Ultra cinematic REPLAY freeze frame of a huge roof gap from a different camera. Perfect SIDE PROFILE photograph with a 50mm lens, one airborne rider in a tasteful whip with wheels HIGH ABOVE the roof of a classic cream and red Prague tram passing horizontally across the lower third. No overhead wires. Full bicycle in clean silhouette suspended midair across center of golden sky between terraces, steeples and a green copper clocktower in background with sunstar through spinning spokes, stylish motion panning, warm airy backlight. Keep bottom 15 percent available for future playback strip.

### 20 · Resultados

*Ciudad + ciclista*

Quiet victory scene from behind at the finish. Rider standing upright resting astride the stopped bike, one foot on cobblestone esplanade, helmet still on, head turned toward distant city after the ride, looking at a panoramic golden Vltava river and old arched bridge with a green copper tower. Entire hero on RIGHT third, framed against shimmering water, close medium hero shot with back and helmet prominent. A few small pieces of lime paper confetti drifting in bokeh. Dark shaded foreground on LEFT half to leave breathing room for future results type. Late sun low over the water.

## Continuidad entre las tomas

Para las imágenes 01, 03, 07 y 14 se usó el prompt de texto. Para generar las demás se usó como referencia el arte de estas tomas antes de agregar la interfaz. Cada grupo lleva la siguiente instrucción adicional.

**02**  /  Referencia 14

Reference for city, light and palette only. New aerial view with no rider.

**04**  /  Referencia 03

Reference image supplied for identity, body proportions, clothing and room of the fictional man. Create four new poses side by side as instructed.

**05 · 09 · 11 · 16 · 18**  /  Referencia 07

Image reference is for identity of sleeves, gloves, handlebar, lighting and art direction only. Replace its environment completely with this new scene.

**06 · 08 · 10 · 12 · 15 · 17 · 19 · 20**  /  Referencia 14

Image reference is for identity of the rider, bike, lighting and art direction only. Create the new scene and action as described above with a new camera angle. Do not repeat tram or jump unless requested.

**13**  /  Referencia 14 y 07

First reference shows the same event from behind. Change the camera to FIRST PERSON POV as in reference 2. Preserve the first reference's tram, street, tower and landing ramp. Only the hands, arms and handlebar as in reference 2 are visible, no cyclist ahead. A completely new camera angle.
